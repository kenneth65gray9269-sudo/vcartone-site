import { CARD_SELECT_COLS, normalizeCardModel, requireAdmin } from "../../_lib/auth"
import { generateId } from "../../_lib/crypto"
import { writeAuditLog } from "../../_lib/db"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, CardRow } from "../../_lib/types"

const VALID_STATUSES = new Set(["active", "frozen", "expired"])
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

        const cardId = cleanText(body.card_id ?? body.cardId, 64)
        if (!cardId) return errorResponse("card_id is required.", 400)

        const card = await env.DB
            .prepare(`SELECT ${CARD_SELECT_COLS} FROM cards WHERE id = ? LIMIT 1`)
            .bind(cardId)
            .first<CardRow>()
        if (!card) return errorResponse("Card not found.", 404, "card_not_found")

        const mode = cleanText(body.mode, 16) === "delta" ? "delta" : "set"
        const reason = cleanText(body.reason ?? body.note, 200)
        const newStatusRaw = cleanText(body.status, 24).toLowerCase()
        const finalStatus = VALID_STATUSES.has(newStatusRaw) ? (newStatusRaw as CardRow["status"]) : card.status
        const hasAmount = body.balance_usd !== undefined && body.balance_usd !== null && body.balance_usd !== ""

        // Optional metadata edits (billing address, ZIP, label, limit, reloadable, fee, vault token/link)
        const nextLabel = body.label !== undefined ? cleanText(body.label, 80) || card.label : card.label
        const nextHolder =
            body.cardholder_name !== undefined || body.cardholderName !== undefined
                ? cleanText(body.cardholder_name ?? body.cardholderName, 80) || null
                : card.cardholder_name || null
        const nextBin6 =
            body.bin_first6 !== undefined || body.binFirst6 !== undefined
                ? cleanText(body.bin_first6 ?? body.binFirst6, 32).replace(/\s+/g, "") || null
                : card.bin_first6 || null
        const nextBillingAddress =
            body.billing_address !== undefined || body.billingAddress !== undefined
                ? cleanText(body.billing_address ?? body.billingAddress, 200) || null
                : card.billing_address || null
        const nextBillingCity =
            body.billing_city !== undefined || body.billingCity !== undefined
                ? cleanText(body.billing_city ?? body.billingCity, 80) || null
                : card.billing_city || null
        const nextBillingState =
            body.billing_state !== undefined || body.billingState !== undefined
                ? cleanText(body.billing_state ?? body.billingState, 60) || null
                : card.billing_state || null
        const nextBillingZip =
            body.billing_zip !== undefined || body.billingZip !== undefined
                ? cleanText(body.billing_zip ?? body.billingZip, 32) || null
                : card.billing_zip || null
        const nextBillingCountry =
            body.billing_country !== undefined || body.billingCountry !== undefined
                ? cleanText(body.billing_country ?? body.billingCountry, 80) || null
                : card.billing_country || null
        const nextIssuerNotes =
            body.issuer_notes !== undefined || body.issuerNotes !== undefined
                ? cleanText(body.issuer_notes ?? body.issuerNotes, 300) || null
                : card.issuer_notes || null

        if (
            containsRawPan(nextLabel) ||
            containsRawPan(nextHolder) ||
            containsRawPan(nextBin6) ||
            containsRawPan(nextBillingAddress) ||
            containsRawPan(nextIssuerNotes)
        ) {
            return errorResponse("Never enter a full 13-19 digit card number in text fields.", 400, "pan_rejected")
        }
        if (nextBin6 && !/^\d{6}$/.test(nextBin6)) {
            return errorResponse("bin_first6 must be empty or exactly 6 digits.", 400)
        }

        let nextRevealUrl: string | null = card.secure_reveal_url || null
        if (body.secure_reveal_url !== undefined || body.secureRevealUrl !== undefined) {
            const rawUrl = cleanText(body.secure_reveal_url ?? body.secureRevealUrl, 500)
            if (!rawUrl) {
                nextRevealUrl = null
            } else {
                try {
                    const u = new URL(rawUrl)
                    if (u.protocol !== "https:") return errorResponse("secure_reveal_url must start with https://", 400)
                    nextRevealUrl = u.toString()
                } catch {
                    return errorResponse("secure_reveal_url must be a valid https:// URL.", 400)
                }
            }
        }

        let nextBtToken: string | null = card.bt_token_id || null
        if (body.bt_token_id !== undefined || body.btTokenId !== undefined) {
            const rawBt = cleanText(body.bt_token_id ?? body.btTokenId, 128)
            if (!rawBt) {
                nextBtToken = null
            } else if (!BT_TOKEN_RE.test(rawBt)) {
                return errorResponse("Invalid Basis Theory token ID format.", 400, "invalid_bt_token")
            } else {
                nextBtToken = rawBt
            }
        }

        const nextLimit =
            body.spending_limit_usd !== undefined || body.spendingLimitUsd !== undefined
                ? Number(body.spending_limit_usd ?? body.spendingLimitUsd)
                : card.spending_limit_usd
        if (!Number.isFinite(nextLimit) || nextLimit < 10) {
            return errorResponse("spending_limit_usd must be at least $10.", 400)
        }

        const nextModel =
            body.card_model !== undefined || body.cardModel !== undefined
                ? normalizeCardModel(cleanText(body.card_model ?? body.cardModel, 32))
                : normalizeCardModel(card.card_model)
        const nextReloadable =
            body.is_reloadable !== undefined || body.isReloadable !== undefined
                ? Boolean(body.is_reloadable ?? body.isReloadable)
                    ? 1
                    : 0
                : card.is_reloadable ?? 1
        const nextFeePct =
            body.topup_fee_pct !== undefined || body.topupFeePct !== undefined
                ? Math.max(0, Math.min(50, Number(body.topup_fee_pct ?? body.topupFeePct) || 0))
                : Number(card.topup_fee_pct ?? 0)

        const prevBalance = Number(card.balance_usd ?? 0)
        const now = new Date().toISOString()
        let delta = 0

        if (hasAmount) {
            const rawAmount = Number(body.balance_usd)
            if (!Number.isFinite(rawAmount)) {
                return errorResponse("Invalid balance_usd number.", 400)
            }
            if (mode === "delta") {
                delta = Number(rawAmount.toFixed(2))
                if (Number((prevBalance + delta).toFixed(2)) < 0) {
                    return errorResponse("Card balance cannot become negative.", 400, "negative_balance")
                }
            } else {
                const target = Number(rawAmount.toFixed(2))
                if (target < 0) {
                    return errorResponse("Card balance cannot be negative.", 400, "negative_balance")
                }
                delta = Number((target - prevBalance).toFixed(2))
            }
        }

        // Atomic SQL balance update in delta mode prevents lost updates
        const balanceSqlExpr = hasAmount
            ? mode === "delta"
                ? "ROUND(balance_usd + ?, 2)"
                : "?"
            : "balance_usd"
        const balanceBindVal = hasAmount
            ? mode === "delta"
                ? delta
                : Number(Number(body.balance_usd).toFixed(2))
            : null

        const updateSql = `UPDATE cards SET
            ${hasAmount ? `balance_usd = ${balanceSqlExpr},` : ""}
            status = ?,
            label = ?,
            spending_limit_usd = ?,
            card_model = ?,
            is_reloadable = ?,
            topup_fee_pct = ?,
            bin_first6 = ?,
            cardholder_name = ?,
            billing_address = ?,
            billing_city = ?,
            billing_state = ?,
            billing_zip = ?,
            billing_country = ?,
            issuer_notes = ?,
            secure_reveal_url = ?,
            bt_token_id = ?,
            updated_at = ?
            WHERE id = ?${hasAmount && mode === "delta" ? " AND ROUND(balance_usd + ?, 2) >= 0" : ""}`

        const bindParams: unknown[] = []
        if (hasAmount) bindParams.push(balanceBindVal)
        bindParams.push(
            finalStatus,
            nextLabel,
            Number(nextLimit.toFixed(2)),
            nextModel,
            nextReloadable,
            Number(nextFeePct.toFixed(2)),
            nextBin6,
            nextHolder,
            nextBillingAddress,
            nextBillingCity,
            nextBillingState,
            nextBillingZip,
            nextBillingCountry,
            nextIssuerNotes,
            nextRevealUrl,
            nextBtToken,
            now,
            card.id
        )
        if (hasAmount && mode === "delta") bindParams.push(delta)

        const updRes = await env.DB.prepare(updateSql).bind(...bindParams).run()
        if ((updRes.meta?.changes ?? 0) !== 1) {
            return errorResponse("Unable to apply balance update (insufficient card balance).", 400, "negative_balance")
        }

        // Always write a ledger transaction whenever card balance changes
        if (delta !== 0) {
            const txType = delta > 0 ? "deposit" : "fee"
            const desc = reason ? `Balance adjustment: ${reason}` : "Manual operator balance adjustment"
            await env.DB
                .prepare(
                    `INSERT INTO transactions (id, user_id, order_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                     VALUES (?, ?, NULL, ?, ?, ?, 'USD', ?, NULL, 'completed', ?, ?)`
                )
                .bind(generateId("txn"), card.user_id, card.id, txType, Math.abs(delta), `${card.brand} •••• ${card.last4}`, desc, now)
                .run()
        }

        const refreshed = await env.DB
            .prepare("SELECT balance_usd, status FROM cards WHERE id = ? LIMIT 1")
            .bind(card.id)
            .first<{ balance_usd: number; status: string }>()
        const finalBalance = Number(refreshed?.balance_usd ?? prevBalance + delta)

        context.waitUntil(
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "update_card_balance_or_details",
                targetType: "card",
                targetId: card.id,
                details: {
                    previousBalance: prevBalance,
                    newBalance: finalBalance,
                    delta,
                    status: finalStatus,
                    reason: reason || null,
                    billingZip: nextBillingZip,
                },
                ipAddress: getClientIp(request),
            })
        )

        return jsonResponse({
            ok: true,
            card: {
                id: card.id,
                balance_usd: finalBalance,
                status: finalStatus,
                previous_balance_usd: prevBalance,
                delta_usd: delta,
            },
        })
    } catch {
        return errorResponse("Unable to update card right now.", 500)
    }
}
