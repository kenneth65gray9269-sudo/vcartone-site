import { createVerificationCode } from "../_lib/auth"
import { generateSixDigitCode } from "../_lib/crypto"
import { sendVerificationCodeEmail } from "../_lib/email"
import { errorResponse, getClientIp, isValidEmail, jsonResponse, normalizeEmail, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, UserRow } from "../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = normalizeEmail(body.email)
        const purpose = body.purpose === "reset_password" ? "reset_password" : "verify_email"
        if (!isValidEmail(email)) return errorResponse("Please enter a valid email address.", 400)

        const ip = getClientIp(request)
        const rlIp = await checkRateLimit(env.DB, `resend:ip:${ip}`, 10, 600)
        const rlEmail = await checkRateLimit(env.DB, `resend:email:${email}:${purpose}`, 3, 600)
        if (!rlIp.allowed || !rlEmail.allowed) {
            return errorResponse("Please wait a few minutes before requesting another code.", 429, "rate_limited")
        }

        const user = await env.DB
            .prepare(
                "SELECT id, name, email, password_hash, password_salt, email_verified, status, created_at, updated_at FROM users WHERE email = ? LIMIT 1"
            )
            .bind(email)
            .first<UserRow>()

        // Generic response to avoid account enumeration
        if (!user || user.status !== "active") {
            return jsonResponse({
                ok: true,
                emailSent: true,
                message: "If an eligible account exists for this email, a new 6-digit code has been sent.",
            })
        }

        if (purpose === "verify_email" && user.email_verified === 1) {
            return jsonResponse({
                ok: true,
                alreadyVerified: true,
                message: "This email address is already verified. You can sign in.",
            })
        }

        const code = generateSixDigitCode()
        await createVerificationCode(env.DB, user.id, user.email, code, purpose)
        const emailResult = await sendVerificationCodeEmail(env, user.email, user.name, code, purpose)

        if (!emailResult.sent) {
            return errorResponse(
                emailResult.reason === "email_not_configured"
                    ? "Email delivery is not configured yet (missing RESEND_API_KEY)."
                    : "Could not send verification email right now. Please try again later.",
                503,
                emailResult.reason || "provider_error"
            )
        }

        return jsonResponse({
            ok: true,
            emailSent: true,
            message: "A new 6-digit code has been sent to your email.",
        })
    } catch {
        return errorResponse("Unable to resend code right now.", 500)
    }
}
