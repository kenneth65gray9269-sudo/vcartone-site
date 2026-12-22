import { useEffect, useState, type CSSProperties } from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"

interface VcartoneMobileNavProps {
    logo?: string
    brandName?: string
    style?: CSSProperties
}

interface MiniUser {
    id: string
    fullName: string
    email: string
    role?: "user" | "admin"
}

const FONT = '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif'
const STORE_KEY = "vcartone_store_v1"
const SESSION_KEY = "vcartone_session_v1"
const LEGACY_SESSION_KEY = "vcartone_session_user_id_v1"

const NAV_LINKS = [
    { label: "Features", href: "/#features" },
    { label: "Pricing", href: "/pricing" },
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Help", href: "/help" },
]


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
            const maxAge = 7 * 24 * 60 * 60
            document.cookie = `vcartone_session_v1=${encodeURIComponent(id)}; path=/; max-age=${maxAge}; SameSite=Lax`
        } else {
            document.cookie = "vcartone_session_v1=; path=/; max-age=0; SameSite=Lax"
        }
    } catch {
        // Ignore cookie errors in restricted contexts
    }
}

function readSessionUser(): MiniUser | null {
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

function clearSession(): void {
    if (typeof window === "undefined") return
    try {
        window.localStorage.removeItem(SESSION_KEY)
        window.localStorage.removeItem(LEGACY_SESSION_KEY)
        writeSessionCookie(null)
        window.dispatchEvent(new CustomEvent("vcartone-session-change"))
        window.dispatchEvent(new CustomEvent("vcartone-store-updated"))
    } catch {
        // Ignore
    }
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight fixed
 */
export default function VcartoneMobileNav(props: VcartoneMobileNavProps) {
    const { logo = "", brandName = "Vcartone", style } = props
    const [open, setOpen] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [sessionUser, setSessionUser] = useState<MiniUser | null>(null)

    useEffect(() => {
        setMounted(true)
        const sync = () => {
            setSessionUser(readSessionUser())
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

    useEffect(() => {
        if (!open) return
        setSessionUser(readSessionUser())
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false)
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [open])

    const closeMenu = () => setOpen(false)

    const menuPanel = (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            onClick={closeMenu}
            style={{
                position: "fixed",
                inset: 0,
                width: "100vw",
                height: "100vh",
                zIndex: 999999,
                background: "rgba(5, 7, 12, 0.72)",
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
                pointerEvents: "auto",
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    position: "fixed",
                    top: 16,
                    left: 12,
                    right: 12,
                    zIndex: 1000000,
                    background: "rgba(10, 12, 18, 0.98)",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    borderRadius: 24,
                    padding: "14px 16px 20px 16px",
                    boxShadow: "0 24px 70px rgba(0, 0, 0, 0.75)",
                    fontFamily: FONT,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    maxHeight: "calc(100vh - 32px)",
                    overflowY: "auto",
                    boxSizing: "border-box",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingBottom: 14,
                        marginBottom: 6,
                        borderBottom: "1px solid rgba(255, 255, 255, 0.10)",
                    }}
                >
                    <a
                        href="/"
                        onClick={closeMenu}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 10,
                            textDecoration: "none",
                            color: "#FFFFFF",
                        }}
                    >
                        {logo ? (
                            <img
                                src={logo}
                                alt={brandName}
                                style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 8,
                                    objectFit: "cover",
                                    display: "block",
                                }}
                            />
                        ) : null}
                        <span
                            style={{
                                fontSize: 22,
                                fontWeight: 700,
                                letterSpacing: "-0.03em",
                                color: "#FFFFFF",
                                fontFamily: FONT,
                            }}
                        >
                            {brandName}
                        </span>
                    </a>

                    <button
                        type="button"
                        aria-label="Close menu"
                        onClick={closeMenu}
                        style={{
                            width: 44,
                            height: 44,
                            borderRadius: 999,
                            border: "1px solid rgba(255, 255, 255, 0.18)",
                            background: "rgba(255, 255, 255, 0.10)",
                            color: "#FFFFFF",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                            padding: 0,
                            touchAction: "manipulation",
                        }}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round">
                            <line x1="6" y1="6" x2="18" y2="18" />
                            <line x1="18" y1="6" x2="6" y2="18" />
                        </svg>
                    </button>
                </div>

                {sessionUser && (
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                            padding: "10px 12px",
                            marginBottom: 6,
                            borderRadius: 14,
                            background: "rgba(56, 113, 235, 0.14)",
                            border: "1px solid rgba(56, 113, 235, 0.35)",
                        }}
                    >
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 14, fontWeight: 700, color: "#FFFFFF", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {sessionUser.fullName}
                            </div>
                            <div style={{ fontSize: 12, color: "#A7C3FF", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {sessionUser.email}
                            </div>
                        </div>
                        <span
                            style={{
                                fontSize: 10,
                                fontWeight: 800,
                                textTransform: "uppercase",
                                padding: "3px 8px",
                                borderRadius: 999,
                                background: sessionUser.role === "admin" ? "rgba(210, 255, 58, 0.2)" : "rgba(255, 255, 255, 0.12)",
                                color: sessionUser.role === "admin" ? "#D2FF3A" : "#FFFFFF",
                                flexShrink: 0,
                            }}
                        >
                            {sessionUser.role || "user"}
                        </span>
                    </div>
                )}

                {NAV_LINKS.map((item) => (
                    <a
                        key={item.href}
                        href={item.href}
                        onClick={closeMenu}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            minHeight: 48,
                            padding: "12px 12px",
                            borderRadius: 12,
                            color: "rgba(255, 255, 255, 0.95)",
                            fontSize: 17,
                            fontWeight: 500,
                            textDecoration: "none",
                            fontFamily: FONT,
                            borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                        }}
                    >
                        <span>{item.label}</span>
                        <span style={{ color: "rgba(255, 255, 255, 0.4)", fontSize: 16 }}>→</span>
                    </a>
                ))}

                {sessionUser ? (
                    <>
                        <a
                            href="/waitlist"
                            onClick={closeMenu}
                            style={{
                                marginTop: 14,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "100%",
                                minHeight: 48,
                                boxSizing: "border-box",
                                padding: "14px 20px",
                                borderRadius: 999,
                                background: "#FFFFFF",
                                color: "#0C0E14",
                                fontSize: 16,
                                fontWeight: 700,
                                textDecoration: "none",
                                fontFamily: FONT,
                            }}
                        >
                            My Account
                        </a>
                        <button
                            type="button"
                            onClick={() => {
                                clearSession()
                                setSessionUser(null)
                                closeMenu()
                            }}
                            style={{
                                marginTop: 8,
                                width: "100%",
                                minHeight: 42,
                                boxSizing: "border-box",
                                padding: "10px 16px",
                                borderRadius: 999,
                                background: "rgba(239, 68, 68, 0.14)",
                                border: "1px solid rgba(239, 68, 68, 0.35)",
                                color: "#FCA5A5",
                                fontSize: 13,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: FONT,
                            }}
                        >
                            Sign Out
                        </button>
                    </>
                ) : (
                    <>
                        <a
                            href="/waitlist"
                            onClick={closeMenu}
                            style={{
                                marginTop: 14,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "100%",
                                minHeight: 48,
                                boxSizing: "border-box",
                                padding: "14px 20px",
                                borderRadius: 999,
                                background: "#FFFFFF",
                                color: "#0C0E14",
                                fontSize: 16,
                                fontWeight: 700,
                                textDecoration: "none",
                                fontFamily: FONT,
                            }}
                        >
                            Sign In
                        </a>
                    </>
                )}
            </div>
        </div>
    )

    const overlay =
        open && mounted
            ? typeof document !== "undefined" && document.body
                ? createPortal(menuPanel, document.body)
                : menuPanel
            : null

    return (
        <>
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    minHeight: 44,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontFamily: FONT,
                    boxSizing: "border-box",
                    position: "relative",
                    zIndex: 50,
                    pointerEvents: "auto",
                    ...style,
                }}
            >
                <a
                    href="/"
                    onClick={closeMenu}
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 10,
                        textDecoration: "none",
                        color: "#FFFFFF",
                        pointerEvents: "auto",
                    }}
                >
                    {logo ? (
                        <img
                            src={logo}
                            alt={brandName}
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: 8,
                                objectFit: "cover",
                                display: "block",
                            }}
                        />
                    ) : (
                        <div
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: 8,
                                background: "#1F5BE0",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 700,
                                fontSize: 16,
                                color: "#FFFFFF",
                            }}
                        >
                            V
                        </div>
                    )}
                    <span
                        style={{
                            fontSize: 22,
                            fontWeight: 700,
                            letterSpacing: "-0.03em",
                            color: "#FFFFFF",
                            fontFamily: FONT,
                        }}
                    >
                        {brandName}
                    </span>
                </a>

                <button
                    type="button"
                    aria-label={open ? "Close menu" : "Open menu"}
                    aria-expanded={open}
                    onClick={(e) => {
                        e.stopPropagation()
                        setOpen((v) => !v)
                    }}
                    style={{
                        width: 44,
                        height: 44,
                        borderRadius: 999,
                        border: sessionUser
                            ? "1px solid rgba(56, 113, 235, 0.55)"
                            : "1px solid rgba(255, 255, 255, 0.14)",
                        background: open
                            ? "rgba(56, 113, 235, 0.28)"
                            : sessionUser
                            ? "rgba(56, 113, 235, 0.16)"
                            : "rgba(255, 255, 255, 0.08)",
                        color: "#FFFFFF",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        padding: 0,
                        flexShrink: 0,
                        position: "relative",
                        zIndex: 60,
                        pointerEvents: "auto",
                        touchAction: "manipulation",
                        WebkitTapHighlightColor: "transparent",
                    }}
                >
                    {open ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round">
                            <line x1="6" y1="6" x2="18" y2="18" />
                            <line x1="18" y1="6" x2="6" y2="18" />
                        </svg>
                    ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round">
                            <line x1="4" y1="7" x2="20" y2="7" />
                            <line x1="4" y1="12" x2="20" y2="12" />
                            <line x1="4" y1="17" x2="20" y2="17" />
                        </svg>
                    )}
                </button>
            </div>
            {overlay}
        </>
    )
}

addPropertyControls(VcartoneMobileNav, {
    logo: { type: ControlType.Image, title: "Logo" },
    brandName: { type: ControlType.String, title: "Brand Name", defaultValue: "Vcartone" },
})
