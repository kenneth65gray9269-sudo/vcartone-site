import { requireAdmin } from "../../_lib/auth"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, TransactionRow } from "../../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const txId = cleanText(body.transaction_id ?? body.transactionId ?? body.id, 64)
        const revertBalance = body.revert_balance !== false && body.revertBalance !== false

        if (!txId) return errorResponse("transaction_id is required.", 400)

        const tx = await env.DB
            .prepare(
                `SELECT id, user_id, order_id, card_id, type, amount_usd, status, description
                 FROM transactions
                 WHERE id = ?
                 LIMIT 1`
            )
            .bind(txId)
            .first<TransactionRow>()

        if (!tx) return errorResponse("Transaction not found.", 404, "not_found")

        const now = new Date().toISOString()
        let balanceDelta = 0
        const statements: D1PreparedStatement[] = [
            env.DB.prepare("DELETE FROM transactions WHERE id = ?").bind(tx.id),
        ]

        if (revertBalance && tx.card_id && tx.status === "completed") {
            const amt = Number(tx.amount_usd || 0)
            if (tx.type === "deposit" || tx.type === "refund") {
                balanceDelta = Number((-amt).toFixed(2))
            } else if (tx.type === "card_spend" || tx.type === "fee") {
                balanceDelta = Number((amt).toFixed(2))
            }

            if (balanceDelta !== 0) {
                statements.push(
                    env.DB
                        .prepare(
                            `UPDATE cards
                             SET balance_usd = ROUND(balance_usd + ?, 2),
                                 updated_at = ?
                             WHERE id = ? AND user_id = ?`
                        )
                        .bind(balanceDelta, now, tx.card_id, tx.user_id)
                )
            }
        }

        await env.DB.batch(statements)

        let updatedBalanceUsd: number | null = null
        if (tx.card_id) {
            const cardRow = await env.DB
                .prepare("SELECT balance_usd FROM cards WHERE id = ? LIMIT 1")
                .bind(tx.card_id)
                .first<{ balance_usd: number }>()
            if (cardRow) updatedBalanceUsd = Number(cardRow.balance_usd ?? 0)
        }

        return jsonResponse({
            ok: true,
            deletedId: tx.id,
            revertedBalanceDeltaUsd: balanceDelta,
            updatedBalanceUsd,
        })
    } catch {
        return errorResponse("Unable to undo transaction right now.", 500)
    }
}
