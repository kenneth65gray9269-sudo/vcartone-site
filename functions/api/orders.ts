import { getAuthenticatedUser, toPublicOrder } from "./_lib/auth"
import { CATALOG_NETWORKS, CATALOG_PLANS } from "./_lib/catalog"
import { generateId } from "./_lib/crypto"
import { getKycLimits, getRolling30DayOrderTotal } from "./_lib/db"
import { escapeHtml, renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getClientIp, jsonResponse, parsePaymentReference, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, OrderRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your orders.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT id, user_id, plan, network, amount_usd, wallet_address, tx_hash, tx_link, status, notes, created_at, updated_at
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
        const { txHash, txLink } = parsePaymentReference(body.txHash, body.txLink)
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

        // Server-side KYC limit enforcement
        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)
        const usedMonthly = await getRolling30DayOrderTotal(env.DB, user.id)

        if (totalUsd > limits.perOrderUsd) {
            return jsonResponse(
                {
                    error:
                        tier >= 1
                            ? `This order ($${totalUsd.toFixed(2)}) exceeds the Tier 1 per-order limit of $${limits.perOrderUsd.toLocaleString()}.`
                            : `Unverified accounts (Tier 0) are limited to $${limits.perOrderUsd} per order. Please complete KYC verification in your Account dashboard to unlock higher limits.`,
                    code: "kyc_required",
                    limit_per_order: limits.perOrderUsd,
                    limit_monthly: limits.monthly30dUsd,
                    used_monthly: usedMonthly,
                },
                403
            )
        }

        if (usedMonthly + totalUsd > limits.monthly30dUsd) {
            return jsonResponse(
                {
                    error:
                        tier >= 1
                            ? `This order exceeds your rolling 30-day Tier 1 limit of $${limits.monthly30dUsd.toLocaleString()} (used: $${usedMonthly.toFixed(2)}).`
                            : `This order exceeds your rolling 30-day Tier 0 limit of $${limits.monthly30dUsd} (used: $${usedMonthly.toFixed(2)}). Please submit KYC verification in your Account dashboard.`,
                    code: "kyc_required",
                    limit_per_order: limits.perOrderUsd,
                    limit_monthly: limits.monthly30dUsd,
                    used_monthly: usedMonthly,
                },
                403
            )
        }

        const status: OrderRow["status"] = txHash || txLink ? "pending_review" : "awaiting_payment"
        const id = generateId("ord")
        const txId = generateId("txn")
        const now = new Date().toISOString()

        await env.DB.batch([
            env.DB
                .prepare(
                    `INSERT INTO orders (id, user_id, plan, network, amount_usd, wallet_address, tx_hash, tx_link, status, notes, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                )
                .bind(id, user.id, plan.name, network.label, totalUsd, network.walletAddress, txHash, txLink, status, notes || null, now, now),
            env.DB
                .prepare(
                    `INSERT INTO transactions (id, user_id, order_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                     VALUES (?, ?, ?, 'card_order', ?, 'USD', ?, ?, 'pending', ?, ?)`
                )
                .bind(txId, user.id, id, totalUsd, network.label, txHash, `Card order: ${plan.name}`, now),
        ])

        const created: OrderRow = {
            id,
            user_id: user.id,
            plan: plan.name,
            network: network.label,
            amount_usd: totalUsd,
            wallet_address: network.walletAddress,
            tx_hash: txHash,
            tx_link: txLink,
            status,
            notes: notes || null,
            created_at: now,
            updated_at: now,
        }

        // Send operator notification + customer receipt (best-effort, non-blocking failure)
        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        await sendEmail(env, {
            to: notifyTo,
            replyTo: user.email,
            subject: `[Vcartone New Order] ${id} — ${plan.name} ($${totalUsd.toFixed(2)})`,
            html: renderBrandedEmail({
                preheader: `New card order ${id} — $${totalUsd.toFixed(2)} USD`,
                badge: "Operator Alert",
                title: "New card order submitted",
                bodyHtml: `
                    ${renderSummaryTable([
                        { label: "Order ID", value: id, monospace: true },
                        { label: "Customer", value: `${user.name} (${user.email})` },
                        { label: "Plan", value: plan.name },
                        { label: "Amount", value: `$${totalUsd.toFixed(2)} USD` },
                        { label: "Network", value: network.label },
                        { label: "Status", value: status },
                        { label: "TX Hash", value: txHash || "Not provided yet", monospace: Boolean(txHash) },
                        { label: "Explorer Link", value: txLink || "—", monospace: Boolean(txLink) },
                        { label: "Notes", value: notes || "—" },
                    ])}
                `,
            }),
            text: `New order ${id}\nCustomer: ${user.name} (${user.email})\nPlan: ${plan.name}\nAmount: $${totalUsd.toFixed(2)} USD\nNetwork: ${network.label}\nStatus: ${status}\nTX Hash: ${txHash || "None"}\nExplorer Link: ${txLink || "-"}\nNotes: ${notes || "-"}\n\n© 2020–2026 Vcartone · vcartone.com · info@vcartone.com · support@vcartone.com`,
        })

        if (user.email_orders_opt_in !== 0) {
            await sendEmail(env, {
                to: user.email,
                subject: `Order received — ${plan.name} (${id})`,
                html: renderBrandedEmail({
                    preheader: `Order ${id} received for ${plan.name}`,
                    badge: "Order Receipt",
                    title: "Order received",
                    bodyHtml: `
                        <p style="margin:0 0 12px 0;color:#334155;font-size:14.5px;line-height:1.6;">Hi ${escapeHtml(user.name)}, we&rsquo;ve recorded your virtual card order and our team will verify your payment shortly.</p>
                        ${renderSummaryTable([
                            { label: "Order ID", value: id, monospace: true },
                            { label: "Plan", value: plan.name },
                            { label: "Total", value: `$${totalUsd.toFixed(2)} USD` },
                            { label: "Network", value: network.label },
                            { label: "TX Hash", value: txHash || "Not provided yet", monospace: Boolean(txHash) },
                            { label: "Status", value: status },
                        ])}
                        <p style="margin:6px 0 0 0;color:#64748B;font-size:13.5px;line-height:1.55;">You can track your order status anytime inside your Vcartone Account dashboard.</p>
                        ${renderPrimaryButton("View Order in Dashboard", "https://vcartone.com/account?tab=orders")}
                    `,
                }),
                text: `Hi ${user.name}, we received your order ${id} for ${plan.name} ($${totalUsd.toFixed(2)} USD via ${network.label}). Status: ${status}. Track it at https://vcartone.com/account.\n\n© 2020–2026 Vcartone · vcartone.com · info@vcartone.com · support@vcartone.com`,
            })
        }

        return jsonResponse({ ok: true, order: toPublicOrder(created) }, 201)
    } catch {
        return errorResponse("Unable to submit order right now.", 500)
    }
}
