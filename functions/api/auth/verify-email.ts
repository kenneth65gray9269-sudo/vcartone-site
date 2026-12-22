import { buildSessionCookie, createSession, toPublicUser } from "../_lib/auth"
import { sha256Hex, timingSafeEqualHex } from "../_lib/crypto"
import { errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, UserRow } from "../_lib/types"

const MAX_ATTEMPTS = 5

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `verify:${ip}`, 15, 600)
        if (!rl.allowed) {
            return errorResponse("Too many verification attempts. Please wait and try again.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = normalizeEmail(body.email)
        const code = typeof body.code === "string" ? body.code.trim() : ""

        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)
        if (!/^\d{6}$/.test(code)) return errorResponse("Please enter the 6-digit verification code.", 400)

        const user = await env.DB
            .prepare(
                "SELECT id, name, email, password_hash, password_salt, email_verified, status, created_at, updated_at FROM users WHERE email = ? LIMIT 1"
            )
            .bind(email)
            .first<UserRow>()

        if (!user) return errorResponse("Invalid email or verification code.", 400)
        if (user.status !== "active") return errorResponse("This account has been suspended.", 403, "account_suspended")

        const verification = await env.DB
            .prepare(
                `SELECT id, code_hash, attempts, expires_at
                 FROM email_verifications
                 WHERE user_id = ? AND purpose = 'verify_email' AND used_at IS NULL
                 ORDER BY created_at DESC LIMIT 1`
            )
            .bind(user.id)
            .first<{ id: string; code_hash: string; attempts: number; expires_at: string }>()

        if (!verification) return errorResponse("No active verification code found. Please request a new code.", 400)
        if (verification.attempts >= MAX_ATTEMPTS) {
            return errorResponse("Maximum attempts exceeded. Please request a new verification code.", 429, "max_attempts")
        }
        if (new Date(verification.expires_at).getTime() < Date.now()) {
            return errorResponse("Verification code has expired. Please request a new code.", 400, "code_expired")
        }

        const expectedHash = await sha256Hex(`verify_email:${email}:${code}`)
        if (!timingSafeEqualHex(expectedHash, verification.code_hash)) {
            await env.DB
                .prepare("UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?")
                .bind(verification.id)
                .run()
            return errorResponse("Incorrect verification code.", 400, "invalid_code")
        }

        const nowIso = new Date().toISOString()
        await env.DB.batch([
            env.DB.prepare("UPDATE email_verifications SET used_at = ? WHERE id = ?").bind(nowIso, verification.id),
            env.DB.prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?").bind(nowIso, user.id),
        ])

        const session = await createSession(env.DB, user.id)
        const updatedUser: UserRow = { ...user, email_verified: 1, updated_at: nowIso }

        return jsonResponse(
            { ok: true, user: toPublicUser(updatedUser) },
            200,
            { "Set-Cookie": buildSessionCookie(session.token, request.url) }
        )
    } catch {
        return errorResponse("Unable to verify email right now.", 500)
    }
}
