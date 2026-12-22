import { getAuthenticatedUser, toPublicOrder, toPublicUser } from "../_lib/auth"
import { errorResponse, jsonResponse } from "../_lib/http"
import type { AppContext, OrderRow } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) {
            return jsonResponse({ authenticated: false, user: null, orders: [] }, 200)
        }

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, plan, network, amount_usd, wallet_address, tx_hash, status, notes, created_at, updated_at
                 FROM orders
                 WHERE user_id = ?
                 ORDER BY created_at DESC`
            )
            .bind(user.id)
            .all<OrderRow>()

        return jsonResponse({
            authenticated: true,
            user: toPublicUser(user),
            orders: (results || []).map(toPublicOrder),
        })
    } catch {
        return errorResponse("Unable to load account session.", 500)
    }
}
