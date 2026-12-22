import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react"
import { addPropertyControls, ControlType } from "framer"

// Shared client-side store for Vcartone Auth (localStorage-backed, clean initial state)

type UserRole = "user" | "admin"
type UserStatus = "Active" | "Pending" | "Suspended"
type KycStatus = "Verified" | "Pending" | "Unverified"
type CardStatus = "Active" | "Frozen"
type TxStatus = "Completed" | "Pending" | "Declined" | "Refunded"
type TxType = "Credit" | "Debit" | "Adjustment"

interface VUser {
    id: string
    fullName: string
    email: string
    password: string
    role: UserRole
    status: UserStatus
    kycStatus: KycStatus
    createdAt: string
}

interface VCard {
    id: string
    userId: string
    label: string
    number: string
    last4: string
    expiry: string
    cvv: string
    currency: string
    balance: number
    spendLimit: number
    status: CardStatus
    createdAt: string
}

interface VTx {
    id: string
    userId: string
    cardId: string
    type: TxType
    amount: number
    currency: string
    merchant: string
    note: string
    status: TxStatus
    createdAt: string
}

interface VSiteSettings {
    brandName: string
    headline: string
    tagline: string
    announcementBanner: string
    supportEmail: string
    phone: string
    address: string
    showAnnouncement: boolean
    showFeatures: boolean
    showPricing: boolean
    showTestimonials: boolean
    showFaq: boolean
}

interface VOrder {
    id: string
    userId: string | null
    userEmail: string
    userName: string
    cardProductId: string
    cardProductName: string
    cardCategory: string
    issuanceFee: number
    loadAmount: number
    topUpFeePct: number
    topUpFeeUsd: number
    totalUsd: number
    spendLimit: number
    networkId: string
    networkLabel: string
    assetSymbol: string
    walletAddress: string
    txId: string
    status: "Pending" | "Approved" | "Rejected"
    createdAt: string
    updatedAt?: string
}

interface VStoreState {
    users: VUser[]
    cards: VCard[]
    transactions: VTx[]
    orders?: VOrder[]
    site: VSiteSettings
}

const STORE_KEY = "vcartone_store_v1"
const SESSION_KEY = "vcartone_session_v1"
const LEGACY_SESSION_KEY = "vcartone_session_user_id_v1"

const THEME = {
    ink: "#0A0C12",
    ink2: "#111620",
    ink3: "#191F2C",
    electricBlue: "#3871EB",
    brandBlue: "#1F5BE0",
    skyBlue: "#618DED",
    iceBlue: "#A7C3FF",
    lime: "#D2FF3A",
    paper: "#F3F5F9",
    textDark: "#0C0E14",
    mutedOnDark: "#939BAC",
    mutedOnLight: "#646B79",
    lineLight: "#E1E6F0",
    white: "#FFFFFF",
    danger: "#EF4444",
    dangerBg: "rgba(239, 68, 68, 0.14)",
    success: "#22C55E",
    successBg: "rgba(34, 197, 94, 0.14)",
    warn: "#F59E0B",
    warnBg: "rgba(245, 158, 11, 0.14)",
    border: "rgba(255, 255, 255, 0.10)",
    surface: "rgba(255, 255, 255, 0.04)",
    font: "'Satoshi', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
}

function uid(prefix: string): string {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`
}

function generateCardNumber(): { number: string; last4: string } {
    const seg = () => String(Math.floor(1000 + Math.random() * 9000))
    const p1 = "4532"
    const p2 = seg()
    const p3 = seg()
    const p4 = seg()
    return { number: `${p1} ${p2} ${p3} ${p4}`, last4: p4 }
}

function generateCvv(): string {
    return String(Math.floor(100 + Math.random() * 900))
}

function generateExpiry(): string {
    const year = String((new Date().getFullYear() + 4) % 100).padStart(2, "0")
    const month = String(Math.floor(1 + Math.random() * 12)).padStart(2, "0")
    return `${month}/${year}`
}

function formatCurrency(amount: number, currency = "USD"): string {
    const safe = Number.isFinite(amount) ? amount : 0
    try {
        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(safe)
    } catch {
        return `$${safe.toFixed(2)}`
    }
}

function createSeedState(): VStoreState {
    return {
        users: [],
        cards: [],
        transactions: [],
        site: {
            brandName: "Vcartone",
            headline: "Move money like a message.",
            tagline:
                "Send and receive money in seconds — stress-free, reliable and protected by bank-grade security.",
            announcementBanner: "Zero foreign fees now live on all Vcartone virtual cards.",
            supportEmail: "info@vcartone.com",
            phone: "+1 407-248-0707",
            address: "2952 Wilkinson Court, Fort Myers, FL 33901, United States",
            showAnnouncement: true,
            showFeatures: true,
            showPricing: true,
            showTestimonials: true,
            showFaq: true,
        },
    }
}

function loadStore(): VStoreState {
    if (typeof window === "undefined") return createSeedState()
    try {
        const raw = window.localStorage.getItem(STORE_KEY)
        if (!raw) {
            const seed = createSeedState()
            window.localStorage.setItem(STORE_KEY, JSON.stringify(seed))
            return seed
        }
        const parsed = JSON.parse(raw) as Partial<VStoreState>
        const seed = createSeedState()
        return {
            users: Array.isArray(parsed.users) ? parsed.users : [],
            cards: Array.isArray(parsed.cards) ? parsed.cards : seed.cards,
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : seed.transactions,
            orders: Array.isArray(parsed.orders) ? parsed.orders : [],
            site: { ...seed.site, ...(parsed.site || {}) },
        }
    } catch {
        return createSeedState()
    }
}

function saveStore(state: VStoreState): void {
    if (typeof window === "undefined") return
    try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(state))
        window.dispatchEvent(new CustomEvent("vcartone-store-updated"))
    } catch {
        // Ignore storage quota errors in restricted preview contexts
    }
}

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

function getSessionUserId(): string | null {
    if (typeof window === "undefined") return null
    try {
        const current = window.localStorage.getItem(SESSION_KEY)
        if (current) {
            writeSessionCookie(current)
            return current
        }
        const legacy = window.localStorage.getItem(LEGACY_SESSION_KEY)
        if (legacy) {
            window.localStorage.setItem(SESSION_KEY, legacy)
            writeSessionCookie(legacy)
            return legacy
        }
        const fromCookie = readSessionCookie()
        if (fromCookie) {
            window.localStorage.setItem(SESSION_KEY, fromCookie)
            window.localStorage.setItem(LEGACY_SESSION_KEY, fromCookie)
            return fromCookie
        }
        return null
    } catch {
        return readSessionCookie()
    }
}

function setSessionUserId(id: string | null): void {
    if (typeof window === "undefined") return
    try {
        if (id) {
            window.localStorage.setItem(SESSION_KEY, id)
            window.localStorage.setItem(LEGACY_SESSION_KEY, id)
            writeSessionCookie(id)
        } else {
            window.localStorage.removeItem(SESSION_KEY)
            window.localStorage.removeItem(LEGACY_SESSION_KEY)
            writeSessionCookie(null)
        }
        window.dispatchEvent(new CustomEvent("vcartone-session-change"))
        window.dispatchEvent(new CustomEvent("vcartone-store-updated"))
    } catch {
        writeSessionCookie(id)
    }
}

function authenticate(
    state: VStoreState,
    email: string,
    password: string
): { user?: VUser; error?: string } {
    const cleanEmail = email.trim().toLowerCase()
    const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail)
    if (!user) return { error: "No account found with this email address." }
    if (user.password !== password) return { error: "Incorrect password. Please try again." }
    const normStatus = String(user.status || "Active").toLowerCase()
    if (normStatus === "pending") {
        return { error: "Your account is pending admin review and activation. Please check back once approved." }
    }
    if (normStatus === "suspended") {
        return { error: "This account has been suspended. Please contact info@vcartone.com." }
    }
    return { user }
}

function registerUser(
    state: VStoreState,
    input: { fullName: string; email: string; password: string }
): { nextState?: VStoreState; user?: VUser; error?: string } {
    const cleanEmail = input.email.trim().toLowerCase()
    const cleanName = input.fullName.trim()
    if (!cleanName) return { error: "Please enter your full name." }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { error: "Please enter a valid email address." }
    }
    if (input.password.length < 6) {
        return { error: "Password must be at least 6 characters." }
    }
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { error: "An account with this email already exists." }
    }

    const user: VUser = {
        id: uid("usr"),
        fullName: cleanName,
        email: cleanEmail,
        password: input.password,
        role: "user",
        status: "Pending",
        kycStatus: "Unverified",
        createdAt: new Date().toISOString(),
    }

    const generated = generateCardNumber()
    const starterCard: VCard = {
        id: uid("crd"),
        userId: user.id,
        label: "Virtual USD Card",
        number: generated.number,
        last4: generated.last4,
        expiry: generateExpiry(),
        cvv: generateCvv(),
        currency: "USD",
        balance: 0,
        spendLimit: 5000,
        status: "Active",
        createdAt: new Date().toISOString(),
    }

    const nextState: VStoreState = {
        ...state,
        users: [user, ...state.users],
        cards: [starterCard, ...state.cards],
    }
    return { nextState, user }
}

interface VcartoneAuthProps {
    logo?: string
    brandName?: string
    homePath?: string
    style?: CSSProperties
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function VcartoneAuth(props: VcartoneAuthProps) {
    const {
        logo = "",
        brandName = "Vcartone",
        homePath = "/",
        style,
    } = props

    const [store, setStore] = useState<VStoreState>(() => loadStore())
    const [sessionId, setSessionId] = useState<string | null>(null)
    const [mounted, setMounted] = useState(false)
    const [tab, setTab] = useState<"signin" | "signup">("signin")

    // Sign In fields
    const [loginEmail, setLoginEmail] = useState("")
    const [loginPassword, setLoginPassword] = useState("")
    const [showLoginPass, setShowLoginPass] = useState(false)

    // Sign Up fields
    const [signupName, setSignupName] = useState("")
    const [signupEmail, setSignupEmail] = useState("")
    const [signupPassword, setSignupPassword] = useState("")
    const [signupConfirm, setSignupConfirm] = useState("")
    const [showSignupPass, setShowSignupPass] = useState(false)

    // Reveal card numbers state
    const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({})

    // Feedback
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")
    const [pendingSubmittedEmail, setPendingSubmittedEmail] = useState<string | null>(null)

    useEffect(() => {
        setMounted(true)
        const sync = () => {
            setStore(loadStore())
            setSessionId(getSessionUserId())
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

    const currentUser: VUser | null = useMemo(() => {
        if (!mounted || !sessionId) return null
        return store.users.find((u) => u.id === sessionId) || null
    }, [mounted, sessionId, store.users])

    const userCards = useMemo(() => {
        if (!currentUser) return []
        return store.cards.filter((c) => c.userId === currentUser.id)
    }, [currentUser, store.cards])

    const userTransactions = useMemo(() => {
        if (!currentUser) return []
        return store.transactions.filter((t) => t.userId === currentUser.id)
    }, [currentUser, store.transactions])

    const userOrders = useMemo(() => {
        if (!currentUser) return []
        return (store.orders || []).filter(
            (o) =>
                o.userId === currentUser.id ||
                o.userEmail.toLowerCase() === currentUser.email.toLowerCase()
        )
    }, [currentUser, store.orders])

    const totalBalance = useMemo(() => {
        return userCards.reduce((sum, c) => sum + (Number.isFinite(c.balance) ? c.balance : 0), 0)
    }, [userCards])

    const handleSignIn = (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        const result = authenticate(store, loginEmail, loginPassword)
        if (result.error || !result.user) {
            setError(result.error || "Unable to sign in.")
            return
        }
        setSessionUserId(result.user.id)
        setSessionId(result.user.id)
        setNotice(`Welcome back, ${result.user.fullName}.`)
    }

    const handleSignUp = (e: FormEvent) => {
        e.preventDefault()
        setError("")
        setNotice("")
        if (signupPassword !== signupConfirm) {
            setError("Passwords do not match.")
            return
        }
        const result = registerUser(store, {
            fullName: signupName,
            email: signupEmail,
            password: signupPassword,
        })
        if (result.error || !result.nextState || !result.user) {
            setError(result.error || "Unable to create account.")
            return
        }
        saveStore(result.nextState)
        setStore(result.nextState)
        setPendingSubmittedEmail(result.user.email)
        setSignupName("")
        setSignupEmail("")
        setSignupPassword("")
        setSignupConfirm("")
        setError("")
        setNotice("")
    }

    const handleSignOut = () => {
        setSessionUserId(null)
        setSessionId(null)
        setLoginPassword("")
        setError("")
        setNotice("")
    }

    const toggleCardFreeze = (cardId: string) => {
        const next: VStoreState = {
            ...store,
            cards: store.cards.map((c) =>
                c.id === cardId
                    ? { ...c, status: c.status === "Active" ? "Frozen" : "Active" }
                    : c
            ),
        }
        saveStore(next)
        setStore(next)
    }


    const inputStyle: CSSProperties = {
        width: "100%",
        boxSizing: "border-box",
        background: THEME.ink,
        border: `1px solid ${THEME.border}`,
        borderRadius: 12,
        padding: "12px 14px",
        color: THEME.white,
        fontSize: 14,
        fontFamily: THEME.font,
        outline: "none",
    }

    const labelStyle: CSSProperties = {
        display: "block",
        fontSize: 13,
        fontWeight: 500,
        color: THEME.mutedOnDark,
        marginBottom: 6,
    }

    const primaryBtn: CSSProperties = {
        width: "100%",
        border: "none",
        borderRadius: 999,
        padding: "13px 20px",
        background: `linear-gradient(135deg, ${THEME.electricBlue} 0%, ${THEME.brandBlue} 100%)`,
        color: THEME.white,
        fontSize: 15,
        fontWeight: 600,
        fontFamily: THEME.font,
        cursor: "pointer",
    }

    const activeBrand = store.site.brandName || brandName

    if (!currentUser) {
        return (
            <div
                style={{
                    width: "100%",
                    maxWidth: 460,
                    margin: "0 auto",
                    fontFamily: THEME.font,
                    color: THEME.white,
                    ...style,
                }}
            >
                <div
                    style={{
                        background: THEME.ink2,
                        border: `1px solid ${THEME.border}`,
                        borderRadius: 24,
                        padding: 28,
                        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
                    }}
                >
                    <a
                        href={homePath}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 10,
                            textDecoration: "none",
                            color: THEME.white,
                            marginBottom: 20,
                        }}
                    >
                        {logo ? (
                            <img
                                src={logo}
                                alt={activeBrand}
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 10,
                                    objectFit: "cover",
                                    display: "block",
                                }}
                            />
                        ) : (
                            <div
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 10,
                                    background: THEME.brandBlue,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontWeight: 700,
                                    fontSize: 18,
                                }}
                            >
                                V
                            </div>
                        )}
                        <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.03em" }}>
                            {activeBrand}
                        </span>
                    </a>

                    <h1
                        style={{
                            margin: "0 0 6px 0",
                            fontSize: 26,
                            fontWeight: 700,
                            letterSpacing: "-0.02em",
                        }}
                    >
                        {tab === "signin" ? "Welcome back" : "Create your account"}
                    </h1>
                    <p
                        style={{
                            margin: "0 0 22px 0",
                            fontSize: 14,
                            color: THEME.mutedOnDark,
                            lineHeight: 1.5,
                        }}
                    >
                        {tab === "signin"
                            ? "Sign in with your email and password to access your virtual cards and balance."
                            : "Instant sign up with email and password — no verification code required."}
                    </p>

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 6,
                            padding: 4,
                            background: THEME.ink,
                            borderRadius: 12,
                            border: `1px solid ${THEME.border}`,
                            marginBottom: 22,
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => {
                                setTab("signin")
                                setError("")
                            }}
                            style={{
                                border: "none",
                                borderRadius: 9,
                                padding: "9px 12px",
                                fontFamily: THEME.font,
                                fontSize: 13,
                                fontWeight: 600,
                                cursor: "pointer",
                                background: tab === "signin" ? THEME.ink3 : "transparent",
                                color: tab === "signin" ? THEME.white : THEME.mutedOnDark,
                            }}
                        >
                            Sign In
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setTab("signup")
                                setError("")
                            }}
                            style={{
                                border: "none",
                                borderRadius: 9,
                                padding: "9px 12px",
                                fontFamily: THEME.font,
                                fontSize: 13,
                                fontWeight: 600,
                                cursor: "pointer",
                                background: tab === "signup" ? THEME.ink3 : "transparent",
                                color: tab === "signup" ? THEME.white : THEME.mutedOnDark,
                            }}
                        >
                            Create Account
                        </button>
                    </div>

                    {error && (
                        <div
                            style={{
                                background: THEME.dangerBg,
                                border: "1px solid rgba(239, 68, 68, 0.35)",
                                color: "#FCA5A5",
                                padding: "10px 12px",
                                borderRadius: 10,
                                fontSize: 13,
                                marginBottom: 16,
                            }}
                        >
                            {error}
                        </div>
                    )}

                    {tab === "signin" ? (
                        <form onSubmit={handleSignIn} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div>
                                <label style={labelStyle}>Email</label>
                                <input
                                    type="email"
                                    required
                                    value={loginEmail}
                                    onChange={(e) => setLoginEmail(e.target.value)}
                                    placeholder="you@vcartone.com"
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Password</label>
                                <div style={{ position: "relative" }}>
                                    <input
                                        type={showLoginPass ? "text" : "password"}
                                        required
                                        value={loginPassword}
                                        onChange={(e) => setLoginPassword(e.target.value)}
                                        placeholder="Enter your password"
                                        style={{ ...inputStyle, paddingRight: 64 }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowLoginPass((v) => !v)}
                                        style={{
                                            position: "absolute",
                                            right: 10,
                                            top: "50%",
                                            transform: "translateY(-50%)",
                                            background: "transparent",
                                            border: "none",
                                            color: THEME.iceBlue,
                                            fontSize: 12,
                                            fontWeight: 600,
                                            cursor: "pointer",
                                            fontFamily: THEME.font,
                                        }}
                                    >
                                        {showLoginPass ? "Hide" : "Show"}
                                    </button>
                                </div>
                            </div>
                            <button type="submit" style={{ ...primaryBtn, marginTop: 4 }}>
                                Sign In
                            </button>
                        </form>
                    ) : pendingSubmittedEmail ? (
                        <div
                            style={{
                                background: "rgba(245, 158, 11, 0.12)",
                                border: "1px solid rgba(245, 158, 11, 0.4)",
                                borderRadius: 18,
                                padding: 20,
                                display: "flex",
                                flexDirection: "column",
                                gap: 12,
                                textAlign: "center",
                            }}
                        >
                            <div
                                style={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: 999,
                                    background: "rgba(245, 158, 11, 0.2)",
                                    color: "#FCD34D",
                                    fontSize: 22,
                                    fontWeight: 800,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    margin: "0 auto",
                                }}
                            >
                                ⏳
                            </div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: "#FFFFFF" }}>
                                Account Submitted — Pending Admin Approval
                            </div>
                            <div style={{ fontSize: 13, color: THEME.mutedOnDark, lineHeight: 1.55 }}>
                                Your registration for <strong style={{ color: "#FFFFFF" }}>{pendingSubmittedEmail}</strong> has been received.
                                An administrator will review and activate your account before you can sign in.
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setPendingSubmittedEmail(null)
                                    setTab("signin")
                                }}
                                style={{
                                    width: "100%",
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: "none",
                                    background: THEME.electricBlue,
                                    color: "#FFFFFF",
                                    fontSize: 14,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                Back to Sign In
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSignUp} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div>
                                <label style={labelStyle}>Full Name</label>
                                <input
                                    type="text"
                                    required
                                    value={signupName}
                                    onChange={(e) => setSignupName(e.target.value)}
                                    placeholder="Jordan Ellis"
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Email</label>
                                <input
                                    type="email"
                                    required
                                    value={signupEmail}
                                    onChange={(e) => setSignupEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Password</label>
                                <div style={{ position: "relative" }}>
                                    <input
                                        type={showSignupPass ? "text" : "password"}
                                        required
                                        minLength={6}
                                        value={signupPassword}
                                        onChange={(e) => setSignupPassword(e.target.value)}
                                        placeholder="At least 6 characters"
                                        style={{ ...inputStyle, paddingRight: 64 }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowSignupPass((v) => !v)}
                                        style={{
                                            position: "absolute",
                                            right: 10,
                                            top: "50%",
                                            transform: "translateY(-50%)",
                                            background: "transparent",
                                            border: "none",
                                            color: THEME.iceBlue,
                                            fontSize: 12,
                                            fontWeight: 600,
                                            cursor: "pointer",
                                            fontFamily: THEME.font,
                                        }}
                                    >
                                        {showSignupPass ? "Hide" : "Show"}
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label style={labelStyle}>Confirm Password</label>
                                <input
                                    type={showSignupPass ? "text" : "password"}
                                    required
                                    minLength={6}
                                    value={signupConfirm}
                                    onChange={(e) => setSignupConfirm(e.target.value)}
                                    placeholder="Re-enter your password"
                                    style={inputStyle}
                                />
                            </div>
                            <button type="submit" style={{ ...primaryBtn, marginTop: 4 }}>
                                Create Account
                            </button>
                        </form>
                    )}

                    <p
                        style={{
                            margin: "16px 0 0 0",
                            fontSize: 11,
                            lineHeight: 1.5,
                            color: THEME.mutedOnDark,
                            textAlign: "center",
                            opacity: 0.85,
                        }}
                    >
                        Interactive prototype: accounts and balances are saved locally in this
                        browser via localStorage. Production auth and real balances require a
                        backend (e.g. Supabase, Firebase, or API).
                    </p>
                </div>
            </div>
        )
    }

    // Logged-in User Dashboard
    return (
        <div
            style={{
                width: "100%",
                maxWidth: 960,
                margin: "0 auto",
                fontFamily: THEME.font,
                color: THEME.white,
                ...style,
            }}
        >
            <div
                style={{
                    background: THEME.ink2,
                    border: `1px solid ${THEME.border}`,
                    borderRadius: 24,
                    padding: 28,
                    boxShadow: "0 24px 60px rgba(0, 0, 0, 0.45)",
                }}
            >
                {/* Header */}
                <div
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 16,
                        paddingBottom: 20,
                        borderBottom: `1px solid ${THEME.border}`,
                        marginBottom: 22,
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        {logo ? (
                            <img
                                src={logo}
                                alt={activeBrand}
                                style={{
                                    width: 42,
                                    height: 42,
                                    borderRadius: 10,
                                    objectFit: "cover",
                                }}
                            />
                        ) : null}
                        <div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                                    {currentUser.fullName}
                                </h1>
                                <span
                                    style={{
                                        fontSize: 11,
                                        fontWeight: 700,
                                        textTransform: "uppercase",
                                        padding: "3px 8px",
                                        borderRadius: 999,
                                        background:
                                            currentUser.role === "admin"
                                                ? "rgba(210, 255, 58, 0.16)"
                                                : "rgba(56, 113, 235, 0.18)",
                                        color:
                                            currentUser.role === "admin"
                                                ? THEME.lime
                                                : THEME.iceBlue,
                                    }}
                                >
                                    {currentUser.role}
                                </span>
                                <span
                                    style={{
                                        fontSize: 11,
                                        fontWeight: 600,
                                        padding: "3px 8px",
                                        borderRadius: 999,
                                        background:
                                            currentUser.kycStatus === "Verified"
                                                ? THEME.successBg
                                                : THEME.warnBg,
                                        color:
                                            currentUser.kycStatus === "Verified"
                                                ? THEME.success
                                                : THEME.warn,
                                    }}
                                >
                                    KYC: {currentUser.kycStatus}
                                </span>
                            </div>
                            <div style={{ fontSize: 13, color: THEME.mutedOnDark, marginTop: 2 }}>
                                {currentUser.email}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <a
                            href="/pricing"
                            style={{
                                textDecoration: "none",
                                padding: "10px 18px",
                                borderRadius: 999,
                                background: THEME.electricBlue,
                                color: THEME.white,
                                fontSize: 13,
                                fontWeight: 700,
                            }}
                        >
                            + Order New Card
                        </a>
                        <button
                            type="button"
                            onClick={handleSignOut}
                            style={{
                                padding: "10px 18px",
                                borderRadius: 999,
                                background: THEME.surface,
                                border: `1px solid ${THEME.border}`,
                                color: THEME.white,
                                fontSize: 13,
                                fontWeight: 600,
                                fontFamily: THEME.font,
                                cursor: "pointer",
                            }}
                        >
                            Sign Out
                        </button>
                    </div>
                </div>

                {notice && (
                    <div
                        style={{
                            background: THEME.successBg,
                            border: "1px solid rgba(34, 197, 94, 0.35)",
                            color: "#86EFAC",
                            padding: "10px 14px",
                            borderRadius: 10,
                            fontSize: 13,
                            marginBottom: 18,
                        }}
                    >
                        {notice}
                    </div>
                )}

                {/* Balance KPI */}
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: 14,
                        marginBottom: 24,
                    }}
                >
                    <div
                        style={{
                            background: `linear-gradient(135deg, ${THEME.brandBlue} 0%, #0E2A80 100%)`,
                            borderRadius: 16,
                            padding: 20,
                        }}
                    >
                        <div style={{ fontSize: 12, color: "rgba(255,255,255,0.78)" }}>
                            Total Available Balance
                        </div>
                        <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                            {formatCurrency(totalBalance)}
                        </div>
                    </div>
                    <div
                        style={{
                            background: THEME.ink3,
                            border: `1px solid ${THEME.border}`,
                            borderRadius: 16,
                            padding: 20,
                        }}
                    >
                        <div style={{ fontSize: 12, color: THEME.mutedOnDark }}>Virtual Cards</div>
                        <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                            {userCards.length}
                        </div>
                    </div>
                    <div
                        style={{
                            background: THEME.ink3,
                            border: `1px solid ${THEME.border}`,
                            borderRadius: 16,
                            padding: 20,
                        }}
                    >
                        <div style={{ fontSize: 12, color: THEME.mutedOnDark }}>Transactions</div>
                        <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>
                            {userTransactions.length}
                        </div>
                    </div>
                </div>

                {/* Cards */}
                <h2 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 700 }}>
                    Your Virtual Cards
                </h2>
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
                        gap: 14,
                        marginBottom: 28,
                    }}
                >
                    {userCards.length === 0 ? (
                        <div
                            style={{
                                background: THEME.ink3,
                                border: `1px solid ${THEME.border}`,
                                borderRadius: 16,
                                padding: 20,
                                fontSize: 13,
                                color: THEME.mutedOnDark,
                            }}
                        >
                            No virtual cards assigned yet.
                        </div>
                    ) : (
                        userCards.map((card) => {
                            const isRevealed = !!revealedCards[card.id]
                            return (
                                <div
                                    key={card.id}
                                    style={{
                                        background:
                                            card.status === "Frozen"
                                                ? "linear-gradient(135deg, #273042 0%, #141923 100%)"
                                                : "linear-gradient(135deg, #1E3A8A 0%, #111620 100%)",
                                        border: `1px solid ${THEME.border}`,
                                        borderRadius: 18,
                                        padding: 18,
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 12,
                                    }}
                                >
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <span style={{ fontSize: 13, fontWeight: 600 }}>{card.label}</span>
                                        <span
                                            style={{
                                                fontSize: 11,
                                                fontWeight: 700,
                                                padding: "3px 8px",
                                                borderRadius: 999,
                                                background:
                                                    card.status === "Active"
                                                        ? THEME.successBg
                                                        : THEME.warnBg,
                                                color:
                                                    card.status === "Active"
                                                        ? THEME.success
                                                        : THEME.warn,
                                            }}
                                        >
                                            {card.status}
                                        </span>
                                    </div>
                                    <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "0.08em" }}>
                                        {isRevealed ? card.number : `•••• •••• •••• ${card.last4}`}
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: THEME.mutedOnDark }}>
                                        <span>EXP {card.expiry}</span>
                                        <span>CVV {isRevealed ? card.cvv : "•••"}</span>
                                        <span>Limit {formatCurrency(card.spendLimit, card.currency)}</span>
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 6, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                                        <div style={{ fontSize: 20, fontWeight: 700 }}>
                                            {formatCurrency(card.balance, card.currency)}
                                        </div>
                                        <div style={{ display: "flex", gap: 6 }}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setRevealedCards((prev) => ({
                                                        ...prev,
                                                        [card.id]: !prev[card.id],
                                                    }))
                                                }
                                                style={{
                                                    padding: "6px 10px",
                                                    borderRadius: 8,
                                                    border: `1px solid ${THEME.border}`,
                                                    background: "rgba(255,255,255,0.06)",
                                                    color: THEME.white,
                                                    fontSize: 11,
                                                    fontWeight: 600,
                                                    cursor: "pointer",
                                                    fontFamily: THEME.font,
                                                }}
                                            >
                                                {isRevealed ? "Mask" : "Reveal"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => toggleCardFreeze(card.id)}
                                                style={{
                                                    padding: "6px 10px",
                                                    borderRadius: 8,
                                                    border: `1px solid ${THEME.border}`,
                                                    background: "rgba(255,255,255,0.06)",
                                                    color: card.status === "Active" ? THEME.warn : THEME.success,
                                                    fontSize: 11,
                                                    fontWeight: 600,
                                                    cursor: "pointer",
                                                    fontFamily: THEME.font,
                                                }}
                                            >
                                                {card.status === "Active" ? "Freeze" : "Unfreeze"}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>

                {/* Transactions */}
                <h2 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 700 }}>
                    Recent Transactions
                </h2>
                <div
                    style={{
                        background: THEME.ink,
                        border: `1px solid ${THEME.border}`,
                        borderRadius: 16,
                        overflowX: "auto",
                    }}
                >
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <thead>
                            <tr style={{ textAlign: "left", color: THEME.mutedOnDark, borderBottom: `1px solid ${THEME.border}` }}>
                                <th style={{ padding: "12px 14px", fontWeight: 600 }}>Merchant</th>
                                <th style={{ padding: "12px 14px", fontWeight: 600 }}>Note</th>
                                <th style={{ padding: "12px 14px", fontWeight: 600 }}>Status</th>
                                <th style={{ padding: "12px 14px", fontWeight: 600, textAlign: "right" }}>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {userTransactions.length === 0 ? (
                                <tr>
                                    <td colSpan={4} style={{ padding: 18, color: THEME.mutedOnDark, textAlign: "center" }}>
                                        No transactions yet.
                                    </td>
                                </tr>
                            ) : (
                                userTransactions.map((tx) => (
                                    <tr key={tx.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                                        <td style={{ padding: "12px 14px", fontWeight: 600 }}>{tx.merchant}</td>
                                        <td style={{ padding: "12px 14px", color: THEME.mutedOnDark }}>{tx.note}</td>
                                        <td style={{ padding: "12px 14px" }}>
                                            <span
                                                style={{
                                                    fontSize: 11,
                                                    fontWeight: 600,
                                                    padding: "3px 8px",
                                                    borderRadius: 999,
                                                    background:
                                                        tx.status === "Completed"
                                                            ? THEME.successBg
                                                            : tx.status === "Declined"
                                                              ? THEME.dangerBg
                                                              : THEME.warnBg,
                                                    color:
                                                        tx.status === "Completed"
                                                            ? THEME.success
                                                            : tx.status === "Declined"
                                                              ? "#FCA5A5"
                                                              : THEME.warn,
                                                }}
                                            >
                                                {tx.status}
                                            </span>
                                        </td>
                                        <td
                                            style={{
                                                padding: "12px 14px",
                                                textAlign: "right",
                                                fontWeight: 700,
                                                color: tx.type === "Credit" ? THEME.success : THEME.white,
                                            }}
                                        >
                                            {tx.type === "Credit" ? "+" : "-"}
                                            {formatCurrency(tx.amount, tx.currency)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Orders & Payments Section */}
                <div
                    style={{
                        marginTop: 22,
                        background: THEME.ink2,
                        border: `1px solid ${THEME.border}`,
                        borderRadius: 18,
                        padding: 18,
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                            flexWrap: "wrap",
                            marginBottom: 12,
                        }}
                    >
                        <div style={{ fontSize: 16, fontWeight: 700 }}>
                            Orders & Crypto Payments ({userOrders.length})
                        </div>
                        <a
                            href="/pricing"
                            style={{
                                textDecoration: "none",
                                fontSize: 12,
                                fontWeight: 700,
                                color: THEME.iceBlue,
                            }}
                        >
                            Browse All 8 Cards →
                        </a>
                    </div>
                    {userOrders.length === 0 ? (
                        <div style={{ fontSize: 13, color: THEME.mutedOnDark }}>
                            No card orders yet. Visit Pricing to order a virtual, physical, or metal card with crypto.
                        </div>
                    ) : (
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 520 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${THEME.border}`, color: THEME.mutedOnDark, textAlign: "left" }}>
                                        <th style={{ padding: "8px 10px" }}>Card</th>
                                        <th style={{ padding: "8px 10px" }}>Network</th>
                                        <th style={{ padding: "8px 10px" }}>TxID</th>
                                        <th style={{ padding: "8px 10px" }}>Status</th>
                                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {userOrders.map((o) => (
                                        <tr key={o.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                                            <td style={{ padding: "10px", fontWeight: 600 }}>{o.cardProductName}</td>
                                            <td style={{ padding: "10px", color: THEME.mutedOnDark }}>{o.assetSymbol} • {o.networkLabel}</td>
                                            <td style={{ padding: "10px", fontFamily: "monospace", color: THEME.mutedOnDark, fontSize: 11.5 }}>
                                                {o.txId.length > 18 ? `${o.txId.slice(0, 10)}...${o.txId.slice(-6)}` : o.txId}
                                            </td>
                                            <td style={{ padding: "10px" }}>
                                                <span
                                                    style={{
                                                        fontSize: 11,
                                                        fontWeight: 700,
                                                        padding: "3px 8px",
                                                        borderRadius: 999,
                                                        background:
                                                            o.status === "Approved"
                                                                ? THEME.successBg
                                                                : o.status === "Rejected"
                                                                ? THEME.dangerBg
                                                                : THEME.warnBg,
                                                        color:
                                                            o.status === "Approved"
                                                                ? THEME.success
                                                                : o.status === "Rejected"
                                                                ? "#FCA5A5"
                                                                : THEME.warn,
                                                    }}
                                                >
                                                    {o.status}
                                                </span>
                                            </td>
                                            <td style={{ padding: "10px", textAlign: "right", fontWeight: 700 }}>
                                                {formatCurrency(o.totalUsd)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <p
                    style={{
                        margin: "18px 0 0 0",
                        fontSize: 11,
                        lineHeight: 1.5,
                        color: THEME.mutedOnDark,
                        textAlign: "center",
                    }}
                >
                    Interactive prototype backed by browser localStorage. Connect a backend API
                    (Supabase, Firebase, or custom server) for real production authentication and
                    ledger persistence.
                </p>
            </div>
        </div>
    )
}

addPropertyControls(VcartoneAuth, {
    logo: { type: ControlType.Image, title: "Logo" },
    brandName: { type: ControlType.String, title: "Brand Name", defaultValue: "Vcartone" },
    homePath: { type: ControlType.String, title: "Home Route", defaultValue: "/" },
})
