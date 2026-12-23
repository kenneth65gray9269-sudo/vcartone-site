import { getAuthenticatedUser } from "./_lib/auth"
import { generateId } from "./_lib/crypto"
import { getKycLimits, getRolling30DayOrderTotal } from "./_lib/db"
import { renderBrandedEmail, renderPrimaryButton, renderSummaryTable, sendEmail } from "./_lib/email"
import { cleanText, errorResponse, getAppOrigin, getClientIp, jsonResponse, readJson } from "./_lib/http"
import { checkRateLimit } from "./_lib/rateLimit"
import type { AppContext, KycRequestRow } from "./_lib/types"

const ALLOWED_DOC_TYPES = new Set(["passport", "national_id", "drivers_license", "business_registration"])

export const onRequestGet = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to view KYC status.", 401, "unauthorized")

        const [reqs, usedMonthly] = await Promise.all([
            env.DB
                .prepare(
                    `SELECT id, user_id, full_name, country, doc_type, note, status, reviewed_at, created_at, updated_at
                     FROM kyc_requests WHERE user_id = ? ORDER BY created_at DESC`
                )
                .bind(user.id)
                .all<KycRequestRow>(),
            getRolling30DayOrderTotal(env.DB, user.id),
        ])

        const tier = user.kyc_tier ?? 0
        const limits = getKycLimits(tier)

        return jsonResponse({
            ok: true,
            kyc: {
                tier,
                status: user.kyc_status || "unverified",
                perOrderLimitUsd: limits.perOrderUsd,
                monthlyLimitUsd: limits.monthly30dUsd,
                usedMonthlyUsd: usedMonthly,
            },
            requests: (reqs.results || []).map((r) => ({
                id: r.id,
                fullName: r.full_name,
                country: r.country,
                docType: r.doc_type,
                note: r.note,
                status: r.status,
                reviewedAt: r.reviewed_at,
                createdAt: r.created_at,
            })),
        })
    } catch {
        return errorResponse("Unable to load KYC status right now.", 500)
    }
}

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const user = await getAuthenticatedUser(env.DB, request)
        if (!user) return errorResponse("Please sign in to submit KYC verification.", 401, "unauthorized")

        const ip = getClientIp(request)
        const rl = await checkRateLimit(env.DB, `kyc:${user.id}:${ip}`, 5, 3600)
        if (!rl.allowed) return errorResponse("Too many KYC submissions. Please try again later.", 429, "rate_limited")

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const fullName = cleanText(body.fullName, 120)
        const country = cleanText(body.country, 80)
        const docType = cleanText(body.docType, 40)
        const requestedTier = Number(body.requestedTier) === 2 ? 2 : 1
        const userNote = cleanText(body.note, 450)
        const note = requestedTier === 2 ? `[Tier 2 Business/VIP] ${userNote}`.trim() : userNote

        if (fullName.length < 2) return errorResponse("Please enter your legal full name.", 400)
        if (country.length < 2) return errorResponse("Please enter your country of residence.", 400)
        if (!ALLOWED_DOC_TYPES.has(docType)) return errorResponse("Please select a valid document type.", 400)

        const id = generateId("kyc")
        const now = new Date().toISOString()
        const nextUserStatus = (user.kyc_tier ?? 0) >= 1 ? user.kyc_status : "pending"

        await env.DB.batch([
            env.DB
                .prepare(
                    `INSERT INTO kyc_requests (id, user_id, full_name, country, doc_type, note, status, created_at, updated_at)
                     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
                )
                .bind(id, user.id, fullName, country, docType, note || null, now, now),
            env.DB
                .prepare("UPDATE users SET kyc_status = ?, updated_at = ? WHERE id = ?")
                .bind(nextUserStatus, now, user.id),
        ])

        const notifyTo = env.CONTACT_NOTIFY_TO?.trim() || "info@vcartone.com"
        const origin = getAppOrigin(env, request.url)

        context.waitUntil(
            sendEmail(env, {
                to: notifyTo,
                replyTo: user.email,
                subject: `[Vcartone KYC Request — Tier ${requestedTier}] ${id} — ${fullName}`,
                html: renderBrandedEmail({
                    appOrigin: origin,
                    preheader: `New Tier ${requestedTier} KYC verification request ${id}`,
                    badge: "KYC Review",
                    title: `New Tier ${requestedTier} KYC request`,
                    bodyHtml: `
                        ${renderSummaryTable([
                            { label: "Request ID", value: id, monospace: true },
                            { label: "Requested Tier", value: `Tier ${requestedTier}` },
                            { label: "Account", value: user.email },
                            { label: "Full Name", value: fullName },
                            { label: "Country", value: country },
                            { label: "Document Type", value: docType },
                            { label: "Note", value: note || "—" },
                        ])}
                        ${renderPrimaryButton("Review in Staff Portal", `${origin}/ops`)}
                    `,
                }),
                text: `New KYC Request (${id}) — Tier ${requestedTier}\nAccount: ${user.email}\nName: ${fullName}\nCountry: ${country}\nDoc Type: ${docType}\nNote: ${note || "-"}`,
            })
        )

        return jsonResponse(
            {
                ok: true,
                request: {
                    id,
                    fullName,
                    country,
                    docType,
                    note: note || null,
                    status: "pending",
                    createdAt: now,
                },
                message: `Tier ${requestedTier} verification request submitted for manual review.`,
            },
            201
        )
    } catch {
        return errorResponse("Unable to submit KYC request right now.", 500)
    }
}
