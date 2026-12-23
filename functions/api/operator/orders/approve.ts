import { normalizeCardModel, requireAdmin } from "../../_lib/auth"
import { findCatalogPlan } from "../../_lib/catalog"
import { generateId } from "../../_lib/crypto"
import { writeAuditLog } from "../../_lib/db"
import { escapeHtml, renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, OrderRow, UserRow } from "../../_lib/types"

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

        const orderId = cleanText(body.order_id ?? body.orderId, 64)
        const brand = body.brand === "Mastercard" ? "Mastercard" : body.brand === "Visa" ? "Visa" : null
        const last4Raw = cleanText(body.last4, 32).replace(/\D/g, "")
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
        const label = cleanText(body.label, 80)
        const initialBalance = Number(body.initial_balance_usd ?? body.initialBalanceUsd ?? 0)
        const spendingLimit = Number(body.spending_limit_usd ?? body.spendingLimitUsd ?? 5000)
        const note = cleanText(body.note, 400)

        if (!orderId) return errorResponse("Missing order_id.", 400)
        if (!brand) return errorResponse("Brand must be Visa or Mastercard.", 400)
        if (
            containsRawPan(String(body.last4 || "")) ||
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
        if (last4Raw.length !== 4) return errorResponse("last4 must be exactly 4 digits (NOT CVV).", 400)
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
        if (!Number.isInteger(expYear) || expYear < 2025 || expYear > 2050) {
            return errorResponse("exp_year must be a 4-digit year between 2025 and 2050.", 400)
        }
        if (!Number.isFinite(initialBalance) || initialBalance < 0 || initialBalance > 500_000) {
            return errorResponse("Invalid initial_balance_usd.", 400)
        }
        if (!Number.isFinite(spendingLimit) || spendingLimit < 10 || spendingLimit > 2_000_000) {
            return errorResponse("Invalid spending_limit_usd.", 400)
        }

        const order = await env.DB
            .prepare("SELECT * FROM orders WHERE id = ? LIMIT 1")
            .bind(orderId)
            .first<OrderRow>()
        if (!order) return errorResponse("Order not found.", 404)
        if (order.status === "fulfilled") {
            return errorResponse("Order has already been fulfilled.", 409, "already_fulfilled")
        }
        if (order.status === "cancelled") {
            return errorResponse("Cannot approve a cancelled order.", 409, "order_cancelled")
        }

        const planMeta = findCatalogPlan(order.plan_id || order.plan)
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

        const now = new Date().toISOString()
        const mergedNote = note ? (order.notes ? `${order.notes} | Operator: ${note}` : `Operator: ${note}`) : order.notes

        // Atomic conditional state transition prevents duplicate card issuance on concurrent clicks
        const lockRes = await env.DB
            .prepare(
                "UPDATE orders SET status = 'fulfilled', notes = ?, updated_at = ? WHERE id = ? AND status IN ('awaiting_payment', 'pending_review')"
            )
            .bind(mergedNote || null, now, order.id)
            .run()

        if ((lockRes.meta?.changes ?? 0) !== 1) {
            return errorResponse("Order was already processed by another request.", 409, "already_processed")
        }

        const cardId = generateId("crd")
        const finalLabel = label || order.plan
        const roundedBal = Number(initialBalance.toFixed(2))
        const roundedLimit = Number(spendingLimit.toFixed(2))

        await env.DB.batch([
            env.DB
                .prepare(
                    `INSERT INTO cards (
                        id, user_id, order_id, plan_id, card_model, is_reloadable, topup_fee_pct,
                        label, brand, bin_first6, last4, cardholder_name,
                        billing_address, billing_city, billing_state, billing_zip, billing_country, issuer_notes,
                        secure_reveal_url, bt_token_id, exp_month, exp_year, currency, status, balance_usd, spending_limit_usd, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', 'active', ?, ?, ?, ?)`
                )
                .bind(
                    cardId,
                    order.user_id,
                    order.id,
                    order.plan_id || (planMeta ? planMeta.id : null),
                    cardModel,
                    isReloadable,
                    Number(topupFeePct.toFixed(2)),
                    finalLabel,
                    brand,
                    binFirst6Raw || null,
                    last4Raw,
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
            env.DB
                .prepare("UPDATE transactions SET status = 'completed', card_id = ? WHERE order_id = ? AND type = 'card_order'")
                .bind(cardId, order.id),
        ])

        const customer = await env.DB
            .prepare("SELECT id, name, email, email_orders_opt_in FROM users WHERE id = ? LIMIT 1")
            .bind(order.user_id)
            .first<Pick<UserRow, "id" | "name" | "email" | "email_orders_opt_in">>()

        const origin = getAppOrigin(env, request.url)
        const tasks: Promise<unknown>[] = [
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "approve_order_issue_card",
                targetType: "order",
                targetId: order.id,
                details: { cardId, brand, last4: last4Raw, initialBalance: roundedBal, cardModel, isReloadable: Boolean(isReloadable) },
                ipAddress: getClientIp(request),
            }),
        ]

        if (customer && customer.email_orders_opt_in !== 0) {
            const billingSummary = [billingAddress, billingCity, billingState, billingZip, billingCountry].filter(Boolean).join(", ")
            tasks.push(
                sendEmail(env, {
                    to: customer.email,
                    subject: `Your Vcartone card is ready — ${finalLabel} (${order.id})`,
                    html: renderBrandedEmail({
                        appOrigin: origin,
                        preheader: `Your ${brand} card ending in ${last4Raw} is now active`,
                        badge: "Card Issued",
                        title: "Your card has been approved",
                        bodyHtml: `
                            <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(customer.name)}, your payment has been verified and your card is now active in your dashboard.</p>
                            ${renderSummaryTable([
                                { label: "Order ID", value: order.id, monospace: true },
                                { label: "Card", value: `${finalLabel} (${brand} •••• ${last4Raw})` },
                                { label: "Expiry", value: `${String(expMonth).padStart(2, "0")}/${String(expYear).slice(-2)}` },
                                { label: "Starting Balance", value: `$${roundedBal.toFixed(2)} USD` },
                                { label: "Spending Limit", value: `$${roundedLimit.toLocaleString()} USD` },
                                ...(billingZip ? [{ label: "Billing ZIP", value: billingZip, monospace: true }] : []),
                                ...(billingSummary ? [{ label: "Billing Address", value: billingSummary }] : []),
                            ])}
                            ${note ? `<p style="margin:8px 0 0 0;color:#64748B;font-size:13.5px;">Note: ${escapeHtml(note)}</p>` : ""}
                            ${renderPrimaryButton("View My Card & Billing Details", `${origin}/account?tab=cards`)}
                        `,
                    }),
                    text: `Hi ${customer.name}, your payment for ${order.id} has been verified and your ${brand} card ending in ${last4Raw} is now active. Balance: $${roundedBal.toFixed(2)} USD. View at ${origin}/account?tab=cards`,
                })
            )
        }

        context.waitUntil(Promise.all(tasks))

        return jsonResponse({ ok: true, orderId: order.id, cardId, status: "fulfilled" })
    } catch {
        return errorResponse("Unable to approve order right now.", 500)
    }
}
