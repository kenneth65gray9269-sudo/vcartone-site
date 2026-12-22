import type { Env } from "./types"

export interface EmailSendResult {
    sent: boolean
    reason?: "email_not_configured" | "provider_error"
}

export interface EmailSummaryRow {
    label: string
    value: string
    monospace?: boolean
}

export function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;")
}

export function renderSummaryTable(rows: EmailSummaryRow[]): string {
    const bodyRows = rows
        .map((row, idx) => {
            const borderTop = idx === 0 ? "" : "border-top:1px solid #E2E8F0;"
            const fontStyle = row.monospace
                ? "font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;word-break:break-all;"
                : "font-family:Inter,Arial,Helvetica,sans-serif;font-size:13.5px;"
            return `
            <tr>
                <td style="padding:10px 14px;${borderTop}font-family:Inter,Arial,Helvetica,sans-serif;font-size:12.5px;font-weight:600;color:#64748B;width:36%;vertical-align:top;">
                    ${escapeHtml(row.label)}
                </td>
                <td style="padding:10px 14px;${borderTop}${fontStyle}color:#0F172A;font-weight:500;vertical-align:top;">
                    ${escapeHtml(row.value)}
                </td>
            </tr>`
        })
        .join("")

    return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;margin:16px 0;">
        <tbody>
            ${bodyRows}
        </tbody>
    </table>`
}

export function renderCodeBox(code: string): string {
    return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr>
            <td align="center" style="background:#0A0C12;border:1px solid #1E293B;border-radius:12px;padding:20px 16px;">
                <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#D2FF3A;display:inline-block;">
                    ${escapeHtml(code)}
                </span>
            </td>
        </tr>
    </table>`
}

export function renderBrandedEmail(options: {
    preheader?: string
    title: string
    bodyHtml: string
    badge?: string
}): string {
    const preheader = options.preheader ? escapeHtml(options.preheader) : escapeHtml(options.title)
    const badgeHtml = options.badge
        ? `<div style="display:inline-block;margin-bottom:10px;padding:4px 10px;border-radius:999px;background:#EEF2FF;color:#254EDB;font-family:Inter,Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">${escapeHtml(options.badge)}</div>`
        : ""

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:Inter,Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#F1F5F9;padding:28px 12px;">
    <tr>
        <td align="center">
            <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;border-collapse:collapse;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
                <tr>
                    <td style="background-color:#0A0C12;padding:22px 28px;">
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                            <tr>
                                <td style="vertical-align:middle;padding-right:12px;">
                                    <img src="https://vcartone.com/vcartone-logo.jpg" alt="Vcartone" width="44" height="44" style="display:block;width:44px;height:44px;border-radius:10px;border:0;outline:none;text-decoration:none;" />
                                </td>
                                <td style="vertical-align:middle;">
                                    <span style="font-family:Inter,Arial,Helvetica,sans-serif;font-size:21px;font-weight:700;letter-spacing:-0.02em;color:#FFFFFF;">Vcartone</span>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <tr>
                    <td style="padding:28px 28px 24px 28px;color:#334155;font-family:Inter,Arial,Helvetica,sans-serif;font-size:14.5px;line-height:1.6;">
                        ${badgeHtml}
                        <h1 style="margin:0 0 14px 0;font-family:Inter,Arial,Helvetica,sans-serif;font-size:22px;font-weight:700;line-height:1.3;color:#0F172A;letter-spacing:-0.02em;">
                            ${escapeHtml(options.title)}
                        </h1>
                        ${options.bodyHtml}
                    </td>
                </tr>
                <tr>
                    <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:18px 28px;text-align:center;font-family:Inter,Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#64748B;">
                        &copy; 2020&ndash;2026 Vcartone &middot; <a href="https://vcartone.com" style="color:#475569;text-decoration:none;">vcartone.com</a> &middot; <a href="mailto:info@vcartone.com" style="color:#475569;text-decoration:none;">info@vcartone.com</a> &middot; <a href="mailto:support@vcartone.com" style="color:#475569;text-decoration:none;">support@vcartone.com</a>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>`
}

export async function sendEmail(
    env: Env,
    options: { to: string; subject: string; html: string; text: string; replyTo?: string }
): Promise<EmailSendResult> {
    const apiKey = env.RESEND_API_KEY?.trim()
    if (!apiKey) {
        return { sent: false, reason: "email_not_configured" }
    }

    const from = env.EMAIL_FROM?.trim() || "Vcartone <info@vcartone.com>"
    try {
        const payload: Record<string, unknown> = {
            from,
            to: [options.to],
            subject: options.subject,
            html: options.html,
            text: options.text,
        }
        if (options.replyTo) {
            payload.reply_to = options.replyTo
        }

        const resp = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        })

        if (!resp.ok) {
            return { sent: false, reason: "provider_error" }
        }
        return { sent: true }
    } catch {
        return { sent: false, reason: "provider_error" }
    }
}

export async function sendVerificationCodeEmail(
    env: Env,
    to: string,
    name: string,
    code: string,
    purpose: "verify_email" | "reset_password"
): Promise<EmailSendResult> {
    const isReset = purpose === "reset_password"
    const subject = isReset
        ? "Your Vcartone password reset code"
        : "Verify your Vcartone email address"
    const heading = isReset ? "Password reset code" : "Verify your email"
    const badge = isReset ? "Account Security" : "Email Verification"
    const bodyText = isReset
        ? "Use the 6-digit code below to reset your Vcartone password. This code expires in 15 minutes."
        : "Use the 6-digit code below to verify your Vcartone account email. This code expires in 15 minutes."

    const safeName = escapeHtml(name || "there")
    const html = renderBrandedEmail({
        preheader: `${heading}: ${code}`,
        badge,
        title: heading,
        bodyHtml: `
            <p style="margin:0 0 12px 0;color:#334155;font-size:14.5px;line-height:1.6;">Hi ${safeName},</p>
            <p style="margin:0 0 6px 0;color:#334155;font-size:14.5px;line-height:1.6;">${escapeHtml(bodyText)}</p>
            ${renderCodeBox(code)}
            <p style="margin:12px 0 0 0;color:#64748B;font-size:12.5px;line-height:1.5;">If you didn't request this code, you can safely ignore this email.</p>
        `,
    })
    const text = `${heading}\n\nHi ${name || "there"},\n\n${bodyText}\n\nCode: ${code}\n\nIf you didn't request this, you can safely ignore this email.\n\n© 2020–2026 Vcartone · vcartone.com · info@vcartone.com · support@vcartone.com`
    return sendEmail(env, { to, subject, html, text })
}
