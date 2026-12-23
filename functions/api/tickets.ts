import { getAuthenticatedUser } from "./_lib/auth"
import { generateId } from "./_lib/crypto"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, TicketMessageRow, TicketRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view support tickets.", 401, "unauthorized")

        const { results: ticketRows } = await env.DB
            .prepare(
                `SELECT id, user_id, subject, category, order_id, message, status, created_at, updated_at
                 FROM support_tickets WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100`
            )
            .bind(user.id)
            .all<TicketRow>()

        const tickets = ticketRows || []
        const messagesByTicket = new Map<string, Array<{ id: string; senderRole: "user" | "admin"; senderName: string; message: string; createdAt: string }>>()

        if (tickets.length > 0) {
            const { results: msgRows } = await env.DB
                .prepare(
                    `SELECT tm.id, tm.ticket_id, tm.sender_role, tm.sender_name, tm.message, tm.created_at
                     FROM ticket_messages tm
                     INNER JOIN support_tickets st ON st.id = tm.ticket_id
                     WHERE st.user_id = ?
                     ORDER BY tm.created_at ASC`
                )
                .bind(user.id)
                .all<TicketMessageRow>()

            for (const m of msgRows || []) {
                const list = messagesByTicket.get(m.ticket_id) || []
                list.push({
                    id: m.id,
                    senderRole: m.sender_role,
                    senderName: m.sender_name,
                    message: m.message,
                    createdAt: m.created_at,
                })
                messagesByTicket.set(m.ticket_id, list)
            }
        }

        return jsonResponse({
            ok: true,
            tickets: tickets.map((t) => ({
                id: t.id,
                subject: t.subject,
                category: t.category,
                orderId: t.order_id,
                message: t.message,
                status: t.status,
                createdAt: t.created_at,
                updatedAt: t.updated_at,
                replies: messagesByTicket.get(t.id) || [],
            })),
        })
    } catch {
        return errorResponse("Unable to load tickets right now.", 500)
    }
}

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to use support tickets.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `ticket:${user.id}:${ip}`, 15, 3600)
        if (!rl.allowed) return errorResponse("Too many ticket messages submitted. Please try again later.", 429, "rate_limited")

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const replyToTicketId = cleanText(body.ticketId ?? body.ticket_id, 64)
        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)

        if (replyToTicketId) {
            const replyMessage = cleanText(body.message, 3000)
            if (replyMessage.length < 2) return errorResponse("Please enter a reply message.", 400)

            const existing = await env.DB
                .prepare("SELECT id, user_id, subject, status FROM support_tickets WHERE id = ? AND user_id = ? LIMIT 1")
                .bind(replyToTicketId, user.id)
                .first<Pick<TicketRow, "id" | "user_id" | "subject" | "status">>()

            if (!existing) return errorResponse("Ticket not found.", 404, "ticket_not_found")
            if (existing.status === "closed") {
                return errorResponse("This ticket is closed. Please open a new ticket if you need further assistance.", 400, "ticket_closed")
            }

            const msgId = generateId("tmsg")
            const now = new Date().toISOString()
            const nextStatus = existing.status === "resolved" ? "open" : existing.status

            await env.DB.batch([
                env.DB
                    .prepare(
                        `INSERT INTO ticket_messages (id, ticket_id, sender_role, sender_name, message, created_at)
                         VALUES (?, ?, 'user', ?, ?, ?)`
                    )
                    .bind(msgId, existing.id, user.name, replyMessage, now),
                env.DB
                    .prepare("UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?")
                    .bind(nextStatus, now, existing.id),
            ])

            const safeMessage = escapeHtml(replyMessage).replace(/\n/g, "<br/>")
            context.waitUntil(
                sendEmail(env, {
                    to: notifyTo,
                    replyTo: user.email,
                    subject: `[Vcartone Ticket Reply] ${existing.id} — ${existing.subject}`,
                    html: renderBrandedEmail({
                        appOrigin: origin,
                        preheader: `New reply on ticket ${existing.id}`,
                        badge: "Ticket Reply",
                        title: "Customer replied to ticket",
                        bodyHtml: `
                            ${renderSummaryTable([
                                { label: "Ticket ID", value: existing.id, monospace: true },
                                { label: "Customer", value: `${user.name} (${user.email})` },
                                { label: "Subject", value: existing.subject },
                            ])}
                            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px 16px;color:#0F172A;font-size:14px;line-height:1.6;">
                                ${safeMessage}
                            </div>
                        `,
                    }),
                    text: `Customer reply on ticket ${existing.id} (${existing.subject}):\n\n${replyMessage}`,
                })
            )

            return jsonResponse(
                {
                    ok: true,
                    reply: {
                        id: msgId,
                        senderRole: "user",
                        senderName: user.name,
                        message: replyMessage,
                        createdAt: now,
                    },
                    status: nextStatus,
                },
                201
            )
        }

        const subject = cleanText(body.subject, 120)
        const category = cleanText(body.category, 60) || "general"
        const orderId = cleanText(body.orderId, 80) || null
        const message = cleanText(body.message, 3000)

        if (subject.length < 3) return errorResponse("Please enter a subject for your ticket.", 400)
        if (message.length < 10) return errorResponse("Please describe your issue (at least 10 characters).", 400)

        const id = generateId("tkt")
        const now = new Date().toISOString()

        await env.DB
            .prepare(
                `INSERT INTO support_tickets (id, user_id, subject, category, order_id, message, status, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)`
            )
            .bind(id, user.id, subject, category, orderId, message, now, now)
            .run()

        const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>")
        context.waitUntil(
            sendEmail(env, {
                to: notifyTo,
                replyTo: user.email,
                subject: `[Vcartone Ticket] ${id} — ${subject}`,
                html: renderBrandedEmail({
                    appOrigin: origin,
                    preheader: `New support ticket ${id}: ${subject}`,
                    badge: "Support Ticket",
                    title: "New support ticket",
                    bodyHtml: `
                        ${renderSummaryTable([
                            { label: "Ticket ID", value: id, monospace: true },
                            { label: "Customer", value: `${user.name} (${user.email})` },
                            { label: "Category", value: category },
                            { label: "Order ID", value: orderId || "—", monospace: Boolean(orderId) },
                            { label: "Subject", value: subject },
                        ])}
                        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px 16px;color:#0F172A;font-size:14px;line-height:1.6;">
                            ${safeMessage}
                        </div>
                    `,
                }),
                text: `New Support Ticket ${id}\nCustomer: ${user.name} (${user.email})\nCategory: ${category}\nOrder: ${orderId || "-"}\nSubject: ${subject}\n\n${message}`,
            })
        )

        return jsonResponse(
            {
                ok: true,
                ticket: {
                    id,
                    subject,
                    category,
                    orderId,
                    message,
                    status: "open",
                    createdAt: now,
                    updatedAt: now,
                    replies: [],
                },
            },
            201
        )
    } catch {
        return errorResponse("Unable to create ticket right now.", 500)
    }
}
