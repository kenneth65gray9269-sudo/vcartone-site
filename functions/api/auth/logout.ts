import { buildClearSessionCookie, deleteSessionFromRequest } from "../_lib/auth"
import { errorResponse, jsonResponse } from "../_lib/http"
import type { AppContext } from "../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        await deleteSessionFromRequest(env.DB, request)
        return jsonResponse(
            { ok: true },
            200,
            { "Set-Cookie": buildClearSessionCookie(request.url) }
        )
    } catch {
        return errorResponse("Unable to sign out right now.", 500)
    }
}
