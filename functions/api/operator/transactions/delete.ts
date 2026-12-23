import { requireAdmin } from "../../_lib/auth"
import { writeAuditLog } from "../../_lib/db"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "../../_lib/http"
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
                `SELECT id, user_id, order_id, topup_id, card_id, type, amount_usd, status, description
                 FROM transactions
                 WHERE id = ?
                 LIMIT 1`
            )
            .bind(txId)
            .first<TransactionRow>()

        if (!tx) return errorResponse("Transaction not found.", 404, "not_found")

        // Guard against corrupting system order / top-up ledger entries
        if (tx.type === "card_order" || tx.topup_id || tx.order_id) {
            return errorResponse(
                "System order and top-up records cannot be deleted with Undo. Manage them in Card Orders / Top-Up Requests or use Adjust Balance.",
                400,
                "system_tx_protected"
            )
        }

        const now = new Date().toISOString()
        let balanceDelta = 0

        if (revertBalance && tx.card_id && tx.status === "completed") {
            const amt = Number(tx.amount_usd || 0)
            if (tx.type === "deposit" || tx.type === "refund") {
                balanceDelta = Number((-amt).toFixed(2))
            } else if (tx.type === "card_spend" || tx.type === "fee") {
                balanceDelta = Number(amt.toFixed(2))
            }

            if (balanceDelta < 0) {
                const cardCheck = await env.DB
                    .prepare("SELECT balance_usd FROM cards WHERE id = ? LIMIT 1")
                    .bind(tx.card_id)
                    .first<{ balance_usd: number }>()
                if (cardCheck && Number((Number(cardCheck.balance_usd ?? 0) + balanceDelta).toFixed(2)) < 0) {
                    return errorResponse(
                        "Cannot revert this deposit because the card balance would drop below $0.00.",
                        400,
                        "negative_balance"
                    )
                }
            }
        }

        const delRes = await env.DB.prepare("DELETE FROM transactions WHERE id = ?").bind(tx.id).run()
        if ((delRes.meta?.changes ?? 0) !== 1) {
            return errorResponse("Transaction was already removed.", 409)
        }

        if (balanceDelta !== 0 && tx.card_id) {
            await env.DB
                .prepare(
                    `UPDATE cards
                     SET balance_usd = ROUND(balance_usd + ?, 2),
                         updated_at = ?
                     WHERE id = ? AND user_id = ?`
                )
                .bind(balanceDelta, now, tx.card_id, tx.user_id)
                .run()
        }

        let updatedBalanceUsd: number | null = null
        if (tx.card_id) {
            const cardRow = await env.DB
                .prepare("SELECT balance_usd FROM cards WHERE id = ? LIMIT 1")
                .bind(tx.card_id)
                .first<{ balance_usd: number }>()
            if (cardRow) updatedBalanceUsd = Number(cardRow.balance_usd ?? 0)
        }

        context.waitUntil(
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "undo_manual_transaction",
                targetType: "transaction",
                targetId: tx.id,
                details: { description: tx.description, amountUsd: tx.amount_usd, balanceDelta },
                ipAddress: getClientIp(request),
            })
        )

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
