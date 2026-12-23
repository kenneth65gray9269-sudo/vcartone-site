import { requireAdmin } from "../_lib/auth"
import { cleanText, errorResponse, getBasisTheoryPublicKey, jsonResponse } from "../_lib/http"
import type { AppContext, TicketMessageRow } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const url = new URL(request.url)
        const q = cleanText(url.searchParams.get("q"), 100).toLowerCase()
        const likeParam = q ? `%${q}%` : null

        const [
            statsRow,
            ordersRes,
            topupsRes,
            kycRes,
            ticketsRes,
            ticketMsgsRes,
            usersRes,
            cardsListRes,
            txListRes,
            contactsRes,
            auditRes,
        ] = await Promise.all([
            env.DB
                .prepare(
                    `SELECT
                        (SELECT COUNT(*) FROM orders WHERE status IN ('pending_review', 'awaiting_payment')) AS pending_orders,
                        (SELECT COUNT(*) FROM topup_requests WHERE status = 'pending_review') AS pending_topups,
                        (SELECT COUNT(*) FROM kyc_requests WHERE status = 'pending') AS pending_kyc,
                        (SELECT COUNT(*) FROM support_tickets WHERE status IN ('open', 'in_progress')) AS open_tickets,
                        (SELECT COUNT(*) FROM users) AS total_users,
                        (SELECT COUNT(*) FROM cards) AS total_cards,
                        (SELECT COALESCE(SUM(balance_usd), 0) FROM cards) AS total_balance,
                        (SELECT COUNT(*) FROM contact_messages) AS total_contacts,
                        (SELECT COUNT(*) FROM newsletter_subscribers) AS total_subscribers`
                )
                .first<{
                    pending_orders: number
                    pending_topups: number
                    pending_kyc: number
                    open_tickets: number
                    total_users: number
                    total_cards: number
                    total_balance: number
                    total_contacts: number
                    total_subscribers: number
                }>(),
            likeParam
                ? env.DB
                      .prepare(
                          `SELECT o.id, o.user_id, u.name AS user_name, u.email AS user_email,
                                  o.plan_id, o.plan, o.network, o.amount_usd, o.issuance_fee_usd, o.initial_load_usd, o.topup_fee_usd,
                                  o.wallet_address, o.tx_hash, o.tx_link, o.status, o.notes,
                                  o.shipping_name, o.shipping_address, o.shipping_city, o.shipping_postal_code, o.shipping_country, o.shipping_phone,
                                  o.created_at, o.updated_at
                           FROM orders o
                           LEFT JOIN users u ON u.id = o.user_id
                           WHERE LOWER(o.id) LIKE ? OR LOWER(COALESCE(u.email, '')) LIKE ? OR LOWER(COALESCE(u.name, '')) LIKE ? OR LOWER(COALESCE(o.tx_hash, '')) LIKE ?
                           ORDER BY o.created_at DESC
                           LIMIT 500`
                      )
                      .bind(likeParam, likeParam, likeParam, likeParam)
                      .all()
                : env.DB
                      .prepare(
                          `SELECT o.id, o.user_id, u.name AS user_name, u.email AS user_email,
                                  o.plan_id, o.plan, o.network, o.amount_usd, o.issuance_fee_usd, o.initial_load_usd, o.topup_fee_usd,
                                  o.wallet_address, o.tx_hash, o.tx_link, o.status, o.notes,
                                  o.shipping_name, o.shipping_address, o.shipping_city, o.shipping_postal_code, o.shipping_country, o.shipping_phone,
                                  o.created_at, o.updated_at
                           FROM orders o
                           LEFT JOIN users u ON u.id = o.user_id
                           ORDER BY o.created_at DESC
                           LIMIT 500`
                      )
                      .all(),
            env.DB
                .prepare(
                    `SELECT t.id, t.user_id, u.name AS user_name, u.email AS user_email,
                            t.card_id, c.label AS card_label, c.brand AS card_brand, c.last4 AS card_last4,
                            t.network, t.requested_amount_usd, t.fee_pct, t.fee_usd, t.total_due_usd, t.verified_amount_usd,
                            t.tx_hash, t.tx_link, t.status, t.operator_note, t.reviewed_by, t.reviewed_at,
                            t.created_at, t.updated_at
                     FROM topup_requests t
                     LEFT JOIN users u ON u.id = t.user_id
                     LEFT JOIN cards c ON c.id = t.card_id
                     ORDER BY t.created_at DESC
                     LIMIT 500`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT k.id, k.user_id, u.email AS user_email, u.kyc_tier AS user_kyc_tier, k.full_name, k.country, k.doc_type,
                            k.note, k.status, k.reviewed_at, k.created_at, k.updated_at
                     FROM kyc_requests k
                     LEFT JOIN users u ON u.id = k.user_id
                     ORDER BY k.created_at DESC
                     LIMIT 300`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT s.id, s.user_id, u.name AS user_name, u.email AS user_email,
                            s.subject, s.category, s.order_id, s.message, s.status, s.created_at, s.updated_at
                     FROM support_tickets s
                     LEFT JOIN users u ON u.id = s.user_id
                     ORDER BY s.updated_at DESC
                     LIMIT 300`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT id, ticket_id, sender_role, sender_name, message, created_at
                     FROM ticket_messages
                     ORDER BY created_at ASC
                     LIMIT 1000`
                )
                .all<TicketMessageRow>(),
            // Non-sensitive fields ONLY — NEVER select password_hash or password_salt
            likeParam
                ? env.DB
                      .prepare(
                          `SELECT id, name, email, email_verified, status, role, kyc_tier, kyc_status, created_at
                           FROM users
                           WHERE LOWER(email) LIKE ? OR LOWER(name) LIKE ? OR LOWER(id) LIKE ?
                           ORDER BY created_at DESC
                           LIMIT 500`
                      )
                      .bind(likeParam, likeParam, likeParam)
                      .all()
                : env.DB
                      .prepare(
                          `SELECT id, name, email, email_verified, status, role, kyc_tier, kyc_status, created_at
                           FROM users
                           ORDER BY created_at DESC
                           LIMIT 500`
                      )
                      .all(),
            env.DB
                .prepare(
                    `SELECT c.id, c.user_id, u.name AS user_name, u.email AS user_email,
                            c.order_id, c.plan_id, c.card_model, c.is_reloadable, c.topup_fee_pct,
                            c.label, c.brand, c.bin_first6, c.last4, c.cardholder_name,
                            c.billing_address, c.billing_city, c.billing_state, c.billing_zip, c.billing_country, c.issuer_notes,
                            c.secure_reveal_url, c.bt_token_id, c.exp_month, c.exp_year,
                            c.currency, c.status, c.balance_usd, c.spending_limit_usd, c.created_at, c.updated_at
                     FROM cards c
                     LEFT JOIN users u ON u.id = c.user_id
                     ORDER BY c.created_at DESC
                     LIMIT 500`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT t.id, t.user_id, u.name AS user_name, u.email AS user_email,
                            t.order_id, t.topup_id, t.card_id, c.brand AS card_brand, c.last4 AS card_last4,
                            t.type, t.amount_usd, t.currency, t.network, t.status, t.description, t.created_at
                     FROM transactions t
                     LEFT JOIN users u ON u.id = t.user_id
                     LEFT JOIN cards c ON c.id = t.card_id
                     ORDER BY t.created_at DESC
                     LIMIT 250`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT id, name, email, topic, message, created_at
                     FROM contact_messages
                     ORDER BY created_at DESC
                     LIMIT 100`
                )
                .all(),
            env.DB
                .prepare(
                    `SELECT id, actor_email, action, target_type, target_id, details_json, created_at
                     FROM audit_logs
                     ORDER BY created_at DESC
                     LIMIT 100`
                )
                .all(),
        ])

        const repliesByTicket = new Map<string, Array<{ id: string; sender_role: string; sender_name: string; message: string; created_at: string }>>()
        for (const m of ticketMsgsRes.results || []) {
            const list = repliesByTicket.get(m.ticket_id) || []
            list.push({
                id: m.id,
                sender_role: m.sender_role,
                sender_name: m.sender_name,
                message: m.message,
                created_at: m.created_at,
            })
            repliesByTicket.set(m.ticket_id, list)
        }

        const ticketsWithReplies = ((ticketsRes.results || []) as Array<Record<string, unknown>>).map((t) => ({
            ...t,
            replies: repliesByTicket.get(String(t.id)) || [],
        }))

        return jsonResponse({
            ok: true,
            btPublicKey: getBasisTheoryPublicKey(env),
            stats: {
                pendingOrders: statsRow?.pending_orders ?? 0,
                pendingTopups: statsRow?.pending_topups ?? 0,
                pendingKyc: statsRow?.pending_kyc ?? 0,
                openTickets: statsRow?.open_tickets ?? 0,
                totalUsers: statsRow?.total_users ?? 0,
                totalCards: statsRow?.total_cards ?? 0,
                totalCardBalanceUsd: Number(statsRow?.total_balance ?? 0),
                totalContacts: statsRow?.total_contacts ?? 0,
                totalSubscribers: statsRow?.total_subscribers ?? 0,
            },
            orders: (ordersRes.results || []) as Array<Record<string, unknown>>,
            topups: (topupsRes.results || []) as Array<Record<string, unknown>>,
            kycRequests: (kycRes.results || []) as Array<Record<string, unknown>>,
            tickets: ticketsWithReplies,
            users: (usersRes.results || []) as Array<Record<string, unknown>>,
            cards: (cardsListRes.results || []) as Array<Record<string, unknown>>,
            transactions: (txListRes.results || []) as Array<Record<string, unknown>>,
            contactMessages: (contactsRes.results || []) as Array<Record<string, unknown>>,
            auditLogs: (auditRes.results || []) as Array<Record<string, unknown>>,
        })
    } catch {
        return errorResponse("Unable to load operator overview.", 500)
    }
}
