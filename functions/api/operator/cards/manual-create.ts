import { normalizeCardModel, requireAdmin } from "../../_lib/auth"
import { findCatalogPlan } from "../../_lib/catalog"
import { generateId } from "../../_lib/crypto"
import { writeAuditLog } from "../../_lib/db"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext } from "../../_lib/types"

const BT_TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/

function containsRawPan(val: string | null | undefined): boolean {
    if (!val) return false
    return /\d{13,19}/.test(val.replace(/[\s-]/g, ""))
}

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
        const billingAddress = cleanText(body.billing_address ?? body.billingAddress, 200) || null
        const billingCity = cleanText(body.billing_city ?? body.billingCity, 80) || null
        const billingState = cleanText(body.billing_state ?? body.billingState, 60) || null
        const billingZip = cleanText(body.billing_zip ?? body.billingZip, 32) || null
        const billingCountry = cleanText(body.billing_country ?? body.billingCountry, 80) || null
        const issuerNotes = cleanText(body.issuer_notes ?? body.issuerNotes, 300) || null
        const secureRevealRaw = cleanText(body.secure_reveal_url ?? body.secureRevealUrl, 500)
        const btTokenRaw = cleanText(body.bt_token_id ?? body.btTokenId, 128)
        const expMonth = Number(body.exp_month ?? body.expMonth)
        const expYear = Number(body.exp_year ?? body.expYear)
        const planIdRaw = cleanText(body.plan_id ?? body.planId, 64)
        const label = cleanText(body.label, 80) || `${brand} Virtual`
        const balanceUsd = Number(body.balance_usd ?? body.balanceUsd ?? 0)
        const spendingLimitUsd = Number(body.spending_limit_usd ?? body.spendingLimitUsd ?? 5000)

        if (!userId) return errorResponse("Customer user_id is required.", 400)
        if (
            containsRawPan(last4Input) ||
            containsRawPan(binFirst6Raw) ||
            containsRawPan(label) ||
            containsRawPan(billingAddress) ||
            containsRawPan(issuerNotes) ||
            containsRawPan(cardholderName)
        ) {
            return errorResponse(
                "Never enter a full 13-19 digit card number in text fields. Use Basis Theory tokenization or a secure HTTPS reveal link.",
                400,
                "pan_rejected"
            )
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
        if (!Number.isFinite(balanceUsd) || balanceUsd < 0 || balanceUsd > 500_000) {
            return errorResponse("balance_usd must be between 0 and 500,000.", 400)
        }
        if (!Number.isFinite(spendingLimitUsd) || spendingLimitUsd < 10) return errorResponse("spending_limit_usd must be at least 10.", 400)

        const userRow = await env.DB
            .prepare("SELECT id, name, email FROM users WHERE id = ? LIMIT 1")
            .bind(userId)
            .first<{ id: string; name: string; email: string }>()
        if (!userRow) return errorResponse("Customer not found.", 404, "user_not_found")

        const planMeta = findCatalogPlan(planIdRaw || label)
        const cardModel = normalizeCardModel(
            cleanText(body.card_model ?? body.cardModel, 32) || (planMeta ? planMeta.cardModel : "virtual")
        )
        const isReloadable =
            body.is_reloadable !== undefined || body.isReloadable !== undefined
                ? Boolean(body.is_reloadable ?? body.isReloadable)
                    ? 1
                    : 0
                : cardModel === "gift_onetime"
                  ? 0
                  : 1
        const rawFeePct = body.topup_fee_pct ?? body.topupFeePct
        const topupFeePct =
            rawFeePct !== undefined && rawFeePct !== null && rawFeePct !== ""
                ? Math.max(0, Math.min(50, Number(rawFeePct) || 0))
                : planMeta
                  ? planMeta.topUpFeePct
                  : 0

        const cardId = generateId("crd")
        const now = new Date().toISOString()
        const roundedBal = Number(balanceUsd.toFixed(2))
        const roundedLimit = Number(spendingLimitUsd.toFixed(2))

        const statements: D1PreparedStatement[] = [
            env.DB
                .prepare(
                    `INSERT INTO cards (
                        id, user_id, order_id, plan_id, card_model, is_reloadable, topup_fee_pct,
                        label, brand, bin_first6, last4, cardholder_name,
                        billing_address, billing_city, billing_state, billing_zip, billing_country, issuer_notes,
                        secure_reveal_url, bt_token_id, exp_month, exp_year, currency, status, balance_usd, spending_limit_usd, created_at, updated_at
                    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'active', ?, ?, ?, ?)`
                )
                .bind(
                    cardId,
                    userId,
                    planIdRaw || (planMeta ? planMeta.id : null),
                    cardModel,
                    isReloadable,
                    Number(topupFeePct.toFixed(2)),
                    label,
                    brand,
                    binFirst6Raw || null,
                    last4,
                    cardholderName,
                    billingAddress,
                    billingCity,
                    billingState,
                    billingZip,
                    billingCountry,
                    issuerNotes,
                    secureRevealUrl,
                    btTokenRaw || null,
                    expMonth,
                    expYear,
                    roundedBal,
                    roundedLimit,
                    now,
                    now
                ),
        ]

        if (roundedBal > 0) {
            statements.push(
                env.DB
                    .prepare(
                        `INSERT INTO transactions (id, user_id, order_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                         VALUES (?, ?, NULL, ?, 'deposit', ?, 'USD', ?, NULL, 'completed', ?, ?)`
                    )
                    .bind(generateId("txn"), userId, cardId, roundedBal, `${brand} •••• ${last4}`, `Initial card load: ${label}`, now)
            )
        }

        await env.DB.batch(statements)

        context.waitUntil(
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "manual_create_card",
                targetType: "card",
                targetId: cardId,
                details: { userId, brand, last4, balanceUsd: roundedBal, cardModel, isReloadable: Boolean(isReloadable) },
                ipAddress: getClientIp(request),
            })
        )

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
                    balance_usd: roundedBal,
                    spending_limit_usd: roundedLimit,
                },
            },
            201
        )
    } catch {
        return errorResponse("Unable to create card right now.", 500)
    }
}
