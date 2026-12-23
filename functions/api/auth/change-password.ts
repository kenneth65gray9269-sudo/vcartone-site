import { getAuthenticatedUser, getCurrentSessionHash } from "../_lib/auth"
import { hashPassword, verifyPassword } from "../_lib/crypto"
import { sendSecurityAlertEmail } from "../_lib/email"
import { errorResponse, jsonResponse, readJson } from "../_lib/http"
import type { AppContext } from "../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to change your password.", 401, "unauthorized")

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : ""
        const newPassword = typeof body.newPassword === "string" ? body.newPassword : ""

        if (!currentPassword) return errorResponse("Please enter your current password.", 400)
        if (newPassword.length < 8) return errorResponse("New password must be at least 8 characters.", 400)
        if (newPassword.length > 128) return errorResponse("New password is too long.", 400)

        const ok = await verifyPassword(currentPassword, user.password_hash, user.password_salt)
        if (!ok) return errorResponse("Current password is incorrect.", 401, "invalid_password")

        const { hash, salt } = await hashPassword(newPassword)
        const nowIso = new Date().toISOString()
        const currentHash = await getCurrentSessionHash(request)

        if (currentHash) {
            await env.DB.batch([
                env.DB
                    .prepare("UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?")
                    .bind(hash, salt, nowIso, user.id),
                env.DB
                    .prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
                    .bind(user.id, currentHash),
            ])
        } else {
            await env.DB
                .prepare("UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?")
                .bind(hash, salt, nowIso, user.id)
                .run()
        }

        if (user.email_security_opt_in !== 0) {
            context.waitUntil(
                sendSecurityAlertEmail(
                    env,
                    user.email,
                    user.name,
                    "Your Vcartone password was changed",
                    "Your account password was just updated from your Settings page and all other active sessions were signed out."
                )
            )
        }

        return jsonResponse({ ok: true, message: "Password changed. Other devices have been signed out." })
    } catch {
        return errorResponse("Unable to change password right now.", 500)
    }
}
