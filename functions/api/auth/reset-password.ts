import { USER_SELECT_COLS, buildClearSessionCookie } from "../_lib/auth"
import { hashPassword, sha256Hex, timingSafeEqualHex } from "../_lib/crypto"
import { sendSecurityAlertEmail } from "../_lib/email"
import { errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, UserRow } from "../_lib/types"

const MAX_ATTEMPTS = 5

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `reset:${ip}`, 15, 600)
        if (!rl.allowed) {
            return errorResponse("Too many reset attempts. Please try again later.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = normalizeEmail(body.email)
        const code = typeof body.code === "string" ? body.code.trim() : ""
        const newPassword = typeof body.newPassword === "string" ? body.newPassword : ""

        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)
        if (!/^\d{6}$/.test(code)) return errorResponse("Please enter the 6-digit reset code.", 400)
        if (newPassword.length < 8) return errorResponse("New password must be at least 8 characters.", 400)
        if (newPassword.length > 128) return errorResponse("New password is too long.", 400)

        const user = await env.DB
            .prepare(`SELECT ${USER_SELECT_COLS} FROM users WHERE email = ? LIMIT 1`)
            .bind(email)
            .first<UserRow>()

        if (!user || user.status !== "active") return errorResponse("Invalid email or reset code.", 400)

        const verification = await env.DB
            .prepare(
                `SELECT id, code_hash, attempts, expires_at
                 FROM email_verifications
                 WHERE user_id = ? AND purpose = 'reset_password' AND used_at IS NULL
                 ORDER BY created_at DESC LIMIT 1`
            )
            .bind(user.id)
            .first<{ id: string; code_hash: string; attempts: number; expires_at: string }>()

        if (!verification) return errorResponse("Invalid or expired reset code. Please request a new code.", 400)
        if (verification.attempts >= MAX_ATTEMPTS) {
            return errorResponse("Maximum attempts exceeded. Please request a new reset code.", 429, "max_attempts")
        }
        if (new Date(verification.expires_at).getTime() < Date.now()) {
            return errorResponse("Reset code has expired. Please request a new code.", 400, "code_expired")
        }

        const expectedHash = await sha256Hex(`reset_password:${email}:${code}`)
        if (!timingSafeEqualHex(expectedHash, verification.code_hash)) {
            await env.DB
                .prepare("UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?")
                .bind(verification.id)
                .run()
            return errorResponse("Incorrect reset code.", 400, "invalid_code")
        }

        const { hash, salt } = await hashPassword(newPassword)
        const nowIso = new Date().toISOString()

        await env.DB.batch([
            env.DB.prepare("UPDATE email_verifications SET used_at = ? WHERE id = ?").bind(nowIso, verification.id),
            env.DB
                .prepare("UPDATE users SET password_hash = ?, password_salt = ?, email_verified = 1, updated_at = ? WHERE id = ?")
                .bind(hash, salt, nowIso, user.id),
            env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
        ])

        if (user.email_security_opt_in !== 0) {
            context.waitUntil(
                sendSecurityAlertEmail(
                    env,
                    user.email,
                    user.name,
                    "Your Vcartone password was reset",
                    "Your password was reset using a 6-digit email verification code and all existing sessions were signed out."
                )
            )
        }

        return jsonResponse(
            { ok: true, message: "Password updated successfully. Please sign in with your new password." },
            200,
            { "Set-Cookie": buildClearSessionCookie(request.url) }
        )
    } catch {
        return errorResponse("Unable to reset password right now.", 500)
    }
}
