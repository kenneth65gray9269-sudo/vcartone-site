// Shared client-side store for Vcartone (localStorage-backed, clean initial state)

export type UserRole = "user" | "admin"
export type UserStatus = "Active" | "Suspended"
export type KycStatus = "Verified" | "Pending" | "Unverified"
export type CardStatus = "Active" | "Frozen"
export type TxStatus = "Completed" | "Pending" | "Declined" | "Refunded"
export type TxType = "Credit" | "Debit" | "Adjustment"

export interface VUser {
    id: string
    fullName: string
    email: string
    password: string
    role: UserRole
    status: UserStatus
    kycStatus: KycStatus
    createdAt: string
}

export interface VCard {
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

export interface VTx {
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

export interface VSiteSettings {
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

export interface VStoreState {
    users: VUser[]
    cards: VCard[]
    transactions: VTx[]
    site: VSiteSettings
}

export const STORE_KEY = "vcartone_store_v1"
export const SESSION_KEY = "vcartone_session_user_id_v1"

export const THEME = {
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

export function uid(prefix: string): string {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`
}

export function generateCardNumber(): { number: string; last4: string } {
    const seg = () => String(Math.floor(1000 + Math.random() * 9000))
    const p1 = "4532"
    const p2 = seg()
    const p3 = seg()
    const p4 = seg()
    return { number: `${p1} ${p2} ${p3} ${p4}`, last4: p4 }
}

export function generateCvv(): string {
    return String(Math.floor(100 + Math.random() * 900))
}

export function generateExpiry(): string {
    const year = String((new Date().getFullYear() + 4) % 100).padStart(2, "0")
    const month = String(Math.floor(1 + Math.random() * 12)).padStart(2, "0")
    return `${month}/${year}`
}

export function formatCurrency(amount: number, currency = "USD"): string {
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

export function createSeedState(): VStoreState {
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

export function loadStore(): VStoreState {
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
            site: { ...seed.site, ...(parsed.site || {}) },
        }
    } catch {
        return createSeedState()
    }
}

export function saveStore(state: VStoreState): void {
    if (typeof window === "undefined") return
    try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(state))
        window.dispatchEvent(new CustomEvent("vcartone-store-updated"))
    } catch {
        // Ignore storage quota errors in restricted preview contexts
    }
}


export function getSessionUserId(): string | null {
    if (typeof window === "undefined") return null
    try {
        return window.localStorage.getItem(SESSION_KEY)
    } catch {
        return null
    }
}

export function setSessionUserId(id: string | null): void {
    if (typeof window === "undefined") return
    try {
        if (id) {
            window.localStorage.setItem(SESSION_KEY, id)
        } else {
            window.localStorage.removeItem(SESSION_KEY)
        }
        window.dispatchEvent(new CustomEvent("vcartone-store-updated"))
    } catch {
        // Ignore
    }
}

export function authenticate(
    state: VStoreState,
    email: string,
    password: string
): { user?: VUser; error?: string } {
    const cleanEmail = email.trim().toLowerCase()
    const user = state.users.find((u) => u.email.toLowerCase() === cleanEmail)
    if (!user) return { error: "No account found with this email address." }
    if (user.password !== password) return { error: "Incorrect password. Please try again." }
    if (user.status === "Suspended") {
        return { error: "This account is currently suspended. Contact support." }
    }
    return { user }
}

export function registerUser(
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
        status: "Active",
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

export function adjustCardBalance(
    state: VStoreState,
    cardId: string,
    mode: "set" | "credit" | "deduct",
    amount: number,
    reason: string
): VStoreState {
    const card = state.cards.find((c) => c.id === cardId)
    if (!card || !Number.isFinite(amount)) return state

    let nextBalance = card.balance
    let txType: TxType = "Adjustment"
    let txAmount = Math.abs(amount)

    if (mode === "set") {
        const diff = amount - card.balance
        nextBalance = Math.max(0, Number(amount.toFixed(2)))
        txType = diff >= 0 ? "Credit" : "Debit"
        txAmount = Number(Math.abs(diff).toFixed(2))
    } else if (mode === "credit") {
        nextBalance = Number((card.balance + Math.abs(amount)).toFixed(2))
        txType = "Credit"
        txAmount = Number(Math.abs(amount).toFixed(2))
    } else {
        nextBalance = Math.max(0, Number((card.balance - Math.abs(amount)).toFixed(2)))
        txType = "Debit"
        txAmount = Number(Math.abs(amount).toFixed(2))
    }

    const tx: VTx = {
        id: uid("tx"),
        userId: card.userId,
        cardId: card.id,
        type: txType,
        amount: txAmount,
        currency: card.currency,
        merchant: mode === "set" ? "Admin Balance Set" : mode === "credit" ? "Admin Credit" : "Admin Deduction",
        note: reason.trim() || "Manual balance update",
        status: "Completed",
        createdAt: new Date().toISOString(),
    }

    return {
        ...state,
        cards: state.cards.map((c) => (c.id === cardId ? { ...c, balance: nextBalance } : c)),
        transactions: [tx, ...state.transactions],
    }
}
