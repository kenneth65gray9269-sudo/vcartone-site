import { ORDER_SELECT_COLS, getAuthenticatedUser, toPublicOrder, toPublicUser } from "../_lib/auth"
import { errorResponse, getBasisTheoryPublicKey, jsonResponse } from "../_lib/http"
import type { AppContext, OrderRow } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        const btPublicKey = getBasisTheoryPublicKey(env)
        if (!user) {
            return jsonResponse({ authenticated: false, user: null, orders: [], btPublicKey }, 200)
        }

        const { results } = await env.DB
            .prepare(
                `SELECT ${ORDER_SELECT_COLS}
                 FROM orders
                 WHERE user_id = ?
                 ORDER BY created_at DESC
                 LIMIT 50`
            )
            .bind(user.id)
            .all<OrderRow>()

        return jsonResponse({
            authenticated: true,
            user: toPublicUser(user),
            orders: (results || []).map(toPublicOrder),
            btPublicKey,
        })
    } catch {
        return errorResponse("Unable to load account session.", 500)
    }
}
