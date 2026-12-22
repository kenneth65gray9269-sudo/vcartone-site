import { useEffect, useMemo, useState, type CSSProperties } from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"

// Self-contained Vcartone Card Catalog & 4-Step Crypto Checkout Modal

type CardCategory = "All" | "Virtual" | "Physical & Metal" | "Business & VIP"
type OrderStatus = "Pending" | "Approved" | "Rejected"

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
    status: OrderStatus
    createdAt: string
    updatedAt?: string
}

interface VUser {
    id: string
    fullName: string
    email: string
    role: "user" | "admin"
    status: "Active" | "Suspended"
}

interface VStoreState {
    users: VUser[]
    cards: any[]
    transactions: any[]
    orders: VOrder[]
    site: Record<string, any>
}

interface CardProduct {
    id: string
    name: string
    category: Exclude<CardCategory, "All">
    badge?: string
    priceLabel: string
    issuanceFee: number
    billingCycle: string
    topUpFeePct: number
    topUpLabel: string
    fxLabel: string
    limitLabel: string
    spendLimitValue: number
    cashbackLabel: string
    highlight: boolean
    accent: string
    tagline: string
    features: string[]
}

interface CryptoNetwork {
    id: string
    symbol: string
    name: string
    network: string
    tag: string
    color: string
    bg: string
    address: string
    warning: string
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
    white: "#FFFFFF",
    danger: "#EF4444",
    success: "#22C55E",
    successBg: "rgba(34, 197, 94, 0.14)",
    warn: "#F59E0B",
    warnBg: "rgba(245, 158, 11, 0.12)",
    warnBorder: "rgba(245, 158, 11, 0.35)",
    border: "rgba(255, 255, 255, 0.10)",
    surface: "rgba(255, 255, 255, 0.04)",
    font: "'Satoshi', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
}

const CARDS: CardProduct[] = [
    {
        id: "virtual_basic",
        name: "Virtual Basic",
        category: "Virtual",
        priceLabel: "$15",
        issuanceFee: 15,
        billingCycle: "one-time issuance",
        topUpFeePct: 5,
        topUpLabel: "5%",
        fxLabel: "1.5%",
        limitLabel: "$5,000/mo",
        spendLimitValue: 5000,
        cashbackLabel: "—",
        highlight: false,
        accent: "#618DED",
        tagline: "Fast email-signup virtual card for everyday online checkout.",
        features: [
            "Instant virtual issuance",
            "Online payments worldwide",
            "5% crypto top-up fee",
            "1.5% foreign exchange fee",
            "$5,000/mo spend limit",
        ],
    },
    {
        id: "virtual_ai_ads",
        name: "Virtual AI & Ads",
        category: "Virtual",
        badge: "Popular",
        priceLabel: "$25",
        issuanceFee: 25,
        billingCycle: "one-time issuance",
        topUpFeePct: 3.5,
        topUpLabel: "3.5%",
        fxLabel: "1.2%",
        limitLabel: "$25,000/mo",
        spendLimitValue: 25000,
        cashbackLabel: "1% AI/Ads",
        highlight: false,
        accent: "#3871EB",
        tagline: "Built for SaaS, AI tools, Meta/Google Ads & cloud billing.",
        features: [
            "1% cashback on software, AI & ads (MCC 5734 / 7311)",
            "3.5% crypto top-up fee",
            "1.2% foreign exchange fee",
            "$25,000/mo spend limit",
            "Multi-subscription ready",
        ],
    },
    {
        id: "virtual_travel_pro",
        name: "Virtual Travel Pro",
        category: "Virtual",
        priceLabel: "$49",
        issuanceFee: 49,
        billingCycle: "one-time issuance",
        topUpFeePct: 2,
        topUpLabel: "2%",
        fxLabel: "0.5%",
        limitLabel: "$50,000/mo",
        spendLimitValue: 50000,
        cashbackLabel: "1% Travel",
        highlight: false,
        accent: "#22C55E",
        tagline: "Low-FX virtual card ready for mobile wallets anywhere.",
        features: [
            "Apple Pay & Google Pay ready",
            "2% crypto top-up fee",
            "0.5% foreign exchange fee",
            "$50,000/mo spend limit",
            "Instant freeze & unfreeze",
        ],
    },
    {
        id: "vcartone_plus",
        name: "Vcartone Plus (Virtual + Wallet)",
        category: "Virtual",
        badge: "Best Value",
        priceLabel: "$99",
        issuanceFee: 99,
        billingCycle: "one-time or $12.90/mo",
        topUpFeePct: 1,
        topUpLabel: "1%",
        fxLabel: "0% up to $5k/mo",
        limitLabel: "$100,000/mo",
        spendLimitValue: 100000,
        cashbackLabel: "2%",
        highlight: true,
        accent: "#D2FF3A",
        tagline: "Power-user virtual card paired with your Vcartone wallet.",
        features: [
            "2% cashback on eligible spend",
            "1% crypto top-up fee",
            "0% FX up to $5,000/mo",
            "$100,000/mo spend limit",
            "Priority in-app support",
        ],
    },
    {
        id: "physical_standard",
        name: "Physical Standard Card",
        category: "Physical & Metal",
        priceLabel: "$129",
        issuanceFee: 129,
        billingCycle: "one-time issuance",
        topUpFeePct: 2,
        topUpLabel: "2%",
        fxLabel: "0.5%",
        limitLabel: "$100,000/mo",
        spendLimitValue: 100000,
        cashbackLabel: "1%",
        highlight: false,
        accent: "#618DED",
        tagline: "Global tap-to-pay physical card with tracked courier delivery.",
        features: [
            "Global physical card shipping",
            "ATM withdrawal fee: 2%",
            "Apple Pay & Google Pay ready",
            "Contactless EMV chip",
            "Instant virtual card while shipping",
        ],
    },
    {
        id: "physical_metal",
        name: "Physical Titanium / Metal",
        category: "Physical & Metal",
        badge: "Metal",
        priceLabel: "$299",
        issuanceFee: 299,
        billingCycle: "one-time issuance",
        topUpFeePct: 0.5,
        topUpLabel: "0.5%",
        fxLabel: "0%",
        limitLabel: "$250,000/mo",
        spendLimitValue: 250000,
        cashbackLabel: "2.5%",
        highlight: false,
        accent: "#A7C3FF",
        tagline: "Brushed titanium metal card with zero FX and lounge perks.",
        features: [
            "0.5% crypto top-up fee",
            "0% foreign exchange fee",
            "$250,000/mo spend limit",
            "2.5% cashback + lounge access perks",
            "Express global DHL shipping",
        ],
    },
    {
        id: "corporate_business",
        name: "Corporate Business Expense",
        category: "Business & VIP",
        priceLabel: "$499",
        issuanceFee: 499,
        billingCycle: "/ year",
        topUpFeePct: 0,
        topUpLabel: "0% stablecoins",
        fxLabel: "0.2%",
        limitLabel: "$500,000/mo",
        spendLimitValue: 500000,
        cashbackLabel: "2%",
        highlight: false,
        accent: "#3871EB",
        tagline: "Built for startups, agencies & distributed finance teams.",
        features: [
            "Up to 10 team virtual cards",
            "0% top-up fee on stablecoins",
            "$500,000/mo spend limit",
            "CSV export & granular spend controls",
            "Role-based team approvals",
        ],
    },
    {
        id: "black_elite_vip",
        name: "Black Elite / Private VIP",
        category: "Business & VIP",
        badge: "VIP",
        priceLabel: "$1,200",
        issuanceFee: 1200,
        billingCycle: "/ year",
        topUpFeePct: 0,
        topUpLabel: "0%",
        fxLabel: "0%",
        limitLabel: "Uncapped",
        spendLimitValue: 1000000,
        cashbackLabel: "3%",
        highlight: true,
        accent: "#D2FF3A",
        tagline: "Matte black metal flagship with uncapped limits & concierge.",
        features: [
            "Signature matte black metal card",
            "0% top-up fee & 0% FX fees",
            "Uncapped monthly spend limit",
            "3% cashback on all purchases",
            "Dedicated 24/7 priority concierge",
        ],
    },
]

const CRYPTO_NETWORKS: CryptoNetwork[] = [
    {
        id: "usdt_trc20",
        symbol: "USDT",
        name: "Tether USD",
        network: "Tron (TRC-20)",
        tag: "Recommended • Low Fee",
        color: "#26A17B",
        bg: "rgba(38, 161, 123, 0.14)",
        address: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB",
        warning: "Only send USDT (TRC-20) on the Tron network to this address. Other assets or networks will be lost forever.",
    },
    {
        id: "trx",
        symbol: "TRX",
        name: "Tron",
        network: "Tron",
        tag: "Fast Finality",
        color: "#EF0027",
        bg: "rgba(239, 0, 39, 0.14)",
        address: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB",
        warning: "Only send Tron (TRX) assets to this address. Other assets will be lost forever.",
    },
    {
        id: "sol",
        symbol: "SOL",
        name: "Solana",
        network: "Solana",
        tag: "Ultra Fast",
        color: "#9945FF",
        bg: "rgba(153, 69, 255, 0.14)",
        address: "E5QTCyEaqakYkWQNmn2BFpgJL9rvkCCV11XdZVm9GEp8",
        warning: "Only send Solana (SOL) assets to this address. Other assets will be lost forever.",
    },
    {
        id: "eth_erc20",
        symbol: "ETH",
        name: "Ethereum",
        network: "Ethereum (ERC-20)",
        tag: "Mainnet",
        color: "#627EEA",
        bg: "rgba(98, 126, 234, 0.14)",
        address: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12",
        warning: "Only send Ethereum (ERC-20) assets on Ethereum Mainnet to this address. Other networks will be lost forever.",
    },
    {
        id: "bnb_bep20",
        symbol: "BNB",
        name: "BNB Smart Chain",
        network: "BNB Smart Chain (BEP-20)",
        tag: "Low Gas",
        color: "#F3BA2F",
        bg: "rgba(243, 186, 47, 0.14)",
        address: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12",
        warning: "Only send BNB Smart Chain (BEP-20) assets to this address. Other networks will be lost forever.",
    },
    {
        id: "btc",
        symbol: "BTC",
        name: "Bitcoin",
        network: "Bitcoin (Native SegWit)",
        tag: "bech32",
        color: "#F7931A",
        bg: "rgba(247, 147, 26, 0.14)",
        address: "bc1qfca0la8737zka20vhtf29fcfjd6ud8ws0xhcyn",
        warning: "Only send Bitcoin (BTC) on the Bitcoin network to this address. Other assets will be lost forever.",
    },
    {
        id: "ada",
        symbol: "ADA",
        name: "Cardano",
        network: "Cardano",
        tag: "Mainnet",
        color: "#0033AD",
        bg: "rgba(0, 51, 173, 0.22)",
        address: "addr1q9qgavfrscrwmhhdeg3gwnqvdu008wpnum6t8ymdg8n3x8rl346hatyh3qkgwf5assdk908gkyfksaprwdg549w9lejqevc353",
        warning: "Only send Cardano (ADA) assets to this address. Other assets will be lost forever.",
    },
]

const LOAD_PRESETS = [0, 100, 250, 500, 1000]
const CATEGORIES: CardCategory[] = ["All", "Virtual", "Physical & Metal", "Business & VIP"]

function uid(prefix: string): string {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`
}

function fmtUsd(v: number): string {
    const safe = Number.isFinite(v) ? v : 0
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(safe)
}

function truncateAddress(addr: string): string {
    if (addr.length <= 20) return addr
    return `${addr.slice(0, 10)}...${addr.slice(-8)}`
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

function readSessionId(): string | null {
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
        return null
    }
}

function readStore(): VStoreState {
    const empty: VStoreState = { users: [], cards: [], transactions: [], orders: [], site: {} }
    if (typeof window === "undefined") return empty
    try {
        const raw = window.localStorage.getItem(STORE_KEY)
        if (!raw) return empty
        const parsed = JSON.parse(raw) as Partial<VStoreState>
        return {
            users: Array.isArray(parsed.users) ? parsed.users : [],
            cards: Array.isArray(parsed.cards) ? parsed.cards : [],
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
            orders: Array.isArray(parsed.orders) ? parsed.orders : [],
            site: parsed.site || {},
        }
    } catch {
        return empty
    }
}

function writeStore(next: VStoreState): void {
    if (typeof window === "undefined") return
    try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(next))
        window.dispatchEvent(new CustomEvent("vcartone-store-updated"))
    } catch {
        // Ignore quota errors
    }
}

function ChainIcon({ id, size = 28 }: { id: string; size?: number }) {
    if (id === "usdt_trc20") {
        return (
            <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#26A17B" />
                <path d="M17.9 17.1c-.1 0-.9.1-1.9.1s-1.8-.1-2-.1c-3.4-.2-5.9-.9-5.9-1.8s2.5-1.6 5.9-1.8v2.8c.2 0 1 .1 2 .1 1.1 0 1.8-.1 1.9-.1v-2.8c3.4.2 5.9.9 5.9 1.8s-2.5 1.6-5.9 1.8zm0-3.9v-2.4h4.7V7.4H9.4v3.4h4.7v2.4c-3.8.2-6.7 1.1-6.7 2.2s2.9 2 6.7 2.2v6.9h3.8v-6.9c3.8-.2 6.7-1.1 6.7-2.2s-2.9-2-6.7-2.2z" fill="#fff" />
            </svg>
        )
    }
    if (id === "trx") {
        return (
            <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#EF0027" />
                <path d="M8.5 9.2L23.5 12.1L16.3 24.4L8.5 9.2Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
                <path d="M23.5 12.1L16.5 14.9L16.3 24.4" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M8.5 9.2L16.5 14.9L21.2 11.7" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
        )
    }
    if (id === "sol") {
        return (
            <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#14141F" />
                <path d="M9.5 19.6L11.4 17.7H22.5L20.6 19.6H9.5Z" fill="#00FFA3" />
                <path d="M9.5 12.4L11.4 10.5H22.5L20.6 12.4H9.5Z" fill="#DC1FFF" />
                <path d="M22.5 16L20.6 14.1H9.5L11.4 16H22.5Z" fill="#00C2FF" />
            </svg>
        )
    }
    if (id === "eth_erc20") {
        return (
            <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#627EEA" />
                <path d="M16 6.5L10.3 16.2L16 19.5L21.7 16.2L16 6.5Z" fill="#fff" fillOpacity="0.95" />
                <path d="M16 20.8L10.3 17.5L16 25.5L21.7 17.5L16 20.8Z" fill="#fff" fillOpacity="0.72" />
            </svg>
        )
    }
    if (id === "bnb_bep20") {
        return (
            <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
                <path d="M16 8.2L19.4 11.6L17.9 13.1L16 11.2L14.1 13.1L12.6 11.6L16 8.2ZM10.8 13.4L12.3 14.9L10.8 16.4L9.3 14.9L10.8 13.4ZM16 21.6L19.4 18.2L17.9 16.7L16 18.6L14.1 16.7L12.6 18.2L16 21.6ZM21.2 13.4L22.7 14.9L21.2 16.4L19.7 14.9L21.2 13.4ZM16 13.3L17.6 14.9L16 16.5L14.4 14.9L16 13.3Z" fill="#fff" />
            </svg>
        )
    }
    if (id === "btc") {
        return (
            <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="16" fill="#F7931A" />
                <path d="M21 13.4c.3-1.8-1.1-2.8-3-3.4l.6-2.4-1.5-.4-.6 2.3c-.4-.1-.8-.2-1.2-.3l.6-2.4-1.5-.4-.6 2.4c-.3-.1-.6-.1-.9-.2l-2-.5-.4 1.6s1.1.2 1.1.3c.6.2.7.6.7.9l-1.5 6c-.1.2-.3.5-.7.4 0 0-1.1-.3-1.1-.3l-.7 1.7 1.9.5c.4.1.7.2 1 .3l-.6 2.5 1.5.4.6-2.4c.4.1.8.2 1.2.3l-.6 2.4 1.5.4.6-2.5c2.5.5 4.4.3 5.2-2 .6-1.8 0-2.9-1.3-3.6 1-.2 1.7-.9 1.9-2.2zm-3.4 4.8c-.5 1.8-3.6.8-4.6.6l.8-3.3c1 .3 4.3.8 3.8 2.7zm.5-4.8c-.4 1.7-3 .8-3.9.6l.7-3c.8.2 3.6.6 3.2 2.4z" fill="#fff" />
            </svg>
        )
    }
    return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="16" fill="#0033AD" />
            <circle cx="16" cy="16" r="3" fill="#fff" />
            {[0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180
                const cx = 16 + Math.cos(rad) * 6.5
                const cy = 16 + Math.sin(rad) * 6.5
                return <circle key={deg} cx={cx} cy={cy} r="1.4" fill="#fff" />
            })}
            {[30, 90, 150, 210, 270, 330].map((deg) => {
                const rad = (deg * Math.PI) / 180
                const cx = 16 + Math.cos(rad) * 9.8
                const cy = 16 + Math.sin(rad) * 9.8
                return <circle key={deg} cx={cx} cy={cy} r="0.9" fill="#A7C3FF" />
            })}
        </svg>
    )
}

interface VcartonePricingProps {
    accountPath?: string
    style?: CSSProperties
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function VcartonePricing(props: VcartonePricingProps) {
    const { accountPath = "/waitlist", style } = props

    const [mounted, setMounted] = useState(false)
    const [store, setStore] = useState<VStoreState>({ users: [], cards: [], transactions: [], orders: [], site: {} })
    const [sessionId, setSessionId] = useState<string | null>(null)
    const [category, setCategory] = useState<CardCategory>("All")

    // Checkout Modal state
    const [selectedCard, setSelectedCard] = useState<CardProduct | null>(null)
    const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
    const [loadAmount, setLoadAmount] = useState<number>(250)
    const [customLoad, setCustomLoad] = useState<string>("250")
    const [selectedNet, setSelectedNet] = useState<CryptoNetwork>(CRYPTO_NETWORKS[0])
    const [showFullAddress, setShowFullAddress] = useState(false)
    const [copied, setCopied] = useState(false)
    const [qrFailed, setQrFailed] = useState(false)
    const [txId, setTxId] = useState("")
    const [guestName, setGuestName] = useState("")
    const [guestEmail, setGuestEmail] = useState("")
    const [formError, setFormError] = useState("")
    const [submittedOrder, setSubmittedOrder] = useState<VOrder | null>(null)

    useEffect(() => {
        setMounted(true)
        const sync = () => {
            setStore(readStore())
            setSessionId(readSessionId())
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
        if (!selectedCard) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") closeCheckout()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [selectedCard])

    const currentUser = useMemo(() => {
        if (!mounted || !sessionId) return null
        return store.users.find((u) => u.id === sessionId) || null
    }, [mounted, sessionId, store.users])

    const visibleCards = useMemo(() => {
        if (category === "All") return CARDS
        return CARDS.filter((c) => c.category === category)
    }, [category])

    const openCheckout = (card: CardProduct) => {
        setSelectedCard(card)
        setStep(1)
        setLoadAmount(250)
        setCustomLoad("250")
        setSelectedNet(CRYPTO_NETWORKS[0])
        setShowFullAddress(false)
        setCopied(false)
        setQrFailed(false)
        setTxId("")
        setFormError("")
        setSubmittedOrder(null)
    }

    const closeCheckout = () => {
        setSelectedCard(null)
        setSubmittedOrder(null)
    }

    const safeLoad = Number.isFinite(loadAmount) && loadAmount >= 0 ? loadAmount : 0
    const topUpFeeUsd = selectedCard ? Number(((safeLoad * selectedCard.topUpFeePct) / 100).toFixed(2)) : 0
    const totalUsd = selectedCard ? Number((selectedCard.issuanceFee + safeLoad + topUpFeeUsd).toFixed(2)) : 0

    const handleCopy = async () => {
        try {
            if (typeof navigator !== "undefined" && navigator.clipboard) {
                await navigator.clipboard.writeText(selectedNet.address)
            } else {
                const ta = document.createElement("textarea")
                ta.value = selectedNet.address
                document.body.appendChild(ta)
                ta.select()
                document.execCommand("copy")
                document.body.removeChild(ta)
            }
            setCopied(true)
            window.setTimeout(() => setCopied(false), 2200)
        } catch {
            setCopied(true)
            window.setTimeout(() => setCopied(false), 2200)
        }
    }

    const handleSubmitOrder = () => {
        if (!selectedCard) return
        setFormError("")
        const email = currentUser ? currentUser.email : guestEmail.trim().toLowerCase()
        const name = currentUser ? currentUser.fullName : guestName.trim() || "Vcartone Customer"
        if (!currentUser && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
            setFormError("Please go back to Step 1 and enter a valid email address (or sign in first).")
            return
        }

        const order: VOrder = {
            id: uid("ord"),
            userId: currentUser ? currentUser.id : null,
            userEmail: email,
            userName: name,
            cardProductId: selectedCard.id,
            cardProductName: selectedCard.name,
            cardCategory: selectedCard.category,
            issuanceFee: selectedCard.issuanceFee,
            loadAmount: safeLoad,
            topUpFeePct: selectedCard.topUpFeePct,
            topUpFeeUsd,
            totalUsd,
            spendLimit: selectedCard.spendLimitValue,
            networkId: selectedNet.id,
            networkLabel: selectedNet.network,
            assetSymbol: selectedNet.symbol,
            walletAddress: selectedNet.address,
            txId: txId.trim() || "Pending manual verification",
            status: "Pending",
            createdAt: new Date().toISOString(),
        }

        const latest = readStore()
        const next: VStoreState = {
            ...latest,
            orders: [order, ...(latest.orders || [])],
        }
        writeStore(next)
        setStore(next)
        setSubmittedOrder(order)
    }

    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(
        selectedNet.address
    )}`

    const modal = selectedCard && mounted ? (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Crypto Card Checkout"
            onClick={closeCheckout}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 999999,
                background: "rgba(4, 6, 12, 0.80)",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
                boxSizing: "border-box",
                fontFamily: THEME.font,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: "100%",
                    maxWidth: 560,
                    maxHeight: "92vh",
                    overflowY: "auto",
                    background: "linear-gradient(180deg, #111620 0%, #0A0C12 100%)",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    borderRadius: 24,
                    padding: 24,
                    boxShadow: "0 30px 90px rgba(0,0,0,0.75)",
                    color: THEME.white,
                    boxSizing: "border-box",
                }}
            >
                {/* Header */}
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 18 }}>
                    <div>
                        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: THEME.lime }}>
                            Crypto Checkout
                        </div>
                        <h3 style={{ margin: "4px 0 0 0", fontSize: 21, fontWeight: 700, letterSpacing: "-0.02em" }}>
                            {submittedOrder ? "Order Submitted!" : selectedCard.name}
                        </h3>
                        <div style={{ fontSize: 12, color: THEME.mutedOnDark, marginTop: 2 }}>
                            {submittedOrder
                                ? "Your order is awaiting admin verification."
                                : `Step ${step} of 4 — ${
                                      step === 1
                                          ? "Card & Amount"
                                          : step === 2
                                          ? "Choose Network"
                                          : step === 3
                                          ? "Send Payment"
                                          : "Confirm TxID"
                                  }`}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={closeCheckout}
                        aria-label="Close checkout"
                        style={{
                            width: 36,
                            height: 36,
                            borderRadius: 999,
                            border: `1px solid ${THEME.border}`,
                            background: "rgba(255,255,255,0.06)",
                            color: THEME.white,
                            fontSize: 18,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                        }}
                    >
                        ×
                    </button>
                </div>

                {/* Progress bar */}
                {!submittedOrder && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 20 }}>
                        {[1, 2, 3, 4].map((s) => (
                            <div
                                key={s}
                                style={{
                                    height: 4,
                                    borderRadius: 999,
                                    background: s <= step ? THEME.electricBlue : "rgba(255,255,255,0.12)",
                                    transition: "background 0.2s",
                                }}
                            />
                        ))}
                    </div>
                )}

                {submittedOrder ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <div
                            style={{
                                background: THEME.successBg,
                                border: "1px solid rgba(34, 197, 94, 0.35)",
                                borderRadius: 16,
                                padding: 16,
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                            }}
                        >
                            <div style={{ fontSize: 15, fontWeight: 700, color: "#86EFAC" }}>
                                Pending Order Created
                            </div>
                            <div style={{ fontSize: 13, color: THEME.white, lineHeight: 1.5 }}>
                                Order <strong>#{submittedOrder.id.slice(0, 10)}</strong> for{" "}
                                <strong>{submittedOrder.cardProductName}</strong> ({fmtUsd(submittedOrder.totalUsd)} via{" "}
                                {submittedOrder.assetSymbol} • {submittedOrder.networkLabel}) has been saved.
                            </div>
                            <div style={{ fontSize: 12, color: THEME.mutedOnDark }}>
                                Once your order is approved, your new card will be issued and funded with{" "}
                                <strong style={{ color: THEME.white }}>{fmtUsd(submittedOrder.loadAmount)}</strong>.
                            </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <a
                                href={accountPath}
                                onClick={closeCheckout}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    padding: "12px 16px",
                                    borderRadius: 999,
                                    background: THEME.electricBlue,
                                    color: THEME.white,
                                    textDecoration: "none",
                                    fontSize: 14,
                                    fontWeight: 700,
                                }}
                            >
                                View My Orders
                            </a>
                            <button
                                type="button"
                                onClick={closeCheckout}
                                style={{
                                    padding: "12px 16px",
                                    borderRadius: 999,
                                    background: THEME.surface,
                                    border: `1px solid ${THEME.border}`,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                ) : step === 1 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        <div style={{ background: THEME.surface, border: `1px solid ${THEME.border}`, borderRadius: 16, padding: 14 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                <span style={{ fontSize: 14, fontWeight: 700 }}>{selectedCard.name}</span>
                                <span style={{ fontSize: 14, fontWeight: 700, color: THEME.lime }}>
                                    {selectedCard.priceLabel} <span style={{ fontSize: 11, color: THEME.mutedOnDark, fontWeight: 400 }}>{selectedCard.billingCycle}</span>
                                </span>
                            </div>
                            <div style={{ fontSize: 12, color: THEME.mutedOnDark }}>
                                Top-up fee: {selectedCard.topUpLabel} • FX: {selectedCard.fxLabel} • Limit: {selectedCard.limitLabel}
                            </div>
                        </div>

                        {!currentUser && (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                <div>
                                    <label style={{ display: "block", fontSize: 12, color: THEME.mutedOnDark, marginBottom: 6 }}>Full Name</label>
                                    <input
                                        type="text"
                                        placeholder="Alex Rivera"
                                        value={guestName}
                                        onChange={(e) => setGuestName(e.target.value)}
                                        style={{
                                            width: "100%",
                                            boxSizing: "border-box",
                                            padding: "10px 12px",
                                            borderRadius: 12,
                                            border: `1px solid ${THEME.border}`,
                                            background: "rgba(255,255,255,0.05)",
                                            color: THEME.white,
                                            fontSize: 13,
                                            fontFamily: THEME.font,
                                            outline: "none",
                                        }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: 12, color: THEME.mutedOnDark, marginBottom: 6 }}>Account Email *</label>
                                    <input
                                        type="email"
                                        placeholder="you@vcartone.com"
                                        value={guestEmail}
                                        onChange={(e) => setGuestEmail(e.target.value)}
                                        style={{
                                            width: "100%",
                                            boxSizing: "border-box",
                                            padding: "10px 12px",
                                            borderRadius: 12,
                                            border: `1px solid ${THEME.border}`,
                                            background: "rgba(255,255,255,0.05)",
                                            color: THEME.white,
                                            fontSize: 13,
                                            fontFamily: THEME.font,
                                            outline: "none",
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        <div>
                            <div style={{ fontSize: 12, color: THEME.mutedOnDark, marginBottom: 8 }}>Initial Card Load Amount (USD)</div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                                {LOAD_PRESETS.map((amt) => (
                                    <button
                                        key={amt}
                                        type="button"
                                        onClick={() => {
                                            setLoadAmount(amt)
                                            setCustomLoad(String(amt))
                                        }}
                                        style={{
                                            padding: "8px 14px",
                                            borderRadius: 999,
                                            border: `1px solid ${loadAmount === amt ? THEME.electricBlue : THEME.border}`,
                                            background: loadAmount === amt ? "rgba(56, 113, 235, 0.24)" : THEME.surface,
                                            color: THEME.white,
                                            fontSize: 13,
                                            fontWeight: 600,
                                            cursor: "pointer",
                                            fontFamily: THEME.font,
                                        }}
                                    >
                                        {amt === 0 ? "$0 (Card only)" : `$${amt}`}
                                    </button>
                                ))}
                            </div>
                            <input
                                type="number"
                                min={0}
                                step="10"
                                placeholder="Custom USD amount"
                                value={customLoad}
                                onChange={(e) => {
                                    setCustomLoad(e.target.value)
                                    const n = parseFloat(e.target.value)
                                    setLoadAmount(Number.isFinite(n) && n >= 0 ? n : 0)
                                }}
                                style={{
                                    width: "100%",
                                    boxSizing: "border-box",
                                    padding: "10px 14px",
                                    borderRadius: 12,
                                    border: `1px solid ${THEME.border}`,
                                    background: "rgba(255,255,255,0.05)",
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontFamily: THEME.font,
                                    outline: "none",
                                }}
                            />
                        </div>

                        <div style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${THEME.border}`, borderRadius: 16, padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: THEME.mutedOnDark }}>
                                <span>Card Issuance</span>
                                <span style={{ color: THEME.white }}>{fmtUsd(selectedCard.issuanceFee)}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: THEME.mutedOnDark }}>
                                <span>Initial Load Amount</span>
                                <span style={{ color: THEME.white }}>{fmtUsd(safeLoad)}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: THEME.mutedOnDark }}>
                                <span>Top-Up Fee ({selectedCard.topUpFeePct}%)</span>
                                <span style={{ color: THEME.white }}>{fmtUsd(topUpFeeUsd)}</span>
                            </div>
                            <div style={{ height: 1, background: THEME.border, margin: "4px 0" }} />
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700 }}>
                                <span>Total Due</span>
                                <span style={{ color: THEME.lime }}>{fmtUsd(totalUsd)}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                if (!currentUser) {
                                    const e = guestEmail.trim()
                                    if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
                                        setFormError("Please enter a valid email address so we can attach your card order.")
                                        return
                                    }
                                }
                                setFormError("")
                                setStep(2)
                            }}
                            style={{
                                width: "100%",
                                padding: "14px 20px",
                                borderRadius: 999,
                                border: "none",
                                background: THEME.electricBlue,
                                color: THEME.white,
                                fontSize: 15,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: THEME.font,
                            }}
                        >
                            Continue to Choose Network →
                        </button>
                        {formError && <div style={{ color: "#FCA5A5", fontSize: 12 }}>{formError}</div>}
                    </div>
                ) : step === 2 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ fontSize: 13, color: THEME.mutedOnDark, marginBottom: 4 }}>
                            Select your preferred cryptocurrency and network to pay <strong style={{ color: THEME.white }}>{fmtUsd(totalUsd)}</strong>:
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {CRYPTO_NETWORKS.map((net) => {
                                const active = selectedNet.id === net.id
                                return (
                                    <button
                                        key={net.id}
                                        type="button"
                                        onClick={() => {
                                            setSelectedNet(net)
                                            setQrFailed(false)
                                            setShowFullAddress(false)
                                            setCopied(false)
                                        }}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: 12,
                                            padding: "12px 14px",
                                            borderRadius: 16,
                                            border: `1px solid ${active ? THEME.electricBlue : THEME.border}`,
                                            background: active ? "rgba(56, 113, 235, 0.16)" : THEME.surface,
                                            color: THEME.white,
                                            cursor: "pointer",
                                            textAlign: "left",
                                            fontFamily: THEME.font,
                                        }}
                                    >
                                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                            <ChainIcon id={net.id} size={32} />
                                            <div>
                                                <div style={{ fontSize: 14, fontWeight: 700 }}>
                                                    {net.symbol} <span style={{ fontWeight: 400, color: THEME.mutedOnDark }}>• {net.name}</span>
                                                </div>
                                                <div style={{ fontSize: 12, color: THEME.mutedOnDark }}>{net.network}</div>
                                            </div>
                                        </div>
                                        <span
                                            style={{
                                                fontSize: 11,
                                                fontWeight: 600,
                                                padding: "4px 9px",
                                                borderRadius: 999,
                                                background: net.bg,
                                                color: THEME.white,
                                                whiteSpace: "nowrap",
                                            }}
                                        >
                                            {net.tag}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                        <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                style={{
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: `1px solid ${THEME.border}`,
                                    background: THEME.surface,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                ← Back
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(3)}
                                style={{
                                    flex: 1,
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: "none",
                                    background: THEME.electricBlue,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                Continue to Send Payment →
                            </button>
                        </div>
                    </div>
                ) : step === 3 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: THEME.surface, border: `1px solid ${THEME.border}`, borderRadius: 14, padding: "10px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <ChainIcon id={selectedNet.id} size={28} />
                                <div>
                                    <div style={{ fontSize: 13, fontWeight: 700 }}>{selectedNet.symbol} • {selectedNet.network}</div>
                                    <div style={{ fontSize: 11, color: THEME.mutedOnDark }}>Exact amount equivalent to {fmtUsd(totalUsd)}</div>
                                </div>
                            </div>
                            <span style={{ fontSize: 15, fontWeight: 800, color: THEME.lime }}>{fmtUsd(totalUsd)}</span>
                        </div>

                        {/* QR Frame */}
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                            <div
                                style={{
                                    background: "#FFFFFF",
                                    borderRadius: 20,
                                    padding: 14,
                                    boxShadow: "0 16px 40px rgba(0,0,0,0.45)",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    minWidth: 200,
                                    minHeight: 200,
                                }}
                            >
                                {qrFailed ? (
                                    <div style={{ width: 180, height: 180, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#0C0E14", fontSize: 12, padding: 12 }}>
                                        QR preview unavailable offline. Copy the wallet address below.
                                    </div>
                                ) : (
                                    <img
                                        src={qrUrl}
                                        alt={`${selectedNet.symbol} deposit QR code`}
                                        width={186}
                                        height={186}
                                        onError={() => setQrFailed(true)}
                                        style={{ display: "block", borderRadius: 10 }}
                                    />
                                )}
                            </div>
                        </div>

                        {/* Address Pill */}
                        <div style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${THEME.border}`, borderRadius: 14, padding: 12 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", color: THEME.mutedOnDark }}>Deposit Address</span>
                                <button
                                    type="button"
                                    onClick={() => setShowFullAddress((v) => !v)}
                                    style={{
                                        background: "none",
                                        border: "none",
                                        color: THEME.iceBlue,
                                        fontSize: 12,
                                        fontWeight: 600,
                                        cursor: "pointer",
                                        padding: 0,
                                    }}
                                >
                                    {showFullAddress ? "Hide Full" : "Show Full"}
                                </button>
                            </div>
                            <div
                                style={{
                                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                                    fontSize: 12.5,
                                    color: THEME.white,
                                    wordBreak: "break-all",
                                    lineHeight: 1.45,
                                    marginBottom: 10,
                                }}
                            >
                                {showFullAddress ? selectedNet.address : truncateAddress(selectedNet.address)}
                            </div>
                            <button
                                type="button"
                                onClick={handleCopy}
                                style={{
                                    width: "100%",
                                    padding: "10px 14px",
                                    borderRadius: 10,
                                    border: `1px solid ${copied ? "rgba(34,197,94,0.5)" : THEME.border}`,
                                    background: copied ? THEME.successBg : "rgba(255,255,255,0.08)",
                                    color: copied ? "#86EFAC" : THEME.white,
                                    fontSize: 13,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                {copied ? "✓ Copied!" : "Copy Wallet Address"}
                            </button>
                        </div>

                        {/* Safety Warning */}
                        <div
                            style={{
                                background: THEME.warnBg,
                                border: `1px solid ${THEME.warnBorder}`,
                                borderRadius: 14,
                                padding: "11px 14px",
                                fontSize: 12,
                                lineHeight: 1.45,
                                color: "#FCD34D",
                            }}
                        >
                            <strong>⚠ Network Warning:</strong> {selectedNet.warning}
                        </div>

                        <div style={{ display: "flex", gap: 10 }}>
                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                style={{
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: `1px solid ${THEME.border}`,
                                    background: THEME.surface,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                ← Back
                            </button>
                            <button
                                type="button"
                                onClick={() => setStep(4)}
                                style={{
                                    flex: 1,
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: "none",
                                    background: THEME.electricBlue,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                I've Sent the Payment →
                            </button>
                        </div>
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <div style={{ fontSize: 13, color: THEME.mutedOnDark, lineHeight: 1.5 }}>
                            Submit your transaction hash (optional) to speed up verification. Your order will be created as{" "}
                            <strong style={{ color: THEME.warn }}>Pending</strong> until reviewed by an admin.
                        </div>

                        <div>
                            <label style={{ display: "block", fontSize: 12, color: THEME.mutedOnDark, marginBottom: 6 }}>
                                TxID / Transaction Hash (Optional)
                            </label>
                            <input
                                type="text"
                                placeholder="Paste your blockchain transaction hash..."
                                value={txId}
                                onChange={(e) => setTxId(e.target.value)}
                                style={{
                                    width: "100%",
                                    boxSizing: "border-box",
                                    padding: "12px 14px",
                                    borderRadius: 12,
                                    border: `1px solid ${THEME.border}`,
                                    background: "rgba(255,255,255,0.05)",
                                    color: THEME.white,
                                    fontSize: 13,
                                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                                    outline: "none",
                                }}
                            />
                        </div>

                        <div style={{ background: THEME.surface, border: `1px solid ${THEME.border}`, borderRadius: 14, padding: 12, fontSize: 12.5, display: "flex", flexDirection: "column", gap: 6 }}>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: THEME.mutedOnDark }}>Card</span>
                                <span style={{ fontWeight: 600 }}>{selectedCard.name}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: THEME.mutedOnDark }}>Network</span>
                                <span style={{ fontWeight: 600 }}>{selectedNet.symbol} ({selectedNet.network})</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: THEME.mutedOnDark }}>Initial Load</span>
                                <span style={{ fontWeight: 600 }}>{fmtUsd(safeLoad)}</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between" }}>
                                <span style={{ color: THEME.mutedOnDark }}>Total Paid</span>
                                <span style={{ fontWeight: 700, color: THEME.lime }}>{fmtUsd(totalUsd)}</span>
                            </div>
                        </div>

                        {formError && <div style={{ color: "#FCA5A5", fontSize: 12 }}>{formError}</div>}

                        <div style={{ display: "flex", gap: 10 }}>
                            <button
                                type="button"
                                onClick={() => setStep(3)}
                                style={{
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: `1px solid ${THEME.border}`,
                                    background: THEME.surface,
                                    color: THEME.white,
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                ← Back
                            </button>
                            <button
                                type="button"
                                onClick={handleSubmitOrder}
                                style={{
                                    flex: 1,
                                    padding: "12px 18px",
                                    borderRadius: 999,
                                    border: "none",
                                    background: THEME.lime,
                                    color: THEME.textDark,
                                    fontSize: 14,
                                    fontWeight: 800,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                }}
                            >
                                Confirm & Submit Order
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    ) : null

    return (
        <div
            style={{
                width: "100%",
                maxWidth: 1200,
                margin: "0 auto",
                fontFamily: THEME.font,
                color: THEME.white,
                display: "flex",
                flexDirection: "column",
                gap: 40,
                boxSizing: "border-box",
                ...style,
            }}
        >
            {/* Category filter tabs */}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {CATEGORIES.map((cat) => {
                        const active = category === cat
                        return (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setCategory(cat)}
                                style={{
                                    padding: "10px 18px",
                                    borderRadius: 999,
                                    border: `1px solid ${active ? THEME.electricBlue : THEME.border}`,
                                    background: active ? "rgba(56, 113, 235, 0.24)" : THEME.ink2,
                                    color: active ? THEME.white : THEME.mutedOnDark,
                                    fontSize: 13.5,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                    transition: "all 0.15s",
                                }}
                            >
                                {cat}
                            </button>
                        )
                    })}
                </div>
                <div style={{ fontSize: 12.5, color: THEME.mutedOnDark }}>
                    Showing <strong style={{ color: THEME.white }}>{visibleCards.length}</strong> of {CARDS.length} Vcartone cards • Pay with Crypto (USDT, TRX, SOL, ETH, BNB, BTC, ADA)
                </div>
            </div>

            {/* 8-Card Grid */}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(265px, 1fr))",
                    gap: 18,
                    width: "100%",
                }}
            >
                {visibleCards.map((card) => (
                    <div
                        key={card.id}
                        style={{
                            position: "relative",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            gap: 18,
                            padding: 22,
                            borderRadius: 22,
                            background: card.highlight
                                ? "linear-gradient(160deg, rgba(56,113,235,0.18) 0%, #111620 65%)"
                                : THEME.ink2,
                            border: card.highlight
                                ? "1px solid rgba(56, 113, 235, 0.55)"
                                : `1px solid ${THEME.border}`,
                            boxSizing: "border-box",
                        }}
                    >
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: THEME.mutedOnDark }}>
                                    {card.category}
                                </span>
                                {card.badge && (
                                    <span
                                        style={{
                                            fontSize: 11,
                                            fontWeight: 800,
                                            padding: "3px 9px",
                                            borderRadius: 999,
                                            background: card.highlight ? THEME.lime : "rgba(56,113,235,0.22)",
                                            color: card.highlight ? THEME.textDark : THEME.iceBlue,
                                        }}
                                    >
                                        {card.badge}
                                    </span>
                                )}
                            </div>

                            <div>
                                <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em", marginBottom: 4 }}>
                                    {card.name}
                                </div>
                                <div style={{ fontSize: 12.5, color: THEME.mutedOnDark, lineHeight: 1.45 }}>
                                    {card.tagline}
                                </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 2 }}>
                                <span style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.03em", color: THEME.white }}>
                                    {card.priceLabel}
                                </span>
                                <span style={{ fontSize: 12, color: THEME.mutedOnDark }}>{card.billingCycle}</span>
                            </div>

                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: "1fr 1fr",
                                    gap: 8,
                                    background: "rgba(255,255,255,0.03)",
                                    border: `1px solid ${THEME.border}`,
                                    borderRadius: 12,
                                    padding: 10,
                                    fontSize: 11.5,
                                }}
                            >
                                <div>
                                    <div style={{ color: THEME.mutedOnDark }}>Top-Up</div>
                                    <div style={{ fontWeight: 700, color: THEME.white }}>{card.topUpLabel}</div>
                                </div>
                                <div>
                                    <div style={{ color: THEME.mutedOnDark }}>FX Fee</div>
                                    <div style={{ fontWeight: 700, color: THEME.white }}>{card.fxLabel}</div>
                                </div>
                                <div>
                                    <div style={{ color: THEME.mutedOnDark }}>Limit</div>
                                    <div style={{ fontWeight: 700, color: THEME.white }}>{card.limitLabel}</div>
                                </div>
                                <div>
                                    <div style={{ color: THEME.mutedOnDark }}>Cashback</div>
                                    <div style={{ fontWeight: 700, color: card.cashbackLabel !== "—" ? THEME.lime : THEME.mutedOnDark }}>
                                        {card.cashbackLabel}
                                    </div>
                                </div>
                            </div>

                            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 7 }}>
                                {card.features.map((feat, i) => (
                                    <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: "rgba(255,255,255,0.88)", lineHeight: 1.4 }}>
                                        <span style={{ color: card.highlight ? THEME.lime : THEME.skyBlue, fontWeight: 700 }}>✓</span>
                                        <span>{feat}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <button
                            type="button"
                            onClick={() => openCheckout(card)}
                            style={{
                                width: "100%",
                                padding: "12px 16px",
                                borderRadius: 999,
                                border: "none",
                                background: card.highlight ? THEME.lime : THEME.electricBlue,
                                color: card.highlight ? THEME.textDark : THEME.white,
                                fontSize: 14,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: THEME.font,
                            }}
                        >
                            Buy with Crypto
                        </button>
                    </div>
                ))}
            </div>

            {/* Transparent Fee Comparison Table */}
            <div style={{ background: THEME.ink2, border: `1px solid ${THEME.border}`, borderRadius: 22, padding: 24 }}>
                <div style={{ marginBottom: 16 }}>
                    <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>
                        Transparent Fee Comparison
                    </h3>
                    <div style={{ fontSize: 13, color: THEME.mutedOnDark, marginTop: 4 }}>
                        Side-by-side issuance fees, top-up costs, FX rates, spend limits, and cashback across all 8 Vcartone cards.
                    </div>
                </div>
                <div style={{ overflowX: "auto", width: "100%" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680, fontSize: 13 }}>
                        <thead>
                            <tr style={{ borderBottom: `1px solid ${THEME.border}`, color: THEME.mutedOnDark, textAlign: "left" }}>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Card</th>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Issuance</th>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Top-Up Fee</th>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}>FX Fee</th>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Monthly Limit</th>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}>Cashback</th>
                                <th style={{ padding: "10px 12px", fontWeight: 600 }}></th>
                            </tr>
                        </thead>
                        <tbody>
                            {CARDS.map((card) => (
                                <tr key={card.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                                    <td style={{ padding: "12px", fontWeight: 700, color: THEME.white }}>{card.name}</td>
                                    <td style={{ padding: "12px", color: THEME.white }}>
                                        {card.priceLabel}{" "}
                                        <span style={{ fontSize: 11, color: THEME.mutedOnDark }}>
                                            {card.billingCycle.includes("year") ? "/yr" : ""}
                                        </span>
                                    </td>
                                    <td style={{ padding: "12px", color: THEME.white }}>{card.topUpLabel}</td>
                                    <td style={{ padding: "12px", color: THEME.white }}>{card.fxLabel}</td>
                                    <td style={{ padding: "12px", color: THEME.white }}>{card.limitLabel}</td>
                                    <td style={{ padding: "12px", color: card.cashbackLabel !== "—" ? THEME.lime : THEME.mutedOnDark, fontWeight: 600 }}>
                                        {card.cashbackLabel}
                                    </td>
                                    <td style={{ padding: "12px", textAlign: "right" }}>
                                        <button
                                            type="button"
                                            onClick={() => openCheckout(card)}
                                            style={{
                                                padding: "6px 12px",
                                                borderRadius: 999,
                                                border: `1px solid ${THEME.electricBlue}`,
                                                background: "rgba(56,113,235,0.16)",
                                                color: THEME.white,
                                                fontSize: 12,
                                                fontWeight: 600,
                                                cursor: "pointer",
                                                fontFamily: THEME.font,
                                                whiteSpace: "nowrap",
                                            }}
                                        >
                                            Buy
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {modal && (typeof document !== "undefined" && document.body ? createPortal(modal, document.body) : modal)}
        </div>
    )
}

addPropertyControls(VcartonePricing, {
    accountPath: { type: ControlType.String, title: "Account Path", defaultValue: "/waitlist" },
})
