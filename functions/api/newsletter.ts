import { generateId } from "./_lib/crypto"
import { errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext } from "./_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `newsletter:${ip}`, 10, 600)
        if (!rl.allowed) {
            return errorResponse("Too many requests. Please try again later.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = normalizeEmail(body.email)
        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)

        const now = new Date().toISOString()
        await env.DB
            .prepare(
                "INSERT INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING"
            )
            .bind(generateId("sub"), email, now)
            .run()

        return jsonResponse({ ok: true, subscribed: true, message: "Subscribed! Thanks for joining." }, 201)
    } catch {
        return errorResponse("Unable to subscribe right now.", 500)
    }
}
