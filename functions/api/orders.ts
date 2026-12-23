import { ORDER_SELECT_COLS, getAuthenticatedUser, toPublicOrder } from "./_lib/auth"
import { CATALOG_NETWORKS, CATALOG_PLANS } from "./_lib/catalog"
import { generateId } from "./_lib/crypto"
import { getKycLimits, getRolling30DayOrderTotal } from "./_lib/db"
import { escapeHtml, renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, parsePaymentReference, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, OrderRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your orders.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT ${ORDER_SELECT_COLS}
                 FROM orders
                 WHERE user_id = ?
                 ORDER BY created_at DESC
                 LIMIT 100`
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

        const shippingName = cleanText(body.shippingName ?? body.shipping_name, 120) || null
        const shippingAddress = cleanText(body.shippingAddress ?? body.shipping_address, 240) || null
        const shippingCity = cleanText(body.shippingCity ?? body.shipping_city, 100) || null
        const shippingPostalCode = cleanText(body.shippingPostalCode ?? body.shipping_postal_code, 40) || null
        const shippingCountry = cleanText(body.shippingCountry ?? body.shipping_country, 80) || null
        const shippingPhone = cleanText(body.shippingPhone ?? body.shipping_phone, 40) || null

        const plan = CATALOG_PLANS[planId]
        const network = CATALOG_NETWORKS[networkId]

        if (!plan) return errorResponse("Selected card plan is invalid.", 400, "invalid_plan")
        if (!network) return errorResponse("Selected payment network is invalid.", 400, "invalid_network")
        if (!Number.isFinite(initialLoadRaw) || initialLoadRaw < 0 || initialLoadRaw > 100_000) {
            return errorResponse("Initial load amount must be between $0 and $100,000.", 400, "invalid_amount")
        }

        if (plan.requiresShipping) {
            if (!shippingName || !shippingAddress || !shippingCity || !shippingPostalCode || !shippingCountry) {
                return errorResponse(
                    "Please enter complete delivery recipient name, street address, city, postal/ZIP code, and country for physical/metal card shipping.",
                    400,
                    "shipping_required"
                )
            }
        }

        const initialLoadUsd = Number(initialLoadRaw.toFixed(2))
        const topUpFee = Number(((initialLoadUsd * plan.topUpFeePct) / 100).toFixed(2))
        const totalUsd = Number((plan.issuanceFeeUsd + initialLoadUsd + topUpFee).toFixed(2))

        // Cap open unpaid orders per user so spam drafts cannot pile up
        const unpaidCountRow = await env.DB
            .prepare("SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND status = 'awaiting_payment'")
            .bind(user.id)
            .first<{ cnt: number }>()
        if ((unpaidCountRow?.cnt ?? 0) >= 5 && !txHash && !txLink) {
            return errorResponse(
                "You already have 5 unpaid orders awaiting payment. Please attach a payment TX hash or cancel an unpaid order in your dashboard first.",
                400,
                "too_many_unpaid_orders"
            )
        }

        // Server-side KYC limit enforcement
        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)
        const usedMonthly = await getRolling30DayOrderTotal(env.DB, user.id)

        if (totalUsd > limits.perOrderUsd) {
            return jsonResponse(
                {
                    error:
                        tier >= 2
                            ? `This order ($${totalUsd.toFixed(2)}) exceeds the Tier 2 per-order limit of $${limits.perOrderUsd.toLocaleString()}.`
                            : tier === 1
                              ? `This order ($${totalUsd.toFixed(2)}) exceeds the Tier 1 per-order limit of $${limits.perOrderUsd.toLocaleString()}. Submit a Business/VIP Tier 2 request in KYC & Limits for higher volume.`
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
                        tier >= 2
                            ? `This order exceeds your rolling 30-day Tier 2 limit of $${limits.monthly30dUsd.toLocaleString()} (used: $${usedMonthly.toFixed(2)}).`
                            : tier === 1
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
        const txRef = txHash || txLink || null

        await env.DB.batch([
            env.DB
                .prepare(
                    `INSERT INTO orders (
                        id, user_id, plan_id, plan, network, amount_usd, issuance_fee_usd, initial_load_usd, topup_fee_usd,
                        wallet_address, tx_hash, tx_link, status, notes,
                        shipping_name, shipping_address, shipping_city, shipping_postal_code, shipping_country, shipping_phone,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
                )
                .bind(
                    id,
                    user.id,
                    plan.id,
                    plan.name,
                    network.label,
                    totalUsd,
                    plan.issuanceFeeUsd,
                    initialLoadUsd,
                    topUpFee,
                    network.walletAddress,
                    txHash,
                    txLink,
                    status,
                    notes || null,
                    shippingName,
                    shippingAddress,
                    shippingCity,
                    shippingPostalCode,
                    shippingCountry,
                    shippingPhone,
                    now,
                    now
                ),
            env.DB
                .prepare(
                    `INSERT INTO transactions (id, user_id, order_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
                     VALUES (?, ?, ?, 'card_order', ?, 'USD', ?, ?, 'pending', ?, ?)`
                )
                .bind(txId, user.id, id, totalUsd, network.label, txRef, `Card order: ${plan.name}`, now),
        ])

        const created: OrderRow = {
            id,
            user_id: user.id,
            plan_id: plan.id,
            plan: plan.name,
            network: network.label,
            amount_usd: totalUsd,
            issuance_fee_usd: plan.issuanceFeeUsd,
            initial_load_usd: initialLoadUsd,
            topup_fee_usd: topUpFee,
            wallet_address: network.walletAddress,
            tx_hash: txHash,
            tx_link: txLink,
            status,
            notes: notes || null,
            shipping_name: shippingName,
            shipping_address: shippingAddress,
            shipping_city: shippingCity,
            shipping_postal_code: shippingPostalCode,
            shipping_country: shippingCountry,
            shipping_phone: shippingPhone,
            created_at: now,
            updated_at: now,
        }

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)
        const shippingSummary = shippingAddress
            ? `${shippingName || user.name}, ${shippingAddress}, ${shippingCity || ""} ${shippingPostalCode || ""}, ${shippingCountry || ""}${shippingPhone ? ` (${shippingPhone})` : ""}`
            : null

        const emailTasks: Promise<unknown>[] = [
            sendEmail(env, {
                to: notifyTo,
                replyTo: user.email,
                subject: `[Vcartone New Order] ${id} — ${plan.name} ($${totalUsd.toFixed(2)} · Load $${initialLoadUsd.toFixed(2)})`,
                html: renderBrandedEmail({
                    appOrigin: origin,
                    preheader: `New card order ${id} — $${totalUsd.toFixed(2)} USD`,
                    badge: "Operator Alert",
                    title: "New card order submitted",
                    bodyHtml: `
                        ${renderSummaryTable([
                            { label: "Order ID", value: id, monospace: true },
                            { label: "Customer", value: `${user.name} (${user.email})` },
                            { label: "Plan", value: plan.name },
                            { label: "Issuance Fee", value: `$${plan.issuanceFeeUsd.toFixed(2)} USD` },
                            { label: "Card Initial Load", value: `$${initialLoadUsd.toFixed(2)} USD` },
                            { label: `Load Fee (${plan.topUpFeePct}%)`, value: `$${topUpFee.toFixed(2)} USD` },
                            { label: "Total Expected", value: `$${totalUsd.toFixed(2)} USD` },
                            { label: "Network", value: network.label },
                            { label: "Status", value: status },
                            { label: "TX Hash", value: txHash || "Not provided yet", monospace: Boolean(txHash) },
                            { label: "Explorer Link", value: txLink || "—", monospace: Boolean(txLink) },
                            ...(shippingSummary ? [{ label: "Shipping To", value: shippingSummary }] : []),
                            { label: "Notes", value: notes || "—" },
                        ])}
                        ${renderPrimaryButton("Review in Operator Console", `${origin}/ops`)}
                    `,
                }),
                text: `New order ${id}\nCustomer: ${user.name} (${user.email})\nPlan: ${plan.name}\nIssuance: $${plan.issuanceFeeUsd.toFixed(2)} | Card Load: $${initialLoadUsd.toFixed(2)} | Fee: $${topUpFee.toFixed(2)} | Total: $${totalUsd.toFixed(2)} USD\nNetwork: ${network.label}\nStatus: ${status}\nTX Hash: ${txHash || "None"}\nExplorer Link: ${txLink || "-"}\n${shippingSummary ? `Shipping: ${shippingSummary}\n` : ""}Notes: ${notes || "-"}`,
            }),
        ]

        if (user.email_orders_opt_in !== 0) {
            emailTasks.push(
                sendEmail(env, {
                    to: user.email,
                    subject: `Order received — ${plan.name} (${id})`,
                    html: renderBrandedEmail({
                        appOrigin: origin,
                        preheader: `Order ${id} received for ${plan.name}`,
                        badge: "Order Receipt",
                        title: "Order received",
                        bodyHtml: `
                            <p style="margin:0 0 12px 0;color:#334155;font-size:14.5px;line-height:1.6;">Hi ${escapeHtml(user.name)}, we&rsquo;ve recorded your card order. ${status === "awaiting_payment" ? "Once you send payment, paste your TX hash in your Orders tab to start verification." : "Our team will verify your payment and issue your card shortly."}</p>
                            ${renderSummaryTable([
                                { label: "Order ID", value: id, monospace: true },
                                { label: "Plan", value: plan.name },
                                { label: "Card Starting Load", value: `$${initialLoadUsd.toFixed(2)} USD` },
                                { label: "Total Due", value: `$${totalUsd.toFixed(2)} USD` },
                                { label: "Network", value: network.label },
                                { label: "TX Reference", value: txHash || txLink || "Awaiting payment proof", monospace: Boolean(txHash || txLink) },
                                { label: "Status", value: status },
                            ])}
                            ${renderPrimaryButton("View Order in Dashboard", `${origin}/account?tab=orders`)}
                        `,
                    }),
                    text: `Hi ${user.name}, we received your order ${id} for ${plan.name} ($${totalUsd.toFixed(2)} USD via ${network.label}). Status: ${status}. Track it at ${origin}/account?tab=orders.`,
                })
            )
        }

        context.waitUntil(Promise.all(emailTasks))

        return jsonResponse({ ok: true, order: toPublicOrder(created) }, 201)
    } catch {
        return errorResponse("Unable to submit order right now.", 500)
    }
}

export const onRequestPatch = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to update your order.", 401, "unauthorized")

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const orderId = cleanText(body.orderId ?? body.order_id, 64)
        const action = cleanText(body.action, 32).toLowerCase()
        if (!orderId) return errorResponse("orderId is required.", 400)

        const order = await env.DB
            .prepare(`SELECT ${ORDER_SELECT_COLS} FROM orders WHERE id = ? AND user_id = ? LIMIT 1`)
            .bind(orderId, user.id)
            .first<OrderRow>()

        if (!order) return errorResponse("Order not found.", 404, "order_not_found")
        if (order.status !== "awaiting_payment") {
            return errorResponse("Only unpaid orders in 'awaiting_payment' status can be modified.", 409, "invalid_order_state")
        }

        const now = new Date().toISOString()

        if (action === "cancel") {
            await env.DB.batch([
                env.DB
                    .prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'awaiting_payment'")
                    .bind(now, order.id, user.id),
                env.DB
                    .prepare("UPDATE transactions SET status = 'failed' WHERE order_id = ? AND type = 'card_order'")
                    .bind(order.id),
            ])
            const updated: OrderRow = { ...order, status: "cancelled", updated_at: now }
            return jsonResponse({ ok: true, order: toPublicOrder(updated), message: "Order cancelled." })
        }

        const { txHash, txLink } = parsePaymentReference(body.txHash, body.txLink)
        if (!txHash && !txLink) {
            return errorResponse("Please enter a valid transaction hash or https:// explorer link.", 400, "tx_required")
        }

        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)
        const usedMonthly = await getRolling30DayOrderTotal(env.DB, user.id)
        if (order.amount_usd > limits.perOrderUsd || usedMonthly + order.amount_usd > limits.monthly30dUsd) {
            return jsonResponse(
                {
                    error: "Submitting this payment exceeds your current rolling 30-day KYC limit. Please complete KYC verification first.",
                    code: "kyc_required",
                },
                403
            )
        }

        const txRef = txHash || txLink
        await env.DB.batch([
            env.DB
                .prepare(
                    "UPDATE orders SET status = 'pending_review', tx_hash = ?, tx_link = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'awaiting_payment'"
                )
                .bind(txHash, txLink, now, order.id, user.id),
            env.DB
                .prepare("UPDATE transactions SET tx_hash = ? WHERE order_id = ? AND type = 'card_order'")
                .bind(txRef, order.id),
        ])

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)
        context.waitUntil(
            sendEmail(env, {
                to: notifyTo,
                replyTo: user.email,
                subject: `[Vcartone Payment Proof Added] ${order.id} — ${order.plan} ($${order.amount_usd.toFixed(2)})`,
                html: renderBrandedEmail({
                    appOrigin: origin,
                    preheader: `Customer submitted payment proof for ${order.id}`,
                    badge: "Payment Submitted",
                    title: "Payment proof added to order",
                    bodyHtml: `
                        ${renderSummaryTable([
                            { label: "Order ID", value: order.id, monospace: true },
                            { label: "Customer", value: `${user.name} (${user.email})` },
                            { label: "Plan", value: order.plan },
                            { label: "Total Amount", value: `$${order.amount_usd.toFixed(2)} USD` },
                            { label: "Card Initial Load", value: `$${Number(order.initial_load_usd ?? 0).toFixed(2)} USD` },
                            { label: "TX Hash", value: txHash || "—", monospace: Boolean(txHash) },
                            { label: "Explorer Link", value: txLink || "—", monospace: Boolean(txLink) },
                        ])}
                        ${renderPrimaryButton("Verify & Issue Card", `${origin}/ops`)}
                    `,
                }),
                text: `Payment proof submitted for order ${order.id} by ${user.email}.\nTX: ${txHash || txLink || "-"}`,
            })
        )

        const updated: OrderRow = {
            ...order,
            tx_hash: txHash,
            tx_link: txLink,
            status: "pending_review",
            updated_at: now,
        }
        return jsonResponse({
            ok: true,
            order: toPublicOrder(updated),
            message: "Payment proof saved! Your order is now pending verification.",
        })
    } catch {
        return errorResponse("Unable to update order right now.", 500)
    }
}
