import { requireAdmin } from "../_lib/auth"
import { errorResponse, jsonResponse } from "../_lib/http"
import type { AppContext } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const [ordersRes, topupsRes, kycRes, ticketsRes, usersRes, cardsRes, cardsListRes, txListRes] = await Promise.all([
            env.DB
                .prepare(
                    `SELECT o.id, o.user_id, u.name AS user_name, u.email AS user_email,
                            o.plan, o.network, o.amount_usd, o.wallet_address, o.tx_hash, o.tx_link,
                            o.status, o.notes, o.created_at, o.updated_at
                     FROM orders o
                     LEFT JOIN users u ON u.id = o.user_id
                     ORDER BY o.created_at DESC
                     LIMIT 200`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT t.id, t.user_id, u.name AS user_name, u.email AS user_email,
                            t.card_id, c.label AS card_label, c.brand AS card_brand, c.last4 AS card_last4,
                            t.network, t.requested_amount_usd, t.verified_amount_usd,
                            t.tx_hash, t.tx_link, t.status, t.operator_note, t.reviewed_by, t.reviewed_at,
                            t.created_at, t.updated_at
                     FROM topup_requests t
                     LEFT JOIN users u ON u.id = t.user_id
                     LEFT JOIN cards c ON c.id = t.card_id
                     ORDER BY t.created_at DESC
                     LIMIT 200`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT k.id, k.user_id, u.email AS user_email, k.full_name, k.country, k.doc_type,
                            k.note, k.status, k.reviewed_at, k.created_at, k.updated_at
                     FROM kyc_requests k
                     LEFT JOIN users u ON u.id = k.user_id
                     ORDER BY k.created_at DESC
                     LIMIT 200`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT s.id, s.user_id, u.name AS user_name, u.email AS user_email,
                            s.subject, s.category, s.order_id, s.message, s.status, s.created_at, s.updated_at
                     FROM support_tickets s
                     LEFT JOIN users u ON u.id = s.user_id
                     ORDER BY s.created_at DESC
                     LIMIT 200`
                )
                .all(),
            // Non-sensitive fields ONLY — NEVER select password_hash or password_salt
            env.DB
                .prepare(
                    `SELECT id, name, email, email_verified, status, role, kyc_tier, kyc_status, created_at
                     FROM users
                     ORDER BY created_at DESC
                     LIMIT 200`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT COUNT(*) AS cnt, COALESCE(SUM(balance_usd), 0) AS total_balance
                     FROM cards`
                )
                .first<{ cnt: number; total_balance: number }>(),
            env.DB
                .prepare(
                    `SELECT c.id, c.user_id, u.name AS user_name, u.email AS user_email,
                            c.order_id, c.label, c.brand, c.bin_first6, c.last4, c.cardholder_name, c.secure_reveal_url, c.bt_token_id, c.exp_month, c.exp_year,
                            c.currency, c.status, c.balance_usd, c.spending_limit_usd, c.created_at
                     FROM cards c
                     LEFT JOIN users u ON u.id = c.user_id
                     ORDER BY c.created_at DESC
                     LIMIT 200`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT t.id, t.user_id, u.name AS user_name, u.email AS user_email,
                            t.order_id, t.card_id, c.brand AS card_brand, c.last4 AS card_last4,
                            t.type, t.amount_usd, t.currency, t.network, t.status, t.description, t.created_at
                     FROM transactions t
                     LEFT JOIN users u ON u.id = t.user_id
                     LEFT JOIN cards c ON c.id = t.card_id
                     ORDER BY t.created_at DESC
                     LIMIT 150`
                )
                .all(),
        ])

        const orders = (ordersRes.results || []) as Array<Record<string, unknown>>
        const topups = (topupsRes.results || []) as Array<Record<string, unknown>>
        const kycRequests = (kycRes.results || []) as Array<Record<string, unknown>>
        const tickets = (ticketsRes.results || []) as Array<Record<string, unknown>>
        const users = (usersRes.results || []) as Array<Record<string, unknown>>

        return jsonResponse({
            ok: true,
            stats: {
                pendingOrders: orders.filter((o) => o.status === "pending_review" || o.status === "awaiting_payment").length,
                pendingTopups: topups.filter((t) => t.status === "pending_review").length,
                pendingKyc: kycRequests.filter((k) => k.status === "pending").length,
                openTickets: tickets.filter((s) => s.status === "open" || s.status === "in_progress").length,
                totalUsers: users.length,
                totalCards: cardsRes?.cnt ?? 0,
                totalCardBalanceUsd: Number(cardsRes?.total_balance ?? 0),
            },
            orders,
            topups,
            kycRequests,
            tickets,
            users,
            cards: (cardsListRes.results || []) as Array<Record<string, unknown>>,
            transactions: (txListRes.results || []) as Array<Record<string, unknown>>,
        })
    } catch {
        return errorResponse("Unable to load operator overview.", 500)
    }
}
