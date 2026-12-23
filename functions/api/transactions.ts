import { getAuthenticatedUser } from "./_lib/auth"
import { cleanText, errorResponse, jsonResponse } from "./_lib/http"
import type { AppContext, TransactionRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view transactions.", 401, "unauthorized")

        const url = new URL(request.url)
        const typeFilter = cleanText(url.searchParams.get("type"), 32)
        const statusFilter = cleanText(url.searchParams.get("status"), 32)
        const q = cleanText(url.searchParams.get("q"), 80).toLowerCase()

        const clauses: string[] = ["user_id = ?"]
        const params: unknown[] = [user.id]

        if (["card_order", "card_spend", "deposit", "refund", "fee"].includes(typeFilter)) {
            clauses.push("type = ?")
            params.push(typeFilter)
        }
        if (["pending", "completed", "failed", "refunded"].includes(statusFilter)) {
            clauses.push("status = ?")
            params.push(statusFilter)
        }

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, order_id, topup_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at
                 FROM transactions
                 WHERE ${clauses.join(" AND ")}
                 ORDER BY created_at DESC LIMIT 250`
            )
            .bind(...params)
            .all<TransactionRow>()

        let rows = results || []
        if (q) {
            rows = rows.filter(
                (t) =>
                    t.description.toLowerCase().includes(q) ||
                    (t.tx_hash || "").toLowerCase().includes(q) ||
                    (t.network || "").toLowerCase().includes(q) ||
                    t.id.toLowerCase().includes(q)
            )
        }

        return jsonResponse({
            ok: true,
            transactions: rows.map((t) => ({
                id: t.id,
                orderId: t.order_id,
                topupId: t.topup_id || null,
                cardId: t.card_id || null,
                type: t.type,
                amountUsd: t.amount_usd,
                currency: t.currency,
                network: t.network,
                txHash: t.tx_hash,
                status: t.status,
                description: t.description,
                createdAt: t.created_at,
            })),
        })
    } catch {
        return errorResponse("Unable to load transactions right now.", 500)
    }
}
