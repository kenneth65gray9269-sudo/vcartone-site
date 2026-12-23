import { type CSSProperties, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { AUTH_EVENT, fetchSession, type VUser } from "./vcartoneStore"

export interface VcartoneNavButtonProps {
    loginPath?: string
    style?: CSSProperties
}

const FONT = '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif'

export default function VcartoneNavButton(props: VcartoneNavButtonProps) {
    const { loginPath = "/login", style } = props
    const [user, setUser] = useState<VUser | null>(null)

    useEffect(() => {
        let active = true
        const sync = async () => {
            const session = await fetchSession()
            if (active) setUser(session.user)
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

    const label = user ? user.name.split(" ")[0] || "Account" : "Sign In"

    return (
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            {user?.role === "admin" && (
                <Link
                    to="/ops"
                    style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "8px 14px",
                        borderRadius: 999,
                        background: "rgba(56, 113, 235, 0.22)",
                        border: "1px solid rgba(97, 141, 237, 0.45)",
                        color: "#A7C3FF",
                        fontFamily: FONT,
                        fontSize: 13,
                        fontWeight: 700,
                        textDecoration: "none",
                        whiteSpace: "nowrap",
                    }}
                >
                    Ops Console
                </Link>
            )}
            <Link
                to={user ? "/account" : loginPath}
                style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "9px 18px",
                    borderRadius: 999,
                    background: user ? "#D2FF3A" : "#FFFFFF",
                    color: "#0C0E14",
                    fontFamily: FONT,
                    fontSize: 14,
                    fontWeight: 700,
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                    ...style,
                }}
            >
                <span>{label}</span>
            </Link>
        </div>
    )
}
