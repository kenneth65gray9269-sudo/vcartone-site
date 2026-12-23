import { generateId } from "./_lib/crypto"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext } from "./_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `contact:${ip}`, 8, 600)
        if (!rl.allowed) {
            return errorResponse("Too many messages sent. Please try again in a few minutes.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const name = cleanText(body.name, 100)
        const email = normalizeEmail(body.email)
        const topic = cleanText(body.topic, 80) || "General question"
        const message = cleanText(body.message, 4000)

        if (name.length < 2) return errorResponse("Please enter your name.", 400)
        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)
        if (message.length < 5) return errorResponse("Please enter a brief message.", 400)

        const id = generateId("msg")
        const now = new Date().toISOString()

        await env.DB
            .prepare(
                "INSERT INTO contact_messages (id, name, email, topic, message, created_at) VALUES (?, ?, ?, ?, ?, ?)"
            )
            .bind(id, name, email, topic, message, now)
            .run()

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)
        const safeMessage = escapeHtml(message).replace(/\n/g, "<br/>")

        context.waitUntil(
            sendEmail(env, {
                to: notifyTo,
                replyTo: email,
                subject: `[Vcartone Contact] ${topic} — ${name}`,
                html: renderBrandedEmail({
                    appOrigin: origin,
                    preheader: `New contact message from ${name}`,
                    badge: "Contact Form",
                    title: "New contact message",
                    bodyHtml: `
                        ${renderSummaryTable([
                            { label: "Message ID", value: id, monospace: true },
                            { label: "Name", value: name },
                            { label: "Email", value: email },
                            { label: "Topic", value: topic },
                        ])}
                        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:14px 16px;color:#0F172A;font-size:14px;line-height:1.6;">
                            ${safeMessage}
                        </div>
                    `,
                }),
                text: `New contact message (${id})\nName: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`,
            })
        )

        return jsonResponse(
            {
                ok: true,
                id,
                message: "Your message has been received. Our team will reply to you at " + email + ".",
            },
            201
        )
    } catch {
        return errorResponse("Unable to submit your message right now.", 500)
    }
}
