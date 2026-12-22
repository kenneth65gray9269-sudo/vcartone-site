import { generateId } from "./_lib/crypto"
import { sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "./_lib/http"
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
        const safeName = name.replace(/[<>]/g, "")
        const safeTopic = topic.replace(/[<>]/g, "")
        const safeMessage = message.replace(/[<>]/g, "").replace(/\n/g, "<br/>")

        const emailResult = await sendEmail(env, {
            to: notifyTo,
            replyTo: email,
            subject: `[Vcartone Contact] ${topic} — ${name}`,
            html: `<div style="font-family:Inter,Arial,sans-serif;line-height:1.6;">
                <h3>New contact message</h3>
                <p><strong>ID:</strong> ${id}<br/>
                <strong>Name:</strong> ${safeName}<br/>
                <strong>Email:</strong> ${email}<br/>
                <strong>Topic:</strong> ${safeTopic}</p>
                <p>${safeMessage}</p>
            </div>`,
            text: `New contact message (${id})\nName: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`,
        })

        return jsonResponse(
            {
                ok: true,
                id,
                emailForwarded: emailResult.sent,
                message: "Your message has been received. Our team will reply to you at " + email + ".",
            },
            201
        )
    } catch {
        return errorResponse("Unable to submit your message right now.", 500)
    }
}
