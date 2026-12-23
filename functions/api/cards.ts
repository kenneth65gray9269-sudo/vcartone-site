import { CARD_SELECT_COLS, getAuthenticatedUser, toPublicCard } from "./_lib/auth"
import { writeAuditLog } from "./_lib/db"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getAppOrigin, getBasisTheoryPublicKey, getClientIp, jsonResponse, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, CardRow } from "./_lib/types"

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view your cards.", 401, "unauthorized")

        const { results } = await env.DB
            .prepare(
                `SELECT ${CARD_SELECT_COLS}
                 FROM cards
                 WHERE user_id = ?
                 ORDER BY created_at DESC`
            )
            .bind(user.id)
            .all<CardRow>()

        return jsonResponse({
            ok: true,
            btPublicKey: getBasisTheoryPublicKey(env),
            cards: (results || []).map(toPublicCard),
        })
    } catch {
        return errorResponse("Unable to load cards right now.", 500)
    }
}

export const onRequestPatch = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to manage your card.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `card_toggle:${user.id}:${ip}`, 20, 600)
        if (!rl.allowed) {
            return errorResponse("Too many card status changes. Please wait a moment.", 429, "rate_limited")
        }

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const cardId = cleanText(body.cardId ?? body.card_id, 64)
        const targetStatus = body.status === "frozen" ? "frozen" : body.status === "active" ? "active" : null

        if (!cardId) return errorResponse("cardId is required.", 400)
        if (!targetStatus) return errorResponse("status must be 'active' or 'frozen'.", 400)

        const card = await env.DB
            .prepare(`SELECT ${CARD_SELECT_COLS} FROM cards WHERE id = ? AND user_id = ? LIMIT 1`)
            .bind(cardId, user.id)
            .first<CardRow>()

        if (!card) return errorResponse("Card not found.", 404, "card_not_found")
        if (card.status === "expired" || card.status === "pending") {
            return errorResponse(`Cannot change status of a ${card.status} card.`, 400, "invalid_card_state")
        }
        if (card.status === targetStatus) {
            return jsonResponse({ ok: true, card: toPublicCard(card) })
        }

        const now = new Date().toISOString()
        await env.DB
            .prepare("UPDATE cards SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?")
            .bind(targetStatus, now, card.id, user.id)
            .run()

        const updated: CardRow = { ...card, status: targetStatus, updated_at: now }
        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)

        context.waitUntil(
            Promise.all([
                writeAuditLog(env.DB, {
                    actorUserId: user.id,
                    actorEmail: user.email,
                    action: targetStatus === "frozen" ? "customer_freeze_card" : "customer_unfreeze_card",
                    targetType: "card",
                    targetId: card.id,
                    details: { brand: card.brand, last4: card.last4, previousStatus: card.status, newStatus: targetStatus },
                    ipAddress: ip,
                }),
                sendEmail(env, {
                    to: notifyTo,
                    replyTo: user.email,
                    subject: `[Vcartone Card ${targetStatus === "frozen" ? "Frozen" : "Unfrozen"}] ${card.brand} •••• ${card.last4} (${user.email})`,
                    html: renderBrandedEmail({
                        appOrigin: origin,
                        preheader: `Customer ${user.email} set card ${card.last4} to ${targetStatus}`,
                        badge: "Card Control",
                        title: `Customer ${targetStatus === "frozen" ? "froze" : "unfroze"} card`,
                        bodyHtml: `
                            <p style="margin:0 0 12px 0;color:#475569;font-size:14.5px;">${escapeHtml(user.name)} (${escapeHtml(user.email)}) changed their card status in the dashboard.</p>
                            ${renderSummaryTable([
                                { label: "Card", value: `${card.label} · ${card.brand} •••• ${card.last4}` },
                                { label: "New Status", value: targetStatus.toUpperCase() },
                            ])}
                        `,
                    }),
                    text: `Customer ${user.name} (${user.email}) set ${card.brand} **** ${card.last4} to ${targetStatus.toUpperCase()}.`,
                }),
            ])
        )

        return jsonResponse({
            ok: true,
            card: toPublicCard(updated),
            message: targetStatus === "frozen" ? "Card frozen." : "Card unfrozen and active.",
        })
    } catch {
        return errorResponse("Unable to update card status right now.", 500)
    }
}
