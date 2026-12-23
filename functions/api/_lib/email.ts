import { getAppOrigin } from "./http"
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
            const borderBottom = idx === rows.length - 1 ? "" : "border-bottom:1px solid #F1F5F9;"
            const valueStyle = row.monospace
                ? "font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;word-break:break-all;"
                : "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:13.5px;"
            return `
            <tr>
                <td style="padding:11px 0;${borderBottom}font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:13px;font-weight:500;color:#64748B;width:38%;vertical-align:top;">
                    ${escapeHtml(row.label)}
                </td>
                <td align="right" style="padding:11px 0;${borderBottom}${valueStyle}color:#0F172A;font-weight:600;vertical-align:top;">
                    ${escapeHtml(row.value)}
                </td>
            </tr>`
        })
        .join("")

    return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;border-top:1px solid #F1F5F9;border-bottom:1px solid #F1F5F9;margin:20px 0;">
        <tbody>
            ${bodyRows}
        </tbody>
    </table>`
}

export function renderCodeBox(code: string): string {
    return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:24px 0;">
        <tr>
            <td align="center" style="background-color:#F0F6FF;border:1px solid #BFDBFE;border-radius:12px;padding:20px 16px;">
                <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#0F172A;font-variant-numeric:tabular-nums;display:inline-block;padding-left:8px;">
                    ${escapeHtml(code)}
                </span>
            </td>
        </tr>
    </table>`
}

export function renderPrimaryButton(label: string, href: string): string {
    return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:22px 0 8px 0;">
        <tr>
            <td align="center" bgcolor="#1E6BF1" style="background-color:#1E6BF1;border-radius:10px;">
                <a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:12px 22px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                    ${escapeHtml(label)}
                </a>
            </td>
        </tr>
    </table>`
}

export function renderBrandedEmail(options: {
    preheader?: string
    title: string
    bodyHtml: string
    badge?: string
    appOrigin?: string
}): string {
    const origin = (options.appOrigin || "https://vcartone.com").replace(/\/+$/, "")
    const hostLabel = origin.replace(/^https?:\/\//, "")
    const preheader = options.preheader ? escapeHtml(options.preheader) : escapeHtml(options.title)
    const microLabel = options.badge
        ? `<div style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#1E6BF1;">${escapeHtml(options.badge)}</div>`
        : ""

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F8FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#0F172A;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F6F8FC" style="width:100%;background-color:#F6F8FC;padding:32px 16px;">
    <tr>
        <td align="center">
            <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:520px;border-collapse:separate;border-spacing:0;">
                <tr>
                    <td bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #E2E8F0;border-top:3px solid #1E6BF1;border-radius:16px;padding:32px 32px 28px 32px;">
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-bottom:28px;">
                            <tr>
                                <td width="46" style="vertical-align:middle;padding-right:10px;">
                                    <img src="${escapeHtml(origin)}/vcartone-logo.jpg" alt="Vcartone" width="36" height="36" style="display:block;width:36px;height:36px;border-radius:10px;border:1px solid #E2E8F0;outline:none;text-decoration:none;" />
                                </td>
                                <td style="vertical-align:middle;">
                                    <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0F172A;">Vcartone</span>
                                </td>
                            </tr>
                        </table>

                        ${microLabel}
                        <h1 style="margin:0 0 14px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:24px;font-weight:700;line-height:1.25;letter-spacing:-0.025em;color:#0F172A;">
                            ${escapeHtml(options.title)}
                        </h1>
                        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#475569;">
                            ${options.bodyHtml}
                        </div>
                    </td>
                </tr>
                <tr>
                    <td align="center" style="padding:20px 12px 4px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif;font-size:12px;line-height:1.6;color:#94A3B8;">
                        &copy; 2020&ndash;2026 Vcartone &middot; <a href="${escapeHtml(origin)}" style="color:#64748B;text-decoration:none;">${escapeHtml(hostLabel)}</a> &middot; <a href="mailto:info@vcartone.com" style="color:#64748B;text-decoration:none;">info@vcartone.com</a>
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
    const origin = getAppOrigin(env)
    const isReset = purpose === "reset_password"
    const subject = isReset
        ? "Your Vcartone password reset code"
        : "Verify your Vcartone email address"
    const heading = isReset ? "Reset your password" : "Verify your email"
    const badge = isReset ? "Account Security" : "Email Verification"
    const bodyText = isReset
        ? "Use the 6-digit code below to reset your Vcartone password. This code expires in 15 minutes."
        : "Use the 6-digit code below to verify your Vcartone account email. This code expires in 15 minutes."

    const safeName = escapeHtml(name || "there")
    const html = renderBrandedEmail({
        appOrigin: origin,
        preheader: `${heading}: ${code}`,
        badge,
        title: heading,
        bodyHtml: `
            <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${safeName},</p>
            <p style="margin:0 0 4px 0;color:#475569;font-size:15px;line-height:1.6;">${escapeHtml(bodyText)}</p>
            ${renderCodeBox(code)}
            <p style="margin:4px 0 0 0;color:#64748B;font-size:13px;line-height:1.55;">If you didn&rsquo;t request this code, you can safely ignore this email.</p>
        `,
    })
    const text = `${heading}\n\nHi ${name || "there"},\n\n${bodyText}\n\nCode: ${code}\n\nIf you didn't request this code, you can safely ignore this email.\n\n© 2020–2026 Vcartone · ${origin}`
    return sendEmail(env, { to, subject, html, text })
}

export async function sendSecurityAlertEmail(
    env: Env,
    to: string,
    name: string,
    title: string,
    description: string
): Promise<EmailSendResult> {
    const origin = getAppOrigin(env)
    const html = renderBrandedEmail({
        appOrigin: origin,
        preheader: title,
        badge: "Security Alert",
        title,
        bodyHtml: `
            <p style="margin:0 0 12px 0;color:#475569;font-size:15px;line-height:1.6;">Hi ${escapeHtml(name || "there")},</p>
            <p style="margin:0 0 14px 0;color:#475569;font-size:15px;line-height:1.6;">${escapeHtml(description)}</p>
            <p style="margin:0;color:#64748B;font-size:13px;line-height:1.55;">If this wasn&rsquo;t you, please reset your password immediately and contact <a href="mailto:info@vcartone.com" style="color:#1E6BF1;">info@vcartone.com</a>.</p>
            ${renderPrimaryButton("Review Account Security", `${origin}/account?tab=security`)}
        `,
    })
    const text = `${title}\n\nHi ${name || "there"},\n\n${description}\n\nIf this wasn't you, reset your password immediately at ${origin}/login.\n`
    return sendEmail(env, { to, subject: `[Vcartone Security] ${title}`, html, text })
}
