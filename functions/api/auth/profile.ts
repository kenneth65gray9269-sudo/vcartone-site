import { getAuthenticatedUser, toPublicUser } from "../_lib/auth"
import { cleanText, errorResponse, jsonResponse, readJson } from "../_lib/http"
import type { AppContext, UserRow } from "../_lib/types"

export const onRequestPatch = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to update your profile.", 401, "unauthorized")

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const name = body.name !== undefined ? cleanText(body.name, 100) : user.name
        if (name.length < 2) return errorResponse("Display name must be at least 2 characters.", 400)

        const emailOrders = body.emailOrdersOptIn !== undefined ? (body.emailOrdersOptIn ? 1 : 0) : user.email_orders_opt_in
        const emailSecurity = body.emailSecurityOptIn !== undefined ? (body.emailSecurityOptIn ? 1 : 0) : user.email_security_opt_in
        const emailMarketing = body.emailMarketingOptIn !== undefined ? (body.emailMarketingOptIn ? 1 : 0) : user.email_marketing_opt_in
        const nowIso = new Date().toISOString()

        await env.DB
            .prepare(
                `UPDATE users
                 SET name = ?, email_orders_opt_in = ?, email_security_opt_in = ?, email_marketing_opt_in = ?, updated_at = ?
                 WHERE id = ?`
            )
            .bind(name, emailOrders, emailSecurity, emailMarketing, nowIso, user.id)
            .run()

        const updated: UserRow = {
            ...user,
            name,
            email_orders_opt_in: emailOrders,
            email_security_opt_in: emailSecurity,
            email_marketing_opt_in: emailMarketing,
            updated_at: nowIso,
        }

        return jsonResponse({ ok: true, user: toPublicUser(updated), message: "Profile preferences saved." })
    } catch {
        return errorResponse("Unable to update profile right now.", 500)
    }
}
