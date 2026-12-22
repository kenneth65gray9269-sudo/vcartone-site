import { getAuthenticatedUser, toPublicOrder } from "./_lib/auth"
import { CATALOG_NETWORKS, CATALOG_PLANS } from "./_lib/catalog"
import { generateId } from "./_lib/crypto"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, OrderRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your orders.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, plan, network, amount_usd, wallet_address, tx_hash, status, notes, created_at, updated_at
                 FROM orders
                 WHERE user_id = ?
                 ORDER BY created_at DESC`
            )
            .bind(user.id)
            .all<OrderRow>()

        return jsonResponse({ ok: true, orders: (results || []).map(toPublicOrder) })
    } catch {
        return errorResponse("Unable to load orders right now.", 500)
    }
}

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in before placing an order.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `order:${user.id}:${ip}`, 15, 600)
        if (!rl.allowed) {
            return errorResponse("Too many order submissions. Please wait a few minutes.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const planId = cleanText(body.plan, 64)
        const networkId = cleanText(body.network, 64)
        const txHashRaw = cleanText(body.txHash, 140)
        const notes = cleanText(body.notes, 500)
        const initialLoadRaw = Number(body.initialLoadUsd ?? 0)

        const plan = CATALOG_PLANS[planId]
        const network = CATALOG_NETWORKS[networkId]

        if (!plan) return errorResponse("Selected card plan is invalid.", 400, "invalid_plan")
        if (!network) return errorResponse("Selected payment network is invalid.", 400, "invalid_network")
        if (!Number.isFinite(initialLoadRaw) || initialLoadRaw < 0 || initialLoadRaw > 50_000) {
            return errorResponse("Initial load amount must be between $0 and $50,000.", 400, "invalid_amount")
        }

        const topUpFee = Number(((initialLoadRaw * plan.topUpFeePct) / 100).toFixed(2))
        const totalUsd = Number((plan.issuanceFeeUsd + initialLoadRaw + topUpFee).toFixed(2))
        const txHash = txHashRaw.length >= 6 ? txHashRaw : null
        const status: OrderRow["status"] = txHash ? "pending_review" : "awaiting_payment"

        const id = generateId("ord")
        const now = new Date().toISOString()

        await env.DB
            .prepare(
                `INSERT INTO orders (id, user_id, plan, network, amount_usd, wallet_address, tx_hash, status, notes, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
                id,
                user.id,
                plan.name,
                network.label,
                totalUsd,
                network.walletAddress,
                txHash,
                status,
                notes || null,
                now,
                now
            )
            .run()

        const created: OrderRow = {
            id,
            user_id: user.id,
            plan: plan.name,
            network: network.label,
            amount_usd: totalUsd,
            wallet_address: network.walletAddress,
            tx_hash: txHash,
            status,
            notes: notes || null,
            created_at: now,
            updated_at: now,
        }

        return jsonResponse({ ok: true, order: toPublicOrder(created) }, 201)
    } catch {
        return errorResponse("Unable to submit order right now.", 500)
    }
}
