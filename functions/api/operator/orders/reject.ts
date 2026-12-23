import { requireAdmin } from "../../_lib/auth"
import { writeAuditLog } from "../../_lib/db"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, OrderRow, UserRow } from "../../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const orderId = cleanText(body.order_id ?? body.orderId, 64)
        const note = cleanText(body.note, 400)
        if (!orderId) return errorResponse("Missing order_id.", 400)

        const order = await env.DB
            .prepare("SELECT * FROM orders WHERE id = ? LIMIT 1")
            .bind(orderId)
            .first<OrderRow>()
        if (!order) return errorResponse("Order not found.", 404)
        if (order.status === "fulfilled") {
            return errorResponse("Cannot reject an already fulfilled order.", 409)
        }
        if (order.status === "cancelled") {
            return errorResponse("Order is already cancelled.", 409)
        }

        const now = new Date().toISOString()
        const mergedNote = note ? (order.notes ? `${order.notes} | Operator: ${note}` : `Operator: ${note}`) : order.notes

        const lockRes = await env.DB
            .prepare(
                "UPDATE orders SET status = 'cancelled', notes = ?, updated_at = ? WHERE id = ? AND status IN ('awaiting_payment', 'pending_review')"
            )
            .bind(mergedNote || null, now, order.id)
            .run()

        if ((lockRes.meta?.changes ?? 0) !== 1) {
            return errorResponse("Order state already changed.", 409)
        }

        await env.DB
            .prepare("UPDATE transactions SET status = 'failed' WHERE order_id = ? AND type = 'card_order'")
            .bind(order.id)
            .run()

        const customer = await env.DB
            .prepare("SELECT name, email, email_orders_opt_in FROM users WHERE id = ? LIMIT 1")
            .bind(order.user_id)
            .first<Pick<UserRow, "name" | "email" | "email_orders_opt_in">>()

        const origin = getAppOrigin(env, request.url)
        const tasks: Promise<unknown>[] = [
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "reject_order",
                targetType: "order",
                targetId: order.id,
                details: { note: note || null, amountUsd: order.amount_usd },
                ipAddress: getClientIp(request),
            }),
        ]

        if (customer && customer.email_orders_opt_in !== 0) {
            tasks.push(
                sendEmail(env, {
                    to: customer.email,
                    subject: `Order update — ${order.plan} (${order.id})`,
                    html: renderBrandedEmail({
                        appOrigin: origin,
                        preheader: `Order ${order.id} could not be approved`,
                        badge: "Order Update",
                        title: "Order cancelled",
                        bodyHtml: `
                            <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(customer.name)}, we were unable to verify payment for your order below.</p>
                            ${renderSummaryTable([
                                { label: "Order ID", value: order.id, monospace: true },
                                { label: "Plan", value: order.plan },
                                { label: "Amount", value: `$${order.amount_usd.toFixed(2)} USD` },
                                { label: "Status", value: "Cancelled" },
                            ])}
                            ${note ? `<p style="margin:8px 0 0 0;color:#475569;font-size:14px;">Reason: ${escapeHtml(note)}</p>` : ""}
                            <p style="margin:14px 0 0 0;color:#64748B;font-size:13px;">If you believe this is a mistake, reply to this email or open a ticket in your Vcartone dashboard.</p>
                        `,
                    }),
                    text: `Hi ${customer.name}, order ${order.id} (${order.plan}) has been cancelled. ${note ? `Reason: ${note}` : ""}`,
                })
            )
        }

        context.waitUntil(Promise.all(tasks))

        return jsonResponse({ ok: true, orderId: order.id, status: "cancelled" })
    } catch {
        return errorResponse("Unable to reject order right now.", 500)
    }
}
