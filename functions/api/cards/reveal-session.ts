import { getAuthenticatedUser } from "../_lib/auth"
import { writeAuditLog } from "../_lib/db"
import { cleanText, errorResponse, getClientIp, jsonResponse, readJson } from "../_lib/http"
import { checkRateLimit } from "../_lib/rateLimit"
import type { AppContext, CardRow } from "../_lib/types"

const BT_TOKEN_RE = /^[A-Za-z0-9_-]{8,128}$/

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to reveal card details.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `reveal:${user.id}:${ip}`, 25, 600)
        if (!rl.allowed) {
            return errorResponse("Too many card reveal requests. Please wait a few minutes.", 429, "rate_limited")
        }

        const url = new URL(request.url)
        const body = (await readJson(request)) || {}

        const cardId = cleanText(body.card_id ?? body.cardId ?? url.searchParams.get("card_id"), 64)
        const nonce = cleanText(body.nonce, 256)

        if (!cardId) return errorResponse("card_id is required.", 400)
        if (!nonce || nonce.length < 8) return errorResponse("Valid session nonce is required.", 400)

        const card = await env.DB
            .prepare(
                `SELECT id, user_id, bt_token_id, status, brand, last4
                 FROM cards
                 WHERE id = ?
                 LIMIT 1`
            )
            .bind(cardId)
            .first<Pick<CardRow, "id" | "user_id" | "bt_token_id" | "status" | "brand" | "last4">>()

        if (!card) return errorResponse("Card not found.", 404, "card_not_found")
        if (card.user_id !== user.id && user.role !== "admin") {
            return errorResponse("You do not have permission to view this card.", 403, "forbidden")
        }
        if (card.status === "pending") {
            return errorResponse("This card is still pending issuance.", 400, "card_pending")
        }

        const btTokenId = card.bt_token_id ? String(card.bt_token_id).trim() : ""
        if (!btTokenId || !BT_TOKEN_RE.test(btTokenId)) {
            return errorResponse("This card does not have an inline vault token attached.", 404, "no_vault_token")
        }

        const privateKey = env.BASIS_THEORY_PRIVATE_KEY?.trim()
        if (!privateKey) {
            return errorResponse(
                "Secure inline reveal is not configured yet. Please add BASIS_THEORY_PRIVATE_KEY in Cloudflare Pages Secrets.",
                503,
                "vault_not_configured"
            )
        }

        const btResp = await fetch("https://api.basistheory.com/sessions/authorize", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "BT-API-KEY": privateKey,
            },
            body: JSON.stringify({
                nonce,
                rules: [
                    {
                        description: "Allow reading only this card token",
                        priority: 1,
                        conditions: [
                            {
                                attribute: "id",
                                operator: "equals",
                                value: btTokenId,
                            },
                        ],
                        permissions: ["token:read"],
                        transform: "reveal",
                    },
                ],
            }),
        })

        if (!btResp.ok) {
            return errorResponse("Unable to authorize secure card reveal session.", 502, "vault_auth_failed")
        }

        context.waitUntil(
            writeAuditLog(env.DB, {
                actorUserId: user.id,
                actorEmail: user.email,
                action: "card_reveal_session",
                targetType: "card",
                targetId: card.id,
                details: { brand: card.brand, last4: card.last4 },
                ipAddress: ip,
            })
        )

        return jsonResponse({
            ok: true,
            bt_token_id: btTokenId,
        })
    } catch {
        return errorResponse("Unable to authorize reveal session right now.", 500)
    }
}
