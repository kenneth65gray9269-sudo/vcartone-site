import { requireAdmin } from "../../_lib/auth"
import { generateId } from "../../_lib/crypto"
import { escapeHtml, renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, OrderRow, UserRow } from "../../_lib/types"

const BT_TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const orderId = cleanText(body.order_id, 64)
        const brand = body.brand === "Mastercard" ? "Mastercard" : body.brand === "Visa" ? "Visa" : null
        const last4Raw = cleanText(body.last4, 32)
        const binFirst6Raw = cleanText(body.bin_first6 ?? body.binFirst6, 32).replace(/\s+/g, "")
        const cardholderName = cleanText(body.cardholder_name ?? body.cardholderName, 80) || null
        const secureRevealRaw = cleanText(body.secure_reveal_url ?? body.secureRevealUrl, 500)
        const btTokenRaw = cleanText(body.bt_token_id ?? body.btTokenId, 128)
        const expMonth = Number(body.exp_month)
        const expYear = Number(body.exp_year)
        const label = cleanText(body.label, 80)
        const initialBalance = Number(body.initial_balance_usd ?? 0)
        const spendingLimit = Number(body.spending_limit_usd ?? 5000)
        const note = cleanText(body.note, 400)

        if (!orderId) return errorResponse("Missing order_id.", 400)
        if (!brand) return errorResponse("Brand must be Visa or Mastercard.", 400)
        if (/[\d]{13,19}/.test(last4Raw.replace(/[\s-]/g, "")) || /[\d]{13,19}/.test(binFirst6Raw) || /[\d]{13,19}/.test(label.replace(/[\s-]/g, ""))) {
            return errorResponse("Never enter a full 13-19 digit card number. Use Basis Theory tokenization, or only first 6 digits (BIN), last 4 digits, and an HTTPS secure reveal link.", 400, "pan_rejected")
        }
        if (btTokenRaw && !BT_TOKEN_RE.test(btTokenRaw)) {
            return errorResponse("Invalid Basis Theory token ID format.", 400, "invalid_bt_token")
        }
        if (!/^\d{4}$/.test(last4Raw)) return errorResponse("last4 must be exactly 4 digits (NOT CVV).", 400)
        if (binFirst6Raw && !/^\d{6}$/.test(binFirst6Raw)) return errorResponse("bin_first6 must be empty or exactly 6 digits.", 400)
        let secureRevealUrl: string | null = null
        if (secureRevealRaw) {
            try {
                const u = new URL(secureRevealRaw)
                if (u.protocol !== "https:") return errorResponse("secure_reveal_url must start with https://", 400)
                secureRevealUrl = u.toString()
            } catch {
                return errorResponse("secure_reveal_url must be a valid https:// URL.", 400)
            }
        }
        if (!Number.isInteger(expMonth) || expMonth < 1 || expMonth > 12) {
            return errorResponse("exp_month must be between 1 and 12.", 400)
        }
        if (!Number.isInteger(expYear) || expYear < 2026 || expYear > 2045) {
            return errorResponse("exp_year must be a 4-digit year between 2026 and 2045.", 400)
        }
        if (!Number.isFinite(initialBalance) || initialBalance < 0 || initialBalance > 500_000) {
            return errorResponse("Invalid initial_balance_usd.", 400)
        }
        if (!Number.isFinite(spendingLimit) || spendingLimit < 10 || spendingLimit > 1_000_000) {
            return errorResponse("Invalid spending_limit_usd.", 400)
        }

        const order = await env.DB
            .prepare("SELECT * FROM orders WHERE id = ? LIMIT 1")
            .bind(orderId)
            .first<OrderRow>()
        if (!order) return errorResponse("Order not found.", 404)
        if (order.status === "fulfilled") {
            return errorResponse("Order has already been fulfilled.", 409)
        }

        const customer = await env.DB
            .prepare("SELECT id, name, email, email_orders_opt_in FROM users WHERE id = ? LIMIT 1")
            .bind(order.user_id)
            .first<Pick<UserRow, "id" | "name" | "email" | "email_orders_opt_in">>()

        const cardId = generateId("crd")
        const now = new Date().toISOString()
        const finalLabel = label || order.plan
        const mergedNote = note ? (order.notes ? `${order.notes} | Operator: ${note}` : `Operator: ${note}`) : order.notes

        await env.DB.batch([
            env.DB
                .prepare("UPDATE orders SET status = 'fulfilled', notes = ?, updated_at = ? WHERE id = ?")
                .bind(mergedNote || null, now, order.id),
            env.DB
                .prepare(
                    `INSERT INTO cards (id, user_id, order_id, label, brand, bin_first6, last4, cardholder_name, secure_reveal_url, bt_token_id, exp_month, exp_year, currency, status, balance_usd, spending_limit_usd, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'active', ?, ?, ?, ?)`
                )
                .bind(cardId, order.user_id, order.id, finalLabel, brand, binFirst6Raw || null, last4Raw, cardholderName, secureRevealUrl, btTokenRaw || null, expMonth, expYear, Number(initialBalance.toFixed(2)), Number(spendingLimit.toFixed(2)), now, now),
            env.DB
                .prepare("UPDATE transactions SET status = 'completed' WHERE order_id = ? AND type = 'card_order'")
                .bind(order.id),
        ])

        if (customer && customer.email_orders_opt_in !== 0) {
            await sendEmail(env, {
                to: customer.email,
                subject: `Your Vcartone card is ready — ${finalLabel} (${order.id})`,
                html: renderBrandedEmail({
                    preheader: `Your ${brand} card ending in ${last4Raw} is now active`,
                    badge: "Card Issued",
                    title: "Your card has been approved",
                    bodyHtml: `
                        <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(customer.name)}, your payment has been verified and your virtual card is now active.</p>
                        ${renderSummaryTable([
                            { label: "Order ID", value: order.id, monospace: true },
                            { label: "Card", value: `${finalLabel} (${brand} •••• ${last4Raw})` },
                            { label: "Expiry", value: `${String(expMonth).padStart(2, "0")}/${String(expYear).slice(-2)}` },
                            { label: "Balance", value: `$${initialBalance.toFixed(2)} USD` },
                            { label: "Spending Limit", value: `$${spendingLimit.toLocaleString()} USD` },
                        ])}
                        ${note ? `<p style="margin:8px 0 0 0;color:#64748B;font-size:13.5px;">Note: ${escapeHtml(note)}</p>` : ""}
                        ${renderPrimaryButton("View My Cards", "https://vcartone.com/account?tab=cards")}
                    `,
                }),
                text: `Hi ${customer.name}, your payment for ${order.id} has been verified and your ${brand} card ending in ${last4Raw} is now active. Balance: $${initialBalance.toFixed(2)} USD. View at https://vcartone.com/account?tab=cards`,
            })
        }

        return jsonResponse({ ok: true, orderId: order.id, cardId, status: "fulfilled" })
    } catch {
        return errorResponse("Unable to approve order right now.", 500)
    }
}
