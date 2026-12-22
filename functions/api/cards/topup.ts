import { getAuthenticatedUser } from "../_lib/auth"
import { CATALOG_NETWORKS } from "../_lib/catalog"
import { generateId } from "../_lib/crypto"
import { getKycLimits, getRolling30DayOrderTotal } from "../_lib/db"
import { renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "../_lib/email"
import { errorResponse, getClientIp, jsonResponse, parsePaymentReference, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, CardRow, TopupRequestRow } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view top-up requests.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, card_id, network, requested_amount_usd, verified_amount_usd, tx_hash, tx_link, status, operator_note, reviewed_by, reviewed_at, created_at, updated_at
                 FROM topup_requests
                 WHERE user_id = ?
                 ORDER BY created_at DESC
                 LIMIT 50`
            )
            .bind(user.id)
            .all<TopupRequestRow>()

        return jsonResponse({
            ok: true,
            topups: (results || []).map((t) => ({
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
        return errorResponse("Unable to load top-up requests right now.", 500)
    }
}

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to request a card top-up.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `topup:${user.id}:${ip}`, 15, 600)
        if (!rl.allowed) {
            return errorResponse("Too many top-up requests. Please wait a few minutes.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const cardId = typeof body.cardId === "string" ? body.cardId.trim() : ""
        const networkId = typeof body.network === "string" ? body.network.trim() : ""
        const amountRaw = Number(body.amountUsd ?? 0)
        const { txHash, txLink } = parsePaymentReference(body.txHash, body.txLink)

        if (!cardId) return errorResponse("Please select a card.", 400)
        const network = CATALOG_NETWORKS[networkId]
        if (!network) return errorResponse("Selected payment network is invalid.", 400, "invalid_network")
        if (!Number.isFinite(amountRaw) || amountRaw < 10 || amountRaw > 2500) {
            return errorResponse("Top-up amount must be between $10 and $2,500 USD.", 400, "invalid_amount")
        }
        if (!txHash && !txLink) {
            return errorResponse("Please provide a transaction hash or https:// explorer link.", 400, "tx_required")
        }

        // Verify card ownership
        const card = await env.DB
            .prepare("SELECT id, user_id, label, brand, last4, status FROM cards WHERE id = ? AND user_id = ? LIMIT 1")
            .bind(cardId, user.id)
            .first<CardRow>()
        if (!card) return errorResponse("Card not found.", 404, "card_not_found")
        if (card.status !== "active") {
            return errorResponse("Only active cards can receive top-ups.", 400, "card_not_active")
        }

        const amountUsd = Number(amountRaw.toFixed(2))
        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)
        const usedMonthly = await getRolling30DayOrderTotal(env.DB, user.id)

        if (amountUsd > limits.perOrderUsd || usedMonthly + amountUsd > limits.monthly30dUsd) {
            return jsonResponse(
                {
                    error:
                        tier >= 1
                            ? `This top-up exceeds your Tier 1 limit ($${limits.perOrderUsd.toLocaleString()}/request, $${limits.monthly30dUsd.toLocaleString()}/30d).`
                            : `Unverified accounts (Tier 0) are limited to $${limits.perOrderUsd}/request and $${limits.monthly30dUsd}/30d. Please complete KYC verification for higher limits.`,
                    code: "kyc_required",
                },
                403
            )
        }

        const id = generateId("top")
        const txId = generateId("txn")
        const now = new Date().toISOString()
        const txRef = txHash || txLink || null

        await env.DB.batch([
            env.DB
                .prepare(
                    `INSERT INTO topup_requests (id, user_id, card_id, network, requested_amount_usd, tx_hash, tx_link, status, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?)`
                )
                .bind(id, user.id, card.id, network.label, amountUsd, txHash, txLink, now, now),
            env.DB
                .prepare(
                    `INSERT INTO transactions (id, user_id, order_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                     VALUES (?, ?, ?, 'deposit', ?, 'USD', ?, ?, 'pending', ?, ?)`
                )
                .bind(txId, user.id, id, amountUsd, network.label, txRef, `Card top-up: ${card.label} (•••• ${card.last4})`, now),
        ])

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        await sendEmail(env, {
            to: notifyTo,
            replyTo: user.email,
            subject: `[Vcartone Top-Up] ${id} — $${amountUsd.toFixed(2)} (${card.brand} •••• ${card.last4})`,
            html: renderBrandedEmail({
                preheader: `New card top-up request ${id} — $${amountUsd.toFixed(2)}`,
                badge: "Top-Up Request",
                title: "New card top-up submitted",
                bodyHtml: `
                    ${renderSummaryTable([
                        { label: "Top-Up ID", value: id, monospace: true },
                        { label: "Customer", value: `${user.name} (${user.email})` },
                        { label: "Card", value: `${card.label} · ${card.brand} •••• ${card.last4}` },
                        { label: "Requested Amount", value: `$${amountUsd.toFixed(2)} USD` },
                        { label: "Network", value: network.label },
                        { label: "TX Hash", value: txHash || "—", monospace: Boolean(txHash) },
                        { label: "Explorer Link", value: txLink || "—", monospace: Boolean(txLink) },
                    ])}
                    ${renderPrimaryButton("Review in Operator Console", "https://vcartone.com/ops")}
                `,
            }),
            text: `New top-up request ${id}\nCustomer: ${user.name} (${user.email})\nCard: ${card.label} (${card.brand} **** ${card.last4})\nRequested: $${amountUsd.toFixed(2)} USD\nNetwork: ${network.label}\nTX Hash: ${txHash || "-"}\nExplorer Link: ${txLink || "-"}\nReview: https://vcartone.com/ops`,
        })

        return jsonResponse(
            {
                ok: true,
                topup: {
                    id,
                    cardId: card.id,
                    network: network.label,
                    requestedAmountUsd: amountUsd,
                    verifiedAmountUsd: null,
                    txHash,
                    txLink,
                    status: "pending_review",
                    operatorNote: null,
                    reviewedAt: null,
                    createdAt: now,
                },
            },
            201
        )
    } catch {
        return errorResponse("Unable to submit top-up request right now.", 500)
    }
}
