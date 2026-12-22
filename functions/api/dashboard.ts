import { getAuthenticatedUser, toPublicOrder, toPublicUser } from "./_lib/auth"
import { getKycLimits, getRolling30DayOrderTotal } from "./_lib/db"
import { errorResponse, jsonResponse } from "./_lib/http"
import type { AppContext, CardRow, OrderRow, TopupRequestRow, TransactionRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your dashboard.", 401, "unauthorized")

        const nowIso = new Date().toISOString()
        const [ordersRes, txRes, cardsRes, topupsRes, ticketsCountRow, sessionsCountRow, usedMonthly] = await Promise.all([
            env.DB
                .prepare(
                    `SELECT id, user_id, plan, network, amount_usd, wallet_address, tx_hash, tx_link, status, notes, created_at, updated_at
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
                    `SELECT id, user_id, order_id, label, brand, bin_first6, last4, cardholder_name, secure_reveal_url, bt_token_id, exp_month, exp_year, currency, status, balance_usd, spending_limit_usd, created_at, updated_at
                     FROM cards WHERE user_id = ? ORDER BY created_at DESC`
                )
                .bind(user.id)
                .all<CardRow>(),
            env.DB
                .prepare(
                    `SELECT id, user_id, card_id, network, requested_amount_usd, verified_amount_usd, tx_hash, tx_link, status, operator_note, reviewed_by, reviewed_at, created_at, updated_at
                     FROM topup_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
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
            topups: (topupsRes.results || []).map((t) => ({
                id: t.id,
                cardId: t.card_id,
                network: t.network,
                requestedAmountUsd: t.requested_amount_usd,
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
