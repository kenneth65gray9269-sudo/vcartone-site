import { type CSSProperties, type FormEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import QRCode from "qrcode"
import {
    apiRequest,
    emitAuthUpdated,
    logoutSession,
    type VCard,
    type VDashboardData,
    type VKycRequest,
    type VOrder,
    type VSessionInfo,
    type VTicket,
    type VTransaction,
    type VUser,
} from "./vcartoneStore"
import VirtualCardArt, { type VirtualCardTheme } from "./VirtualCardArt"

type TabKey = "overview" | "cards" | "transactions" | "orders" | "kyc" | "tickets" | "security"

interface NavItem {
    key: TabKey
    label: string
    subtitle: string
    icon: ReactNode
}

const C = {
    bg: "#F6F8FC",
    surface: "#FFFFFF",
    surfaceMuted: "#F8FAFC",
    border: "#E2E8F0",
    borderSoft: "#F1F5F9",
    primary: "#1E6BF1",
    primaryHover: "#1858CC",
    primarySoft: "#EEF4FF",
    primaryBorder: "#BFDBFE",
    ink: "#0F172A",
    text: "#334155",
    muted: "#64748B",
    subtle: "#94A3B8",
    successBg: "#ECFDF5",
    successText: "#047857",
    successBorder: "#A7F3D0",
    warnBg: "#FFFBEB",
    warnText: "#B45309",
    warnBorder: "#FDE68A",
    dangerBg: "#FEF2F2",
    dangerText: "#B91C1C",
    dangerBorder: "#FECACA",
    infoBg: "#EFF6FF",
    infoText: "#1D4ED8",
    infoBorder: "#BFDBFE",
    font: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
}

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flexShrink: 0 }}
        >
            {children}
        </svg>
    )
}

const NAV_MAIN: NavItem[] = [
    {
        key: "overview",
        label: "Overview",
        subtitle: "Your account summary, spending limit, and latest activity.",
        icon: (
            <Icon>
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </Icon>
        ),
    },
    {
        key: "cards",
        label: "My Cards",
        subtitle: "View issued cards, billing address & ZIP code, reveal details, freeze, or top up.",
        icon: (
            <Icon>
                <rect x="2" y="5" width="20" height="14" rx="2.5" />
                <path d="M2 10h20" />
            </Icon>
        ),
    },
    {
        key: "transactions",
        label: "Transactions",
        subtitle: "Search, filter, and export your account transaction history.",
        icon: (
            <Icon>
                <path d="M7 10h14l-4-4" />
                <path d="M17 14H3l4 4" />
            </Icon>
        ),
    },
    {
        key: "orders",
        label: "Orders",
        subtitle: "Track submitted card orders, attach payment TX hashes, or cancel unpaid drafts.",
        icon: (
            <Icon>
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
            </Icon>
        ),
    },
]

const NAV_ACCOUNT: NavItem[] = [
    {
        key: "kyc",
        label: "KYC & Limits",
        subtitle: "Compare Tier 0, Tier 1, and Tier 2 VIP limits and request verification.",
        icon: (
            <Icon>
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
            </Icon>
        ),
    },
    {
        key: "tickets",
        label: "Support",
        subtitle: "Open a support ticket or reply directly to our team.",
        icon: (
            <Icon>
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </Icon>
        ),
    },
    {
        key: "security",
        label: "Settings",
        subtitle: "Manage your profile, password, notifications, and active devices.",
        icon: (
            <Icon>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06-.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </Icon>
        ),
    },
]

const ALL_NAV = [...NAV_MAIN, ...NAV_ACCOUNT]

function pickCardTheme(c: VCard, index: number): VirtualCardTheme {
    const m = (c.cardModel || "").toLowerCase()
    const l = c.label.toLowerCase()
    if (m === "vip" || l.includes("black elite") || l.includes("vip")) return "vip-black-gold"
    if (m === "metal" || l.includes("titanium") || l.includes("metal")) return "titanium-metal"
    if (m === "physical" || l.includes("physical")) return "physical-silver"
    if (l.includes("corporate") || l.includes("business")) return "corporate-sapphire"
    if (l.includes("ai") || l.includes("ads")) return "ai-cobalt"
    if (l.includes("travel") || l.includes("emerald") || l.includes("global")) return "travel-emerald"
    if (l.includes("plus") || l.includes("premium") || l.includes("indigo")) return "plus-indigo"
    if (l.includes("lite") || l.includes("basic") || l.includes("crimson")) return "crimson-lite"
    if (c.brand === "Mastercard") return index % 2 === 0 ? "obsidian-pro" : "emerald-global"
    return index % 2 === 0 ? "indigo-premium" : "crimson-lite"
}

function cardTierBadge(c: VCard): string {
    if (c.isReloadable === false || c.cardModel === "gift_onetime") return "ONE-TIME"
    if (c.cardModel === "vip") return "PRIVATE VIP"
    if (c.cardModel === "metal") return "METAL"
    if (c.cardModel === "physical") return "PHYSICAL"
    return "VIRTUAL"
}

function initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return "VC"
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function badgeStyle(status: string): { bg: string; color: string; border: string } {
    const s = status.toLowerCase()
    if (["fulfilled", "completed", "active", "approved", "resolved"].includes(s)) {
        return { bg: C.successBg, color: C.successText, border: C.successBorder }
    }
    if (["pending", "pending_review", "awaiting_payment", "open", "in_progress"].includes(s)) {
        return { bg: C.warnBg, color: C.warnText, border: C.warnBorder }
    }
    if (["cancelled", "failed", "rejected", "suspended", "frozen", "expired", "closed"].includes(s)) {
        return { bg: C.dangerBg, color: C.dangerText, border: C.dangerBorder }
    }
    return { bg: C.infoBg, color: C.infoText, border: C.infoBorder }
}

function Pill({ label, status }: { label: string; status: string }) {
    const c = badgeStyle(status)
    return (
        <span
            style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "3px 10px",
                borderRadius: 999,
                background: c.bg,
                border: `1px solid ${c.border}`,
                color: c.color,
                fontSize: 11.5,
                fontWeight: 600,
                textTransform: "capitalize",
                whiteSpace: "nowrap",
            }}
        >
            {label}
        </span>
    )
}

/**
 * Escapes CSV cell against Excel/Sheets formula injection (=, +, -, @, \t, \r) and wraps in quotes.
 */
function csvSafeCell(val: string | number | null | undefined, isNumeric = false): string {
    if (val === null || val === undefined) return '""'
    if (isNumeric) return String(val)
    let str = String(val)
    if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`
    }
    return `"${str.replace(/"/g, '""')}"`
}

function exportTransactionsCsv(rows: VTransaction[]) {
    const headers = ["id", "order_id", "card_id", "type", "amount_usd", "currency", "network", "tx_hash", "status", "description", "created_at"]
    const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
            [
                csvSafeCell(r.id),
                csvSafeCell(r.orderId || ""),
                csvSafeCell(r.cardId || ""),
                csvSafeCell(r.type),
                csvSafeCell(r.amountUsd.toFixed(2), true),
                csvSafeCell(r.currency),
                csvSafeCell(r.network || ""),
                csvSafeCell(r.txHash || ""),
                csvSafeCell(r.status),
                csvSafeCell(r.description || ""),
                csvSafeCell(r.createdAt),
            ].join(",")
        ),
    ]
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `vcartone-transactions-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
}

function truncateHash(hash: string): string {
    if (hash.length <= 18) return hash
    return `${hash.slice(0, 10)}…${hash.slice(-6)}`
}

function formatBillingBlock(c: VCard): string {
    const cityLine = [c.billingCity, c.billingState, c.billingZip].filter(Boolean).join(", ")
    return [c.cardholderName, c.billingAddress, cityLine, c.billingCountry].filter(Boolean).join("\n")
}

function CardBillingBox({ cardItem }: { cardItem: VCard }) {
    const [copiedKey, setCopiedKey] = useState<"" | "zip" | "addr">("")
    const hasBilling = Boolean(
        cardItem.billingAddress ||
            cardItem.billingCity ||
            cardItem.billingState ||
            cardItem.billingZip ||
            cardItem.billingCountry ||
            cardItem.issuerNotes
    )

    if (!hasBilling) return null

    const cityStateZip = [
        cardItem.billingCity,
        [cardItem.billingState, cardItem.billingZip].filter(Boolean).join(" "),
    ]
        .filter(Boolean)
        .join(", ")

    const copyText = (text: string, key: "zip" | "addr") => {
        navigator.clipboard
            ?.writeText(text)
            .then(() => {
                setCopiedKey(key)
                window.setTimeout(() => setCopiedKey(""), 1600)
            })
            .catch(() => {})
    }

    return (
        <div
            style={{
                padding: "11px 13px",
                borderRadius: 12,
                background: C.surfaceMuted,
                border: `1px solid ${C.border}`,
                display: "flex",
                flexDirection: "column",
                gap: 7,
                fontSize: 12.5,
            }}
        >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    Card Billing Address &amp; ZIP
                </span>
                <div style={{ display: "inline-flex", gap: 6 }}>
                    {cardItem.billingZip && (
                        <button
                            type="button"
                            onClick={() => copyText(cardItem.billingZip || "", "zip")}
                            style={{
                                padding: "3px 8px",
                                borderRadius: 7,
                                border: `1px solid ${C.primaryBorder}`,
                                background: C.primarySoft,
                                color: C.primary,
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: C.font,
                            }}
                        >
                            {copiedKey === "zip" ? "✓ ZIP Copied" : `Copy ZIP (${cardItem.billingZip})`}
                        </button>
                    )}
                    {(cardItem.billingAddress || cityStateZip) && (
                        <button
                            type="button"
                            onClick={() => copyText(formatBillingBlock(cardItem), "addr")}
                            style={{
                                padding: "3px 8px",
                                borderRadius: 7,
                                border: `1px solid ${C.border}`,
                                background: C.surface,
                                color: C.ink,
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: "pointer",
                                fontFamily: C.font,
                            }}
                        >
                            {copiedKey === "addr" ? "✓ Address Copied" : "Copy Full Billing"}
                        </button>
                    )}
                </div>
            </div>

            <div style={{ color: C.ink, lineHeight: 1.5 }}>
                {cardItem.billingAddress && <div style={{ fontWeight: 600 }}>{cardItem.billingAddress}</div>}
                {cityStateZip && <div>{cityStateZip}</div>}
                {cardItem.billingCountry && <div style={{ color: C.muted }}>{cardItem.billingCountry}</div>}
            </div>

            {cardItem.issuerNotes && (
                <div
                    style={{
                        paddingTop: 6,
                        borderTop: `1px solid ${C.borderSoft}`,
                        fontSize: 12,
                        color: C.text,
                    }}
                >
                    <strong>Note:</strong> {cardItem.issuerNotes}
                </div>
            )}
        </div>
    )
}

const TOPUP_NETWORKS = [
    { id: "usdt_trc20", label: "USDT (Tron TRC-20)", walletAddress: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB" },
    { id: "trx", label: "TRX (Tron)", walletAddress: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB" },
    { id: "sol", label: "SOL (Solana)", walletAddress: "E5QTCyEaqakYkWQNmn2BFpgJL9rvkCCV11XdZVm9GEp8" },
    { id: "eth_erc20", label: "ETH (Ethereum ERC-20)", walletAddress: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12" },
    { id: "bnb_bep20", label: "BNB (BSC BEP-20)", walletAddress: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12" },
    { id: "btc", label: "BTC (Bitcoin Native SegWit)", walletAddress: "bc1qfca0la8737zka20vhtf29fcfjd6ud8ws0xhcyn" },
    { id: "ada", label: "ADA (Cardano)", walletAddress: "addr1q9qgavfrscrwmhhdeg3gwnqvdu008wpnum6t8ymdg8n3x8rl346hatyh3qkgwf5assdk908gkyfksaprwdg549w9lejqevc353" },
] as const

export default function VcartoneDashboard() {
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const initialTab = (searchParams.get("tab") as TabKey) || "overview"
    const [tab, setTab] = useState<TabKey>(ALL_NAV.some((t) => t.key === initialTab) ? initialTab : "overview")

    const [loading, setLoading] = useState(true)
    const [data, setData] = useState<VDashboardData | null>(null)
    const [txList, setTxList] = useState<VTransaction[]>([])
    const [txType, setTxType] = useState("")
    const [txStatus, setTxStatus] = useState("")
    const [txQuery, setTxQuery] = useState("")
    const txAbortRef = useRef<AbortController | null>(null)
    const txDebounceRef = useRef<number | null>(null)

    const [kycRequests, setKycRequests] = useState<VKycRequest[]>([])
    const [kycFullName, setKycFullName] = useState("")
    const [kycCountry, setKycCountry] = useState("")
    const [kycDocType, setKycDocType] = useState("passport")
    const [kycTargetTier, setKycTargetTier] = useState<"1" | "2">("1")
    const [kycNote, setKycNote] = useState("")

    const [tickets, setTickets] = useState<VTicket[]>([])
    const [tktSubject, setTktSubject] = useState("")
    const [tktCategory, setTktCategory] = useState("order_followup")
    const [tktOrderId, setTktOrderId] = useState("")
    const [tktMessage, setTktMessage] = useState("")
    const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({})

    const [sessions, setSessions] = useState<VSessionInfo[]>([])
    const [profileName, setProfileName] = useState("")
    const [optOrders, setOptOrders] = useState(true)
    const [optSecurity, setOptSecurity] = useState(true)
    const [optMarketing, setOptMarketing] = useState(false)
    const [curPass, setCurPass] = useState("")
    const [newPass, setNewPass] = useState("")

    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState("")
    const [err, setErr] = useState("")

    // Attach TX Hash modal/inline state for awaiting_payment orders
    const [payingOrder, setPayingOrder] = useState<VOrder | null>(null)
    const [orderTxInput, setOrderTxInput] = useState("")

    const [topupCard, setTopupCard] = useState<VCard | null>(null)
    const [topupAmount, setTopupAmount] = useState("50")
    const [topupNetwork, setTopupNetwork] = useState<string>(TOPUP_NETWORKS[0].id)
    const [topupTxRef, setTopupTxRef] = useState("")
    const [topupQr, setTopupQr] = useState("")
    const [topupCopied, setTopupCopied] = useState(false)
    const [topupBusy, setTopupBusy] = useState(false)
    const [topupErr, setTopupErr] = useState("")

    const card: CSSProperties = {
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 16,
        padding: 24,
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
    }

    const inputStyle: CSSProperties = {
        width: "100%",
        boxSizing: "border-box",
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 10,
        padding: "10px 12px",
        color: C.ink,
        fontSize: 14,
        fontFamily: C.font,
        outline: "none",
    }

    const labelStyle: CSSProperties = {
        display: "block",
        fontSize: 12.5,
        fontWeight: 600,
        color: C.text,
        marginBottom: 6,
    }

    const primaryBtn: CSSProperties = {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        padding: "10px 18px",
        borderRadius: 10,
        border: "none",
        background: C.primary,
        color: "#FFFFFF",
        fontSize: 13.5,
        fontWeight: 600,
        fontFamily: C.font,
        cursor: "pointer",
        textDecoration: "none",
        whiteSpace: "nowrap",
    }

    const secondaryBtn: CSSProperties = {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        padding: "9px 15px",
        borderRadius: 10,
        border: `1px solid ${C.border}`,
        background: C.surface,
        color: C.ink,
        fontSize: 13,
        fontWeight: 600,
        fontFamily: C.font,
        cursor: "pointer",
        textDecoration: "none",
        whiteSpace: "nowrap",
    }

    const loadDashboard = async () => {
        setLoading(true)
        const res = await apiRequest<VDashboardData>("/api/dashboard")
        if (res.status === 401 || !res.ok || !res.data?.user) {
            navigate("/login", { replace: true })
            return
        }
        setData(res.data)
        setTxList(res.data.transactions || [])
        setProfileName(res.data.user.name)
        setOptOrders(res.data.user.emailOrdersOptIn !== false)
        setOptSecurity(res.data.user.emailSecurityOptIn !== false)
        setOptMarketing(Boolean(res.data.user.emailMarketingOptIn))
        setKycFullName((prev) => prev || res.data.user.name)
        if ((res.data.kyc?.tier ?? 0) >= 1) {
            setKycTargetTier("2")
        }
        setLoading(false)
    }

    useEffect(() => {
        void loadDashboard()
    }, [])

    // Sync URL ?tab= changes (e.g. clicking View My Orders)
    useEffect(() => {
        const paramTab = searchParams.get("tab") as TabKey | null
        if (paramTab && ALL_NAV.some((t) => t.key === paramTab) && paramTab !== tab) {
            setTab(paramTab)
        }
    }, [searchParams])

    useEffect(() => {
        if (!data) return
        if (tab === "kyc") {
            void apiRequest<{ requests?: VKycRequest[] }>("/api/kyc").then((r) => {
                if (r.ok) setKycRequests(r.data.requests || [])
            })
        } else if (tab === "tickets") {
            void apiRequest<{ tickets?: VTicket[] }>("/api/tickets").then((r) => {
                if (r.ok) setTickets(r.data.tickets || [])
            })
        } else if (tab === "security") {
            void apiRequest<{ sessions?: VSessionInfo[] }>("/api/auth/sessions").then((r) => {
                if (r.ok) setSessions(r.data.sessions || [])
            })
        } else if (tab === "transactions") {
            void loadFilteredTransactions(txType, txStatus, txQuery)
        }
    }, [tab, Boolean(data)])

    const selectTab = (next: TabKey) => {
        setTab(next)
        setMsg("")
        setErr("")
        setSearchParams(next === "overview" ? {} : { tab: next })
    }

    const loadFilteredTransactions = async (typeVal: string, statusVal: string, qVal: string) => {
        txAbortRef.current?.abort()
        const controller = new AbortController()
        txAbortRef.current = controller

        const params = new URLSearchParams()
        if (typeVal) params.set("type", typeVal)
        if (statusVal) params.set("status", statusVal)
        if (qVal.trim()) params.set("q", qVal.trim())
        const res = await apiRequest<{ transactions?: VTransaction[] }>(`/api/transactions?${params.toString()}`, {
            signal: controller.signal,
        })
        if (res.ok && !controller.signal.aborted) {
            setTxList(res.data.transactions || [])
        }
    }

    const scheduleTxSearch = (typeVal: string, statusVal: string, qVal: string) => {
        if (txDebounceRef.current) window.clearTimeout(txDebounceRef.current)
        txDebounceRef.current = window.setTimeout(() => {
            void loadFilteredTransactions(typeVal, statusVal, qVal)
        }, 240)
    }

    const handleToggleCardStatus = async (c: VCard) => {
        const nextStatus = c.status === "frozen" ? "active" : "frozen"
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest<{ card?: VCard; message?: string }>("/api/cards", {
            method: "PATCH",
            body: JSON.stringify({ cardId: c.id, status: nextStatus }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to update card status.")
        setMsg(res.data.message || `Card ${nextStatus === "frozen" ? "frozen" : "unfrozen"}.`)
        await loadDashboard()
    }

    const handleAttachOrderTx = async (e: FormEvent) => {
        e.preventDefault()
        if (!payingOrder) return
        const trimmed = orderTxInput.trim()
        if (!trimmed) return setErr("Please paste your transaction hash or https:// explorer link.")
        const isUrl = /^https:\/\//i.test(trimmed)
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest<{ order?: VOrder; message?: string }>("/api/orders", {
            method: "PATCH",
            body: JSON.stringify({
                orderId: payingOrder.id,
                action: "submit_tx",
                txHash: isUrl ? undefined : trimmed,
                txLink: isUrl ? trimmed : undefined,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to save payment proof.")
        setMsg(res.data.message || "Payment proof submitted for verification.")
        setPayingOrder(null)
        setOrderTxInput("")
        await loadDashboard()
    }

    const handleCancelOrder = async (o: VOrder) => {
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest<{ message?: string }>("/api/orders", {
            method: "PATCH",
            body: JSON.stringify({ orderId: o.id, action: "cancel" }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to cancel order.")
        setMsg(res.data.message || `Order ${o.id} cancelled.`)
        await loadDashboard()
    }

    const handleKycSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setErr("")
        setMsg("")
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/kyc", {
            method: "POST",
            body: JSON.stringify({
                fullName: kycFullName,
                country: kycCountry,
                docType: kycDocType,
                requestedTier: Number(kycTargetTier),
                note: kycNote,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to submit KYC request.")
        setMsg(res.data.message || "Verification request submitted for manual review.")
        setKycNote("")
        const [kRes] = await Promise.all([apiRequest<{ requests?: VKycRequest[] }>("/api/kyc"), loadDashboard()])
        if (kRes.ok) setKycRequests(kRes.data.requests || [])
    }

    const handleTicketSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setErr("")
        setMsg("")
        setBusy(true)
        const res = await apiRequest<{ ticket?: VTicket }>("/api/tickets", {
            method: "POST",
            body: JSON.stringify({ subject: tktSubject, category: tktCategory, orderId: tktOrderId || undefined, message: tktMessage }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to submit support ticket.")
        setMsg("Support ticket created. You can view and reply to updates right here.")
        setTktSubject("")
        setTktOrderId("")
        setTktMessage("")
        const [tRes] = await Promise.all([apiRequest<{ tickets?: VTicket[] }>("/api/tickets"), loadDashboard()])
        if (tRes.ok) setTickets(tRes.data.tickets || [])
    }

    const handleTicketReply = async (ticketId: string) => {
        const draft = (replyDrafts[ticketId] || "").trim()
        if (!draft) return
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/tickets", {
            method: "POST",
            body: JSON.stringify({ ticketId, message: draft }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to send reply.")
        setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }))
        const tRes = await apiRequest<{ tickets?: VTicket[] }>("/api/tickets")
        if (tRes.ok) setTickets(tRes.data.tickets || [])
    }

    const handleProfileSave = async (e: FormEvent) => {
        e.preventDefault()
        setErr("")
        setMsg("")
        setBusy(true)
        const res = await apiRequest<{ user?: VUser; message?: string }>("/api/auth/profile", {
            method: "PATCH",
            body: JSON.stringify({
                name: profileName,
                emailOrdersOptIn: optOrders,
                emailSecurityOptIn: optSecurity,
                emailMarketingOptIn: optMarketing,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to update profile.")
        setMsg(res.data.message || "Profile and preferences saved.")
        emitAuthUpdated()
        await loadDashboard()
    }

    const handlePasswordChange = async (e: FormEvent) => {
        e.preventDefault()
        setErr("")
        setMsg("")
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/auth/change-password", {
            method: "POST",
            body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to change password.")
        setCurPass("")
        setNewPass("")
        setMsg(res.data.message || "Password updated successfully.")
        const sRes = await apiRequest<{ sessions?: VSessionInfo[] }>("/api/auth/sessions")
        if (sRes.ok) setSessions(sRes.data.sessions || [])
    }

    const handleRevokeOthers = async () => {
        setErr("")
        setMsg("")
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/auth/sessions", { method: "DELETE" })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Could not revoke sessions.")
        setMsg(res.data.message || "Other devices signed out.")
        const sRes = await apiRequest<{ sessions?: VSessionInfo[] }>("/api/auth/sessions")
        if (sRes.ok) setSessions(sRes.data.sessions || [])
    }

    const selectedTopupNetwork = TOPUP_NETWORKS.find((n) => n.id === topupNetwork) || TOPUP_NETWORKS[0]

    useEffect(() => {
        if (!topupCard) return
        let cancelled = false
        QRCode.toDataURL(selectedTopupNetwork.walletAddress, {
            width: 176,
            margin: 1,
            color: { dark: "#0F172A", light: "#FFFFFF" },
        })
            .then((url) => {
                if (!cancelled) setTopupQr(url)
            })
            .catch(() => {
                if (!cancelled) setTopupQr("")
            })
        return () => {
            cancelled = true
        }
    }, [topupCard, selectedTopupNetwork.walletAddress])

    const openTopupModal = (target: VCard) => {
        setTopupCard(target)
        setTopupAmount("50")
        setTopupNetwork(TOPUP_NETWORKS[0].id)
        setTopupTxRef("")
        setTopupCopied(false)
        setTopupErr("")
    }

    const handleCopyTopupWallet = async () => {
        try {
            await navigator.clipboard.writeText(selectedTopupNetwork.walletAddress)
            setTopupCopied(true)
            setTimeout(() => setTopupCopied(false), 1800)
        } catch {
            setTopupErr("Could not copy address automatically. Please select and copy it.")
        }
    }

    const handleTopupSubmit = async (e: FormEvent) => {
        e.preventDefault()
        if (!topupCard || !data) return
        setTopupErr("")
        const amountNum = Number(topupAmount)
        const maxLoad = data.kyc.perOrderLimitUsd
        if (!Number.isFinite(amountNum) || amountNum < 10 || amountNum > maxLoad) {
            setTopupErr(`Top-up load amount must be between $10 and $${maxLoad.toLocaleString()} USD.`)
            return
        }
        const trimmedRef = topupTxRef.trim()
        if (!trimmedRef) {
            setTopupErr("Please paste your transaction hash or https:// explorer link.")
            return
        }
        const isUrl = /^https:\/\//i.test(trimmedRef)
        setTopupBusy(true)
        const res = await apiRequest<{ ok?: boolean; error?: string }>("/api/cards/topup", {
            method: "POST",
            body: JSON.stringify({
                cardId: topupCard.id,
                network: selectedTopupNetwork.id,
                amountUsd: Number(amountNum.toFixed(2)),
                txHash: isUrl ? undefined : trimmedRef,
                txLink: isUrl ? trimmedRef : undefined,
            }),
        })
        setTopupBusy(false)
        if (!res.ok) {
            setTopupErr(res.error || "Unable to submit top-up request.")
            return
        }
        setTopupCard(null)
        setTopupTxRef("")
        setErr("")
        setMsg("Top-up request submitted! Our team will verify your payment and credit your card balance shortly.")
        await loadDashboard()
    }

    const handleLogout = async () => {
        await logoutSession()
        navigate("/login", { replace: true })
    }

    if (loading || !data) {
        return (
            <div style={{ maxWidth: 1120, margin: "0 auto", padding: "64px 24px", fontFamily: C.font, color: C.muted, textAlign: "center" }}>
                Loading your Vcartone workspace…
            </div>
        )
    }

    const { user, kyc } = data
    const activeMeta = ALL_NAV.find((n) => n.key === tab) || NAV_MAIN[0]
    const pctUsed = kyc.monthlyLimitUsd > 0 ? Math.min(100, Math.round((kyc.usedMonthlyUsd / kyc.monthlyLimitUsd) * 100)) : 0
    const remainingMonthly = Math.max(0, kyc.monthlyLimitUsd - kyc.usedMonthlyUsd)
    const activeCardsCount = data.activeCardsCount ?? data.cards.filter((c) => c.status === "active").length

    const topupLoadNum = Number.isFinite(Number(topupAmount)) && Number(topupAmount) > 0 ? Number(Number(topupAmount).toFixed(2)) : 0
    const topupCardFeePct = Number(topupCard?.topupFeePct ?? 0)
    const topupFeeUsd = Number(((topupLoadNum * topupCardFeePct) / 100).toFixed(2))
    const topupTotalDueUsd = Number((topupLoadNum + topupFeeUsd).toFixed(2))

    const renderNavButton = (item: NavItem) => {
        const active = tab === item.key
        return (
            <button
                key={item.key}
                type="button"
                onClick={() => selectTab(item.key)}
                style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "9px 12px",
                    borderRadius: 10,
                    border: "none",
                    background: active ? C.primarySoft : "transparent",
                    color: active ? C.primary : C.text,
                    fontSize: 13.5,
                    fontWeight: active ? 600 : 500,
                    fontFamily: C.font,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "background 0.15s ease, color 0.15s ease",
                }}
            >
                <span style={{ display: "inline-flex", color: active ? C.primary : C.muted }}>{item.icon}</span>
                <span>{item.label}</span>
            </button>
        )
    }

    return (
        <div className="vc-dash-shell" style={{ fontFamily: C.font, color: C.ink }}>
            {/* DESKTOP SIDEBAR */}
            <aside className="vc-dash-sidebar" aria-label="Account navigation">
                <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 11,
                            padding: 12,
                            borderRadius: 12,
                            background: C.surfaceMuted,
                            border: `1px solid ${C.borderSoft}`,
                        }}
                    >
                        <div
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                                background: C.primary,
                                color: "#FFFFFF",
                                fontSize: 13,
                                fontWeight: 700,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                            }}
                        >
                            {initialsOf(user.name)}
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {user.name}
                            </div>
                            <div style={{ fontSize: 11.5, color: C.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {user.email}
                            </div>
                            <div style={{ marginTop: 4 }}>
                                <span
                                    style={{
                                        display: "inline-block",
                                        padding: "1px 7px",
                                        borderRadius: 999,
                                        background: kyc.tier >= 1 ? C.successBg : C.primarySoft,
                                        color: kyc.tier >= 1 ? C.successText : C.primary,
                                        fontSize: 10,
                                        fontWeight: 700,
                                    }}
                                >
                                    Tier {kyc.tier} {kyc.tier >= 2 ? "VIP" : kyc.tier === 1 ? "Verified" : "Basic"}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: C.subtle, textTransform: "uppercase", letterSpacing: "0.08em", padding: "0 12px 6px" }}>
                            Main
                        </div>
                        {NAV_MAIN.map(renderNavButton)}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: C.subtle, textTransform: "uppercase", letterSpacing: "0.08em", padding: "0 12px 6px" }}>
                            Account
                        </div>
                        {NAV_ACCOUNT.map(renderNavButton)}
                    </div>
                </div>

                <div style={{ borderTop: `1px solid ${C.borderSoft}`, paddingTop: 14, display: "flex", flexDirection: "column", gap: 4 }}>
                    {user.role === "admin" && (
                        <Link
                            to="/ops"
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "8px 12px",
                                borderRadius: 10,
                                fontSize: 13,
                                fontWeight: 700,
                                color: C.primary,
                                background: C.primarySoft,
                                textDecoration: "none",
                            }}
                        >
                            Ops Console →
                        </Link>
                    )}
                    <Link
                        to="/"
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "8px 12px",
                            borderRadius: 10,
                            fontSize: 13,
                            fontWeight: 500,
                            color: C.muted,
                            textDecoration: "none",
                        }}
                    >
                        <Icon size={16}>
                            <path d="M15 18l-6-6 6-6" />
                        </Icon>
                        Back to Website
                    </Link>
                    <button
                        type="button"
                        onClick={() => void handleLogout()}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "8px 12px",
                            borderRadius: 10,
                            border: "none",
                            background: "transparent",
                            fontSize: 13,
                            fontWeight: 500,
                            color: C.dangerText,
                            fontFamily: C.font,
                            cursor: "pointer",
                            textAlign: "left",
                        }}
                    >
                        <Icon size={16}>
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </Icon>
                        Sign out
                    </button>
                </div>
            </aside>

            {/* MAIN WORKSPACE */}
            <div className="vc-dash-main">
                <div className="vc-dash-mobile-bar">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                            <div
                                style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 9,
                                    background: C.primary,
                                    color: "#FFFFFF",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    flexShrink: 0,
                                }}
                            >
                                {initialsOf(user.name)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 14, fontWeight: 700, color: C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    {user.name}
                                </div>
                                <div style={{ fontSize: 11.5, color: C.muted }}>
                                    Tier {kyc.tier} {kyc.tier >= 2 ? "VIP" : kyc.tier === 1 ? "Verified" : "Basic"}
                                </div>
                            </div>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                            {user.role === "admin" && (
                                <Link to="/ops" style={{ ...secondaryBtn, padding: "6px 10px", fontSize: 12, color: C.primary, borderColor: C.primaryBorder }}>
                                    Ops
                                </Link>
                            )}
                            <button type="button" onClick={() => void handleLogout()} style={{ ...secondaryBtn, padding: "6px 12px", fontSize: 12 }}>
                                Sign out
                            </button>
                        </div>
                    </div>
                    <div className="vc-dash-mobile-tabs" role="tablist" aria-label="Account sections">
                        {ALL_NAV.map((item) => {
                            const active = tab === item.key
                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => selectTab(item.key)}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "8px 13px",
                                        borderRadius: 999,
                                        border: `1px solid ${active ? C.primaryBorder : C.border}`,
                                        background: active ? C.primarySoft : C.surface,
                                        color: active ? C.primary : C.text,
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        fontFamily: C.font,
                                        whiteSpace: "nowrap",
                                        cursor: "pointer",
                                    }}
                                >
                                    {item.icon}
                                    {item.label}
                                </button>
                            )
                        })}
                    </div>
                </div>

                <div className="vc-dash-content">
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 14, marginBottom: 24 }}>
                        <div>
                            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.025em", color: C.ink }}>
                                {activeMeta.label}
                            </h1>
                            <p style={{ margin: "4px 0 0", fontSize: 14, color: C.muted }}>
                                {activeMeta.subtitle}
                            </p>
                        </div>
                        <Link to="/pricing" style={primaryBtn}>
                            <Icon size={15}>
                                <line x1="12" y1="5" x2="12" y2="19" />
                                <line x1="5" y1="12" x2="19" y2="12" />
                            </Icon>
                            Order New Card
                        </Link>
                    </div>

                    {err && (
                        <div style={{ marginBottom: 18, padding: "12px 16px", borderRadius: 12, background: C.dangerBg, border: `1px solid ${C.dangerBorder}`, color: C.dangerText, fontSize: 13.5, fontWeight: 500 }}>
                            {err}
                        </div>
                    )}
                    {msg && (
                        <div style={{ marginBottom: 18, padding: "12px 16px", borderRadius: 12, background: C.successBg, border: `1px solid ${C.successBorder}`, color: C.successText, fontSize: 13.5, fontWeight: 500 }}>
                            {msg}
                        </div>
                    )}

                    {/* === OVERVIEW === */}
                    {tab === "overview" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                            <div className="vc-dash-kpi-grid">
                                <div style={{ ...card, padding: "20px 24px" }}>
                                    <div style={{ fontSize: 12.5, fontWeight: 500, color: C.muted }}>Total Card Balance</div>
                                    <div style={{ fontSize: 28, fontWeight: 700, color: C.ink, marginTop: 6, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>
                                        $
                                        {data.cards
                                            .reduce((sum, x) => sum + Number(x.balanceUsd ?? 0), 0)
                                            .toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                    <div style={{ fontSize: 12, color: C.subtle, marginTop: 4 }}>Across all issued cards</div>
                                </div>
                                <div style={{ ...card, padding: "20px 24px" }}>
                                    <div style={{ fontSize: 12.5, fontWeight: 500, color: C.muted }}>Remaining 30d Limit</div>
                                    <div style={{ fontSize: 28, fontWeight: 700, color: C.ink, marginTop: 6, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>
                                        ${remainingMonthly.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                    <div style={{ fontSize: 12, color: C.subtle, marginTop: 4 }}>of ${kyc.monthlyLimitUsd.toLocaleString()} rolling cap</div>
                                </div>
                                <div style={{ ...card, padding: "20px 24px" }}>
                                    <div style={{ fontSize: 12.5, fontWeight: 500, color: C.muted }}>Active Cards</div>
                                    <div style={{ fontSize: 28, fontWeight: 700, color: C.ink, marginTop: 6, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>
                                        {activeCardsCount}
                                    </div>
                                    <div style={{ fontSize: 12, color: C.subtle, marginTop: 4 }}>
                                        {data.cards.length === 0 ? "Ready to order your first" : `${data.cards.length} total issued`}
                                    </div>
                                </div>
                                <div style={{ ...card, padding: "20px 24px" }}>
                                    <div style={{ fontSize: 12.5, fontWeight: 500, color: C.muted }}>Total Orders</div>
                                    <div style={{ fontSize: 28, fontWeight: 700, color: C.ink, marginTop: 6, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>
                                        {data.ordersCount}
                                    </div>
                                    <div style={{ fontSize: 12, color: C.subtle, marginTop: 4 }}>
                                        {data.openTicketsCount} open support {data.openTicketsCount === 1 ? "ticket" : "tickets"}
                                    </div>
                                </div>
                            </div>

                            <div className="vc-dash-asym">
                                <div style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                        <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: C.ink }}>
                                            {data.cards.length > 0 ? "Primary Card" : "Card Preview"}
                                        </h2>
                                        <button type="button" onClick={() => selectTab("cards")} style={{ background: "none", border: "none", color: C.primary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: C.font }}>
                                            Manage →
                                        </button>
                                    </div>
                                    <div style={{ maxWidth: 380, width: "100%" }}>
                                        {data.cards.length > 0 ? (
                                            <VirtualCardArt
                                                brand={data.cards[0].brand}
                                                theme={pickCardTheme(data.cards[0], 0)}
                                                cardId={data.cards[0].id}
                                                btTokenId={data.cards[0].btTokenId}
                                                label={data.cards[0].label}
                                                binFirst6={data.cards[0].binFirst6}
                                                last4={data.cards[0].last4}
                                                expMonth={data.cards[0].expMonth}
                                                expYear={data.cards[0].expYear}
                                                holderLabel={data.cards[0].cardholderName || user.name}
                                                secureRevealUrl={data.cards[0].secureRevealUrl}
                                                allowReveal
                                                status={data.cards[0].status.toUpperCase()}
                                                tierBadge={cardTierBadge(data.cards[0])}
                                                balanceLabel={`$${Number(data.cards[0].balanceUsd ?? 0).toFixed(2)}`}
                                                compact
                                            />
                                        ) : (
                                            <VirtualCardArt
                                                brand="Visa"
                                                theme={kyc.tier >= 1 ? "indigo-premium" : "crimson-lite"}
                                                label={kyc.tier >= 1 ? "Premium Preview" : "Lite Preview"}
                                                last4="0000"
                                                holderLabel="ILLUSTRATIVE PREVIEW"
                                                status={kyc.tier >= 1 ? "VERIFIED" : "NO KYC"}
                                                tierBadge="VIRTUAL"
                                                faded
                                                compact
                                            />
                                        )}
                                    </div>
                                    {data.cards.length > 0 && <CardBillingBox cardItem={data.cards[0]} />}
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
                                        <Link
                                            to="/pricing"
                                            style={{
                                                display: "flex",
                                                flexDirection: "column",
                                                alignItems: "center",
                                                gap: 6,
                                                padding: "12px 8px",
                                                borderRadius: 12,
                                                background: C.surfaceMuted,
                                                border: `1px solid ${C.borderSoft}`,
                                                color: C.ink,
                                                textDecoration: "none",
                                                fontSize: 12,
                                                fontWeight: 600,
                                            }}
                                        >
                                            <span style={{ color: C.primary }}>
                                                <Icon size={17}>
                                                    <rect x="2" y="5" width="20" height="14" rx="2.5" />
                                                    <path d="M2 10h20" />
                                                </Icon>
                                            </span>
                                            Order Card
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => selectTab("kyc")}
                                            style={{
                                                display: "flex",
                                                flexDirection: "column",
                                                alignItems: "center",
                                                gap: 6,
                                                padding: "12px 8px",
                                                borderRadius: 12,
                                                background: C.surfaceMuted,
                                                border: `1px solid ${C.borderSoft}`,
                                                color: C.ink,
                                                fontFamily: C.font,
                                                fontSize: 12,
                                                fontWeight: 600,
                                                cursor: "pointer",
                                            }}
                                        >
                                            <span style={{ color: C.primary }}>
                                                <Icon size={17}>
                                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                                </Icon>
                                            </span>
                                            KYC Limits
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => selectTab("tickets")}
                                            style={{
                                                display: "flex",
                                                flexDirection: "column",
                                                alignItems: "center",
                                                gap: 6,
                                                padding: "12px 8px",
                                                borderRadius: 12,
                                                background: C.surfaceMuted,
                                                border: `1px solid ${C.borderSoft}`,
                                                color: C.ink,
                                                fontFamily: C.font,
                                                fontSize: 12,
                                                fontWeight: 600,
                                                cursor: "pointer",
                                            }}
                                        >
                                            <span style={{ color: C.primary }}>
                                                <Icon size={17}>
                                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                                </Icon>
                                            </span>
                                            Support
                                        </button>
                                    </div>
                                </div>

                                <div style={{ ...card, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
                                    <div>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: C.ink }}>Spending Limit &amp; KYC Tier</h2>
                                            <Pill label={`Tier ${kyc.tier}`} status={kyc.tier >= 1 ? "approved" : kyc.status} />
                                        </div>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, marginBottom: 8 }}>
                                            <span style={{ color: C.muted }}>Used this 30 days (orders + top-ups)</span>
                                            <span style={{ fontWeight: 700, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                                                ${kyc.usedMonthlyUsd.toFixed(2)} / ${kyc.monthlyLimitUsd.toLocaleString()}
                                            </span>
                                        </div>
                                        <div style={{ height: 10, borderRadius: 999, background: "#E2E8F0", overflow: "hidden" }}>
                                            <div
                                                style={{
                                                    height: "100%",
                                                    width: `${pctUsed}%`,
                                                    background: pctUsed >= 90 ? "#DC2626" : C.primary,
                                                    borderRadius: 999,
                                                    transition: "width 0.3s ease",
                                                }}
                                            />
                                        </div>
                                        <div className="vc-form-2col" style={{ marginTop: 18 }}>
                                            <div style={{ padding: 12, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}` }}>
                                                <div style={{ fontSize: 11.5, color: C.muted }}>Per-Order Max</div>
                                                <div style={{ fontSize: 17, fontWeight: 700, color: C.ink, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                                                    ${kyc.perOrderLimitUsd.toLocaleString()}
                                                </div>
                                            </div>
                                            <div style={{ padding: 12, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}` }}>
                                                <div style={{ fontSize: 11.5, color: C.muted }}>Email Status</div>
                                                <div style={{ fontSize: 14, fontWeight: 700, color: user.emailVerified ? C.successText : C.warnText, marginTop: 4 }}>
                                                    {user.emailVerified ? "Verified" : "Unverified"}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {kyc.tier < 2 ? (
                                        <div style={{ padding: 14, borderRadius: 12, background: C.primarySoft, border: `1px solid ${C.primaryBorder}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                            <div style={{ fontSize: 12.5, color: C.ink, lineHeight: 1.45 }}>
                                                <strong>{kyc.tier === 0 ? "Unlock Tier 1 limits" : "Need Business / VIP Tier 2?"}</strong>
                                                <div style={{ color: C.text }}>
                                                    {kyc.tier === 0 ? "Up to $5,000/order · $25,000/30d" : "Up to $100,000/order · $500,000/30d"}
                                                </div>
                                            </div>
                                            <button type="button" onClick={() => selectTab("kyc")} style={{ ...primaryBtn, padding: "7px 14px", fontSize: 12.5 }}>
                                                Upgrade
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{ fontSize: 13, color: C.muted }}>
                                            Your account has Tier 2 Business &amp; VIP order limits enabled.
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div style={card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                    <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: C.ink }}>Recent Transactions</h2>
                                    <button type="button" onClick={() => selectTab("transactions")} style={{ background: "none", border: "none", color: C.primary, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: C.font }}>
                                        View all →
                                    </button>
                                </div>
                                {data.transactions.length === 0 ? (
                                    <div style={{ padding: "28px 12px", textAlign: "center", color: C.muted, fontSize: 14 }}>
                                        No transactions yet. Submit your first card order to see activity here.
                                    </div>
                                ) : (
                                    <div>
                                        {data.transactions.slice(0, 5).map((tx, idx) => (
                                            <div
                                                key={tx.id}
                                                style={{
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                    gap: 12,
                                                    padding: "13px 4px",
                                                    borderTop: idx === 0 ? "none" : `1px solid ${C.borderSoft}`,
                                                    flexWrap: "wrap",
                                                }}
                                            >
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{tx.description}</div>
                                                    <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>
                                                        {tx.network || tx.currency} · {new Date(tx.createdAt).toLocaleDateString()}
                                                    </div>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                                    <span style={{ fontSize: 14, fontWeight: 700, color: tx.type === "deposit" || tx.type === "refund" ? C.successText : tx.type === "card_spend" || tx.type === "fee" ? C.dangerText : C.ink, fontVariantNumeric: "tabular-nums" }}>
                                                        {tx.type === "deposit" || tx.type === "refund" ? "+" : tx.type === "card_spend" || tx.type === "fee" ? "-" : ""}${tx.amountUsd.toFixed(2)}
                                                    </span>
                                                    <Pill label={tx.status} status={tx.status} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* === MY CARDS === */}
                    {tab === "cards" && (
                        <div>
                            {data.cards.length === 0 ? (
                                <div style={{ ...card, padding: "48px 24px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
                                    <div style={{ maxWidth: 340, width: "100%" }}>
                                        <VirtualCardArt
                                            brand="Visa"
                                            theme="indigo-premium"
                                            label="Vcartone Virtual"
                                            last4="0000"
                                            holderLabel="ILLUSTRATIVE PREVIEW"
                                            status="PREVIEW"
                                            tierBadge="VIRTUAL"
                                            faded
                                        />
                                    </div>
                                    <div style={{ maxWidth: 440 }}>
                                        <h2 style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 700, color: C.ink }}>No cards issued yet</h2>
                                        <p style={{ margin: "0 0 20px", fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
                                            Choose a card plan on the Pricing page. Once your crypto payment is verified, your card, vault reveal button, and US billing address &amp; ZIP will appear here.
                                        </p>
                                        <Link to="/pricing" style={primaryBtn}>
                                            Order Your First Card
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 310px), 1fr))", gap: 20 }}>
                                    {data.cards.map((c, idx) => {
                                        const canTopUp = c.isReloadable !== false && c.status === "active"
                                        const canToggleFreeze = c.status === "active" || c.status === "frozen"
                                        return (
                                            <div key={c.id} style={{ ...card, padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
                                                <VirtualCardArt
                                                    brand={c.brand}
                                                    theme={pickCardTheme(c, idx)}
                                                    cardId={c.id}
                                                    btTokenId={c.btTokenId}
                                                    label={c.label}
                                                    binFirst6={c.binFirst6}
                                                    last4={c.last4}
                                                    expMonth={c.expMonth}
                                                    expYear={c.expYear}
                                                    holderLabel={c.cardholderName || user.name}
                                                    secureRevealUrl={c.secureRevealUrl}
                                                    allowReveal
                                                    status={c.status.toUpperCase()}
                                                    tierBadge={cardTierBadge(c)}
                                                    balanceLabel={`$${Number(c.balanceUsd ?? 0).toFixed(2)}`}
                                                    compact
                                                />
                                                <div className="vc-card-metrics-4" style={{ paddingTop: 8, borderTop: `1px solid ${C.borderSoft}` }}>
                                                    <div>
                                                        <div style={{ fontSize: 11, color: C.muted }}>Balance</div>
                                                        <div style={{ fontSize: 13.5, fontWeight: 700, color: C.primary, fontVariantNumeric: "tabular-nums" }}>
                                                            ${Number(c.balanceUsd ?? 0).toFixed(2)}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize: 11, color: C.muted }}>Limit</div>
                                                        <div style={{ fontSize: 13.5, fontWeight: 700, color: C.ink, fontVariantNumeric: "tabular-nums" }}>${c.spendingLimitUsd.toLocaleString()}</div>
                                                    </div>
                                                    <div>
                                                        <div style={{ fontSize: 11, color: C.muted }}>Expires</div>
                                                        <div style={{ fontSize: 13.5, fontWeight: 700, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                                                            {String(c.expMonth).padStart(2, "0")}/{String(c.expYear).slice(-2)}
                                                        </div>
                                                    </div>
                                                    <div style={{ textAlign: "right" }}>
                                                        <div style={{ fontSize: 11, color: C.muted, marginBottom: 2 }}>Status</div>
                                                        <Pill label={c.status} status={c.status} />
                                                    </div>
                                                </div>

                                                {c.updatedAt && (
                                                    <div style={{ fontSize: 11.5, color: C.subtle }}>
                                                        Last synced: {new Date(c.updatedAt).toLocaleString()}
                                                        {c.isReloadable === false ? " · One-Time Card" : c.topupFeePct ? ` · ${c.topupFeePct}% top-up fee` : ""}
                                                    </div>
                                                )}

                                                <CardBillingBox cardItem={c} />

                                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
                                                    {canTopUp && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openTopupModal(c)}
                                                            style={{ ...primaryBtn, flex: 1, padding: "9px 14px", fontSize: 13 }}
                                                        >
                                                            + Top Up Card
                                                        </button>
                                                    )}
                                                    {canToggleFreeze && (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => void handleToggleCardStatus(c)}
                                                            style={{
                                                                ...secondaryBtn,
                                                                flex: canTopUp ? undefined : 1,
                                                                padding: "9px 14px",
                                                                fontSize: 13,
                                                                color: c.status === "frozen" ? C.successText : C.dangerText,
                                                                borderColor: c.status === "frozen" ? C.successBorder : C.dangerBorder,
                                                            }}
                                                        >
                                                            {c.status === "frozen" ? "Unfreeze Card" : "Freeze Card"}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}

                            {(data.topups || []).length > 0 && (
                                <div style={{ ...card, marginTop: 20 }}>
                                    <h2 style={{ margin: "0 0 14px", fontSize: 15.5, fontWeight: 700, color: C.ink }}>Recent Top-Up Requests</h2>
                                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                        {(data.topups || []).slice(0, 10).map((t) => {
                                            const cardMatch = data.cards.find((x) => x.id === t.cardId)
                                            return (
                                                <div
                                                    key={t.id}
                                                    style={{
                                                        padding: "12px 14px",
                                                        borderRadius: 12,
                                                        background: C.surfaceMuted,
                                                        border: `1px solid ${C.borderSoft}`,
                                                        display: "flex",
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        gap: 12,
                                                        flexWrap: "wrap",
                                                    }}
                                                >
                                                    <div style={{ minWidth: 0 }}>
                                                        <div style={{ fontSize: 13.5, fontWeight: 600, color: C.ink }}>
                                                            {cardMatch ? `${cardMatch.label} (•••• ${cardMatch.last4})` : t.cardId}
                                                        </div>
                                                        <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                                                            {t.network} · {new Date(t.createdAt).toLocaleDateString()}
                                                            {t.txLink && /^https:\/\//i.test(t.txLink) ? (
                                                                <>
                                                                    {" · "}
                                                                    <a href={t.txLink} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, textDecoration: "none", fontWeight: 600 }}>
                                                                        View TX →
                                                                    </a>
                                                                </>
                                                            ) : t.txHash ? (
                                                                ` · ${truncateHash(t.txHash)}`
                                                            ) : null}
                                                        </div>
                                                        {t.operatorNote && (
                                                            <div style={{ fontSize: 12, color: C.text, marginTop: 4 }}>Note: {t.operatorNote}</div>
                                                        )}
                                                    </div>
                                                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                                        <div style={{ textAlign: "right" }}>
                                                            <div style={{ fontSize: 14, fontWeight: 700, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                                                                +${Number(t.verifiedAmountUsd ?? t.requestedAmountUsd).toFixed(2)} load
                                                            </div>
                                                            {t.totalDueUsd != null && t.totalDueUsd > t.requestedAmountUsd && (
                                                                <div style={{ fontSize: 11, color: C.subtle }}>
                                                                    paid ${t.totalDueUsd.toFixed(2)} (incl. ${Number(t.feeUsd ?? 0).toFixed(2)} fee)
                                                                </div>
                                                            )}
                                                        </div>
                                                        <Pill label={t.status.replace("_", " ")} status={t.status} />
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* === TRANSACTIONS === */}
                    {tab === "transactions" && (
                        <div style={card}>
                            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 18 }}>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, flex: 1, minWidth: 220 }}>
                                    <input
                                        value={txQuery}
                                        onChange={(e) => {
                                            setTxQuery(e.target.value)
                                            scheduleTxSearch(txType, txStatus, e.target.value)
                                        }}
                                        placeholder="Search description or TX hash…"
                                        style={{ ...inputStyle, maxWidth: 280 }}
                                    />
                                    <select
                                        value={txType}
                                        onChange={(e) => {
                                            setTxType(e.target.value)
                                            void loadFilteredTransactions(e.target.value, txStatus, txQuery)
                                        }}
                                        style={{ ...inputStyle, width: "auto" }}
                                    >
                                        <option value="">All types</option>
                                        <option value="card_spend">Card Spend</option>
                                        <option value="card_order">Card Order</option>
                                        <option value="deposit">Deposit</option>
                                        <option value="refund">Refund</option>
                                        <option value="fee">Fee</option>
                                    </select>
                                    <select
                                        value={txStatus}
                                        onChange={(e) => {
                                            setTxStatus(e.target.value)
                                            void loadFilteredTransactions(txType, e.target.value, txQuery)
                                        }}
                                        style={{ ...inputStyle, width: "auto" }}
                                    >
                                        <option value="">All statuses</option>
                                        <option value="pending">Pending</option>
                                        <option value="completed">Completed</option>
                                        <option value="failed">Failed</option>
                                        <option value="refunded">Refunded</option>
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => exportTransactionsCsv(txList)}
                                    disabled={txList.length === 0}
                                    style={{ ...secondaryBtn, opacity: txList.length ? 1 : 0.5, cursor: txList.length ? "pointer" : "not-allowed" }}
                                >
                                    Export CSV
                                </button>
                            </div>

                            {txList.length === 0 ? (
                                <div style={{ padding: "40px 16px", textAlign: "center", color: C.muted, fontSize: 14, borderTop: `1px solid ${C.borderSoft}` }}>
                                    No transactions match your filter.
                                </div>
                            ) : (
                                <div className="vc-table-wrap">
                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                                        <thead>
                                            <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Description</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Network / Card</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Date</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Status</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {txList.map((tx) => (
                                                <tr key={tx.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                    <td style={{ padding: "13px 8px", color: C.ink, fontWeight: 600 }}>
                                                        {tx.description}
                                                        <div style={{ fontSize: 11.5, color: C.subtle, fontWeight: 500, marginTop: 2 }}>{tx.type.replace(/_/g, " ")}</div>
                                                    </td>
                                                    <td style={{ padding: "13px 8px", color: C.text }}>{tx.network || tx.currency}</td>
                                                    <td style={{ padding: "13px 8px", color: C.muted, whiteSpace: "nowrap" }}>{new Date(tx.createdAt).toLocaleDateString()}</td>
                                                    <td style={{ padding: "13px 8px" }}><Pill label={tx.status} status={tx.status} /></td>
                                                    <td style={{ padding: "13px 8px", textAlign: "right", fontWeight: 700, color: tx.type === "deposit" || tx.type === "refund" ? C.successText : tx.type === "card_spend" || tx.type === "fee" ? C.dangerText : C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                                                        {tx.type === "deposit" || tx.type === "refund" ? "+" : tx.type === "card_spend" || tx.type === "fee" ? "-" : ""}${tx.amountUsd.toFixed(2)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* === ORDERS === */}
                    {tab === "orders" && (
                        <div style={card}>
                            {data.orders.length === 0 ? (
                                <div style={{ padding: "40px 16px", textAlign: "center", color: C.muted, fontSize: 14 }}>
                                    <p style={{ margin: "0 0 16px" }}>You haven&rsquo;t submitted any card orders yet.</p>
                                    <Link to="/pricing" style={primaryBtn}>Browse Card Plans</Link>
                                </div>
                            ) : (
                                <div className="vc-table-wrap">
                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
                                        <thead>
                                            <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Order</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Network &amp; Wallet</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Payment Proof</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Date</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600 }}>Status</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Total</th>
                                                <th style={{ padding: "10px 8px", fontWeight: 600, textAlign: "right" }}>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.orders.map((o) => (
                                                <tr key={o.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                    <td style={{ padding: "13px 8px" }}>
                                                        <div style={{ fontWeight: 600, color: C.ink }}>{o.plan}</div>
                                                        <div style={{ fontSize: 11.5, color: C.subtle, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", marginTop: 2 }}>
                                                            {o.id}
                                                            {o.initialLoadUsd != null ? ` · Load $${Number(o.initialLoadUsd).toFixed(2)}` : ""}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: "13px 8px", color: C.text }}>
                                                        <div>{o.network}</div>
                                                        <div style={{ fontSize: 11, color: C.subtle, fontFamily: "ui-monospace, monospace" }}>{truncateHash(o.walletAddress)}</div>
                                                    </td>
                                                    <td style={{ padding: "13px 8px", color: C.muted, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12 }}>
                                                        {o.txLink && /^https:\/\//i.test(o.txLink) ? (
                                                            <a href={o.txLink} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, fontWeight: 600, textDecoration: "none", fontFamily: C.font }}>
                                                                View TX Link ↗
                                                            </a>
                                                        ) : o.txHash ? (
                                                            truncateHash(o.txHash)
                                                        ) : (
                                                            "—"
                                                        )}
                                                    </td>
                                                    <td style={{ padding: "13px 8px", color: C.muted, whiteSpace: "nowrap" }}>{new Date(o.createdAt).toLocaleDateString()}</td>
                                                    <td style={{ padding: "13px 8px" }}><Pill label={o.status.replace("_", " ")} status={o.status} /></td>
                                                    <td style={{ padding: "13px 8px", textAlign: "right", fontWeight: 700, color: C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                                                        ${o.amountUsd.toFixed(2)}
                                                    </td>
                                                    <td style={{ padding: "13px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                        {o.status === "awaiting_payment" && (
                                                            <div style={{ display: "inline-flex", gap: 6 }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setPayingOrder(o)
                                                                        setOrderTxInput("")
                                                                    }}
                                                                    style={{ ...primaryBtn, padding: "6px 10px", fontSize: 12 }}
                                                                >
                                                                    Submit TX
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={busy}
                                                                    onClick={() => void handleCancelOrder(o)}
                                                                    style={{ ...secondaryBtn, padding: "6px 10px", fontSize: 12, color: C.dangerText, borderColor: C.dangerBorder }}
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* === KYC & LIMITS === */}
                    {tab === "kyc" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 16 }}>
                                <div style={{ ...card, border: kyc.tier === 0 ? `2px solid ${C.primary}` : `1px solid ${C.border}` }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                                        <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>Tier 0 · Basic</span>
                                        {kyc.tier === 0 && <Pill label="Current" status="info" />}
                                    </div>
                                    <div style={{ fontSize: 26, fontWeight: 700, color: C.ink, letterSpacing: "-0.02em" }}>$250 <span style={{ fontSize: 13.5, color: C.muted, fontWeight: 500 }}>/ order</span></div>
                                    <p style={{ margin: "6px 0 0", fontSize: 13, color: C.muted }}>Up to $500 rolling 30-day volume with email verification.</p>
                                </div>
                                <div style={{ ...card, border: kyc.tier === 1 ? `2px solid ${C.primary}` : `1px solid ${C.primaryBorder}` }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                                        <span style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, textTransform: "uppercase", letterSpacing: "0.06em" }}>Tier 1 · Verified</span>
                                        <Pill label={kyc.tier === 1 ? "Active" : kyc.tier > 1 ? "Included" : "Recommended"} status={kyc.tier >= 1 ? "approved" : "info"} />
                                    </div>
                                    <div style={{ fontSize: 26, fontWeight: 700, color: C.ink, letterSpacing: "-0.02em" }}>$5,000 <span style={{ fontSize: 13.5, color: C.muted, fontWeight: 500 }}>/ order</span></div>
                                    <p style={{ margin: "6px 0 0", fontSize: 13, color: C.muted }}>Up to $25,000 rolling 30-day volume for Plus, Physical &amp; Metal cards.</p>
                                </div>
                                <div style={{ ...card, border: kyc.tier >= 2 ? `2px solid ${C.primary}` : `1px solid ${C.border}` }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                                        <span style={{ fontSize: 11.5, fontWeight: 700, color: "#B45309", textTransform: "uppercase", letterSpacing: "0.06em" }}>Tier 2 · Business &amp; VIP</span>
                                        {kyc.tier >= 2 && <Pill label="Active" status="approved" />}
                                    </div>
                                    <div style={{ fontSize: 26, fontWeight: 700, color: C.ink, letterSpacing: "-0.02em" }}>$100,000 <span style={{ fontSize: 13.5, color: C.muted, fontWeight: 500 }}>/ order</span></div>
                                    <p style={{ margin: "6px 0 0", fontSize: 13, color: C.muted }}>Up to $500,000 rolling 30-day volume for Corporate &amp; Black Elite VIP.</p>
                                </div>
                            </div>

                            <div style={card}>
                                <h2 style={{ margin: "0 0 6px", fontSize: 17, fontWeight: 700, color: C.ink }}>Request Verification Upgrade</h2>
                                <p style={{ margin: "0 0 18px", fontSize: 13.5, color: C.muted }}>
                                    Submit non-sensitive metadata only (no ID image uploads). Our team will follow up securely by email to complete manual review.
                                </p>
                                <form onSubmit={(e) => void handleKycSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                                        <div>
                                            <label style={labelStyle}>Requested Tier</label>
                                            <select value={kycTargetTier} onChange={(e) => setKycTargetTier(e.target.value as "1" | "2")} style={inputStyle}>
                                                <option value="1">Tier 1 · Personal Verified ($25k/30d)</option>
                                                <option value="2">Tier 2 · Business / VIP ($500k/30d)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={labelStyle}>Legal full name</label>
                                            <input required value={kycFullName} onChange={(e) => setKycFullName(e.target.value)} placeholder="Your full legal name" style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={labelStyle}>Country of residence</label>
                                            <input required value={kycCountry} onChange={(e) => setKycCountry(e.target.value)} placeholder="e.g., Canada" style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={labelStyle}>Document type</label>
                                            <select value={kycDocType} onChange={(e) => setKycDocType(e.target.value)} style={inputStyle}>
                                                <option value="passport">Passport</option>
                                                <option value="national_id">National ID</option>
                                                <option value="drivers_license">Driver&rsquo;s License</option>
                                                <option value="business_registration">Business Registration</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Optional note (intended card plan or monthly volume)</label>
                                        <input value={kycNote} onChange={(e) => setKycNote(e.target.value)} placeholder="Optional reference note" style={inputStyle} />
                                    </div>
                                    <div>
                                        <button type="submit" disabled={busy} style={primaryBtn}>
                                            {busy ? "Submitting…" : "Submit Verification Request"}
                                        </button>
                                    </div>
                                </form>

                                {kycRequests.length > 0 && (
                                    <div style={{ marginTop: 24, paddingTop: 18, borderTop: `1px solid ${C.borderSoft}` }}>
                                        <h3 style={{ margin: "0 0 12px", fontSize: 14.5, fontWeight: 700, color: C.ink }}>Submitted Requests</h3>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                            {kycRequests.map((r) => (
                                                <div key={r.id} style={{ padding: "12px 14px", borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                                                    <div>
                                                        <div style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{r.fullName}</div>
                                                        <div style={{ fontSize: 12.5, color: C.muted }}>{r.country} · {r.docType} · {new Date(r.createdAt).toLocaleDateString()}</div>
                                                        {r.note && <div style={{ fontSize: 12, color: C.text, marginTop: 3 }}>{r.note}</div>}
                                                    </div>
                                                    <Pill label={r.status} status={r.status} />
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* === SUPPORT === */}
                    {tab === "tickets" && (
                        <div className="vc-dash-2col">
                            <div style={card}>
                                <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700, color: C.ink }}>New Support Ticket</h2>
                                <form onSubmit={(e) => void handleTicketSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                    <div>
                                        <label style={labelStyle}>Subject</label>
                                        <input required value={tktSubject} onChange={(e) => setTktSubject(e.target.value)} placeholder="Brief summary" style={inputStyle} />
                                    </div>
                                    <div className="vc-form-2col">
                                        <div>
                                            <label style={labelStyle}>Category</label>
                                            <select value={tktCategory} onChange={(e) => setTktCategory(e.target.value)} style={inputStyle}>
                                                <option value="order_followup">Order follow-up</option>
                                                <option value="card_issue">Card / 3DS / Billing issue</option>
                                                <option value="refund">Refund request</option>
                                                <option value="general">General question</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={labelStyle}>Order ID (optional)</label>
                                            <input value={tktOrderId} onChange={(e) => setTktOrderId(e.target.value)} placeholder="ord_…" style={inputStyle} />
                                        </div>
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Message</label>
                                        <textarea required rows={4} value={tktMessage} onChange={(e) => setTktMessage(e.target.value)} placeholder="How can we help?" style={{ ...inputStyle, resize: "vertical" }} />
                                    </div>
                                    <div>
                                        <button type="submit" disabled={busy} style={primaryBtn}>
                                            {busy ? "Sending…" : "Submit Ticket"}
                                        </button>
                                    </div>
                                </form>
                            </div>

                            <div style={card}>
                                <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700, color: C.ink }}>Your Tickets</h2>
                                {tickets.length === 0 ? (
                                    <div style={{ padding: "36px 12px", textAlign: "center", color: C.muted, fontSize: 14 }}>
                                        No support tickets yet.
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                        {tickets.map((t) => (
                                            <div key={t.id} style={{ padding: 14, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}`, display: "flex", flexDirection: "column", gap: 8 }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                                    <strong style={{ fontSize: 14, color: C.ink }}>{t.subject}</strong>
                                                    <Pill label={t.status.replace("_", " ")} status={t.status} />
                                                </div>
                                                <div style={{ fontSize: 12, color: C.subtle }}>{t.id} · {t.category} · {new Date(t.createdAt).toLocaleDateString()}</div>
                                                <div style={{ fontSize: 13.5, color: C.text, lineHeight: 1.5, background: C.surface, padding: "9px 11px", borderRadius: 9, border: `1px solid ${C.borderSoft}` }}>
                                                    {t.message}
                                                </div>

                                                {(t.replies || []).map((rep) => (
                                                    <div
                                                        key={rep.id}
                                                        style={{
                                                            padding: "9px 11px",
                                                            borderRadius: 9,
                                                            background: rep.senderRole === "admin" ? C.primarySoft : C.surface,
                                                            border: `1px solid ${rep.senderRole === "admin" ? C.primaryBorder : C.borderSoft}`,
                                                            fontSize: 13,
                                                        }}
                                                    >
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: rep.senderRole === "admin" ? C.primary : C.muted, marginBottom: 3 }}>
                                                            {rep.senderRole === "admin" ? "Vcartone Support" : rep.senderName} · {new Date(rep.createdAt).toLocaleString()}
                                                        </div>
                                                        <div style={{ color: C.ink, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{rep.message}</div>
                                                    </div>
                                                ))}

                                                {t.status !== "closed" && (
                                                    <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                                                        <input
                                                            value={replyDrafts[t.id] || ""}
                                                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                                                            placeholder="Write a reply…"
                                                            style={{ ...inputStyle, padding: "8px 11px", fontSize: 13 }}
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={busy || !(replyDrafts[t.id] || "").trim()}
                                                            onClick={() => void handleTicketReply(t.id)}
                                                            style={{ ...secondaryBtn, padding: "8px 12px", fontSize: 12.5 }}
                                                        >
                                                            Reply
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* === SETTINGS === */}
                    {tab === "security" && (
                        <div className="vc-dash-2col">
                            <div style={card}>
                                <h2 style={{ margin: "0 0 14px", fontSize: 16.5, fontWeight: 700, color: C.ink }}>Profile</h2>
                                <form onSubmit={(e) => void handleProfileSave(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    <div>
                                        <label style={labelStyle}>Display Name</label>
                                        <input required value={profileName} onChange={(e) => setProfileName(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>Email Address</label>
                                        <input disabled value={user.email} style={{ ...inputStyle, background: C.surfaceMuted, color: C.muted }} />
                                    </div>
                                    <div>
                                        <button type="submit" disabled={busy} style={primaryBtn}>Save Profile</button>
                                    </div>
                                </form>
                            </div>

                            <div style={card}>
                                <h2 style={{ margin: "0 0 14px", fontSize: 16.5, fontWeight: 700, color: C.ink }}>Change Password</h2>
                                <form onSubmit={(e) => void handlePasswordChange(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    <div>
                                        <label style={labelStyle}>Current password</label>
                                        <input type="password" required value={curPass} onChange={(e) => setCurPass(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={labelStyle}>New password (min. 8 characters)</label>
                                        <input type="password" required minLength={8} value={newPass} onChange={(e) => setNewPass(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <button type="submit" disabled={busy} style={primaryBtn}>Update Password</button>
                                    </div>
                                </form>
                            </div>

                            <div style={card}>
                                <h2 style={{ margin: "0 0 14px", fontSize: 16.5, fontWeight: 700, color: C.ink }}>Email Preferences</h2>
                                <form onSubmit={(e) => void handleProfileSave(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: C.text, cursor: "pointer" }}>
                                        <input type="checkbox" checked={optOrders} onChange={(e) => setOptOrders(e.target.checked)} />
                                        Order confirmation &amp; card status emails
                                    </label>
                                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: C.text, cursor: "pointer" }}>
                                        <input type="checkbox" checked={optSecurity} onChange={(e) => setOptSecurity(e.target.checked)} />
                                        Security alert emails (password changes &amp; resets)
                                    </label>
                                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: C.text, cursor: "pointer" }}>
                                        <input type="checkbox" checked={optMarketing} onChange={(e) => setOptMarketing(e.target.checked)} />
                                        Product news &amp; updates
                                    </label>
                                    <div style={{ marginTop: 4 }}>
                                        <button type="submit" disabled={busy} style={secondaryBtn}>Save Preferences</button>
                                    </div>
                                </form>
                            </div>

                            <div style={card}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                                    <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, color: C.ink }}>Active Devices &amp; Sessions</h2>
                                    <button type="button" onClick={() => void handleRevokeOthers()} disabled={busy} style={{ ...secondaryBtn, color: C.dangerText, borderColor: C.dangerBorder }}>
                                        Sign out other devices
                                    </button>
                                </div>
                                {sessions.length === 0 ? (
                                    <div style={{ fontSize: 13.5, color: C.muted }}>Only your current session is active.</div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                        {sessions.map((s) => (
                                            <div key={s.id} style={{ padding: "11px 13px", borderRadius: 10, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                                <div style={{ fontSize: 12.5, color: C.text }}>
                                                    <div style={{ fontWeight: 600, color: C.ink }}>
                                                        {s.userAgent || (s.isCurrent ? "Current browser session" : "Signed-in device")}
                                                    </div>
                                                    <div style={{ color: C.muted, marginTop: 2 }}>Started {new Date(s.createdAt).toLocaleString()}</div>
                                                </div>
                                                {s.isCurrent && <Pill label="Current" status="active" />}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* SUBMIT PAYMENT TX MODAL FOR AWAITING_PAYMENT ORDERS */}
            {payingOrder && (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => !busy && setPayingOrder(null)}
                    className="vc-modal-backdrop"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="vc-modal-card"
                        style={{ ...card, width: "min(94vw, 460px)", display: "flex", flexDirection: "column", gap: 14 }}
                    >
                        <div>
                            <h3 style={{ margin: "0 0 4px", fontSize: 18, color: C.ink }}>Submit Payment Proof</h3>
                            <p style={{ margin: 0, fontSize: 13, color: C.muted }}>
                                {payingOrder.plan} · <strong>${payingOrder.amountUsd.toFixed(2)} USD</strong> on {payingOrder.network}
                            </p>
                        </div>
                        <div style={{ padding: "10px 12px", borderRadius: 10, background: C.surfaceMuted, border: `1px solid ${C.border}`, fontSize: 11.5, fontFamily: "ui-monospace, monospace", wordBreak: "break-all" }}>
                            Wallet: {payingOrder.walletAddress}
                        </div>
                        <form onSubmit={(e) => void handleAttachOrderTx(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div>
                                <label style={labelStyle}>Transaction Hash or https:// Explorer Link</label>
                                <input
                                    required
                                    value={orderTxInput}
                                    onChange={(e) => setOrderTxInput(e.target.value)}
                                    placeholder="Paste TX hash or https:// explorer URL"
                                    style={inputStyle}
                                />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                                <button type="button" onClick={() => setPayingOrder(null)} style={secondaryBtn}>Cancel</button>
                                <button type="submit" disabled={busy} style={primaryBtn}>{busy ? "Saving…" : "Submit for Verification"}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* TOP-UP MODAL */}
            {topupCard && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Request Card Top-Up"
                    onClick={() => !topupBusy && setTopupCard(null)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 1000,
                        background: "rgba(15, 23, 42, 0.52)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 16,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            width: "min(94vw, 480px)",
                            maxHeight: "90dvh",
                            overflowY: "auto",
                            background: C.surface,
                            border: `1px solid ${C.border}`,
                            borderRadius: 18,
                            padding: 24,
                            boxShadow: "0 20px 50px rgba(15, 23, 42, 0.22)",
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 16 }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: C.ink }}>Request Card Top-Up</h2>
                                <p style={{ margin: "4px 0 0", fontSize: 13, color: C.muted }}>
                                    {topupCard.label} · {topupCard.brand} •••• {topupCard.last4}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => !topupBusy && setTopupCard(null)}
                                aria-label="Close"
                                style={{
                                    background: C.surfaceMuted,
                                    border: `1px solid ${C.border}`,
                                    borderRadius: 8,
                                    width: 32,
                                    height: 32,
                                    cursor: "pointer",
                                    color: C.muted,
                                    fontSize: 16,
                                    lineHeight: 1,
                                }}
                            >
                                ×
                            </button>
                        </div>

                        {topupErr && (
                            <div style={{ marginBottom: 14, padding: "10px 12px", borderRadius: 10, background: C.dangerBg, border: `1px solid ${C.dangerBorder}`, color: C.dangerText, fontSize: 13 }}>
                                {topupErr}
                            </div>
                        )}

                        <form onSubmit={(e) => void handleTopupSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div className="vc-form-2col">
                                <div>
                                    <label style={labelStyle}>Card Load Amount (USD)</label>
                                    <input
                                        type="number"
                                        min={10}
                                        max={kyc.perOrderLimitUsd}
                                        step="0.01"
                                        required
                                        value={topupAmount}
                                        onChange={(e) => setTopupAmount(e.target.value)}
                                        style={inputStyle}
                                    />
                                    <div style={{ fontSize: 11.5, color: C.subtle, marginTop: 4 }}>$10 – ${kyc.perOrderLimitUsd.toLocaleString()}</div>
                                </div>
                                <div>
                                    <label style={labelStyle}>Crypto Network</label>
                                    <select
                                        value={topupNetwork}
                                        onChange={(e) => {
                                            setTopupNetwork(e.target.value)
                                            setTopupCopied(false)
                                        }}
                                        style={inputStyle}
                                    >
                                        {TOPUP_NETWORKS.map((n) => (
                                            <option key={n.id} value={n.id}>
                                                {n.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Transparent Top-Up Fee Breakdown */}
                            <div style={{ padding: "10px 13px", borderRadius: 12, background: C.primarySoft, border: `1px solid ${C.primaryBorder}`, fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", color: C.text }}>
                                    <span>Amount Credited to Card</span>
                                    <strong>${topupLoadNum.toFixed(2)} USD</strong>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", color: C.muted }}>
                                    <span>Plan Top-Up Fee ({topupCardFeePct}%)</span>
                                    <span>${topupFeeUsd.toFixed(2)} USD</span>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 5, borderTop: `1px solid ${C.primaryBorder}`, color: C.ink, fontSize: 14 }}>
                                    <strong>Send Exact Total</strong>
                                    <strong style={{ color: C.primary }}>${topupTotalDueUsd.toFixed(2)} USD</strong>
                                </div>
                            </div>

                            <div
                                style={{
                                    padding: 14,
                                    borderRadius: 12,
                                    background: C.surfaceMuted,
                                    border: `1px solid ${C.border}`,
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    gap: 10,
                                }}
                            >
                                <div style={{ fontSize: 12, fontWeight: 600, color: C.text, textAlign: "center" }}>
                                    Send <strong>${topupTotalDueUsd.toFixed(2)} USD</strong> equivalent on <strong>{selectedTopupNetwork.label}</strong>
                                </div>
                                {topupQr && (
                                    <img
                                        src={topupQr}
                                        alt={`${selectedTopupNetwork.label} wallet QR code`}
                                        width={156}
                                        height={156}
                                        style={{ borderRadius: 10, border: `1px solid ${C.border}`, background: "#FFFFFF", padding: 6 }}
                                    />
                                )}
                                <div
                                    style={{
                                        width: "100%",
                                        padding: "9px 10px",
                                        borderRadius: 8,
                                        background: C.surface,
                                        border: `1px solid ${C.border}`,
                                        fontSize: 11.5,
                                        color: C.ink,
                                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                                        wordBreak: "break-all",
                                        textAlign: "center",
                                    }}
                                >
                                    {selectedTopupNetwork.walletAddress}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => void handleCopyTopupWallet()}
                                    style={{ ...secondaryBtn, padding: "7px 14px", fontSize: 12.5 }}
                                >
                                    {topupCopied ? "Copied!" : "Copy Wallet Address"}
                                </button>
                            </div>

                            <div>
                                <label style={labelStyle}>Transaction Hash or Explorer Link</label>
                                <input
                                    required
                                    value={topupTxRef}
                                    onChange={(e) => setTopupTxRef(e.target.value)}
                                    placeholder="Paste TX hash or https:// explorer URL"
                                    style={inputStyle}
                                />
                                <div style={{ fontSize: 11.5, color: C.subtle, marginTop: 4 }}>
                                    Balance is credited after our team verifies the transaction.
                                </div>
                            </div>

                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
                                <button type="button" onClick={() => setTopupCard(null)} disabled={topupBusy} style={secondaryBtn}>
                                    Cancel
                                </button>
                                <button type="submit" disabled={topupBusy} style={primaryBtn}>
                                    {topupBusy ? "Submitting…" : "Submit Top-Up Request"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
