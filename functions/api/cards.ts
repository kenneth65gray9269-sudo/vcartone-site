import { getAuthenticatedUser } from "./_lib/auth"
import { errorResponse, jsonResponse } from "./_lib/http"
import type { AppContext, CardRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your cards.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, order_id, label, brand, bin_first6, last4, cardholder_name, secure_reveal_url, bt_token_id, exp_month, exp_year, currency, status, balance_usd, spending_limit_usd, created_at, updated_at
                 FROM cards
                 WHERE user_id = ?
                 ORDER BY created_at DESC`
            )
            .bind(user.id)
            .all<CardRow>()

        return jsonResponse({
            ok: true,
            cards: (results || []).map((c) => ({
                id: c.id,
                orderId: c.order_id,
                label: c.label,
                brand: c.brand,
                binFirst6: c.bin_first6 || null,
                last4: c.last4,
                cardholderName: c.cardholder_name || null,
                secureRevealUrl: c.secure_reveal_url || null,
                btTokenId: c.bt_token_id || null,
                expMonth: c.exp_month,
                expYear: c.exp_year,
                currency: c.currency,
                status: c.status,
                balanceUsd: Number(c.balance_usd ?? 0),
                spendingLimitUsd: c.spending_limit_usd,
                createdAt: c.created_at,
            })),
        })
    } catch {
        return errorResponse("Unable to load cards right now.", 500)
    }
}
