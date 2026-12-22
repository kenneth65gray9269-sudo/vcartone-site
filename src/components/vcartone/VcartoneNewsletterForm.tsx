import { type CSSProperties, type FormEvent, useState } from "react"
import { apiRequest } from "./vcartoneStore"

export interface VcartoneNewsletterFormProps {
    placeholder?: string
    style?: CSSProperties
}

const FONT = '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif'

export default function VcartoneNewsletterForm(props: VcartoneNewsletterFormProps) {
    const { placeholder = "Enter your email", style } = props
    const [email, setEmail] = useState("")
    const [submitting, setSubmitting] = useState(false)
    const [status, setStatus] = useState<"idle" | "ok" | "error">("idle")
    const [feedback, setFeedback] = useState("")

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setStatus("idle")
        setFeedback("")
        const trimmed = email.trim().toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
            setStatus("error")
            setFeedback("Please enter a valid email.")
            return
        }

        setSubmitting(true)
        const res = await apiRequest<{ message?: string }>("/api/newsletter", {
            method: "POST",
            body: JSON.stringify({ email: trimmed }),
        })
        setSubmitting(false)

        if (!res.ok) {
            setStatus("error")
            setFeedback(res.error || "Unable to subscribe right now.")
            return
        }

        setStatus("ok")
        setFeedback(res.data?.message || "Subscribed! Thanks for joining.")
        setEmail("")
    }

    return (
        <div style={{ fontFamily: FONT, ...style }}>
            <form
                onSubmit={handleSubmit}
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: 999,
                    padding: "5px 5px 5px 16px",
                }}
            >
                <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={placeholder}
                    aria-label="Email address for newsletter"
                    style={{
                        flex: 1,
                        minWidth: 0,
                        border: "none",
                        background: "transparent",
                        color: "#FFFFFF",
                        fontSize: 14,
                        fontFamily: FONT,
                        outline: "none",
                    }}
                />
                <button
                    type="submit"
                    disabled={submitting}
                    aria-label="Subscribe"
                    style={{
                        width: 36,
                        height: 36,
                        borderRadius: 999,
                        border: "none",
                        background: "#3871EB",
                        color: "#FFFFFF",
                        cursor: submitting ? "wait" : "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        fontSize: 15,
                    }}
                >
                    →
                </button>
            </form>
            {feedback && (
                <div
                    style={{
                        marginTop: 8,
                        fontSize: 12.5,
                        color: status === "ok" ? "#D2FF3A" : "#FCA5A5",
                    }}
                >
                    {feedback}
                </div>
            )}
        </div>
    )
}
