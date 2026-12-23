import { createVerificationCode } from "../_lib/auth"
import { generateId, generateSixDigitCode, hashPassword } from "../_lib/crypto"
import { cleanupExpiredRows } from "../_lib/db"
import { sendVerificationCodeEmail } from "../_lib/email"
import { cleanText, errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext } from "../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        context.waitUntil(cleanupExpiredRows(env.DB))
        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `register:${ip}`, 10, 600)
        if (!rl.allowed) {
            return errorResponse("Too many registration attempts. Please try again later.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const name = cleanText(body.name, 100)
        const email = normalizeEmail(body.email)
        const password = typeof body.password === "string" ? body.password : ""

        if (name.length < 2) return errorResponse("Please enter your full name (at least 2 characters).", 400)
        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)
        if (password.length < 8) return errorResponse("Password must be at least 8 characters.", 400)
        if (password.length > 128) return errorResponse("Password is too long.", 400)

        const existing = await env.DB
            .prepare("SELECT id, email_verified, status FROM users WHERE email = ? LIMIT 1")
            .bind(email)
            .first<{ id: string; email_verified: number; status: string }>()

        if (existing && existing.status !== "active") {
            return errorResponse("Unable to register with this email address.", 403, "account_suspended")
        }

        if (existing && existing.email_verified === 1) {
            return errorResponse("An account with this email already exists. Please sign in instead.", 409, "email_exists")
        }

        const { hash, salt } = await hashPassword(password)
        const now = new Date().toISOString()
        let userId: string

        if (existing && existing.email_verified === 0) {
            // Recover stuck unverified signup: update name & password and issue a fresh verification code
            userId = existing.id
            await env.DB
                .prepare("UPDATE users SET name = ?, password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?")
                .bind(name, hash, salt, now, userId)
                .run()
        } else {
            userId = generateId("usr")
            await env.DB
                .prepare(
                    `INSERT INTO users (id, name, email, password_hash, password_salt, email_verified, status, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, 0, 'active', ?, ?)`
                )
                .bind(userId, name, email, hash, salt, now, now)
                .run()
        }

        const code = generateSixDigitCode()
        await createVerificationCode(env.DB, userId, email, code, "verify_email")
        const emailResult = await sendVerificationCodeEmail(env, email, name, code, "verify_email")

        return jsonResponse(
            {
                ok: true,
                requiresVerification: true,
                email,
                emailSent: emailResult.sent,
                ...(emailResult.sent
                    ? { message: "Account created. Enter the 6-digit verification code sent to your email." }
                    : {
                          code: emailResult.reason || "email_not_configured",
                          message:
                              emailResult.reason === "email_not_configured"
                                  ? "Account created, but email delivery is not configured yet (missing RESEND_API_KEY)."
                                  : "Account created, but the verification email could not be sent. Please try resending the code.",
                      }),
            },
            201
        )
    } catch {
        return errorResponse("Unable to create account right now.", 500)
    }
}
