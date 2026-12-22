import { requireAdmin } from "../../_lib/auth"
import { escapeHtml, renderBrandedEmail, renderSummaryTable, sendEmail } from "../../_lib/email"
import { cleanText, errorResponse, jsonResponse, readJson } from "../../_lib/http"
import type { AppContext, KycRequestRow, UserRow } from "../../_lib/types"

export const onRequestPost = async (context: AppContext): Promise<Response> => {
    const { request, env } = context
    try {
        const auth = await requireAdmin(env.DB, request)
        if (!auth.ok) return auth.response

        const body = await readJson(request)
        if (!body) return errorResponse("Invalid JSON request body.", 400)

        const kycId = cleanText(body.kyc_id, 64)
        const decision = body.decision === "approved" || body.decision === "rejected" ? body.decision : null
        const note = cleanText(body.note, 400)

        if (!kycId) return errorResponse("Missing kyc_id.", 400)
        if (!decision) return errorResponse("decision must be 'approved' or 'rejected'.", 400)

        const reqRow = await env.DB
            .prepare("SELECT * FROM kyc_requests WHERE id = ? LIMIT 1")
            .bind(kycId)
            .first<KycRequestRow>()
        if (!reqRow) return errorResponse("KYC request not found.", 404)

        const now = new Date().toISOString()
        const newTier = decision === "approved" ? 1 : 0
        const newUserKycStatus = decision === "approved" ? "verified" : "rejected"
        const mergedNote = note ? (reqRow.note ? `${reqRow.note} | Review: ${note}` : `Review: ${note}`) : reqRow.note

        await env.DB.batch([
            env.DB
                .prepare("UPDATE kyc_requests SET status = ?, note = ?, reviewed_at = ?, updated_at = ? WHERE id = ?")
                .bind(decision, mergedNote || null, now, now, reqRow.id),
            env.DB
                .prepare("UPDATE users SET kyc_tier = ?, kyc_status = ?, updated_at = ? WHERE id = ?")
                .bind(newTier, newUserKycStatus, now, reqRow.user_id),
        ])

        const customer = await env.DB
            .prepare("SELECT name, email FROM users WHERE id = ? LIMIT 1")
            .bind(reqRow.user_id)
            .first<Pick<UserRow, "name" | "email">>()

        if (customer) {
            await sendEmail(env, {
                to: customer.email,
                subject: `KYC verification ${decision} — Vcartone`,
                html: renderBrandedEmail({
                    preheader: `Your KYC verification request was ${decision}`,
                    badge: "KYC Review",
                    title: decision === "approved" ? "Identity verified (Tier 1)" : "Verification update",
                    bodyHtml: `
                        <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(customer.name)}, your identity verification request has been reviewed.</p>
                        ${renderSummaryTable([
                            { label: "Request ID", value: reqRow.id, monospace: true },
                            { label: "Decision", value: decision === "approved" ? "Approved — Tier 1" : "Rejected" },
                            { label: "Order Limit", value: decision === "approved" ? "$2,500 / order · $10,000 / 30d" : "$250 / order · $500 / 30d" },
                        ])}
                        ${note ? `<p style="margin:8px 0 0 0;color:#475569;font-size:14px;">Note: ${escapeHtml(note)}</p>` : ""}
                    `,
                }),
                text: `Hi ${customer.name}, your KYC request ${reqRow.id} has been ${decision}. ${note ? `Note: ${note}` : ""}`,
            })
        }

        return jsonResponse({ ok: true, kycId: reqRow.id, decision, kycTier: newTier, kycStatus: newUserKycStatus })
    } catch {
        return errorResponse("Unable to review KYC request right now.", 500)
    }
}
