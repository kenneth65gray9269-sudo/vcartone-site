import { useState, type CSSProperties, type FormEvent } from "react"
import { addPropertyControls, ControlType } from "framer"

interface VcartoneNewsletterFormProps {
    placeholder?: string
    style?: CSSProperties
}

const STORAGE_KEY = "vcartone_subscribers_v1"
const FONT = "'Satoshi', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"

function saveSubscriber(email: string): void {
    if (typeof window === "undefined") return
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        const list: { email: string; createdAt: string }[] = raw ? JSON.parse(raw) : []
        const safeList = Array.isArray(list) ? list : []
        if (!safeList.some((item) => item.email.toLowerCase() === email.toLowerCase())) {
            safeList.unshift({ email, createdAt: new Date().toISOString() })
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeList))
        }
    } catch {
        // Ignore storage errors
    }
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function VcartoneNewsletterForm(props: VcartoneNewsletterFormProps) {
    const { placeholder = "Enter your email", style } = props
    const [email, setEmail] = useState("")
    const [status, setStatus] = useState<"idle" | "error" | "done">("idle")
    const [focused, setFocused] = useState(false)

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault()
        const clean = email.trim()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
            setStatus("error")
            return
        }
        saveSubscriber(clean)
        setEmail("")
        setStatus("done")
        window.setTimeout(() => setStatus("idle"), 4000)
    }

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            style={{
                width: "100%",
                height: 56,
                borderRadius: 999,
                border:
                    status === "done"
                        ? "1px solid rgba(34, 197, 94, 0.55)"
                        : status === "error"
                        ? "1px solid rgba(239, 68, 68, 0.6)"
                        : focused
                        ? "1px solid rgba(0, 153, 255, 0.9)"
                        : "1px solid rgba(255, 255, 255, 0.12)",
                background: "rgba(255, 255, 255, 0.06)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 6px 6px 22px",
                boxSizing: "border-box",
                fontFamily: FONT,
                gap: 8,
                transition: "border-color 0.15s ease",
                ...style,
            }}
        >
            {status === "done" ? (
                <div
                    style={{
                        flex: 1,
                        fontSize: 14.5,
                        fontWeight: 600,
                        color: "#86EFAC",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                    }}
                >
                    ✓ Subscribed!
                </div>
            ) : (
                <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value)
                        if (status === "error") setStatus("idle")
                    }}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    placeholder={status === "error" ? "Enter a valid email" : placeholder}
                    aria-label="Email address"
                    style={{
                        flex: 1,
                        minWidth: 0,
                        height: 44,
                        border: "none",
                        background: "transparent",
                        color: "#FFFFFF",
                        fontSize: 15,
                        fontFamily: FONT,
                        outline: "none",
                        padding: 0,
                    }}
                />
            )}

            <button
                type="submit"
                aria-label="Subscribe"
                style={{
                    width: 44,
                    height: 44,
                    borderRadius: 999,
                    border: "none",
                    background: status === "done" ? "#22C55E" : "#38C8F5",
                    color: "#0C0E14",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    flexShrink: 0,
                    padding: 0,
                    transition: "background 0.15s ease",
                }}
            >
                {status === "done" ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                )}
            </button>
        </form>
    )
}

addPropertyControls(VcartoneNewsletterForm, {
    placeholder: { type: ControlType.String, title: "Placeholder", defaultValue: "Enter your email" },
})
