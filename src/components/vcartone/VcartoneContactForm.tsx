import { useState, type CSSProperties, type FormEvent } from "react"
import { addPropertyControls, ControlType } from "framer"

interface ContactMessage {
    id: string
    name: string
    email: string
    topic: string
    message: string
    createdAt: string
}

interface VcartoneContactFormProps {
    supportEmail?: string
    style?: CSSProperties
}

const STORAGE_KEY = "vcartone_messages_v1"
const FONT = "'Satoshi', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"

const TOPICS = [
    { value: "general", title: "General question" },
    { value: "issue", title: "Report an issue" },
    { value: "security", title: "Security concern" },
    { value: "partnerships", title: "Partnerships" },
    { value: "press", title: "Press" },
]

function saveMessage(msg: ContactMessage): void {
    if (typeof window === "undefined") return
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        const list: ContactMessage[] = raw ? JSON.parse(raw) : []
        const next = [msg, ...(Array.isArray(list) ? list : [])]
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
        // Ignore storage errors in restricted preview contexts
    }
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function VcartoneContactForm(props: VcartoneContactFormProps) {
    const { supportEmail = "info@vcartone.com", style } = props
    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [topic, setTopic] = useState("general")
    const [message, setMessage] = useState("")
    const [focused, setFocused] = useState<string | null>(null)
    const [error, setError] = useState("")
    const [submitted, setSubmitted] = useState(false)

    const inputStyle = (field: string): CSSProperties => ({
        width: "100%",
        boxSizing: "border-box",
        height: 52,
        padding: "0 16px",
        borderRadius: 14,
        border: focused === field ? "1px solid #3871EB" : "1px solid #E1E6F0",
        boxShadow: focused === field ? "0px 0px 0px 4px rgba(56, 113, 235, 0.15)" : "none",
        background: focused === field ? "#FFFFFF" : "#F3F5F9",
        color: "#0C0E14",
        fontSize: 15,
        fontFamily: FONT,
        outline: "none",
        transition: "all 0.15s ease",
    })

    const labelStyle: CSSProperties = {
        display: "block",
        fontSize: 13,
        fontWeight: 700,
        color: "#0C0E14",
        marginBottom: 8,
        fontFamily: FONT,
    }

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault()
        setError("")
        const cleanName = name.trim()
        const cleanEmail = email.trim()
        const cleanMsg = message.trim()

        if (!cleanName) {
            setError("Please enter your name.")
            return
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setError("Please enter a valid email address.")
            return
        }
        if (!cleanMsg) {
            setError("Please enter a short message.")
            return
        }

        const topicLabel = TOPICS.find((t) => t.value === topic)?.title || topic
        saveMessage({
            id: `msg_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
            name: cleanName,
            email: cleanEmail,
            topic: topicLabel,
            message: cleanMsg,
            createdAt: new Date().toISOString(),
        })

        setSubmitted(true)
        setName("")
        setEmail("")
        setTopic("general")
        setMessage("")
    }

    if (submitted) {
        return (
            <div
                style={{
                    width: "100%",
                    boxSizing: "border-box",
                    fontFamily: FONT,
                    padding: "28px 20px",
                    borderRadius: 18,
                    background: "#F3F5F9",
                    border: "1px solid #E1E6F0",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    gap: 12,
                    ...style,
                }}
            >
                <div
                    style={{
                        width: 48,
                        height: 48,
                        borderRadius: 999,
                        background: "rgba(56, 113, 235, 0.14)",
                        color: "#3871EB",
                        fontSize: 22,
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    ✓
                </div>
                <div style={{ fontSize: 19, fontWeight: 700, color: "#0C0E14" }}>
                    Message received!
                </div>
                <div style={{ fontSize: 14, color: "#646B79", lineHeight: 1.5, maxWidth: 360 }}>
                    Thanks for reaching out. Our team has saved your message and will reply shortly from{" "}
                    <strong style={{ color: "#0C0E14" }}>{supportEmail}</strong>.
                </div>
                <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    style={{
                        marginTop: 6,
                        padding: "10px 20px",
                        borderRadius: 999,
                        border: "1px solid #E1E6F0",
                        background: "#FFFFFF",
                        color: "#0C0E14",
                        fontSize: 13.5,
                        fontWeight: 600,
                        cursor: "pointer",
                        fontFamily: FONT,
                    }}
                >
                    Send another message
                </button>
            </div>
        )
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            style={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                fontFamily: FONT,
                boxSizing: "border-box",
                ...style,
            }}
        >
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 16,
                    width: "100%",
                }}
            >
                <div>
                    <label style={labelStyle}>Name</label>
                    <input
                        type="text"
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onFocus={() => setFocused("name")}
                        onBlur={() => setFocused(null)}
                        style={inputStyle("name")}
                    />
                </div>
                <div>
                    <label style={labelStyle}>Email</label>
                    <input
                        type="email"
                        placeholder="you@email.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onFocus={() => setFocused("email")}
                        onBlur={() => setFocused(null)}
                        style={inputStyle("email")}
                    />
                </div>
            </div>

            <div>
                <label style={labelStyle}>Topic</label>
                <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onFocus={() => setFocused("topic")}
                    onBlur={() => setFocused(null)}
                    style={{ ...inputStyle("topic"), cursor: "pointer" }}
                >
                    {TOPICS.map((t) => (
                        <option key={t.value} value={t.value}>
                            {t.title}
                        </option>
                    ))}
                </select>
            </div>

            <div>
                <label style={labelStyle}>Message</label>
                <textarea
                    placeholder="Tell us what's going on..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onFocus={() => setFocused("message")}
                    onBlur={() => setFocused(null)}
                    style={{
                        ...inputStyle("message"),
                        height: 150,
                        padding: "14px 16px",
                        resize: "vertical",
                        lineHeight: 1.45,
                    }}
                />
            </div>

            {error && (
                <div
                    style={{
                        fontSize: 13,
                        color: "#DC2626",
                        background: "rgba(239, 68, 68, 0.08)",
                        border: "1px solid rgba(239, 68, 68, 0.25)",
                        padding: "10px 14px",
                        borderRadius: 12,
                    }}
                >
                    {error}
                </div>
            )}

            <button
                type="submit"
                style={{
                    width: "100%",
                    height: 52,
                    borderRadius: 999,
                    border: "none",
                    background: "#3871EB",
                    color: "#FFFFFF",
                    fontSize: 15,
                    fontWeight: 700,
                    fontFamily: FONT,
                    cursor: "pointer",
                    boxShadow: "0 10px 24px rgba(56, 113, 235, 0.28)",
                    transition: "opacity 0.15s ease",
                }}
            >
                Send message
            </button>
        </form>
    )
}

addPropertyControls(VcartoneContactForm, {
    supportEmail: { type: ControlType.String, title: "Support Email", defaultValue: "info@vcartone.com" },
})
