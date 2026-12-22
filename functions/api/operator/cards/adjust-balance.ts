import { requireAdmin } from "../../_lib/auth"
import { generateId } from "../../_lib/crypto"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, CardRow } from "../../_lib/types"

const VALID_STATUSES = new Set(["active", "frozen", "expired"])

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const cardId = cleanText(body.card_id ?? body.cardId, 64)
        const mode = cleanText(body.mode, 16) === "delta" ? "delta" : "set"
        const reason = cleanText(body.reason ?? body.note, 200)
        const newStatusRaw = cleanText(body.status, 24).toLowerCase()
        const newStatus = VALID_STATUSES.has(newStatusRaw) ? newStatusRaw : null
        const hasAmount = body.balance_usd !== undefined && body.balance_usd !== null && body.balance_usd !== ""

        if (!cardId) return errorResponse("card_id is required.", 400)
        if (!hasAmount && !newStatus) {
            return errorResponse("Provide a balance_usd value or a card status to update.", 400)
        }

        const card = await env.DB
            .prepare("SELECT id, user_id, label, brand, last4, balance_usd, status FROM cards WHERE id = ? LIMIT 1")
            .bind(cardId)
            .first<CardRow>()
        if (!card) return errorResponse("Card not found.", 404, "card_not_found")

        const prevBalance = Number(card.balance_usd ?? 0)
        let targetBalance = prevBalance
        if (hasAmount) {
            const rawAmount = Number(body.balance_usd)
            if (!Number.isFinite(rawAmount)) {
                return errorResponse("Invalid balance_usd number.", 400)
            }
            targetBalance = mode === "delta"
                ? Number((prevBalance + rawAmount).toFixed(2))
                : Number(rawAmount.toFixed(2))
        }

        const finalStatus = newStatus || card.status
        const now = new Date().toISOString()
        const delta = Number((targetBalance - prevBalance).toFixed(2))

        const statements: D1PreparedStatement[] = [
            env.DB
                .prepare("UPDATE cards SET balance_usd = ?, status = ?, updated_at = ? WHERE id = ?")
                .bind(targetBalance, finalStatus, now, card.id),
        ]

        if (reason && delta !== 0) {
            const txType = delta > 0 ? "deposit" : "fee"
            statements.push(
                env.DB
                    .prepare(
                        `INSERT INTO transactions (id, user_id, order_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                         VALUES (?, ?, NULL, ?, ?, ?, 'USD', ?, NULL, 'completed', ?, ?)`
                    )
                    .bind(
                        generateId("txn"),
                        card.user_id,
                        card.id,
                        txType,
                        Math.abs(delta),
                        `${card.brand} •••• ${card.last4}`,
                        `Balance adjustment: ${reason}`,
                        now
                    )
            )
        }

        await env.DB.batch(statements)

        return jsonResponse({
            ok: true,
            card: {
                id: card.id,
                balance_usd: targetBalance,
                status: finalStatus,
                previous_balance_usd: prevBalance,
                delta_usd: delta,
            },
        })
    } catch {
        return errorResponse("Unable to adjust card balance right now.", 500)
    }
}
