import { requireAdmin } from "../../_lib/auth"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, TopupRequestRow, UserRow } from "../../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const topupId = cleanText(body.topup_id, 64)
        const note = cleanText(body.note, 400)
        if (!topupId) return errorResponse("Missing topup_id.", 400)

        const topup = await env.DB
            .prepare("SELECT * FROM topup_requests WHERE id = ? LIMIT 1")
            .bind(topupId)
            .first<TopupRequestRow>()
        if (!topup) return errorResponse("Top-up request not found.", 404)
        if (topup.status === "approved") {
            return errorResponse("Cannot reject an already approved top-up.", 409)
        }

        const now = new Date().toISOString()
        await env.DB.batch([
            env.DB
                .prepare(
                    `UPDATE topup_requests
                     SET status = 'rejected', operator_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
                     WHERE id = ?`
                )
                .bind(note || null, auth.user.id, now, now, topup.id),
            env.DB
                .prepare("UPDATE transactions SET status = 'failed' WHERE order_id = ? AND type = 'deposit'")
                .bind(topup.id),
        ])

        const customer = await env.DB
            .prepare("SELECT name, email, email_orders_opt_in FROM users WHERE id = ? LIMIT 1")
            .bind(topup.user_id)
            .first<Pick<UserRow, "name" | "email" | "email_orders_opt_in">>()

        if (customer && customer.email_orders_opt_in !== 0) {
            await sendEmail(env, {
                to: customer.email,
                subject: `Top-up request update (${topup.id})`,
                html: renderBrandedEmail({
                    preheader: `Top-up ${topup.id} was rejected`,
                    badge: "Top-Up Update",
                    title: "Top-up request rejected",
                    bodyHtml: `
                        <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(customer.name)}, we were unable to verify payment for your top-up request below.</p>
                        ${renderSummaryTable([
                            { label: "Top-Up ID", value: topup.id, monospace: true },
                            { label: "Requested Amount", value: `$${topup.requested_amount_usd.toFixed(2)} USD` },
                            { label: "Network", value: topup.network },
                            { label: "Status", value: "Rejected" },
                        ])}
                        ${note ? `<p style="margin:8px 0 0 0;color:#475569;font-size:14px;">Reason: ${escapeHtml(note)}</p>` : ""}
                    `,
                }),
                text: `Hi ${customer.name}, top-up request ${topup.id} ($${topup.requested_amount_usd.toFixed(2)}) was rejected. ${note ? `Reason: ${note}` : ""}`,
            })
        }

        return jsonResponse({ ok: true, topupId: topup.id, status: "rejected" })
    } catch {
        return errorResponse("Unable to reject top-up right now.", 500)
    }
}
