import { requireAdmin } from "../../_lib/auth"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext } from "../../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const email = cleanText(body.email, 160).toLowerCase()
        const userId = cleanText(body.user_id ?? body.userId, 64)
        const targetRole = body.role === "admin" ? "admin" : body.role === "user" ? "user" : null

        if (!targetRole) return errorResponse("role must be 'admin' or 'user'.", 400)
        if (!email && !userId) return errorResponse("Provide an email address or user_id.", 400)

        const userRow = email
            ? await env.DB
                  .prepare("SELECT id, name, email, role FROM users WHERE LOWER(email) = ? LIMIT 1")
                  .bind(email)
                  .first<{ id: string; name: string; email: string; role: string }>()
            : await env.DB
                  .prepare("SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1")
                  .bind(userId)
                  .first<{ id: string; name: string; email: string; role: string }>()

        if (!userRow) {
            return errorResponse(
                "No registered account found with that email. Ask your employee to sign up on vcartone.com first.",
                404,
                "user_not_found"
            )
        }

        // Prevent an admin from accidentally revoking their own staff access
        if (userRow.id === auth.user.id && targetRole !== "admin") {
            return errorResponse("You cannot remove your own staff access.", 400, "cannot_self_revoke")
        }

        const now = new Date().toISOString()
        await env.DB
            .prepare("UPDATE users SET role = ?, updated_at = ? WHERE id = ?")
            .bind(targetRole, now, userRow.id)
            .run()

        return jsonResponse({
            ok: true,
            user: {
                id: userRow.id,
                name: userRow.name,
                email: userRow.email,
                role: targetRole,
            },
        })
    } catch {
        return errorResponse("Unable to update staff access right now.", 500)
    }
}
