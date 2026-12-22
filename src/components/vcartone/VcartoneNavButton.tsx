import { useEffect, useState, type CSSProperties } from "react"
import { addPropertyControls, ControlType } from "framer"

interface VcartoneNavButtonProps {
    loginPath?: string
    style?: CSSProperties
}

interface MiniUser {
    id: string
    fullName: string
    email: string
    role?: "user" | "admin"
    status?: string
}

const FONT = '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif'
const STORE_KEY = "vcartone_store_v1"
const SESSION_KEY = "vcartone_session_v1"
const LEGACY_SESSION_KEY = "vcartone_session_user_id_v1"


function readSessionCookie(): string | null {
    if (typeof document === "undefined") return null
    try {
        const match = document.cookie.match(/(?:^|;\s*)vcartone_session_v1=([^;]+)/)
        return match ? decodeURIComponent(match[1]) : null
    } catch {
        return null
    }
}

function writeSessionCookie(id: string | null): void {
    if (typeof document === "undefined") return
    try {
        if (id) {
            document.cookie = `vcartone_session_v1=${encodeURIComponent(id)}; path=/; max-age=604800; SameSite=Lax`
        } else {
            document.cookie = "vcartone_session_v1=; path=/; max-age=0; SameSite=Lax"
        }
    } catch {
        // Ignore
    }
}

function readActiveUser(): MiniUser | null {
    if (typeof window === "undefined") return null
    try {
        let sid = window.localStorage.getItem(SESSION_KEY)
        if (!sid) {
            const legacy = window.localStorage.getItem(LEGACY_SESSION_KEY)
            if (legacy) {
                sid = legacy
                window.localStorage.setItem(SESSION_KEY, legacy)
            }
        }
        if (!sid) {
            const fromCookie = readSessionCookie()
            if (fromCookie) {
                sid = fromCookie
                window.localStorage.setItem(SESSION_KEY, fromCookie)
                window.localStorage.setItem(LEGACY_SESSION_KEY, fromCookie)
            }
        }
        if (!sid) return null
        writeSessionCookie(sid)
        const raw = window.localStorage.getItem(STORE_KEY)
        if (raw) {
            const parsed = JSON.parse(raw)
            if (Array.isArray(parsed?.users)) {
                const found = parsed.users.find((u: MiniUser) => u.id === sid)
                if (found) return found
            }
        }
        return null
    } catch {
        return null
    }
}

/**
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
export default function VcartoneNavButton(props: VcartoneNavButtonProps) {
    const { loginPath = "/waitlist", style } = props
    const [mounted, setMounted] = useState(false)
    const [user, setUser] = useState<MiniUser | null>(null)

    useEffect(() => {
        setMounted(true)
        const sync = () => {
            setUser(readActiveUser())
        }
        sync()
        window.addEventListener("storage", sync)
        window.addEventListener("vcartone-session-change", sync)
        window.addEventListener("vcartone-store-updated", sync)
        window.addEventListener("pageshow", sync)
        document.addEventListener("visibilitychange", sync)
        return () => {
            window.removeEventListener("storage", sync)
            window.removeEventListener("vcartone-session-change", sync)
            window.removeEventListener("vcartone-store-updated", sync)
            window.removeEventListener("pageshow", sync)
            document.removeEventListener("visibilitychange", sync)
        }
    }, [])

    const firstName =
        user && user.fullName ? user.fullName.trim().split(/\s+/)[0] : "My Account"
    const isLoggedIn = mounted && !!user

    return (
        <a
            href={loginPath}
            style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                height: 40,
                padding: "0 18px",
                borderRadius: 999,
                background: "#FFFFFF",
                color: "rgb(12, 14, 20)",
                fontFamily: FONT,
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: "-0.01em",
                textDecoration: "none",
                whiteSpace: "nowrap",
                boxSizing: "border-box",
                cursor: "pointer",
                transition: "transform 0.12s ease, opacity 0.15s ease",
                ...style,
            }}
        >
            {isLoggedIn ? (
                <>
                    <span
                        aria-hidden="true"
                        style={{
                            width: 8,
                            height: 8,
                            borderRadius: 999,
                            background: "#22C55E",
                            boxShadow: "0 0 0 3px rgba(34, 197, 94, 0.25)",
                            display: "inline-block",
                            flexShrink: 0,
                        }}
                    />
                    <span>{firstName}</span>
                </>
            ) : (
                <span>Sign In</span>
            )}
        </a>
    )
}

addPropertyControls(VcartoneNavButton, {
    loginPath: { type: ControlType.String, title: "Account Path", defaultValue: "/waitlist" },
})
