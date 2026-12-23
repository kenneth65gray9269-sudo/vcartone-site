import { getAuthenticatedUser, getCurrentSessionHash } from "../_lib/auth"
import { errorResponse, jsonResponse } from "../_lib/http"
import type { AppContext } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view active sessions.", 401, "unauthorized")

        const currentHash = await getCurrentSessionHash(request)
        const nowIso = new Date().toISOString()
        const { results } = await env.DB
            .prepare(
                "SELECT id, token_hash, user_agent, expires_at, created_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC"
            )
            .bind(user.id, nowIso)
            .all<{ id: string; token_hash: string; user_agent?: string | null; expires_at: string; created_at: string }>()

        return jsonResponse({
            ok: true,
            sessions: (results || []).map((s) => ({
                id: s.id,
                isCurrent: Boolean(currentHash && s.token_hash === currentHash),
                userAgent: s.user_agent || null,
                createdAt: s.created_at,
                expiresAt: s.expires_at,
            })),
        })
    } catch {
        return errorResponse("Unable to load sessions right now.", 500)
    }
}

export const onRequestDelete = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to manage sessions.", 401, "unauthorized")

        const currentHash = await getCurrentSessionHash(request)
        if (!currentHash) return errorResponse("Unable to identify current session.", 400)

        await env.DB
            .prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
            .bind(user.id, currentHash)
            .run()

        return jsonResponse({ ok: true, message: "Signed out of all other devices." })
    } catch {
        return errorResponse("Unable to revoke other sessions right now.", 500)
    }
}
