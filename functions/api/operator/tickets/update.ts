import { requireAdmin } from "../../_lib/auth"
import { generateId } from "../../_lib/crypto"
import { writeAuditLog } from "../../_lib/db"
import { escapeHtml, renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, TicketRow, UserRow } from "../../_lib/types"

const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved", "closed"])

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const ticketId = cleanText(body.ticket_id ?? body.ticketId, 64)
        const rawStatus = cleanText(body.status, 32)
        const replyMessage = cleanText(body.reply_message ?? body.replyMessage, 3000)

        if (!ticketId) return errorResponse("Missing ticket_id.", 400)
        if (!rawStatus && !replyMessage) {
            return errorResponse("Provide a status update or reply_message.", 400)
        }
        if (rawStatus && !ALLOWED_STATUSES.has(rawStatus)) {
            return errorResponse("Invalid ticket status.", 400)
        }

        const ticket = await env.DB
            .prepare("SELECT id, user_id, subject, status FROM support_tickets WHERE id = ? LIMIT 1")
            .bind(ticketId)
            .first<Pick<TicketRow, "id" | "user_id" | "subject" | "status">>()
        if (!ticket) return errorResponse("Ticket not found.", 404)

        const finalStatus = rawStatus || (replyMessage && ticket.status === "open" ? "in_progress" : ticket.status)
        const now = new Date().toISOString()

        const statements: D1PreparedStatement[] = [
            env.DB
                .prepare("UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?")
                .bind(finalStatus, now, ticket.id),
        ]

        if (replyMessage) {
            statements.push(
                env.DB
                    .prepare(
                        `INSERT INTO ticket_messages (id, ticket_id, sender_role, sender_name, message, created_at)
                         VALUES (?, ?, 'admin', ?, ?, ?)`
                    )
                    .bind(generateId("tmsg"), ticket.id, "Vcartone Support", replyMessage, now)
            )
        }

        await env.DB.batch(statements)

        const tasks: Promise<unknown>[] = [
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: replyMessage ? "reply_ticket" : "update_ticket_status",
                targetType: "ticket",
                targetId: ticket.id,
                details: { status: finalStatus, hasReply: Boolean(replyMessage) },
                ipAddress: getClientIp(request),
            }),
        ]

        if (replyMessage) {
            const customer = await env.DB
                .prepare("SELECT name, email FROM users WHERE id = ? LIMIT 1")
                .bind(ticket.user_id)
                .first<Pick<UserRow, "name" | "email">>()

            if (customer) {
                const origin = getAppOrigin(env, request.url)
                const safeReply = escapeHtml(replyMessage).replace(/\n/g, "<br/>")
                tasks.push(
                    sendEmail(env, {
                        to: customer.email,
                        subject: `Re: ${ticket.subject} (${ticket.id})`,
                        html: renderBrandedEmail({
                            appOrigin: origin,
                            preheader: `Support reply on ticket ${ticket.id}`,
                            badge: "Support Reply",
                            title: "New reply from Vcartone Support",
                            bodyHtml: `
                                <p style="margin:0 0 12px 0;color:#475569;font-size:14.5px;">Hi ${escapeHtml(customer.name)}, our team replied to your support ticket:</p>
                                ${renderSummaryTable([
                                    { label: "Ticket ID", value: ticket.id, monospace: true },
                                    { label: "Subject", value: ticket.subject },
                                    { label: "Status", value: finalStatus.replace("_", " ") },
                                ])}
                                <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px 16px;color:#0F172A;font-size:14px;line-height:1.6;">
                                    ${safeReply}
                                </div>
                                ${renderPrimaryButton("View & Reply in Dashboard", `${origin}/account?tab=tickets`)}
                            `,
                        }),
                        text: `Hi ${customer.name},\n\nVcartone Support replied to ticket ${ticket.id} (${ticket.subject}):\n\n${replyMessage}\n\nView and reply at ${origin}/account?tab=tickets`,
                    })
                )
            }
        }

        context.waitUntil(Promise.all(tasks))

        return jsonResponse({ ok: true, ticketId: ticket.id, status: finalStatus })
    } catch {
        return errorResponse("Unable to update ticket right now.", 500)
    }
}
