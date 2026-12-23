import { type CSSProperties, type FormEvent, useEffect, useState } from "react"
import { apiRequest, emitAuthUpdated, fetchSession, logoutSession, type VOrder, type VUser } from "./vcartoneStore"

export interface VcartoneAuthProps {
    pricingPath?: string
    logoUrl?: string
    style?: CSSProperties
}

type ViewMode = "signin" | "signup" | "verify" | "forgot" | "reset"

const THEME = {
    ink: "#0A0C12",
    ink2: "#111620",
    surface: "#151B28",
    border: "rgba(255, 255, 255, 0.10)",
    blue: "#3871EB",
    brandBlue: "#1F5BE0",
    iceBlue: "#A7C3FF",
    lime: "#D2FF3A",
    white: "#FFFFFF",
    muted: "#939BAC",
    textDark: "#0C0E14",
    danger: "#EF4444",
    dangerBg: "rgba(239, 68, 68, 0.12)",
    success: "#22C55E",
    successBg: "rgba(34, 197, 94, 0.12)",
    warn: "#F59E0B",
    warnBg: "rgba(245, 158, 11, 0.14)",
    font: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
}

function statusBadgeStyle(status: VOrder["status"]): { label: string; bg: string; color: string } {
    switch (status) {
        case "fulfilled":
            return { label: "Fulfilled", bg: THEME.successBg, color: "#86EFAC" }
        case "pending_review":
            return { label: "Pending Review", bg: THEME.warnBg, color: "#FCD34D" }
        case "cancelled":
            return { label: "Cancelled", bg: THEME.dangerBg, color: "#FCA5A5" }
        default:
            return { label: "Awaiting Payment", bg: "rgba(97, 141, 237, 0.16)", color: THEME.iceBlue }
    }
}

export default function VcartoneAuth(props: VcartoneAuthProps) {
    const { pricingPath = "/pricing", logoUrl = "/vcartone-logo.jpg", style } = props

    const [loading, setLoading] = useState(true)
    const [currentUser, setCurrentUser] = useState<VUser | null>(null)
    const [orders, setOrders] = useState<VOrder[]>([])
    const [mode, setMode] = useState<ViewMode>("signin")

    // Form fields
    const [fullName, setFullName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [verificationCode, setVerificationCode] = useState("")
    const [newPassword, setNewPassword] = useState("")

    const [busy, setBusy] = useState(false)
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")

    const loadAccount = async () => {
        setLoading(true)
        const session = await fetchSession()
        if (session.authenticated && session.user && typeof window !== "undefined") {
            window.location.replace("/account")
            return
        }
        setCurrentUser(session.user)
        setOrders(session.orders)
        setLoading(false)
    }

    useEffect(() => {
        void loadAccount()
    }, [])

    const switchMode = (next: ViewMode) => {
        setMode(next)
        setError("")
        setNotice("")
    }

    const inputStyle: CSSProperties = {
        width: "100%",
        boxSizing: "border-box",
        background: THEME.ink,
        border: `1px solid ${THEME.border}`,
        borderRadius: 12,
        padding: "13px 14px",
        color: THEME.white,
        fontSize: 15,
        fontFamily: THEME.font,
        outline: "none",
    }

    const labelStyle: CSSProperties = {
        display: "block",
        fontSize: 12.5,
        fontWeight: 600,
        color: THEME.muted,
        marginBottom: 6,
    }

    const primaryBtn: CSSProperties = {
        width: "100%",
        padding: "14px 20px",
        borderRadius: 999,
        border: "none",
        background: THEME.blue,
        color: THEME.white,
        fontSize: 15,
        fontWeight: 700,
        fontFamily: THEME.font,
        cursor: busy ? "wait" : "pointer",
        opacity: busy ? 0.72 : 1,
    }

    const handleSignIn = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        setBusy(true)
        const res = await apiRequest<{ user?: VUser }>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email: email.trim(), password }),
        })
        setBusy(false)

        if (!res.ok) {
            if (res.code === "email_not_verified") {
                setMode("verify")
                setNotice("Enter the 6-digit code sent to your email, or click Resend Code below.")
                return
            }
            setError(res.error || "Invalid email or password.")
            return
        }

        setPassword("")
        emitAuthUpdated()
        await loadAccount()
    }

    const handleSignUp = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        if (password.length < 8) {
            setError("Password must be at least 8 characters.")
            return
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.")
            return
        }

        setBusy(true)
        const res = await apiRequest<{ message?: string; emailSent?: boolean; code?: string }>("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name: fullName.trim(),
                email: email.trim(),
                password,
            }),
        })
        setBusy(false)

        if (!res.ok) {
            setError(res.error || "Unable to create account.")
            return
        }

        setPassword("")
        setConfirmPassword("")
        setVerificationCode("")
        setMode("verify")
        setNotice(res.data?.message || "Enter the 6-digit verification code sent to your email.")
    }

    const handleVerifyEmail = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        if (!/^\d{6}$/.test(verificationCode.trim())) {
            setError("Please enter the 6-digit code.")
            return
        }

        setBusy(true)
        const res = await apiRequest<{ user?: VUser }>("/api/auth/verify-email", {
            method: "POST",
            body: JSON.stringify({
                email: email.trim(),
                code: verificationCode.trim(),
            }),
        })
        setBusy(false)

        if (!res.ok) {
            setError(res.error || "Verification failed.")
            return
        }

        setVerificationCode("")
        emitAuthUpdated()
        await loadAccount()
    }

    const handleResend = async (purpose: "verify_email" | "reset_password") => {
        setError("")
        setNotice("")
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/auth/resend-code", {
            method: "POST",
            body: JSON.stringify({ email: email.trim(), purpose }),
        })
        setBusy(false)
        if (!res.ok) {
            setError(res.error || "Could not resend code.")
            return
        }
        setNotice(res.data?.message || "A new 6-digit code has been sent.")
    }

    const handleForgotPassword = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/auth/forgot-password", {
            method: "POST",
            body: JSON.stringify({ email: email.trim() }),
        })
        setBusy(false)
        if (!res.ok) {
            setError(res.error || "Unable to send reset code.")
            return
        }
        setMode("reset")
        setNotice(res.data?.message || "If an account exists for that email, a 6-digit reset code has been sent.")
    }

    const handleResetPassword = async (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        if (newPassword.length < 8) {
            setError("New password must be at least 8 characters.")
            return
        }
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/auth/reset-password", {
            method: "POST",
            body: JSON.stringify({
                email: email.trim(),
                code: verificationCode.trim(),
                newPassword,
            }),
        })
        setBusy(false)
        if (!res.ok) {
            setError(res.error || "Could not reset password.")
            return
        }
        setVerificationCode("")
        setNewPassword("")
        setMode("signin")
        setNotice(res.data?.message || "Password updated. You can now sign in.")
    }

    const handleSignOut = async () => {
        setBusy(true)
        await logoutSession()
        setCurrentUser(null)
        setOrders([])
        setMode("signin")
        setBusy(false)
    }

    const cardShell: CSSProperties = {
        background: THEME.ink2,
        border: `1px solid ${THEME.border}`,
        borderRadius: 24,
        padding: "clamp(18px, 4.5vw, 28px)",
        fontFamily: THEME.font,
        color: THEME.white,
        maxWidth: currentUser ? 760 : 460,
        margin: "0 auto",
        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
        ...style,
    }

    if (loading) {
        return (
            <div style={{ ...cardShell, textAlign: "center", padding: "48px 24px" }}>
                <div style={{ color: THEME.muted, fontSize: 15 }}>Loading your account...</div>
            </div>
        )
    }

    // Authenticated Account View + Orders
    if (currentUser) {
        return (
            <div style={cardShell}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 24 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <img
                            src={logoUrl}
                            alt="Vcartone"
                            style={{ width: 42, height: 42, borderRadius: 12, objectFit: "cover" }}
                        />
                        <div>
                            <div style={{ fontSize: 20, fontWeight: 700 }}>{currentUser.name}</div>
                            <div style={{ fontSize: 13.5, color: THEME.muted }}>{currentUser.email}</div>
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <a
                            href={pricingPath}
                            style={{
                                textDecoration: "none",
                                padding: "10px 18px",
                                borderRadius: 999,
                                background: THEME.lime,
                                color: THEME.textDark,
                                fontSize: 13.5,
                                fontWeight: 700,
                            }}
                        >
                            + Order Card
                        </a>
                        <button
                            type="button"
                            onClick={() => void handleSignOut()}
                            disabled={busy}
                            style={{
                                padding: "10px 18px",
                                borderRadius: 999,
                                background: THEME.surface,
                                border: `1px solid ${THEME.border}`,
                                color: THEME.white,
                                fontSize: 13.5,
                                fontWeight: 600,
                                cursor: "pointer",
                                fontFamily: THEME.font,
                            }}
                        >
                            Sign Out
                        </button>
                    </div>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 24 }}>
                    <span
                        style={{
                            padding: "5px 12px",
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            background: currentUser.emailVerified ? THEME.successBg : THEME.warnBg,
                            color: currentUser.emailVerified ? "#86EFAC" : "#FCD34D",
                        }}
                    >
                        {currentUser.emailVerified ? "Email Verified" : "Verification Pending"}
                    </span>
                    <span
                        style={{
                            padding: "5px 12px",
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            background: "rgba(97, 141, 237, 0.14)",
                            color: THEME.iceBlue,
                        }}
                    >
                        Status: {currentUser.status}
                    </span>
                </div>

                <div style={{ borderTop: `1px solid ${THEME.border}`, paddingTop: 22 }}>
                    <h2 style={{ fontSize: 18, margin: "0 0 14px", fontWeight: 700 }}>Your Card Orders</h2>
                    {orders.length === 0 ? (
                        <div
                            style={{
                                background: THEME.surface,
                                border: `1px solid ${THEME.border}`,
                                borderRadius: 16,
                                padding: 24,
                                textAlign: "center",
                            }}
                        >
                            <p style={{ margin: "0 0 14px", color: THEME.muted, fontSize: 14.5 }}>
                                You haven’t submitted any card orders yet.
                            </p>
                            <a
                                href={pricingPath}
                                style={{
                                    display: "inline-block",
                                    textDecoration: "none",
                                    padding: "10px 20px",
                                    borderRadius: 999,
                                    background: THEME.blue,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 700,
                                }}
                            >
                                Browse Card Plans
                            </a>
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {orders.map((ord) => {
                                const badge = statusBadgeStyle(ord.status)
                                return (
                                    <div
                                        key={ord.id}
                                        style={{
                                            background: THEME.surface,
                                            border: `1px solid ${THEME.border}`,
                                            borderRadius: 16,
                                            padding: 16,
                                            display: "flex",
                                            flexDirection: "column",
                                            gap: 8,
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                                            <div style={{ fontWeight: 700, fontSize: 15.5 }}>{ord.plan}</div>
                                            <span
                                                style={{
                                                    padding: "4px 10px",
                                                    borderRadius: 999,
                                                    background: badge.bg,
                                                    color: badge.color,
                                                    fontSize: 12,
                                                    fontWeight: 700,
                                                }}
                                            >
                                                {badge.label}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: 13.5, color: THEME.muted, display: "flex", flexWrap: "wrap", gap: 14 }}>
                                            <span><strong style={{ color: THEME.white }}>${ord.amountUsd.toFixed(2)}</strong></span>
                                            <span>{ord.network}</span>
                                            <span>Order: {ord.id}</span>
                                        </div>
                                        {ord.txHash && (
                                            <div style={{ fontSize: 12, color: THEME.iceBlue, wordBreak: "break-all" }}>
                                                TX: {ord.txHash}
                                            </div>
                                        )}
                                        <div style={{ fontSize: 12, color: THEME.muted }}>
                                            Submitted {new Date(ord.createdAt).toLocaleString()}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>
        )
    }

    // Auth Forms
    return (
        <div style={cardShell}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                <img src={logoUrl} alt="Vcartone" style={{ width: 36, height: 36, borderRadius: 10, objectFit: "cover" }} />
                <span style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>Vcartone</span>
            </div>

            <h1 style={{ fontSize: 28, margin: "0 0 8px", letterSpacing: "-0.03em" }}>
                {mode === "signin" && "Welcome back"}
                {mode === "signup" && "Create your account"}
                {mode === "verify" && "Verify your email"}
                {mode === "forgot" && "Forgot password"}
                {mode === "reset" && "Reset your password"}
            </h1>
            <p style={{ margin: "0 0 22px", fontSize: 14.5, color: THEME.muted, lineHeight: 1.55 }}>
                {mode === "signin" && "Sign in securely to view your account and virtual card orders."}
                {mode === "signup" && "Register with your email and password. We’ll send a 6-digit verification code."}
                {mode === "verify" && `Enter the 6-digit code sent to ${email || "your email address"}.`}
                {mode === "forgot" && "Enter your email and we’ll send a 6-digit password reset code."}
                {mode === "reset" && "Enter the 6-digit code from your email and choose a new password."}
            </p>

            {(mode === "signin" || mode === "signup") && (
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 6,
                        background: THEME.ink,
                        padding: 5,
                        borderRadius: 14,
                        border: `1px solid ${THEME.border}`,
                        marginBottom: 22,
                    }}
                >
                    <button
                        type="button"
                        onClick={() => switchMode("signin")}
                        style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            border: "none",
                            background: mode === "signin" ? THEME.surface : "transparent",
                            color: mode === "signin" ? THEME.white : THEME.muted,
                            fontWeight: 700,
                            fontSize: 14,
                            cursor: "pointer",
                            fontFamily: THEME.font,
                        }}
                    >
                        Sign In
                    </button>
                    <button
                        type="button"
                        onClick={() => switchMode("signup")}
                        style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            border: "none",
                            background: mode === "signup" ? THEME.surface : "transparent",
                            color: mode === "signup" ? THEME.white : THEME.muted,
                            fontWeight: 700,
                            fontSize: 14,
                            cursor: "pointer",
                            fontFamily: THEME.font,
                        }}
                    >
                        Create Account
                    </button>
                </div>
            )}

            {error && (
                <div style={{ marginBottom: 16, padding: "11px 14px", borderRadius: 12, background: THEME.dangerBg, border: "1px solid rgba(239,68,68,0.35)", color: "#FCA5A5", fontSize: 13.5 }}>
                    {error}
                </div>
            )}
            {notice && (
                <div style={{ marginBottom: 16, padding: "11px 14px", borderRadius: 12, background: THEME.successBg, border: "1px solid rgba(34,197,94,0.35)", color: "#86EFAC", fontSize: 13.5 }}>
                    {notice}
                </div>
            )}

            {mode === "signin" && (
                <form onSubmit={(e) => void handleSignIn(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                        <label style={labelStyle}>Email</label>
                        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={inputStyle} />
                    </div>
                    <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                            <label style={{ ...labelStyle, marginBottom: 0 }}>Password</label>
                            <button
                                type="button"
                                onClick={() => switchMode("forgot")}
                                style={{ background: "none", border: "none", color: THEME.iceBlue, fontSize: 12.5, cursor: "pointer", padding: 0, fontFamily: THEME.font }}
                            >
                                Forgot password?
                            </button>
                        </div>
                        <div style={{ position: "relative" }}>
                            <input
                                type={showPassword ? "text" : "password"}
                                required
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                style={{ ...inputStyle, paddingRight: 64 }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                style={{
                                    position: "absolute",
                                    right: 12,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    background: "none",
                                    border: "none",
                                    color: THEME.iceBlue,
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                }}
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>
                    </div>
                    <button type="submit" disabled={busy} style={primaryBtn}>
                        {busy ? "Signing in..." : "Sign In"}
                    </button>
                </form>
            )}

            {mode === "signup" && (
                <form onSubmit={(e) => void handleSignUp(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                        <label style={labelStyle}>Full Name</label>
                        <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" style={inputStyle} />
                    </div>
                    <div>
                        <label style={labelStyle}>Email</label>
                        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={inputStyle} />
                    </div>
                    <div>
                        <label style={labelStyle}>Password (min. 8 characters)</label>
                        <input type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a strong password" style={inputStyle} />
                    </div>
                    <div>
                        <label style={labelStyle}>Confirm Password</label>
                        <input type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Repeat password" style={inputStyle} />
                    </div>
                    <button type="submit" disabled={busy} style={primaryBtn}>
                        {busy ? "Creating account..." : "Create Account"}
                    </button>
                </form>
            )}

            {mode === "verify" && (
                <form onSubmit={(e) => void handleVerifyEmail(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                        <label style={labelStyle}>Email</label>
                        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
                    </div>
                    <div>
                        <label style={labelStyle}>6-Digit Verification Code</label>
                        <input
                            type="text"
                            inputMode="numeric"
                            pattern="\d{6}"
                            maxLength={6}
                            required
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            placeholder="123456"
                            style={{ ...inputStyle, letterSpacing: "0.35em", textAlign: "center", fontSize: 22, fontWeight: 700 }}
                        />
                    </div>
                    <button type="submit" disabled={busy} style={primaryBtn}>
                        {busy ? "Verifying..." : "Verify & Continue"}
                    </button>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                        <button type="button" onClick={() => void handleResend("verify_email")} disabled={busy} style={{ background: "none", border: "none", color: THEME.lime, cursor: "pointer", padding: 0, fontWeight: 600 }}>
                            Resend code
                        </button>
                        <button type="button" onClick={() => switchMode("signin")} style={{ background: "none", border: "none", color: THEME.muted, cursor: "pointer", padding: 0 }}>
                            Back to Sign In
                        </button>
                    </div>
                </form>
            )}

            {mode === "forgot" && (
                <form onSubmit={(e) => void handleForgotPassword(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                        <label style={labelStyle}>Account Email</label>
                        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={inputStyle} />
                    </div>
                    <button type="submit" disabled={busy} style={primaryBtn}>
                        {busy ? "Sending..." : "Send Reset Code"}
                    </button>
                    <button type="button" onClick={() => switchMode("signin")} style={{ background: "none", border: "none", color: THEME.muted, cursor: "pointer", fontSize: 13 }}>
                        ← Back to Sign In
                    </button>
                </form>
            )}

            {mode === "reset" && (
                <form onSubmit={(e) => void handleResetPassword(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                        <label style={labelStyle}>Email</label>
                        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={inputStyle} />
                    </div>
                    <div>
                        <label style={labelStyle}>6-Digit Reset Code</label>
                        <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={verificationCode}
                            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            placeholder="123456"
                            style={{ ...inputStyle, letterSpacing: "0.35em", textAlign: "center", fontSize: 22, fontWeight: 700 }}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>New Password (min. 8 characters)</label>
                        <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Enter new password" style={inputStyle} />
                    </div>
                    <button type="submit" disabled={busy} style={primaryBtn}>
                        {busy ? "Updating..." : "Update Password"}
                    </button>
                    <button type="button" onClick={() => switchMode("signin")} style={{ background: "none", border: "none", color: THEME.muted, cursor: "pointer", fontSize: 13 }}>
                        ← Back to Sign In
                    </button>
                </form>
            )}
        </div>
    )
}
