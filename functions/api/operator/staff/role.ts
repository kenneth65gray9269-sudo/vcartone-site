import { requireAdmin } from "../../_lib/auth"
import { writeAuditLog } from "../../_lib/db"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "../../_lib/http"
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

        if (!email && !userId) return errorResponse("Provide an email address or user_id.", 400)

        const userRow = email
            ? await env.DB
                  .prepare("SELECT id, name, email, role, status, kyc_tier, kyc_status FROM users WHERE LOWER(email) = ? LIMIT 1")
                  .bind(email)
                  .first<{ id: string; name: string; email: string; role: string; status: string; kyc_tier: number; kyc_status: string }>()
            : await env.DB
                  .prepare("SELECT id, name, email, role, status, kyc_tier, kyc_status FROM users WHERE id = ? LIMIT 1")
                  .bind(userId)
                  .first<{ id: string; name: string; email: string; role: string; status: string; kyc_tier: number; kyc_status: string }>()

        if (!userRow) {
            return errorResponse(
                "No registered account found with that email or ID.",
                404,
                "user_not_found"
            )
        }

        const nextRole =
            body.role === "admin" ? "admin" : body.role === "user" ? "user" : userRow.role
        const nextStatus =
            body.status === "suspended" ? "suspended" : body.status === "active" ? "active" : userRow.status
        const hasTier = body.kyc_tier !== undefined || body.kycTier !== undefined
        const rawTier = Number(body.kyc_tier ?? body.kycTier)
        const nextTier = hasTier && [0, 1, 2].includes(rawTier) ? rawTier : userRow.kyc_tier
        const nextKycStatus = hasTier ? (nextTier >= 1 ? "verified" : "unverified") : userRow.kyc_status

        if (userRow.id === auth.user.id) {
            if (nextRole !== "admin") {
                return errorResponse("You cannot remove your own staff access.", 400, "cannot_self_revoke")
            }
            if (nextStatus === "suspended") {
                return errorResponse("You cannot suspend your own account.", 400, "cannot_self_suspend")
            }
        }

        const now = new Date().toISOString()
        const statements: D1PreparedStatement[] = [
            env.DB
                .prepare("UPDATE users SET role = ?, status = ?, kyc_tier = ?, kyc_status = ?, updated_at = ? WHERE id = ?")
                .bind(nextRole, nextStatus, nextTier, nextKycStatus, now, userRow.id),
        ]

        // Immediately revoke active sessions if account is suspended
        if (nextStatus === "suspended") {
            statements.push(env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userRow.id))
        }

        await env.DB.batch(statements)

        context.waitUntil(
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "update_user_access_or_tier",
                targetType: "user",
                targetId: userRow.id,
                details: { email: userRow.email, role: nextRole, status: nextStatus, kycTier: nextTier },
                ipAddress: getClientIp(request),
            })
        )

        return jsonResponse({
            ok: true,
            user: {
                id: userRow.id,
                name: userRow.name,
                email: userRow.email,
                role: nextRole,
                status: nextStatus,
                kyc_tier: nextTier,
                kyc_status: nextKycStatus,
            },
        })
    } catch {
        return errorResponse("Unable to update user right now.", 500)
    }
}
