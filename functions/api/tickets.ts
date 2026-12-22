import { getAuthenticatedUser } from "./_lib/auth"
import { generateId } from "./_lib/crypto"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, TicketRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view support tickets.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, subject, category, order_id, message, status, created_at, updated_at
                 FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`
            )
            .bind(user.id)
            .all<TicketRow>()

        return jsonResponse({
            ok: true,
            tickets: (results || []).map((t) => ({
                id: t.id,
                subject: t.subject,
                category: t.category,
                orderId: t.order_id,
                message: t.message,
                status: t.status,
                createdAt: t.created_at,
                updatedAt: t.updated_at,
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
        if (!user) return errorResponse("Please sign in to open a support ticket.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `ticket:${user.id}:${ip}`, 10, 3600)
        if (!rl.allowed) return errorResponse("Too many tickets submitted. Please try again later.", 429, "rate_limited")

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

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

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>")

        await sendEmail(env, {
            to: notifyTo,
            replyTo: user.email,
            subject: `[Vcartone Ticket] ${id} — ${subject}`,
            html: renderBrandedEmail({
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
            text: `New Support Ticket ${id}\nCustomer: ${user.name} (${user.email})\nCategory: ${category}\nOrder: ${orderId || "-"}\nSubject: ${subject}\n\n${message}\n\n© 2020–2026 Vcartone · vcartone.com · info@vcartone.com · support@vcartone.com`,
        })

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
                },
            },
            201
        )
    } catch {
        return errorResponse("Unable to create ticket right now.", 500)
    }
}
