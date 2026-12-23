import { type CSSProperties, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { AUTH_EVENT, fetchSession, logoutSession, type VUser } from "./vcartoneStore"

export interface VcartoneMobileNavProps {
    loginPath?: string
    logo?: string
    brandName?: string
    style?: CSSProperties
}

const FONT = '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif'

const NAV_LINKS = [
    { label: "Features", href: "/#how-it-works" },
    { label: "Pricing", href: "/pricing" },
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Help", href: "/help" },
    { label: "Contact", href: "/contact" },
]

export default function VcartoneMobileNav(props: VcartoneMobileNavProps) {
    const { loginPath = "/waitlist", style } = props
    const [open, setOpen] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [sessionUser, setSessionUser] = useState<VUser | null>(null)

    useEffect(() => {
        setMounted(true)
        let active = true
        const sync = async () => {
            const session = await fetchSession()
            if (active) setSessionUser(session.user)
        }
        void sync()
        const onUpdate = () => {
            void sync()
        }
        window.addEventListener(AUTH_EVENT, onUpdate)
        window.addEventListener("focus", onUpdate)
        return () => {
            active = false
            window.removeEventListener(AUTH_EVENT, onUpdate)
            window.removeEventListener("focus", onUpdate)
        }
    }, [])

    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false)
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [open])

    const closeMenu = () => setOpen(false)

    const panel = (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            onClick={closeMenu}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                background: "rgba(5, 7, 12, 0.72)",
                backdropFilter: "blur(8px)",
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                padding: "max(78px, calc(env(safe-area-inset-top) + 68px)) 16px max(24px, env(safe-area-inset-bottom))",
                overflowY: "auto",
                boxSizing: "border-box",
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: "rgba(17, 22, 32, 0.98)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    borderRadius: 24,
                    padding: 18,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    fontFamily: FONT,
                    boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
                }}
            >
                {NAV_LINKS.map((item) => (
                    <a
                        key={item.href}
                        href={item.href}
                        onClick={closeMenu}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "13px 16px",
                            borderRadius: 14,
                            color: "#FFFFFF",
                            fontSize: 16,
                            fontWeight: 600,
                            textDecoration: "none",
                        }}
                    >
                        <span>{item.label}</span>
                        <span style={{ color: "#939BAC", fontSize: 14 }}>→</span>
                    </a>
                ))}

                {sessionUser ? (
                    <>
                        <a
                            href="/account"
                            onClick={closeMenu}
                            style={{
                                marginTop: 12,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "100%",
                                minHeight: 46,
                                boxSizing: "border-box",
                                padding: "12px 20px",
                                borderRadius: 999,
                                background: "#D2FF3A",
                                color: "#0C0E14",
                                fontSize: 15,
                                fontWeight: 700,
                                textDecoration: "none",
                            }}
                        >
                            My Account ({sessionUser.name.split(" ")[0]})
                        </a>
                        <button
                            type="button"
                            onClick={() => {
                                void logoutSession().then(() => {
                                    setSessionUser(null)
                                    closeMenu()
                                })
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
                    <a
                        href={loginPath}
                        onClick={closeMenu}
                        style={{
                            marginTop: 12,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "100%",
                            minHeight: 46,
                            boxSizing: "border-box",
                            padding: "12px 20px",
                            borderRadius: 999,
                            background: "#FFFFFF",
                            color: "#0C0E14",
                            fontSize: 15,
                            fontWeight: 700,
                            textDecoration: "none",
                        }}
                    >
                        Sign In
                    </a>
                )}
            </div>
        </div>
    )

    return (
        <>
            <button
                type="button"
                aria-label={open ? "Close menu" : "Open menu"}
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                style={{
                    width: 38,
                    height: 38,
                    borderRadius: 999,
                    border: "1px solid rgba(255,255,255,0.16)",
                    background: "rgba(255,255,255,0.08)",
                    color: "#FFFFFF",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    fontSize: 20,
                    lineHeight: 1,
                    ...style,
                }}
            >
                {open ? "×" : "≡"}
            </button>
            {open && mounted && typeof document !== "undefined" && createPortal(panel, document.body)}
        </>
    )
}
