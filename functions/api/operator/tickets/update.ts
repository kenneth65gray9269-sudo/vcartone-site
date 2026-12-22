import { requireAdmin } from "../../_lib/auth"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext } from "../../_lib/types"

const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved", "closed"])

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const ticketId = cleanText(body.ticket_id, 64)
        const status = cleanText(body.status, 32)
        if (!ticketId) return errorResponse("Missing ticket_id.", 400)
        if (!ALLOWED_STATUSES.has(status)) return errorResponse("Invalid ticket status.", 400)

        const now = new Date().toISOString()
        await env.DB
            .prepare("UPDATE support_tickets SET status = ?, updated_at = ? WHERE id = ?")
            .bind(status, now, ticketId)
            .run()

        return jsonResponse({ ok: true, ticketId, status })
    } catch {
        return errorResponse("Unable to update ticket status right now.", 500)
    }
}
