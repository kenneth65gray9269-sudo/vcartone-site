import { requireAdmin } from "../../_lib/auth"
import { generateId } from "../../_lib/crypto"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext } from "../../_lib/types"

const BT_TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const userId = cleanText(body.user_id ?? body.userId, 64)
        const brand = body.brand === "Mastercard" ? "Mastercard" : "Visa"
        const last4Input = cleanText(body.last4, 32)
        const last4 = last4Input.replace(/\D/g, "")
        const binFirst6Raw = cleanText(body.bin_first6 ?? body.binFirst6, 32).replace(/\s+/g, "")
        const cardholderName = cleanText(body.cardholder_name ?? body.cardholderName, 80) || null
        const secureRevealRaw = cleanText(body.secure_reveal_url ?? body.secureRevealUrl, 500)
        const btTokenRaw = cleanText(body.bt_token_id ?? body.btTokenId, 128)
        const expMonth = Number(body.exp_month ?? body.expMonth)
        const expYear = Number(body.exp_year ?? body.expYear)
        const label = cleanText(body.label, 80) || `${brand} Virtual`
        const balanceUsd = Number(body.balance_usd ?? body.balanceUsd ?? 0)
        const spendingLimitUsd = Number(body.spending_limit_usd ?? body.spendingLimitUsd ?? 5000)

        if (!userId) return errorResponse("Customer user_id is required.", 400)
        if (/[\d]{13,19}/.test(last4Input.replace(/[\s-]/g, "")) || /[\d]{13,19}/.test(binFirst6Raw) || /[\d]{13,19}/.test(label.replace(/[\s-]/g, ""))) {
            return errorResponse("Never enter a full 13-19 digit card number. Use Basis Theory tokenization, or only first 6 digits (BIN), last 4 digits, and an HTTPS secure reveal link.", 400, "pan_rejected")
        }
        if (btTokenRaw && !BT_TOKEN_RE.test(btTokenRaw)) {
            return errorResponse("Invalid Basis Theory token ID format.", 400, "invalid_bt_token")
        }
        if (last4.length !== 4) return errorResponse("last4 must be exactly 4 digits (NOT CVV).", 400)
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
        if (!Number.isInteger(expMonth) || expMonth < 1 || expMonth > 12) return errorResponse("exp_month must be between 1 and 12.", 400)
        if (!Number.isInteger(expYear) || expYear < 2025 || expYear > 2050) return errorResponse("exp_year must be a 4-digit year (2025-2050).", 400)
        if (!Number.isFinite(balanceUsd)) return errorResponse("Invalid balance_usd.", 400)
        if (!Number.isFinite(spendingLimitUsd) || spendingLimitUsd < 10) return errorResponse("spending_limit_usd must be at least 10.", 400)

        const userRow = await env.DB
            .prepare("SELECT id, name, email FROM users WHERE id = ? LIMIT 1")
            .bind(userId)
            .first<{ id: string; name: string; email: string }>()
        if (!userRow) return errorResponse("Customer not found.", 404, "user_not_found")

        const cardId = generateId("crd")
        const now = new Date().toISOString()

        await env.DB
            .prepare(
                `INSERT INTO cards (id, user_id, order_id, label, brand, bin_first6, last4, cardholder_name, secure_reveal_url, bt_token_id, exp_month, exp_year, currency, status, balance_usd, spending_limit_usd, created_at, updated_at)
                 VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'active', ?, ?, ?, ?)`
            )
            .bind(
                cardId,
                userId,
                label,
                brand,
                binFirst6Raw || null,
                last4,
                cardholderName,
                secureRevealUrl,
                btTokenRaw || null,
                expMonth,
                expYear,
                Number(balanceUsd.toFixed(2)),
                Number(spendingLimitUsd.toFixed(2)),
                now,
                now
            )
            .run()

        return jsonResponse(
            {
                ok: true,
                card: {
                    id: cardId,
                    user_id: userId,
                    label,
                    brand,
                    last4,
                    bt_token_id: btTokenRaw || null,
                    exp_month: expMonth,
                    exp_year: expYear,
                    status: "active",
                    balance_usd: Number(balanceUsd.toFixed(2)),
                    spending_limit_usd: Number(spendingLimitUsd.toFixed(2)),
                },
            },
            201
        )
    } catch {
        return errorResponse("Unable to create card right now.", 500)
    }
}
