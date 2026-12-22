import { getAuthenticatedUser, toPublicOrder, toPublicUser } from "./_lib/auth"
import { getKycLimits, getRolling30DayOrderTotal } from "./_lib/db"
import { errorResponse, jsonResponse } from "./_lib/http"
import type { AppContext, CardRow, OrderRow, TicketRow, TransactionRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your dashboard.", 401, "unauthorized")

        const nowIso = new Date().toISOString()
        const [ordersRes, txRes, cardsRes, ticketsCountRow, sessionsCountRow, usedMonthly] = await Promise.all([
            env.DB
                .prepare(
                    `SELECT id, user_id, plan, network, amount_usd, wallet_address, tx_hash, status, notes, created_at, updated_at
                     FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
                )
                .bind(user.id)
                .all<OrderRow>(),
            env.DB
                .prepare(
                    `SELECT id, user_id, order_id, type, amount_usd, currency, network, tx_hash, status, description, created_at
                     FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
                )
                .bind(user.id)
                .all<TransactionRow>(),
            env.DB
                .prepare(
                    `SELECT id, user_id, order_id, label, brand, last4, exp_month, exp_year, currency, status, spending_limit_usd, created_at, updated_at
                     FROM cards WHERE user_id = ? ORDER BY created_at DESC`
                )
                .bind(user.id)
                .all<CardRow>(),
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

        return jsonResponse({
            ok: true,
            user: toPublicUser(user),
            kyc: {
                tier,
                status: user.kyc_status || "unverified",
                perOrderLimitUsd: limits.perOrderUsd,
                monthlyLimitUsd: limits.monthly30dUsd,
                usedMonthlyUsd: usedMonthly,
                remainingMonthlyUsd: Math.max(0, Number((limits.monthly30dUsd - usedMonthly).toFixed(2))),
            },
            ordersCount: (ordersRes.results || []).length,
            openTicketsCount: ticketsCountRow?.cnt ?? 0,
            activeSessionsCount: sessionsCountRow?.cnt ?? 1,
            orders: (ordersRes.results || []).map(toPublicOrder),
            transactions: (txRes.results || []).map((t) => ({
                id: t.id,
                orderId: t.order_id,
                type: t.type,
                amountUsd: t.amount_usd,
                currency: t.currency,
                network: t.network,
                txHash: t.tx_hash,
                status: t.status,
                description: t.description,
                createdAt: t.created_at,
            })),
            cards: (cardsRes.results || []).map((c) => ({
                id: c.id,
                orderId: c.order_id,
                label: c.label,
                brand: c.brand,
                last4: c.last4,
                expMonth: c.exp_month,
                expYear: c.exp_year,
                currency: c.currency,
                status: c.status,
                spendingLimitUsd: c.spending_limit_usd,
                createdAt: c.created_at,
            })),
        })
    } catch {
        return errorResponse("Unable to load dashboard right now.", 500)
    }
}
