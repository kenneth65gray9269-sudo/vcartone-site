import { USER_SELECT_COLS, buildSessionCookie, createSession, toPublicUser } from "../_lib/auth"
import { verifyPassword } from "../_lib/crypto"
import { cleanupExpiredRows } from "../_lib/db"
import { errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, UserRow } from "../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        context.waitUntil(cleanupExpiredRows(env.DB))
        const ip = getClientIp(request)
        const rlIp = await checkRateLimit(env.DB, `login:ip:${ip}`, 20, 600)
        if (!rlIp.allowed) {
            return errorResponse("Too many sign-in attempts. Please try again in a few minutes.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = normalizeEmail(body.email)
        const password = typeof body.password === "string" ? body.password : ""

        if (!isValidEmail(email) || !password) {
            return errorResponse("Please enter your email and password.", 400)
        }

        const rlEmail = await checkRateLimit(env.DB, `login:email:${email}`, 10, 600)
        if (!rlEmail.allowed) {
            return errorResponse("Too many sign-in attempts for this account. Please wait a few minutes.", 429, "rate_limited")
        }

        const user = await env.DB
            .prepare(`SELECT ${USER_SELECT_COLS} FROM users WHERE email = ? LIMIT 1`)
            .bind(email)
            .first<UserRow>()

        if (!user) {
            return errorResponse("Invalid email or password.", 401, "invalid_credentials")
        }

        const ok = await verifyPassword(password, user.password_hash, user.password_salt)
        if (!ok) {
            return errorResponse("Invalid email or password.", 401, "invalid_credentials")
        }

        if (user.status !== "active") {
            return errorResponse("This account has been suspended. Please contact info@vcartone.com.", 403, "account_suspended")
        }

        if (user.email_verified !== 1) {
            return errorResponse(
                "Please verify your email address with the 6-digit code before signing in.",
                403,
                "email_not_verified"
            )
        }

        const session = await createSession(env.DB, user.id, request)
        return jsonResponse(
            { ok: true, user: toPublicUser(user) },
            200,
            { "Set-Cookie": buildSessionCookie(session.token, request.url) }
        )
    } catch {
        return errorResponse("Unable to sign in right now.", 500)
    }
}
