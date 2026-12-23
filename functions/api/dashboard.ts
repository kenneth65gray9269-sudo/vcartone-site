import { CARD_SELECT_COLS, ORDER_SELECT_COLS, getAuthenticatedUser, toPublicCard, toPublicOrder, toPublicUser } from "./_lib/auth"
import { getKycLimits, getRolling30DayOrderTotal } from "./_lib/db"
import { errorResponse, getBasisTheoryPublicKey, jsonResponse } from "./_lib/http"
import type { AppContext, CardRow, OrderRow, TopupRequestRow, TransactionRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your dashboard.", 401, "unauthorized")

        const nowIso = new Date().toISOString()
        const [ordersRes, ordersCountRow, txRes, cardsRes, topupsRes, ticketsCountRow, sessionsCountRow, usedMonthly] =
            await Promise.all([
                env.DB
                    .prepare(`SELECT ${ORDER_SELECT_COLS} FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
                    .bind(user.id)
                    .all<OrderRow>(),
                env.DB
                    .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ?")
                    .bind(user.id)
                    .first<{ cnt: number }>(),
                env.DB
                    .prepare(
                        `SELECT id, user_id, order_id, topup_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at
                         FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`
                    )
                    .bind(user.id)
                    .all<TransactionRow>(),
                env.DB
                    .prepare(`SELECT ${CARD_SELECT_COLS} FROM cards WHERE user_id = ? ORDER BY created_at DESC`)
                    .bind(user.id)
                    .all<CardRow>(),
                env.DB
                    .prepare(
                        `SELECT id, user_id, card_id, network, requested_amount_usd, fee_pct, fee_usd, total_due_usd, verified_amount_usd, tx_hash, tx_link, status, operator_note, reviewed_by, reviewed_at, created_at, updated_at
                         FROM topup_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`
                    )
                    .bind(user.id)
                    .all<TopupRequestRow>(),
                env.DB
                    .prepare("SELECT COUNT(*) AS cnt FROM support_tickets WHERE user_id = ? AND status IN ('open', 'in_progress')")
                    .bind(user.id)
                    .first<{ cnt: number }>(),
                env.DB
                    .prepare("SELECT COUNT(*) AS cnt FROM sessions WHERE user_id = ? AND expires_at > ?")
                    .bind(user.id, nowIso)
                    .first<{ cnt: number }>(),
                getRolling30DayOrderTotal(env.DB, user.id),
            ])

        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)
        const cards = (cardsRes.results || []).map(toPublicCard)

        return jsonResponse({
            ok: true,
            btPublicKey: getBasisTheoryPublicKey(env),
            user: toPublicUser(user),
            kyc: {
                tier,
                status: user.kyc_status || "unverified",
                perOrderLimitUsd: limits.perOrderUsd,
                monthlyLimitUsd: limits.monthly30dUsd,
                usedMonthlyUsd: usedMonthly,
                remainingMonthlyUsd: Math.max(0, Number((limits.monthly30dUsd - usedMonthly).toFixed(2))),
            },
            ordersCount: ordersCountRow?.cnt ?? (ordersRes.results || []).length,
            activeCardsCount: cards.filter((c) => c.status === "active").length,
            openTicketsCount: ticketsCountRow?.cnt ?? 0,
            activeSessionsCount: sessionsCountRow?.cnt ?? 1,
            orders: (ordersRes.results || []).map(toPublicOrder),
            transactions: (txRes.results || []).map((t) => ({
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
            cards,
            topups: (topupsRes.results || []).map((t) => ({
                id: t.id,
                cardId: t.card_id,
                network: t.network,
                requestedAmountUsd: t.requested_amount_usd,
                feePct: Number(t.fee_pct ?? 0),
                feeUsd: Number(t.fee_usd ?? 0),
                totalDueUsd: Number(t.total_due_usd ?? t.requested_amount_usd),
                verifiedAmountUsd: t.verified_amount_usd,
                txHash: t.tx_hash,
                txLink: t.tx_link,
                status: t.status,
                operatorNote: t.operator_note,
                reviewedAt: t.reviewed_at,
                createdAt: t.created_at,
            })),
        })
    } catch {
        return errorResponse("Unable to load dashboard right now.", 500)
    }
}
