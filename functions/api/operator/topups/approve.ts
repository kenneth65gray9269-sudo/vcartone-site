import { requireAdmin } from "../../_lib/auth"
import { writeAuditLog } from "../../_lib/db"
import { escapeHtml, renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, CardRow, TopupRequestRow, UserRow } from "../../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const topupId = cleanText(body.topup_id ?? body.topupId, 64)
        const verifiedAmountRaw = Number(body.verified_amount_usd ?? body.verifiedAmountUsd)
        const note = cleanText(body.note, 400)

        if (!topupId) return errorResponse("Missing topup_id.", 400)
        if (!Number.isFinite(verifiedAmountRaw) || verifiedAmountRaw <= 0 || verifiedAmountRaw > 250_000) {
            return errorResponse("verified_amount_usd must be between $0.01 and $250,000.", 400)
        }

        const verifiedAmount = Number(verifiedAmountRaw.toFixed(2))
        const topup = await env.DB
            .prepare("SELECT * FROM topup_requests WHERE id = ? LIMIT 1")
            .bind(topupId)
            .first<TopupRequestRow>()
        if (!topup) return errorResponse("Top-up request not found.", 404)
        if (topup.status === "approved") {
            return errorResponse("This top-up has already been approved and credited.", 409, "already_approved")
        }
        if (topup.status === "rejected") {
            return errorResponse("Cannot approve a rejected top-up request.", 409, "topup_rejected")
        }

        const card = await env.DB
            .prepare("SELECT id, label, brand, last4, balance_usd FROM cards WHERE id = ? LIMIT 1")
            .bind(topup.card_id)
            .first<CardRow>()
        if (!card) return errorResponse("Target card not found.", 404)

        const now = new Date().toISOString()

        // First atomically claim the pending_review top-up so concurrent clicks can NEVER double-credit the card
        const lockRes = await env.DB
            .prepare(
                `UPDATE topup_requests
                 SET status = 'approved', verified_amount_usd = ?, operator_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
                 WHERE id = ? AND status = 'pending_review'`
            )
            .bind(verifiedAmount, note || null, auth.user.id, now, now, topup.id)
            .run()

        if ((lockRes.meta?.changes ?? 0) !== 1) {
            return errorResponse("Top-up request was already processed.", 409, "already_processed")
        }

        await env.DB.batch([
            env.DB
                .prepare("UPDATE cards SET balance_usd = ROUND(balance_usd + ?, 2), updated_at = ? WHERE id = ?")
                .bind(verifiedAmount, now, card.id),
            env.DB
                .prepare(
                    "UPDATE transactions SET status = 'completed', amount_usd = ?, card_id = ? WHERE (topup_id = ? OR order_id = ?) AND type = 'deposit'"
                )
                .bind(verifiedAmount, card.id, topup.id, topup.id),
        ])

        const updatedCard = await env.DB
            .prepare("SELECT balance_usd FROM cards WHERE id = ? LIMIT 1")
            .bind(card.id)
            .first<{ balance_usd: number }>()

        const newBalance = Number(updatedCard?.balance_usd ?? Number(card.balance_usd ?? 0) + verifiedAmount)

        const customer = await env.DB
            .prepare("SELECT name, email, email_orders_opt_in FROM users WHERE id = ? LIMIT 1")
            .bind(topup.user_id)
            .first<Pick<UserRow, "name" | "email" | "email_orders_opt_in">>()

        const origin = getAppOrigin(env, request.url)
        const tasks: Promise<unknown>[] = [
            writeAuditLog(env.DB, {
                actorUserId: auth.user.id,
                actorEmail: auth.user.email,
                action: "approve_topup",
                targetType: "topup",
                targetId: topup.id,
                details: { cardId: card.id, verifiedAmount, newBalance },
                ipAddress: getClientIp(request),
            }),
        ]

        if (customer && customer.email_orders_opt_in !== 0) {
            tasks.push(
                sendEmail(env, {
                    to: customer.email,
                    subject: `Card topped up — +$${verifiedAmount.toFixed(2)} USD (${card.brand} •••• ${card.last4})`,
                    html: renderBrandedEmail({
                        appOrigin: origin,
                        preheader: `$${verifiedAmount.toFixed(2)} credited to your ${card.brand} card`,
                        badge: "Balance Credited",
                        title: "Top-up approved",
                        bodyHtml: `
                            <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(customer.name)}, we verified your payment and credited your card balance.</p>
                            ${renderSummaryTable([
                                { label: "Top-Up ID", value: topup.id, monospace: true },
                                { label: "Card", value: `${card.label} (${card.brand} •••• ${card.last4})` },
                                { label: "Amount Credited", value: `$${verifiedAmount.toFixed(2)} USD` },
                                { label: "New Card Balance", value: `$${newBalance.toFixed(2)} USD` },
                            ])}
                            ${note ? `<p style="margin:8px 0 0 0;color:#64748B;font-size:13.5px;">Note: ${escapeHtml(note)}</p>` : ""}
                            ${renderPrimaryButton("Open My Cards", `${origin}/account?tab=cards`)}
                        `,
                    }),
                    text: `Hi ${customer.name}, your top-up ${topup.id} was approved. $${verifiedAmount.toFixed(2)} USD credited to ${card.brand} **** ${card.last4}. New balance: $${newBalance.toFixed(2)} USD.`,
                })
            )
        }

        context.waitUntil(Promise.all(tasks))

        return jsonResponse({
            ok: true,
            topupId: topup.id,
            verifiedAmountUsd: verifiedAmount,
            newBalanceUsd: newBalance,
            status: "approved",
        })
    } catch {
        return errorResponse("Unable to approve top-up right now.", 500)
    }
}
