import type { Env } from "./types"

export interface EmailSendResult {
    sent: boolean
    reason?: "email_not_configured" | "provider_error"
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
    const bodyText = isReset
        ? "Use the 6-digit code below to reset your Vcartone password. This code expires in 15 minutes."
        : "Use the 6-digit code below to verify your Vcartone account email. This code expires in 15 minutes."

    const safeName = name.replace(/[<>]/g, "")
    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0A0C12;color:#FFFFFF;border-radius:16px;">
        <h2 style="margin:0 0 12px 0;font-size:22px;">${heading}</h2>
        <p style="margin:0 0 16px 0;color:#CBD5E1;font-size:14px;line-height:1.6;">Hi ${safeName},</p>
        <p style="margin:0 0 20px 0;color:#CBD5E1;font-size:14px;line-height:1.6;">${bodyText}</p>
        <div style="background:#111620;border:1px solid #263044;border-radius:12px;padding:18px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#D2FF3A;">
          ${code}
        </div>
        <p style="margin:20px 0 0 0;color:#939BAC;font-size:12px;line-height:1.5;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `
    const text = `${heading}\n\nHi ${safeName},\n\n${bodyText}\n\nCode: ${code}\n\nIf you didn't request this, ignore this email.`
    return sendEmail(env, { to, subject, html, text })
}
