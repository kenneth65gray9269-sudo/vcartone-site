import { cleanupExpiredRows } from "../_lib/db"
import { USER_SELECT_COLS, createVerificationCode } from "../_lib/auth"
import { generateSixDigitCode } from "../_lib/crypto"
import { sendVerificationCodeEmail } from "../_lib/email"
import { errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, UserRow } from "../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        await cleanupExpiredRows(env.DB)
        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = normalizeEmail(body.email)
        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)

        const ip = getClientIp(request)
        const rlIp = await checkRateLimit(env.DB, `forgot:ip:${ip}`, 10, 600)
        const rlEmail = await checkRateLimit(env.DB, `forgot:email:${email}`, 3, 600)
        if (!rlIp.allowed || !rlEmail.allowed) {
            return errorResponse("Too many reset requests. Please try again later.", 429, "rate_limited")
        }

        const user = await env.DB
            .prepare(
                `SELECT ${USER_SELECT_COLS} FROM users WHERE email = ? LIMIT 1`
            )
            .bind(email)
            .first<UserRow>()

        if (!user || user.status !== "active") {
            return jsonResponse({
                ok: true,
                emailSent: true,
                message: "If an account exists for that email, we sent a 6-digit password reset code.",
            })
        }

        const code = generateSixDigitCode()
        await createVerificationCode(env.DB, user.id, user.email, code, "reset_password")
        const emailResult = await sendVerificationCodeEmail(env, user.email, user.name, code, "reset_password")

        if (!emailResult.sent) {
            return errorResponse(
                emailResult.reason === "email_not_configured"
                    ? "Email delivery is not configured yet (missing RESEND_API_KEY)."
                    : "Unable to send password reset email right now.",
                503,
                emailResult.reason || "provider_error"
            )
        }

        return jsonResponse({
            ok: true,
            emailSent: true,
            message: "If an account exists for that email, we sent a 6-digit password reset code.",
        })
    } catch {
        return errorResponse("Unable to process password reset request.", 500)
    }
}
