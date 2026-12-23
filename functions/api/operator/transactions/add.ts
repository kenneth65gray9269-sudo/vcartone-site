import { requireAdmin } from "../../_lib/auth"
import { generateId } from "../../_lib/crypto"
import { writeAuditLog } from "../../_lib/db"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, CardRow } from "../../_lib/types"

const VALID_TYPES = new Set(["card_spend", "deposit", "refund", "fee"])
const VALID_STATUSES = new Set(["completed", "pending", "failed", "refunded"])

interface ParsedTxInput {
    description: string
    type: "card_spend" | "deposit" | "refund" | "fee"
    amountUsd: number
    status: "completed" | "pending" | "failed" | "refunded"
    currency: string
    createdAt: string
    network: string | null
    txHash: string | null
}

function normalizeDate(raw: unknown, fallback: string): string {
    if (typeof raw !== "string" || !raw.trim()) return fallback
    const d = new Date(raw.trim())
    if (Number.isNaN(d.getTime())) return fallback
    return d.toISOString()
}

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const userId = cleanText(body.user_id ?? body.userId, 64)
        const cardId = cleanText(body.card_id ?? body.cardId, 64) || null
        const adjustCardBalance = Boolean(body.adjust_card_balance ?? body.adjustCardBalance)

        if (!userId) return errorResponse("Customer user_id is required.", 400)

        const userRow = await env.DB
            .prepare("SELECT id, email, name FROM users WHERE id = ? LIMIT 1")
            .bind(userId)
            .first<{ id: string; email: string; name: string }>()
        if (!userRow) return errorResponse("Customer not found.", 404, "user_not_found")

        let cardRow: CardRow | null = null
        if (cardId) {
            cardRow = await env.DB
                .prepare("SELECT id, user_id, label, brand, last4, balance_usd, status FROM cards WHERE id = ? AND user_id = ? LIMIT 1")
                .bind(cardId, userId)
                .first<CardRow>()
            if (!cardRow) return errorResponse("Selected card does not belong to this customer.", 404, "card_not_found")
        }

        const rawItems = Array.isArray(body.transactions) ? body.transactions : [body]

        if (rawItems.length === 0) return errorResponse("No transactions provided.", 400)
        if (rawItems.length > 200) return errorResponse("Maximum 200 transactions per import batch.", 400)

        const now = new Date().toISOString()
        const items: ParsedTxInput[] = []

        for (let i = 0; i < rawItems.length; i++) {
            const r = (rawItems[i] || {}) as Record<string, unknown>
            const desc = cleanText(r.description ?? r.merchant, 240)
            if (!desc) return errorResponse(`Row ${i + 1}: description/merchant is required.`, 400)

            const rawType = cleanText(r.type, 32).toLowerCase() || "card_spend"
            const type = VALID_TYPES.has(rawType) ? (rawType as ParsedTxInput["type"]) : "card_spend"

            const rawAmt = Number(r.amount_usd ?? r.amountUsd ?? r.amount)
            if (!Number.isFinite(rawAmt) || rawAmt === 0) {
                return errorResponse(`Row ${i + 1}: valid non-zero amount_usd is required.`, 400)
            }
            const amountUsd = Number(Math.abs(rawAmt).toFixed(2))

            const rawStatus = cleanText(r.status, 32).toLowerCase() || "completed"
            const status = VALID_STATUSES.has(rawStatus) ? (rawStatus as ParsedTxInput["status"]) : "completed"

            const currency = cleanText(r.currency, 8).toUpperCase() || "USD"
            const createdAt = normalizeDate(r.date ?? r.created_at ?? r.createdAt, now)
            const network = cleanText(r.network, 48) || (cardRow ? `${cardRow.brand} •••• ${cardRow.last4}` : null)
            const txHash = cleanText(r.tx_hash ?? r.txHash, 128) || null

            items.push({ description: desc, type, amountUsd, status, currency, createdAt, network, txHash })
        }

        let balanceDelta = 0
        for (const item of items) {
            if (adjustCardBalance && cardRow && item.status === "completed") {
                if (item.type === "deposit" || item.type === "refund") {
                    balanceDelta += item.amountUsd
                } else {
                    balanceDelta -= item.amountUsd
                }
            }
        }
        balanceDelta = Number(balanceDelta.toFixed(2))

        if (adjustCardBalance && cardRow && balanceDelta < 0) {
            const curBal = Number(cardRow.balance_usd ?? 0)
            if (Number((curBal + balanceDelta).toFixed(2)) < 0) {
                return errorResponse(
                    `Insufficient card balance ($${curBal.toFixed(2)}) for net deduction of $${Math.abs(balanceDelta).toFixed(2)}. Top up or adjust card balance first, or uncheck automatic balance deduction.`,
                    400,
                    "negative_balance"
                )
            }
        }

        const statements: D1PreparedStatement[] = []
        const insertedIds: string[] = []

        for (const item of items) {
            const txId = generateId("txn")
            insertedIds.push(txId)
            statements.push(
                env.DB
                    .prepare(
                        `INSERT INTO transactions (id, user_id, order_id, topup_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                         VALUES (?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                    )
                    .bind(
                        txId,
                        userId,
                        cardRow ? cardRow.id : null,
                        item.type,
                        item.amountUsd,
                        item.currency,
                        item.network,
                        item.txHash,
                        item.status,
                        item.description,
                        item.createdAt
                    )
            )
        }

        if (adjustCardBalance && cardRow && balanceDelta !== 0) {
            statements.push(
                env.DB
                    .prepare(
                        `UPDATE cards
                         SET balance_usd = ROUND(balance_usd + ?, 2),
                             updated_at = ?
                         WHERE id = ? AND user_id = ?`
                    )
                    .bind(balanceDelta, now, cardRow.id, userId)
            )
        }

        await env.DB.batch(statements)

        let updatedBalance: number | null = null
        if (cardRow) {
            const updatedCard = await env.DB
                .prepare("SELECT balance_usd FROM cards WHERE id = ? LIMIT 1")
                .bind(cardRow.id)
                .first<{ balance_usd: number }>()
            updatedBalance = Number(updatedCard?.balance_usd ?? 0)
        }

        context.waitUntil(
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "add_manual_transactions",
                targetType: "user",
                targetId: userId,
                details: { count: insertedIds.length, cardId: cardRow?.id || null, balanceDelta },
                ipAddress: getClientIp(request),
            })
        )

        return jsonResponse({
            ok: true,
            insertedCount: insertedIds.length,
            insertedIds,
            balanceDeltaUsd: balanceDelta,
            updatedBalanceUsd: updatedBalance,
        })
    } catch {
        return errorResponse("Unable to add transactions right now.", 500)
    }
}
