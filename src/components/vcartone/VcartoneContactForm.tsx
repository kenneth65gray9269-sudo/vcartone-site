import { type CSSProperties, type FormEvent, useState } from "react"
import { apiRequest } from "./vcartoneStore"

export interface VcartoneContactFormProps {
    style?: CSSProperties
}

const FONT = '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif'

const TOPICS = [
    "General question",
    "Virtual card order",
    "Payment verification",
    "Account & login",
    "Security report",
]

export default function VcartoneContactForm(props: VcartoneContactFormProps) {
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [topic, setTopic] = useState(TOPICS[0])
    const [message, setMessage] = useState("")
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState("")
    const [success, setSuccess] = useState("")

    const inputStyle: CSSProperties = {
        width: "100%",
        boxSizing: "border-box",
        padding: "13px 15px",
        borderRadius: 12,
        border: "1px solid #D5DCE8",
        background: "#F8FAFC",
        color: "#0C0E14",
        fontSize: 15,
        fontFamily: FONT,
        outline: "none",
    }

    const labelStyle: CSSProperties = {
        display: "block",
        fontSize: 13,
        fontWeight: 700,
        color: "#0C0E14",
        marginBottom: 6,
        fontFamily: FONT,
    }

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setSuccess("")

        if (name.trim().length < 2) return setError("Please enter your name.")
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Please enter a valid email address.")
        if (message.trim().length < 5) return setError("Please enter a brief message.")

        setSubmitting(true)
        const res = await apiRequest<{ message?: string }>("/api/contact", {
            method: "POST",
            body: JSON.stringify({
                name: name.trim(),
                email: email.trim(),
                topic,
                message: message.trim(),
            }),
        })
        setSubmitting(false)

        if (!res.ok) {
            setError(res.error || "Unable to send your message right now.")
            return
        }

        setSuccess(res.data?.message || "Your message has been received. We will reply shortly.")
        setName("")
        setEmail("")
        setTopic(TOPICS[0])
        setMessage("")
    }

    return (
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16, fontFamily: FONT, ...props.style }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
                <div>
                    <label style={labelStyle} htmlFor="contact-name">Name</label>
                    <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        style={inputStyle}
                    />
                </div>
                <div>
                    <label style={labelStyle} htmlFor="contact-email">Email</label>
                    <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        style={inputStyle}
                    />
                </div>
            </div>

            <div>
                <label style={labelStyle} htmlFor="contact-topic">Topic</label>
                <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    style={inputStyle}
                >
                    {TOPICS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                    ))}
                </select>
            </div>

            <div>
                <label style={labelStyle} htmlFor="contact-message">Message</label>
                <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us how we can help..."
                    style={{ ...inputStyle, resize: "vertical" }}
                />
            </div>

            {error && (
                <div style={{ padding: "11px 14px", borderRadius: 10, background: "#FEF2F2", border: "1px solid #FECACA", color: "#B91C1C", fontSize: 13.5 }}>
                    {error}
                </div>
            )}
            {success && (
                <div style={{ padding: "11px 14px", borderRadius: 10, background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#065F46", fontSize: 13.5 }}>
                    {success}
                </div>
            )}

            <button
                type="submit"
                disabled={submitting}
                style={{
                    padding: "14px 24px",
                    borderRadius: 999,
                    border: "none",
                    background: "#3871EB",
                    color: "#FFFFFF",
                    fontSize: 15,
                    fontWeight: 700,
                    cursor: submitting ? "wait" : "pointer",
                    opacity: submitting ? 0.75 : 1,
                    fontFamily: FONT,
                }}
            >
                {submitting ? "Sending..." : "Send message"}
            </button>
        </form>
    )
}
