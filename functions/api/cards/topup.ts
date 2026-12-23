import { getAuthenticatedUser } from "../_lib/auth"
import { CATALOG_NETWORKS, findCatalogPlan } from "../_lib/catalog"
import { generateId } from "../_lib/crypto"
import { getKycLimits, getRolling30DayOrderTotal } from "../_lib/db"
import { renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "../_lib/email"
import { errorResponse, getAppOrigin, getClientIp, jsonResponse, parsePaymentReference, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, CardRow, TopupRequestRow } from "../_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view top-up requests.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, card_id, network, requested_amount_usd, fee_pct, fee_usd, total_due_usd, verified_amount_usd, tx_hash, tx_link, status, operator_note, reviewed_by, reviewed_at, created_at, updated_at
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
        if (!Number.isFinite(amountRaw) || amountRaw < 10 || amountRaw > 100_000) {
            return errorResponse("Top-up load amount must be between $10 and $100,000 USD.", 400, "invalid_amount")
        }
        if (!txHash && !txLink) {
            return errorResponse("Please provide a transaction hash or https:// explorer link.", 400, "tx_required")
        }

        // Verify card ownership, active status, and reloadability
        const card = await env.DB
            .prepare(
                "SELECT id, user_id, plan_id, is_reloadable, topup_fee_pct, label, brand, last4, status FROM cards WHERE id = ? AND user_id = ? LIMIT 1"
            )
            .bind(cardId, user.id)
            .first<CardRow>()
        if (!card) return errorResponse("Card not found.", 404, "card_not_found")
        if (card.is_reloadable === 0) {
            return errorResponse(
                "This card is a one-time non-reloadable card and cannot be topped up. Please order a new card.",
                400,
                "card_not_reloadable"
            )
        }
        if (card.status !== "active") {
            return errorResponse("Only active cards can receive top-ups. Unfreeze your card first.", 400, "card_not_active")
        }

        const planMeta = findCatalogPlan(card.plan_id || card.label)
        const feePct =
            card.topup_fee_pct !== undefined && card.topup_fee_pct !== null
                ? Number(card.topup_fee_pct)
                : planMeta
                  ? planMeta.topUpFeePct
                  : 0
        const requestedLoadUsd = Number(amountRaw.toFixed(2))
        const feeUsd = Number(((requestedLoadUsd * feePct) / 100).toFixed(2))
        const totalDueUsd = Number((requestedLoadUsd + feeUsd).toFixed(2))

        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)
        const usedMonthly = await getRolling30DayOrderTotal(env.DB, user.id)

        if (totalDueUsd > limits.perOrderUsd || usedMonthly + totalDueUsd > limits.monthly30dUsd) {
            return jsonResponse(
                {
                    error:
                        tier >= 2
                            ? `This top-up ($${totalDueUsd.toFixed(2)}) exceeds your Tier 2 limit ($${limits.perOrderUsd.toLocaleString()}/request, $${limits.monthly30dUsd.toLocaleString()}/30d).`
                            : tier === 1
                              ? `This top-up ($${totalDueUsd.toFixed(2)}) exceeds your Tier 1 limit ($${limits.perOrderUsd.toLocaleString()}/request, $${limits.monthly30dUsd.toLocaleString()}/30d). Contact support for Tier 2 Business/VIP limits.`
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
                    `INSERT INTO topup_requests (id, user_id, card_id, network, requested_amount_usd, fee_pct, fee_usd, total_due_usd, tx_hash, tx_link, status, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?)`
                )
                .bind(id, user.id, card.id, network.label, requestedLoadUsd, feePct, feeUsd, totalDueUsd, txHash, txLink, now, now),
            env.DB
                .prepare(
                    `INSERT INTO transactions (id, user_id, order_id, topup_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                     VALUES (?, ?, NULL, ?, ?, 'deposit', ?, 'USD', ?, ?, 'pending', ?, ?)`
                )
                .bind(txId, user.id, id, card.id, requestedLoadUsd, network.label, txRef, `Card top-up: ${card.label} (•••• ${card.last4})`, now),
        ])

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)

        context.waitUntil(
            sendEmail(env, {
                to: notifyTo,
                replyTo: user.email,
                subject: `[Vcartone Top-Up] ${id} — Load $${requestedLoadUsd.toFixed(2)} (Paid $${totalDueUsd.toFixed(2)} · ${card.brand} •••• ${card.last4})`,
                html: renderBrandedEmail({
                    appOrigin: origin,
                    preheader: `New card top-up request ${id} — Load $${requestedLoadUsd.toFixed(2)}`,
                    badge: "Top-Up Request",
                    title: "New card top-up submitted",
                    bodyHtml: `
                        ${renderSummaryTable([
                            { label: "Top-Up ID", value: id, monospace: true },
                            { label: "Customer", value: `${user.name} (${user.email})` },
                            { label: "Card", value: `${card.label} · ${card.brand} •••• ${card.last4}` },
                            { label: "Card Load Amount", value: `$${requestedLoadUsd.toFixed(2)} USD` },
                            { label: `Top-Up Fee (${feePct}%)`, value: `$${feeUsd.toFixed(2)} USD` },
                            { label: "Expected On-Chain Total", value: `$${totalDueUsd.toFixed(2)} USD` },
                            { label: "Network", value: network.label },
                            { label: "TX Hash", value: txHash || "—", monospace: Boolean(txHash) },
                            { label: "Explorer Link", value: txLink || "—", monospace: Boolean(txLink) },
                        ])}
                        ${renderPrimaryButton("Review in Operator Console", `${origin}/ops`)}
                    `,
                }),
                text: `New top-up request ${id}\nCustomer: ${user.name} (${user.email})\nCard: ${card.label} (${card.brand} **** ${card.last4})\nCard Load: $${requestedLoadUsd.toFixed(2)} USD\nFee (${feePct}%): $${feeUsd.toFixed(2)} USD\nExpected Total Paid: $${totalDueUsd.toFixed(2)} USD\nNetwork: ${network.label}\nTX Hash: ${txHash || "-"}\nExplorer Link: ${txLink || "-"}\nReview: ${origin}/ops`,
            })
        )

        return jsonResponse(
            {
                ok: true,
                topup: {
                    id,
                    cardId: card.id,
                    network: network.label,
                    requestedAmountUsd: requestedLoadUsd,
                    feePct,
                    feeUsd,
                    totalDueUsd,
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
