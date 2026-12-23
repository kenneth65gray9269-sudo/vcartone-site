import { type CSSProperties, type FormEvent, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { type VCardModel, apiRequest, emitAuthUpdated, fetchSession, logoutSession } from "./vcartoneStore"
import { BasisTheoryCardTokenizer } from "./BasisTheoryCardTokenizer"
import VirtualCardArt from "./VirtualCardArt"

type OpsTab = "orders" | "topups" | "transactions" | "users" | "kyc" | "tickets" | "staff" | "audit"
type TxType = "card_spend" | "deposit" | "refund" | "fee"
type TxStatus = "completed" | "pending" | "failed" | "refunded"

interface OpsOrder {
    id: string
    user_id: string
    user_name?: string
    user_email?: string
    plan_id?: string | null
    plan: string
    network: string
    amount_usd: number
    issuance_fee_usd?: number | null
    initial_load_usd?: number | null
    topup_fee_usd?: number | null
    wallet_address?: string
    tx_hash: string | null
    tx_link: string | null
    status: string
    notes: string | null
    shipping_name?: string | null
    shipping_address?: string | null
    shipping_city?: string | null
    shipping_postal_code?: string | null
    shipping_country?: string | null
    shipping_phone?: string | null
    created_at: string
}

interface OpsTopup {
    id: string
    user_id: string
    user_name?: string
    user_email?: string
    card_id: string
    card_label?: string
    card_brand?: string
    card_last4?: string
    network: string
    requested_amount_usd: number
    fee_pct?: number | null
    fee_usd?: number | null
    total_due_usd?: number | null
    verified_amount_usd: number | null
    tx_hash: string | null
    tx_link: string | null
    status: string
    operator_note: string | null
    created_at: string
}

interface OpsKyc {
    id: string
    user_id: string
    user_email?: string
    user_kyc_tier?: number
    full_name: string
    country: string
    doc_type: string
    note: string | null
    status: string
    created_at: string
}

interface OpsTicketReply {
    id: string
    sender_role: string
    sender_name: string
    message: string
    created_at: string
}

interface OpsTicket {
    id: string
    user_id: string
    user_name?: string
    user_email?: string
    subject: string
    category: string
    order_id: string | null
    message: string
    status: string
    created_at: string
    updated_at?: string
    replies?: OpsTicketReply[]
}

interface OpsContactMessage {
    id: string
    name: string
    email: string
    topic: string
    message: string
    created_at: string
}

interface OpsAuditLog {
    id: string
    actor_email: string | null
    action: string
    target_type: string
    target_id: string | null
    details_json: string | null
    created_at: string
}

interface OpsUser {
    id: string
    name: string
    email: string
    email_verified: number
    status: string
    role: string
    kyc_tier: number
    kyc_status: string
    created_at: string
}

interface OpsCard {
    id: string
    user_id: string
    user_name?: string
    user_email?: string
    order_id: string | null
    plan_id?: string | null
    card_model?: VCardModel | null
    is_reloadable?: number | boolean | null
    topup_fee_pct?: number | null
    label: string
    brand: "Visa" | "Mastercard"
    bin_first6?: string | null
    last4: string
    cardholder_name?: string | null
    billing_address?: string | null
    billing_city?: string | null
    billing_state?: string | null
    billing_zip?: string | null
    billing_country?: string | null
    issuer_notes?: string | null
    secure_reveal_url?: string | null
    bt_token_id?: string | null
    exp_month: number
    exp_year: number
    currency: string
    status: "active" | "frozen" | "expired" | "pending"
    balance_usd: number
    spending_limit_usd: number
    created_at: string
}

interface OpsTransaction {
    id: string
    user_id: string
    user_name?: string
    user_email?: string
    order_id: string | null
    topup_id?: string | null
    card_id: string | null
    card_brand?: string | null
    card_last4?: string | null
    type: string
    amount_usd: number
    currency: string
    network: string | null
    status: string
    description: string
    created_at: string
}

interface OpsOverview {
    btPublicKey?: string | null
    stats: {
        pendingOrders: number
        pendingTopups: number
        pendingKyc: number
        openTickets: number
        totalUsers: number
        totalCards: number
        totalCardBalanceUsd: number
        totalContacts?: number
        totalSubscribers?: number
    }
    orders: OpsOrder[]
    topups: OpsTopup[]
    kycRequests: OpsKyc[]
    tickets: OpsTicket[]
    users: OpsUser[]
    cards: OpsCard[]
    transactions: OpsTransaction[]
    contactMessages?: OpsContactMessage[]
    auditLogs?: OpsAuditLog[]
}

interface ParsedPasteRow {
    description: string
    type: TxType
    amountUsd: number
    status: TxStatus
    date: string
}

interface ConfirmDialogState {
    title: string
    subtitle?: string
    rows: Array<{ label: string; value: string; highlight?: boolean }>
    warning?: string
    confirmLabel: string
    danger?: boolean
    onConfirm: () => Promise<void>
}

interface OpsPlanPreset {
    id: string
    name: string
    cardModel: VCardModel
    topUpFeePct: number
    defaultLimitUsd: number
}

// Preserves all 8 plans for quick operator defaults
const OPS_PLAN_CATALOG: OpsPlanPreset[] = [
    { id: "virtual_basic", name: "Virtual Basic", cardModel: "virtual", topUpFeePct: 5, defaultLimitUsd: 5000 },
    { id: "virtual_ai_ads", name: "Virtual AI & Ads", cardModel: "virtual", topUpFeePct: 3.5, defaultLimitUsd: 25000 },
    { id: "virtual_travel_pro", name: "Virtual Travel Pro", cardModel: "virtual", topUpFeePct: 2, defaultLimitUsd: 50000 },
    { id: "vcartone_plus", name: "Vcartone Plus (Virtual + Wallet)", cardModel: "virtual", topUpFeePct: 1, defaultLimitUsd: 100000 },
    { id: "physical_standard", name: "Physical Standard Card", cardModel: "physical", topUpFeePct: 2, defaultLimitUsd: 100000 },
    { id: "physical_metal", name: "Physical Titanium / Metal", cardModel: "metal", topUpFeePct: 0.5, defaultLimitUsd: 250000 },
    { id: "corporate_business", name: "Corporate Business Expense", cardModel: "virtual", topUpFeePct: 0, defaultLimitUsd: 500000 },
    { id: "black_elite_vip", name: "Black Elite / Private VIP", cardModel: "vip", topUpFeePct: 0, defaultLimitUsd: 500000 },
]

function findOpsPlan(planId?: string | null, planName?: string | null): OpsPlanPreset | null {
    if (planId) {
        const byId = OPS_PLAN_CATALOG.find((p) => p.id === planId)
        if (byId) return byId
    }
    if (planName) {
        const lower = planName.trim().toLowerCase()
        const byName = OPS_PLAN_CATALOG.find((p) => p.name.toLowerCase() === lower || p.id === lower)
        if (byName) return byName
    }
    return null
}

const CARD_MODEL_OPTIONS: Array<{ value: VCardModel; label: string }> = [
    { value: "virtual", label: "Virtual Card" },
    { value: "physical", label: "Physical Standard" },
    { value: "metal", label: "Titanium / Metal" },
    { value: "vip", label: "Black Elite / VIP" },
    { value: "gift_onetime", label: "One-Time / Gift (No Top-Up)" },
]

const EXPIRY_YEARS = Array.from({ length: 21 }, (_, i) => String(2025 + i))
const PRESET_AMOUNTS = [10, 25, 50, 100, 500]

const C = {
    bg: "#F6F8FC",
    surface: "#FFFFFF",
    surfaceMuted: "#F8FAFC",
    border: "#E2E8F0",
    borderSoft: "#F1F5F9",
    primary: "#1E6BF1",
    primarySoft: "#EEF4FF",
    ink: "#0F172A",
    text: "#334155",
    muted: "#64748B",
    successBg: "#ECFDF5",
    successText: "#047857",
    successBorder: "#A7F3D0",
    warnBg: "#FFFBEB",
    warnText: "#B45309",
    warnBorder: "#FDE68A",
    dangerBg: "#FEF2F2",
    dangerText: "#B91C1C",
    dangerBorder: "#FECACA",
    font: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
}

function safeHttpsHref(raw: string | null | undefined): string | null {
    if (!raw) return null
    try {
        const u = new URL(raw.trim())
        return u.protocol === "https:" ? u.toString() : null
    } catch {
        return null
    }
}

function modelLabel(model?: string | null): string {
    switch (model) {
        case "physical":
            return "Physical"
        case "metal":
            return "Metal"
        case "vip":
            return "VIP"
        case "gift_onetime":
            return "One-Time"
        default:
            return "Virtual"
    }
}

function statusPill(status: string) {
    const s = status.toLowerCase()
    const style = ["fulfilled", "approved", "resolved", "active", "verified", "completed", "admin"].includes(s)
        ? { bg: C.successBg, color: C.successText, border: C.successBorder }
        : ["pending", "pending_review", "awaiting_payment", "open", "in_progress"].includes(s)
          ? { bg: C.warnBg, color: C.warnText, border: C.warnBorder }
          : ["cancelled", "rejected", "failed", "closed", "suspended", "frozen", "expired"].includes(s)
            ? { bg: C.dangerBg, color: C.dangerText, border: C.dangerBorder }
            : { bg: C.primarySoft, color: C.primary, border: "#BFDBFE" }
    const label = s === "admin" ? "Staff" : status.replace(/_/g, " ")
    return (
        <span
            style={{
                display: "inline-block",
                padding: "3px 10px",
                borderRadius: 999,
                background: style.bg,
                border: `1px solid ${style.border}`,
                color: style.color,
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

function isDateLike(s: string): boolean {
    const t = s.trim()
    return /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(t) || /^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(t)
}

function isAmountLike(s: string): boolean {
    const cleaned = s.trim().replace(/[$,\s]/g, "").replace(/usd$/i, "")
    return /^[+-]?\d+(\.\d+)?$/.test(cleaned)
}

function isStatusLike(s: string): TxStatus | null {
    const v = s.trim().toLowerCase()
    if (["completed", "complete", "done", "paid", "settled", "success", "ok"].includes(v)) return "completed"
    if (["pending", "processing", "hold"].includes(v)) return "pending"
    if (["failed", "declined", "error"].includes(v)) return "failed"
    if (["refunded", "refund", "reversed"].includes(v)) return "refunded"
    return null
}

function inferType(description: string, rawAmountToken: string, status: TxStatus): TxType {
    if (status === "refunded") return "refund"
    const d = description.toLowerCase()
    if (/\b(refund|reversal|cashback)\b/.test(d)) return "refund"
    if (/\b(deposit|top[\s-]?up|load|credit|reload)\b/.test(d)) return "deposit"
    if (/\bfee\b/.test(d) && !/\bcoffee\b/.test(d)) return "fee"
    if (rawAmountToken.trim().startsWith("+")) return "deposit"
    return "card_spend"
}

function splitCommaLinePreservingAmounts(line: string): string[] {
    // Strip thousands separators inside currency numbers (e.g., -$1,250.00 -> -$1250.00) before CSV splitting
    const normalized = line.replace(
        /([+-]?\s*\$?\s*\d{1,3}(?:,\d{3})+(?:\.\d+)?)/g,
        (match) => match.replace(/,/g, "")
    )
    const tokens: string[] = []
    let current = ""
    let inQuotes = false
    for (let i = 0; i < normalized.length; i++) {
        const ch = normalized[i]
        if (ch === '"') {
            inQuotes = !inQuotes
            continue
        }
        if (ch === "," && !inQuotes) {
            tokens.push(current.trim())
            current = ""
            continue
        }
        current += ch
    }
    if (current.trim().length > 0) {
        tokens.push(current.trim())
    }
    return tokens.filter((p) => p.length > 0)
}

function parseBulkLines(raw: string): ParsedPasteRow[] {
    const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)

    const parsed: ParsedPasteRow[] = []
    for (const line of lines) {
        const parts = line.includes("|")
            ? line.split("|").map((p) => p.trim()).filter((p) => p.length > 0)
            : line.includes("\t")
              ? line.split("\t").map((p) => p.trim()).filter((p) => p.length > 0)
              : splitCommaLinePreservingAmounts(line)

        if (parts.length < 2) continue

        let date = ""
        let amountRaw = ""
        let amountUsd = 0
        let status: TxStatus = "completed"
        const descParts: string[] = []

        for (const token of parts) {
            if (!date && isDateLike(token)) {
                date = token.replace(/\./g, "-")
                continue
            }
            const st = isStatusLike(token)
            if (st) {
                status = st
                continue
            }
            if (!amountRaw && isAmountLike(token)) {
                const n = Number(token.replace(/[$,\s]/g, "").replace(/usd$/i, ""))
                if (Number.isFinite(n) && n !== 0) {
                    amountRaw = token
                    amountUsd = Number(Math.abs(n).toFixed(2))
                    continue
                }
            }
            descParts.push(token)
        }

        const description = descParts.join(" — ").trim()
        if (!description || !amountUsd) continue

        const type = inferType(description, amountRaw, status)
        parsed.push({ description, type, amountUsd, status, date })
    }
    return parsed
}

export default function VcartoneOperator() {
    const navigate = useNavigate()
    const [checking, setChecking] = useState(true)
    const [authState, setAuthState] = useState<"unauthenticated" | "forbidden" | "admin">("unauthenticated")
    const [currentEmail, setCurrentEmail] = useState("")
    const [currentUserId, setCurrentUserId] = useState("")

    // Staff login form
    const [loginEmail, setLoginEmail] = useState("")
    const [loginPassword, setLoginPassword] = useState("")
    const [loginBusy, setLoginBusy] = useState(false)
    const [loginErr, setLoginErr] = useState("")

    const [data, setData] = useState<OpsOverview | null>(null)
    const [tab, setTab] = useState<OpsTab>("orders")
    const [serverQuery, setServerQuery] = useState("")
    const [msg, setMsg] = useState("")
    const [err, setErr] = useState("")
    const [busy, setBusy] = useState(false)
    const [copiedNote, setCopiedNote] = useState("")

    // Universal Confirmation Dialog
    const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null)

    // Order approval modal
    const [approvingOrder, setApprovingOrder] = useState<OpsOrder | null>(null)
    const [ordBrand, setOrdBrand] = useState<"Visa" | "Mastercard">("Visa")
    const [ordModel, setOrdModel] = useState<VCardModel>("virtual")
    const [ordReloadable, setOrdReloadable] = useState(true)
    const [ordTopupFeePct, setOrdTopupFeePct] = useState("0")
    const [ordBin6, setOrdBin6] = useState("")
    const [ordLast4, setOrdLast4] = useState("")
    const [ordHolder, setOrdHolder] = useState("")
    const [ordBillingAddress, setOrdBillingAddress] = useState("")
    const [ordBillingCity, setOrdBillingCity] = useState("")
    const [ordBillingState, setOrdBillingState] = useState("")
    const [ordBillingZip, setOrdBillingZip] = useState("")
    const [ordBillingCountry, setOrdBillingCountry] = useState("US")
    const [ordIssuerNotes, setOrdIssuerNotes] = useState("")
    const [ordRevealUrl, setOrdRevealUrl] = useState("")
    const [ordBtTokenId, setOrdBtTokenId] = useState("")
    const [ordExpMonth, setOrdExpMonth] = useState("12")
    const [ordExpYear, setOrdExpYear] = useState("2029")
    const [ordLabel, setOrdLabel] = useState("")
    const [ordBalance, setOrdBalance] = useState("0")
    const [ordLimit, setOrdLimit] = useState("5000")
    const [ordNote, setOrdNote] = useState("")

    // Top-up approval modal
    const [approvingTopup, setApprovingTopup] = useState<OpsTopup | null>(null)
    const [topVerifiedUsd, setTopVerifiedUsd] = useState("")
    const [topNote, setTopNote] = useState("")

    // Manual Add Card modal
    const [addingCardUser, setAddingCardUser] = useState<OpsUser | null>(null)
    const [mcPlanId, setMcPlanId] = useState("")
    const [mcBrand, setMcBrand] = useState<"Visa" | "Mastercard">("Visa")
    const [mcModel, setMcModel] = useState<VCardModel>("virtual")
    const [mcReloadable, setMcReloadable] = useState(true)
    const [mcTopupFeePct, setMcTopupFeePct] = useState("0")
    const [mcBin6, setMcBin6] = useState("")
    const [mcLast4, setMcLast4] = useState("")
    const [mcHolder, setMcHolder] = useState("")
    const [mcBillingAddress, setMcBillingAddress] = useState("")
    const [mcBillingCity, setMcBillingCity] = useState("")
    const [mcBillingState, setMcBillingState] = useState("")
    const [mcBillingZip, setMcBillingZip] = useState("")
    const [mcBillingCountry, setMcBillingCountry] = useState("US")
    const [mcIssuerNotes, setMcIssuerNotes] = useState("")
    const [mcRevealUrl, setMcRevealUrl] = useState("")
    const [mcBtTokenId, setMcBtTokenId] = useState("")
    const [mcExpMonth, setMcExpMonth] = useState("12")
    const [mcExpYear, setMcExpYear] = useState("2029")
    const [mcLabel, setMcLabel] = useState("Virtual Card")
    const [mcBalance, setMcBalance] = useState("0")
    const [mcLimit, setMcLimit] = useState("5000")

    // Adjust Card Balance & Edit Details modal
    const [adjustingCard, setAdjustingCard] = useState<OpsCard | null>(null)
    const [adjMode, setAdjMode] = useState<"set" | "delta">("delta")
    const [adjAmount, setAdjAmount] = useState("")
    const [adjStatus, setAdjStatus] = useState<"active" | "frozen" | "expired">("active")
    const [adjReason, setAdjReason] = useState("")
    const [adjShowDetails, setAdjShowDetails] = useState(false)
    const [adjLabel, setAdjLabel] = useState("")
    const [adjModel, setAdjModel] = useState<VCardModel>("virtual")
    const [adjReloadable, setAdjReloadable] = useState(true)
    const [adjTopupFeePct, setAdjTopupFeePct] = useState("0")
    const [adjLimit, setAdjLimit] = useState("5000")
    const [adjBin6, setAdjBin6] = useState("")
    const [adjHolder, setAdjHolder] = useState("")
    const [adjBillingAddress, setAdjBillingAddress] = useState("")
    const [adjBillingCity, setAdjBillingCity] = useState("")
    const [adjBillingState, setAdjBillingState] = useState("")
    const [adjBillingZip, setAdjBillingZip] = useState("")
    const [adjBillingCountry, setAdjBillingCountry] = useState("US")
    const [adjIssuerNotes, setAdjIssuerNotes] = useState("")
    const [adjRevealUrl, setAdjRevealUrl] = useState("")
    const [adjBtTokenId, setAdjBtTokenId] = useState("")

    // Transactions tab: Visual Picker + Simple Click Mode + Optional Bulk Paste
    const [custSearch, setCustSearch] = useState("")
    const [txUserId, setTxUserId] = useState("")
    const [txCardId, setTxCardId] = useState("")
    const [txAdjustBal, setTxAdjustBal] = useState(true)
    const [showBulkPaste, setShowBulkPaste] = useState(false)
    const [sDesc, setSDesc] = useState("")
    const [sType, setSType] = useState<TxType>("card_spend")
    const [sAmount, setSAmount] = useState("")
    const [sStatus, setSStatus] = useState<TxStatus>("completed")
    const [sDate, setSDate] = useState(new Date().toISOString().slice(0, 10))
    const [bulkText, setBulkText] = useState("")

    // Support Ticket replies
    const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({})

    // Staff Access tab
    const [staffEmail, setStaffEmail] = useState("")

    const parsedPreview = useMemo(() => parseBulkLines(bulkText), [bulkText])

    const filteredUsers = useMemo(() => {
        if (!data) return []
        const q = custSearch.trim().toLowerCase()
        if (!q) return data.users
        return data.users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    }, [data, custSearch])

    const selectedCustomer = useMemo(() => {
        if (!data || !txUserId) return null
        return data.users.find((u) => u.id === txUserId) || null
    }, [data, txUserId])

    const customerCards = useMemo(() => {
        if (!data || !txUserId) return []
        return (data.cards || []).filter((c) => c.user_id === txUserId)
    }, [data, txUserId])

    const selectedCard = useMemo(() => {
        return customerCards.find((c) => c.id === txCardId) || null
    }, [customerCards, txCardId])

    const previewNetDelta = useMemo(() => {
        return Number(
            parsedPreview
                .filter((r) => r.status === "completed")
                .reduce((sum, r) => sum + (r.type === "deposit" || r.type === "refund" ? r.amountUsd : -r.amountUsd), 0)
                .toFixed(2)
        )
    }, [parsedPreview])

    const singleTxDelta = useMemo(() => {
        const amt = Number(sAmount)
        if (!Number.isFinite(amt) || amt <= 0 || sStatus !== "completed") return 0
        return sType === "deposit" || sType === "refund" ? amt : -amt
    }, [sAmount, sStatus, sType])

    const card: CSSProperties = {
        background: C.surface,
        border: `1px solid ${C.border}`,
        borderRadius: 16,
        padding: 22,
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
        fontSize: 13.5,
        fontFamily: C.font,
        outline: "none",
    }

    const primaryBtn: CSSProperties = {
        padding: "10px 16px",
        borderRadius: 10,
        border: "none",
        background: C.primary,
        color: "#FFFFFF",
        fontSize: 13.5,
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: C.font,
        whiteSpace: "nowrap",
    }

    const ghostBtn: CSSProperties = {
        padding: "9px 13px",
        borderRadius: 10,
        border: `1px solid ${C.border}`,
        background: C.surface,
        color: C.ink,
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: C.font,
        textDecoration: "none",
        whiteSpace: "nowrap",
    }

    const copyText = (text: string, label: string) => {
        if (!text) return
        void navigator.clipboard?.writeText(text).then(() => {
            setCopiedNote(label)
            window.setTimeout(() => setCopiedNote(""), 2200)
        })
    }

    const loadOverview = async (queryOverride?: string) => {
        const q = (queryOverride !== undefined ? queryOverride : serverQuery).trim()
        const url = q ? `/api/operator/overview?q=${encodeURIComponent(q)}` : "/api/operator/overview"
        const res = await apiRequest<OpsOverview>(url)
        if (res.status === 401) {
            setAuthState("unauthenticated")
            setChecking(false)
            return
        }
        if (res.status === 403) {
            setAuthState("forbidden")
            setChecking(false)
            return
        }
        if (res.ok) {
            setAuthState("admin")
            setData(res.data)
            if (!txUserId && res.data.users.length > 0) {
                setTxUserId(res.data.users[0].id)
            }
        } else {
            setErr(res.error || "Unable to load staff portal.")
        }
        setChecking(false)
    }

    const verifySessionAndLoad = async () => {
        setChecking(true)
        const session = await fetchSession()
        if (!session.authenticated || !session.user) {
            setAuthState("unauthenticated")
            setCurrentEmail("")
            setCurrentUserId("")
            setChecking(false)
            return
        }
        setCurrentEmail(session.user.email)
        setCurrentUserId(session.user.id)
        if (session.user.role !== "admin") {
            setAuthState("forbidden")
            setChecking(false)
            return
        }
        await loadOverview("")
    }

    useEffect(() => {
        void verifySessionAndLoad()
    }, [])

    const openIssueOrderModal = (o: OpsOrder) => {
        const planMeta = findOpsPlan(o.plan_id, o.plan)
        const startLoad = o.initial_load_usd != null ? Number(o.initial_load_usd) : 0
        setApprovingOrder(o)
        setOrdBrand("Visa")
        setOrdModel(planMeta ? planMeta.cardModel : "virtual")
        setOrdReloadable(planMeta ? planMeta.cardModel !== "gift_onetime" : true)
        setOrdTopupFeePct(String(planMeta ? planMeta.topUpFeePct : 0))
        setOrdLabel(o.plan)
        setOrdBin6("")
        setOrdLast4("")
        setOrdHolder(o.user_name || "")
        setOrdBillingAddress("")
        setOrdBillingCity("")
        setOrdBillingState("")
        setOrdBillingZip("")
        setOrdBillingCountry("US")
        setOrdIssuerNotes("")
        setOrdRevealUrl("")
        setOrdBtTokenId("")
        setOrdExpMonth("12")
        setOrdExpYear("2029")
        setOrdBalance(startLoad > 0 ? startLoad.toFixed(2) : "0")
        setOrdLimit(String(planMeta ? planMeta.defaultLimitUsd : 5000))
        setOrdNote("")
    }

    const openManualAddCardModal = (u: OpsUser) => {
        setAddingCardUser(u)
        setMcPlanId("")
        setMcBrand("Visa")
        setMcModel("virtual")
        setMcReloadable(true)
        setMcTopupFeePct("0")
        setMcBin6("")
        setMcLast4("")
        setMcHolder(u.name || "")
        setMcBillingAddress("")
        setMcBillingCity("")
        setMcBillingState("")
        setMcBillingZip("")
        setMcBillingCountry("US")
        setMcIssuerNotes("")
        setMcRevealUrl("")
        setMcBtTokenId("")
        setMcExpMonth("12")
        setMcExpYear("2029")
        setMcLabel("Virtual Card")
        setMcBalance("0")
        setMcLimit("5000")
    }

    const openEditCardModal = (c: OpsCard, expandDetails = false) => {
        setAdjustingCard(c)
        setAdjMode("delta")
        setAdjAmount("")
        setAdjStatus(c.status === "frozen" || c.status === "expired" ? c.status : "active")
        setAdjReason("")
        setAdjShowDetails(expandDetails)
        setAdjLabel(c.label || "Virtual Card")
        setAdjModel((c.card_model as VCardModel) || "virtual")
        setAdjReloadable(c.is_reloadable === undefined || c.is_reloadable === null ? true : Boolean(c.is_reloadable))
        setAdjTopupFeePct(String(c.topup_fee_pct ?? 0))
        setAdjLimit(String(c.spending_limit_usd ?? 5000))
        setAdjBin6(c.bin_first6 || "")
        setAdjHolder(c.cardholder_name || "")
        setAdjBillingAddress(c.billing_address || "")
        setAdjBillingCity(c.billing_city || "")
        setAdjBillingState(c.billing_state || "")
        setAdjBillingZip(c.billing_zip || "")
        setAdjBillingCountry(c.billing_country || "US")
        setAdjIssuerNotes(c.issuer_notes || "")
        setAdjRevealUrl(c.secure_reveal_url || "")
        setAdjBtTokenId(c.bt_token_id || "")
    }

    const handleStaffLogin = async (e: FormEvent) => {
        e.preventDefault()
        setLoginErr("")
        setLoginBusy(true)
        const res = await apiRequest<{ user?: { email: string; id: string; role?: string } }>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
        })
        setLoginBusy(false)
        if (!res.ok) {
            setLoginErr(res.error || "Invalid email or password.")
            return
        }
        emitAuthUpdated()
        setLoginPassword("")
        await verifySessionAndLoad()
    }

    const handleSwitchAccount = async () => {
        await logoutSession()
        setData(null)
        setAuthState("unauthenticated")
        setCurrentEmail("")
        setCurrentUserId("")
    }

    const runConfirmed = async () => {
        if (!confirmDialog) return
        const fn = confirmDialog.onConfirm
        setConfirmDialog(null)
        await fn()
    }

    const requestApproveOrderConfirm = (e: FormEvent) => {
        e.preventDefault()
        if (!approvingOrder) return
        const startBal = Number(ordBalance || 0)
        const billingSummary = [ordBillingAddress, ordBillingCity, ordBillingState, ordBillingZip, ordBillingCountry]
            .map((s) => s.trim())
            .filter(Boolean)
            .join(", ")

        setConfirmDialog({
            title: "Confirm Card Issuance",
            subtitle: `Double-check card, vault, and billing details before issuing to ${approvingOrder.user_name || approvingOrder.user_email}.`,
            rows: [
                { label: "Customer", value: `${approvingOrder.user_name || "Customer"} (${approvingOrder.user_email})` },
                { label: "Card", value: `${ordBrand} ${ordBin6 ? ordBin6 + "••" : "••••"} •••• ${ordLast4} (Exp ${String(ordExpMonth).padStart(2, "0")}/${String(ordExpYear).slice(-2)})` },
                { label: "Model & Top-Up", value: `${modelLabel(ordModel)} · ${ordReloadable ? `Reloadable (${Number(ordTopupFeePct || 0)}% fee)` : "One-Time (Non-reloadable)"}` },
                { label: "Cardholder Name", value: ordHolder || approvingOrder.user_name || "—" },
                { label: "Billing ZIP", value: ordBillingZip.trim() || "—", highlight: Boolean(ordBillingZip.trim()) },
                { label: "Billing Address", value: billingSummary || "—" },
                { label: "Vault Token", value: ordBtTokenId ? `Basis Theory (${ordBtTokenId.slice(0, 10)}…)` : "None" },
                { label: "Starting Balance", value: `$${startBal.toFixed(2)} USD`, highlight: true },
                { label: "Monthly Limit", value: `$${Number(ordLimit || 5000).toLocaleString()} USD` },
            ],
            warning: startBal >= 500 ? `Heads up: starting balance is $${startBal.toFixed(2)} ($500 or more). Please verify carefully.` : undefined,
            confirmLabel: "Confirm & Issue Card",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/orders/approve", {
                    method: "POST",
                    body: JSON.stringify({
                        order_id: approvingOrder.id,
                        brand: ordBrand,
                        card_model: ordModel,
                        is_reloadable: ordReloadable,
                        topup_fee_pct: Number(ordTopupFeePct || 0),
                        bin_first6: ordBin6 || undefined,
                        last4: ordLast4,
                        cardholder_name: ordHolder || undefined,
                        billing_address: ordBillingAddress.trim() || undefined,
                        billing_city: ordBillingCity.trim() || undefined,
                        billing_state: ordBillingState.trim() || undefined,
                        billing_zip: ordBillingZip.trim() || undefined,
                        billing_country: ordBillingCountry.trim() || undefined,
                        issuer_notes: ordIssuerNotes.trim() || undefined,
                        secure_reveal_url: ordRevealUrl || undefined,
                        bt_token_id: ordBtTokenId || undefined,
                        exp_month: Number(ordExpMonth),
                        exp_year: Number(ordExpYear),
                        label: ordLabel || approvingOrder.plan,
                        initial_balance_usd: startBal,
                        spending_limit_usd: Number(ordLimit || 5000),
                        note: ordNote,
                    }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to approve order.")
                setMsg(`Card ${ordBrand} •••• ${ordLast4} issued to ${approvingOrder.user_email}. Email notification sent.`)
                setApprovingOrder(null)
                setOrdBtTokenId("")
                await loadOverview()
            },
        })
    }

    const handleRejectOrder = (o: OpsOrder) => {
        setConfirmDialog({
            title: "Reject This Order?",
            subtitle: `Order ${o.id} for ${o.user_email} ($${Number(o.amount_usd).toFixed(2)}) will be marked cancelled.`,
            rows: [
                { label: "Customer", value: `${o.user_name || "Customer"} (${o.user_email})` },
                { label: "Plan", value: o.plan },
                { label: "Amount", value: `$${Number(o.amount_usd).toFixed(2)}` },
            ],
            confirmLabel: "Reject Order",
            danger: true,
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/orders/reject", {
                    method: "POST",
                    body: JSON.stringify({ order_id: o.id, note: "Rejected by staff" }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to reject order.")
                setMsg(`Order ${o.id} rejected.`)
                await loadOverview()
            },
        })
    }

    const requestApproveTopupConfirm = (e: FormEvent) => {
        e.preventDefault()
        if (!approvingTopup) return
        const amt = Number(topVerifiedUsd)
        const matchingCard = data?.cards.find((c) => c.id === approvingTopup.card_id)
        const curBal = Number(matchingCard?.balance_usd ?? 0)
        const newBal = Number((curBal + amt).toFixed(2))
        const expectedDue = Number(approvingTopup.total_due_usd ?? approvingTopup.requested_amount_usd)
        const diff = Math.abs(amt - Number(approvingTopup.requested_amount_usd)) > 0.009
        const big = amt >= 500
        setConfirmDialog({
            title: "Confirm Balance Credit",
            subtitle: "Verify the on-chain crypto transfer matches Expected Crypto Paid before crediting the card.",
            rows: [
                { label: "Customer", value: `${approvingTopup.user_name || "Customer"} (${approvingTopup.user_email})` },
                { label: "Card", value: `${approvingTopup.card_brand} •••• ${approvingTopup.card_last4}` },
                { label: "Expected Crypto Paid", value: `$${expectedDue.toFixed(2)} (${approvingTopup.network})` },
                { label: "Requested Card Load", value: `$${Number(approvingTopup.requested_amount_usd).toFixed(2)}` },
                { label: "Amount to Credit Card", value: `+$${amt.toFixed(2)}`, highlight: true },
                { label: "New Card Balance", value: `$${curBal.toFixed(2)} → $${newBal.toFixed(2)}`, highlight: true },
            ],
            warning: diff
                ? `Credit amount ($${amt.toFixed(2)}) differs from requested card load ($${Number(approvingTopup.requested_amount_usd).toFixed(2)}).`
                : big
                  ? `Large top-up ($${amt.toFixed(2)}). Please double-check the payment transaction.`
                  : undefined,
            confirmLabel: "Confirm & Credit Balance",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/topups/approve", {
                    method: "POST",
                    body: JSON.stringify({
                        topup_id: approvingTopup.id,
                        verified_amount_usd: amt,
                        note: topNote,
                    }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to approve top-up.")
                setMsg(`Credited $${amt.toFixed(2)} to ${approvingTopup.card_brand} •••• ${approvingTopup.card_last4}.`)
                setApprovingTopup(null)
                await loadOverview()
            },
        })
    }

    const handleRejectTopup = (t: OpsTopup) => {
        setConfirmDialog({
            title: "Reject This Top-Up?",
            subtitle: `No funds will be added to ${t.card_brand} •••• ${t.card_last4}.`,
            rows: [
                { label: "Customer", value: `${t.user_name || "Customer"} (${t.user_email})` },
                { label: "Requested Load", value: `$${Number(t.requested_amount_usd).toFixed(2)}` },
            ],
            confirmLabel: "Reject Top-Up",
            danger: true,
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/topups/reject", {
                    method: "POST",
                    body: JSON.stringify({ topup_id: t.id, note: "Rejected by staff" }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to reject top-up.")
                setMsg(`Top-up ${t.id} rejected.`)
                await loadOverview()
            },
        })
    }

    const requestManualCreateCardConfirm = (e: FormEvent) => {
        e.preventDefault()
        if (!addingCardUser) return
        const bal = Number(mcBalance || 0)
        const billingSummary = [mcBillingAddress, mcBillingCity, mcBillingState, mcBillingZip, mcBillingCountry]
            .map((s) => s.trim())
            .filter(Boolean)
            .join(", ")

        setConfirmDialog({
            title: "Attach New Card to Customer",
            rows: [
                { label: "Customer", value: `${addingCardUser.name} (${addingCardUser.email})` },
                { label: "Card", value: `${mcBrand} ${mcBin6 ? mcBin6 + "••" : "••••"} •••• ${mcLast4} (Exp ${String(mcExpMonth).padStart(2, "0")}/${String(mcExpYear).slice(-2)})` },
                { label: "Model & Top-Up", value: `${modelLabel(mcModel)} · ${mcReloadable ? `Reloadable (${Number(mcTopupFeePct || 0)}% fee)` : "One-Time (Non-reloadable)"}` },
                { label: "Cardholder Name", value: mcHolder || addingCardUser.name || "—" },
                { label: "Billing ZIP", value: mcBillingZip.trim() || "—", highlight: Boolean(mcBillingZip.trim()) },
                { label: "Billing Address", value: billingSummary || "—" },
                { label: "Vault Token", value: mcBtTokenId ? `Basis Theory (${mcBtTokenId.slice(0, 10)}…)` : "None" },
                { label: "Starting Balance", value: `$${bal.toFixed(2)}`, highlight: true },
                { label: "Spending Limit", value: `$${Number(mcLimit || 5000).toLocaleString()}` },
            ],
            warning: bal >= 500 ? `Starting balance is $${bal.toFixed(2)} ($500 or more). Please double-check.` : undefined,
            confirmLabel: "Confirm & Attach Card",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/cards/manual-create", {
                    method: "POST",
                    body: JSON.stringify({
                        user_id: addingCardUser.id,
                        plan_id: mcPlanId || undefined,
                        brand: mcBrand,
                        card_model: mcModel,
                        is_reloadable: mcReloadable,
                        topup_fee_pct: Number(mcTopupFeePct || 0),
                        bin_first6: mcBin6 || undefined,
                        last4: mcLast4,
                        cardholder_name: mcHolder || undefined,
                        billing_address: mcBillingAddress.trim() || undefined,
                        billing_city: mcBillingCity.trim() || undefined,
                        billing_state: mcBillingState.trim() || undefined,
                        billing_zip: mcBillingZip.trim() || undefined,
                        billing_country: mcBillingCountry.trim() || undefined,
                        issuer_notes: mcIssuerNotes.trim() || undefined,
                        secure_reveal_url: mcRevealUrl || undefined,
                        bt_token_id: mcBtTokenId || undefined,
                        exp_month: Number(mcExpMonth),
                        exp_year: Number(mcExpYear),
                        label: mcLabel,
                        balance_usd: bal,
                        spending_limit_usd: Number(mcLimit || 5000),
                    }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to add card.")
                setMsg(`Attached ${mcBrand} •••• ${mcLast4} to ${addingCardUser.email}.`)
                setAddingCardUser(null)
                setMcBtTokenId("")
                await loadOverview()
            },
        })
    }

    const requestAdjustBalanceConfirm = (e: FormEvent) => {
        e.preventDefault()
        if (!adjustingCard) return
        const cur = Number(adjustingCard.balance_usd ?? 0)
        const rawAmt = adjAmount.trim() === "" ? null : Number(adjAmount)
        const nextBal = rawAmt === null ? cur : adjMode === "delta" ? Number((cur + rawAmt).toFixed(2)) : Number(rawAmt.toFixed(2))
        if (nextBal < 0) {
            setErr("Card balance cannot become negative.")
            return
        }
        const delta = Number((nextBal - cur).toFixed(2))
        const billingSummary = [adjBillingAddress, adjBillingCity, adjBillingState, adjBillingZip, adjBillingCountry]
            .map((s) => s.trim())
            .filter(Boolean)
            .join(", ")

        setConfirmDialog({
            title: "Confirm Card Update",
            rows: [
                { label: "Customer", value: `${adjustingCard.user_name || "Customer"} (${adjustingCard.user_email})` },
                { label: "Card", value: `${adjustingCard.brand} •••• ${adjustingCard.last4} (${adjLabel})` },
                { label: "Balance Change", value: `$${cur.toFixed(2)} → $${nextBal.toFixed(2)} (${delta >= 0 ? "+" : ""}$${delta.toFixed(2)})`, highlight: delta !== 0 },
                { label: "Status & Model", value: `${adjStatus.toUpperCase()} · ${modelLabel(adjModel)} (${adjReloadable ? "Reloadable" : "One-Time"})` },
                { label: "Billing ZIP", value: adjBillingZip.trim() || "—" },
                { label: "Billing Address", value: billingSummary || "—" },
                { label: "Reason Note", value: adjReason || "—" },
            ],
            warning: Math.abs(delta) >= 500 ? `Large balance change (${delta >= 0 ? "+" : ""}$${delta.toFixed(2)}). Please double-check.` : undefined,
            confirmLabel: "Save Card Changes",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest<{ card?: { balance_usd: number; status: string } }>("/api/operator/cards/adjust-balance", {
                    method: "POST",
                    body: JSON.stringify({
                        card_id: adjustingCard.id,
                        mode: adjMode,
                        balance_usd: rawAmt === null ? undefined : rawAmt,
                        status: adjStatus,
                        reason: adjReason,
                        label: adjLabel,
                        card_model: adjModel,
                        is_reloadable: adjReloadable,
                        topup_fee_pct: Number(adjTopupFeePct || 0),
                        spending_limit_usd: Number(adjLimit || 5000),
                        bin_first6: adjBin6,
                        cardholder_name: adjHolder,
                        billing_address: adjBillingAddress,
                        billing_city: adjBillingCity,
                        billing_state: adjBillingState,
                        billing_zip: adjBillingZip,
                        billing_country: adjBillingCountry,
                        issuer_notes: adjIssuerNotes,
                        secure_reveal_url: adjRevealUrl,
                        bt_token_id: adjBtTokenId,
                    }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to update card.")
                setMsg(`Updated ${adjustingCard.brand} •••• ${adjustingCard.last4} — balance $${Number(res.data.card?.balance_usd ?? 0).toFixed(2)} (${res.data.card?.status || adjStatus}).`)
                setAdjustingCard(null)
                await loadOverview()
            },
        })
    }

    const requestSingleTxConfirm = (e: FormEvent) => {
        e.preventDefault()
        if (!selectedCustomer) return setErr("Please click a customer first.")
        const amt = Number(sAmount)
        if (!Number.isFinite(amt) || amt <= 0) return setErr("Please enter a valid positive dollar amount.")
        const curBal = selectedCard ? Number(selectedCard.balance_usd ?? 0) : null
        const newBal = selectedCard && txAdjustBal && sStatus === "completed" ? Number((curBal! + singleTxDelta).toFixed(2)) : curBal
        if (newBal !== null && newBal < 0) {
            return setErr(`Insufficient card balance ($${curBal?.toFixed(2)}) for a $${amt.toFixed(2)} deduction.`)
        }

        setConfirmDialog({
            title: "Confirm Transaction Entry",
            rows: [
                { label: "Customer", value: `${selectedCustomer.name} (${selectedCustomer.email})` },
                { label: "Card", value: selectedCard ? `${selectedCard.brand} •••• ${selectedCard.last4}` : "No specific card" },
                { label: "Merchant / Description", value: sDesc },
                { label: "Type & Amount", value: `${sType.replace(/_/g, " ")} · ${sType === "deposit" || sType === "refund" ? "+" : "-"}$${amt.toFixed(2)}`, highlight: true },
                ...(selectedCard && curBal !== null && newBal !== null && txAdjustBal && sStatus === "completed"
                    ? [{ label: "Card Balance Update", value: `$${curBal.toFixed(2)} → $${newBal.toFixed(2)}`, highlight: true }]
                    : []),
            ],
            warning: amt >= 500 ? `Large transaction ($${amt.toFixed(2)}). Please confirm the amount is accurate.` : undefined,
            confirmLabel: "Confirm & Save",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest<{ updatedBalanceUsd?: number | null }>("/api/operator/transactions/add", {
                    method: "POST",
                    body: JSON.stringify({
                        user_id: selectedCustomer.id,
                        card_id: selectedCard?.id || undefined,
                        adjust_card_balance: txAdjustBal && Boolean(selectedCard),
                        description: sDesc,
                        type: sType,
                        amount_usd: amt,
                        status: sStatus,
                        date: sDate || undefined,
                    }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to save transaction.")
                const suffix = res.data.updatedBalanceUsd != null ? ` New card balance: $${Number(res.data.updatedBalanceUsd).toFixed(2)}.` : ""
                setMsg(`Saved "${sDesc}" ($${amt.toFixed(2)}).${suffix}`)
                setSDesc("")
                setSAmount("")
                await loadOverview()
            },
        })
    }

    const requestBulkImportConfirm = () => {
        if (!selectedCustomer) return setErr("Please click a customer first.")
        if (parsedPreview.length === 0) return setErr("No valid transaction lines found.")
        const curBal = selectedCard ? Number(selectedCard.balance_usd ?? 0) : null
        const newBal = selectedCard && txAdjustBal ? Number((curBal! + previewNetDelta).toFixed(2)) : curBal
        if (newBal !== null && newBal < 0) {
            return setErr(`Net deduction exceeds current card balance ($${curBal?.toFixed(2)}).`)
        }

        setConfirmDialog({
            title: `Import ${parsedPreview.length} Transactions?`,
            rows: [
                { label: "Customer", value: `${selectedCustomer.name} (${selectedCustomer.email})` },
                { label: "Card", value: selectedCard ? `${selectedCard.brand} •••• ${selectedCard.last4}` : "No specific card" },
                { label: "Rows to Import", value: String(parsedPreview.length) },
                ...(selectedCard && curBal !== null && newBal !== null && txAdjustBal
                    ? [{ label: "Net Balance Change", value: `$${curBal.toFixed(2)} → $${newBal.toFixed(2)} (${previewNetDelta >= 0 ? "+" : ""}$${previewNetDelta.toFixed(2)})`, highlight: true }]
                    : []),
            ],
            warning: Math.abs(previewNetDelta) >= 500 ? `Total net change is $${Math.abs(previewNetDelta).toFixed(2)}. Please double-check the preview table.` : undefined,
            confirmLabel: `Import ${parsedPreview.length} Rows`,
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest<{ insertedCount?: number; updatedBalanceUsd?: number | null }>(
                    "/api/operator/transactions/add",
                    {
                        method: "POST",
                        body: JSON.stringify({
                            user_id: selectedCustomer.id,
                            card_id: selectedCard?.id || undefined,
                            adjust_card_balance: txAdjustBal && Boolean(selectedCard),
                            transactions: parsedPreview.map((r) => ({
                                description: r.description,
                                type: r.type,
                                amount_usd: r.amountUsd,
                                status: r.status,
                                date: r.date || undefined,
                            })),
                        }),
                    }
                )
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to import transactions.")
                const suffix = res.data.updatedBalanceUsd != null ? ` New card balance: $${Number(res.data.updatedBalanceUsd).toFixed(2)}.` : ""
                setMsg(`Imported ${res.data.insertedCount ?? parsedPreview.length} transactions.${suffix}`)
                setBulkText("")
                setShowBulkPaste(false)
                await loadOverview()
            },
        })
    }

    const requestUndoTxConfirm = (tx: OpsTransaction) => {
        const willRevert = Boolean(tx.card_id && tx.status === "completed")
        setConfirmDialog({
            title: "Undo / Remove This Transaction?",
            subtitle: willRevert
                ? "The transaction will be removed and its exact amount will be reversed on the customer's card balance."
                : "This transaction record will be permanently removed from the customer's profile.",
            rows: [
                { label: "Customer", value: `${tx.user_name || "Customer"} (${tx.user_email})` },
                { label: "Description", value: tx.description },
                { label: "Amount", value: `$${Number(tx.amount_usd).toFixed(2)} (${tx.type.replace(/_/g, " ")})`, highlight: true },
                { label: "Revert Card Balance", value: willRevert ? "Yes (automatic)" : "No card balance change" },
            ],
            confirmLabel: "Undo & Remove",
            danger: true,
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest<{ updatedBalanceUsd?: number | null }>("/api/operator/transactions/delete", {
                    method: "POST",
                    body: JSON.stringify({ transaction_id: tx.id, revert_balance: true }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to undo transaction.")
                const suffix = res.data.updatedBalanceUsd != null ? ` Card balance restored to $${Number(res.data.updatedBalanceUsd).toFixed(2)}.` : ""
                setMsg(`Removed "${tx.description}".${suffix}`)
                await loadOverview()
            },
        })
    }

    const handleKycReview = (k: OpsKyc, decision: "approved" | "rejected", tier: 1 | 2 = 1) => {
        setConfirmDialog({
            title: decision === "approved" ? `Approve KYC Tier ${tier}?` : "Reject KYC Request?",
            rows: [
                { label: "Applicant", value: `${k.full_name} (${k.user_email})` },
                { label: "Country / Doc", value: `${k.country} · ${k.doc_type}` },
                ...(decision === "approved"
                    ? [{ label: "Granted Limits", value: tier === 2 ? "Tier 2 ($100k/order · $500k/30d)" : "Tier 1 ($5k/order · $25k/30d)", highlight: true }]
                    : []),
            ],
            confirmLabel: decision === "approved" ? `Approve Tier ${tier}` : "Reject Request",
            danger: decision === "rejected",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/kyc/review", {
                    method: "POST",
                    body: JSON.stringify({ kyc_id: k.id, decision, tier, note: "" }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to review KYC.")
                setMsg(decision === "approved" ? `KYC approved at Tier ${tier}.` : "KYC request rejected.")
                await loadOverview()
            },
        })
    }

    const handleTicketStatus = async (ticketId: string, status: string) => {
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/tickets/update", {
            method: "POST",
            body: JSON.stringify({ ticket_id: ticketId, status }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to update ticket.")
        setMsg(`Ticket marked ${status.replace("_", " ")}.`)
        await loadOverview()
    }

    const handleTicketReply = async (ticket: OpsTicket) => {
        const replyText = (ticketReplyDrafts[ticket.id] || "").trim()
        if (!replyText) return
        setBusy(true)
        setErr("")
        setMsg("")
        const nextStatus = ticket.status === "open" ? "in_progress" : ticket.status
        const res = await apiRequest("/api/operator/tickets/update", {
            method: "POST",
            body: JSON.stringify({
                ticket_id: ticket.id,
                status: nextStatus,
                reply_message: replyText,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to send ticket reply.")
        setTicketReplyDrafts((prev) => ({ ...prev, [ticket.id]: "" }))
        setMsg(`Reply sent to ${ticket.user_email || "customer"}.`)
        await loadOverview()
    }

    const handleUpdateCustomerTier = async (u: OpsUser, nextTier: number) => {
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/staff/role", {
            method: "POST",
            body: JSON.stringify({ user_id: u.id, kyc_tier: nextTier }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to update KYC tier.")
        setMsg(`Updated ${u.email} to KYC Tier ${nextTier}.`)
        await loadOverview()
    }

    const handleToggleUserSuspend = (u: OpsUser) => {
        const nextStatus = u.status === "suspended" ? "active" : "suspended"
        setConfirmDialog({
            title: nextStatus === "suspended" ? "Suspend Customer Account?" : "Re-Activate Customer Account?",
            subtitle:
                nextStatus === "suspended"
                    ? "All active sessions for this user will be signed out immediately."
                    : "The customer will be able to sign in and place orders again.",
            rows: [
                { label: "Customer", value: `${u.name} (${u.email})` },
                { label: "New Status", value: nextStatus.toUpperCase(), highlight: true },
            ],
            confirmLabel: nextStatus === "suspended" ? "Suspend Account" : "Activate Account",
            danger: nextStatus === "suspended",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/staff/role", {
                    method: "POST",
                    body: JSON.stringify({ user_id: u.id, status: nextStatus }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Unable to update account status.")
                setMsg(`Account ${u.email} is now ${nextStatus}.`)
                await loadOverview()
            },
        })
    }

    const handleGrantStaff = async (e: FormEvent) => {
        e.preventDefault()
        const email = staffEmail.trim().toLowerCase()
        if (!email) return
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/staff/role", {
            method: "POST",
            body: JSON.stringify({ email, role: "admin" }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Could not grant staff access.")
        setMsg(`Staff access granted to ${email}.`)
        setStaffEmail("")
        await loadOverview()
    }

    const handleRevokeStaff = (u: OpsUser) => {
        setConfirmDialog({
            title: "Revoke Staff Access?",
            subtitle: `${u.email} will no longer be able to open the /ops Staff Portal.`,
            rows: [
                { label: "Staff Member", value: u.name },
                { label: "Email", value: u.email },
            ],
            confirmLabel: "Revoke Access",
            danger: true,
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/staff/role", {
                    method: "POST",
                    body: JSON.stringify({ user_id: u.id, role: "user" }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Could not revoke staff access.")
                setMsg(`Staff access removed from ${u.email}.`)
                await loadOverview()
            },
        })
    }

    // === LOADING ===
    if (checking) {
        return (
            <div style={{ maxWidth: 1120, margin: "0 auto", padding: "72px 24px", textAlign: "center", fontFamily: C.font, color: C.muted }}>
                Loading Vcartone Staff Portal…
            </div>
        )
    }

    // === DEDICATED STAFF LOGIN SCREEN RIGHT ON /ops ===
    if (authState === "unauthenticated") {
        return (
            <div style={{ maxWidth: 440, margin: "56px auto 80px", padding: "0 20px", fontFamily: C.font }}>
                <div style={{ ...card, padding: "36px 28px", borderTop: `3px solid ${C.primary}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
                        <img src="/vcartone-logo.jpg" alt="Vcartone" width={36} height={36} style={{ borderRadius: 10, objectFit: "cover" }} />
                        <div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: C.ink }}>Vcartone Staff Portal</div>
                            <div style={{ fontSize: 12, color: C.muted }}>Authorized operator console</div>
                        </div>
                    </div>

                    <h1 style={{ margin: "0 0 6px", fontSize: 22, fontWeight: 700, color: C.ink }}>Sign in to manage orders</h1>
                    <p style={{ margin: "0 0 20px", fontSize: 13.5, color: C.muted, lineHeight: 1.5 }}>
                        Use your operator email and password to review crypto payments, issue cards with billing details, and update balances.
                    </p>

                    {loginErr && (
                        <div style={{ marginBottom: 14, padding: "10px 12px", borderRadius: 10, background: C.dangerBg, border: `1px solid ${C.dangerBorder}`, color: C.dangerText, fontSize: 13 }}>
                            {loginErr}
                        </div>
                    )}

                    <form onSubmit={(e) => void handleStaffLogin(e)} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        <div>
                            <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5, color: C.text }}>Staff Email</label>
                            <input
                                type="email"
                                required
                                autoComplete="email"
                                value={loginEmail}
                                onChange={(e) => setLoginEmail(e.target.value)}
                                placeholder="you@vcartone.com"
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5, color: C.text }}>Password</label>
                            <input
                                type="password"
                                required
                                autoComplete="current-password"
                                value={loginPassword}
                                onChange={(e) => setLoginPassword(e.target.value)}
                                placeholder="••••••••"
                                style={inputStyle}
                            />
                        </div>
                        <button type="submit" disabled={loginBusy} style={{ ...primaryBtn, width: "100%", padding: "12px 16px", fontSize: 14.5 }}>
                            {loginBusy ? "Signing in…" : "Sign in to Staff Portal"}
                        </button>
                    </form>

                    <div style={{ marginTop: 18, textAlign: "center", fontSize: 12.5, color: C.muted }}>
                        Customer? <Link to="/login" style={{ color: C.primary, fontWeight: 600, textDecoration: "none" }}>Go to customer sign in</Link>
                    </div>
                </div>
            </div>
        )
    }

    // === FRIENDLY NON-STAFF ACCESS CARD ===
    if (authState === "forbidden") {
        return (
            <div style={{ maxWidth: 480, margin: "64px auto", padding: "0 20px", fontFamily: C.font }}>
                <div style={{ ...card, textAlign: "center", padding: "40px 28px" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.warnText, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>
                        Staff Access Required
                    </div>
                    <h1 style={{ margin: "0 0 10px", fontSize: 22, color: C.ink }}>This account doesn&rsquo;t have staff access</h1>
                    <p style={{ margin: "0 0 22px", fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
                        You are signed in as <strong>{currentEmail}</strong>. Switch to your admin account or return to your customer dashboard.
                    </p>
                    <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                        <Link to="/account" style={ghostBtn}>Go to My Account</Link>
                        <button type="button" onClick={() => void handleSwitchAccount()} style={primaryBtn}>
                            Sign Out &amp; Switch Account
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    if (!data) {
        return (
            <div style={{ maxWidth: 720, margin: "64px auto", padding: "0 20px", fontFamily: C.font, color: C.dangerText }}>
                {err || "Unable to load staff portal."}
            </div>
        )
    }

    const tabs: Array<{ key: OpsTab; label: string; count?: number }> = [
        { key: "orders", label: "Card Orders", count: data.stats.pendingOrders },
        { key: "topups", label: "Top-Up Requests", count: data.stats.pendingTopups },
        { key: "transactions", label: "Transactions", count: (data.transactions || []).length },
        { key: "users", label: "Users & Cards", count: data.stats.totalCards },
        { key: "kyc", label: "KYC Reviews", count: data.stats.pendingKyc },
        { key: "tickets", label: "Support & Inbox", count: data.stats.openTickets },
        { key: "audit", label: "Audit Log", count: (data.auditLogs || []).length },
        { key: "staff", label: "Staff Access", count: data.users.filter((u) => u.role === "admin").length },
    ]

    const staffMembers = data.users.filter((u) => u.role === "admin")

    return (
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 16px max(56px, env(safe-area-inset-bottom))", fontFamily: C.font, color: C.ink }}>
            {/* Top Bar */}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 18 }}>
                <div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                        Vcartone Operator Console
                    </div>
                    <h1 style={{ margin: "4px 0 4px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.025em" }}>
                        Orders, Cards, Billing &amp; Balances
                    </h1>
                    <p style={{ margin: 0, fontSize: 13.5, color: C.muted }}>
                        Signed in as <strong>{currentEmail}</strong> · Real-time card vault, US billing ZIP, and balance controls.
                    </p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault()
                            void loadOverview(serverQuery)
                        }}
                        style={{ display: "flex", gap: 6 }}
                    >
                        <input
                            value={serverQuery}
                            onChange={(e) => setServerQuery(e.target.value)}
                            placeholder="Search email, order ID, TX…"
                            style={{ ...inputStyle, width: 210, padding: "8px 11px", fontSize: 12.5 }}
                        />
                        <button type="submit" style={ghostBtn}>Search</button>
                        {serverQuery && (
                            <button
                                type="button"
                                style={ghostBtn}
                                onClick={() => {
                                    setServerQuery("")
                                    void loadOverview("")
                                }}
                            >
                                Clear
                            </button>
                        )}
                    </form>
                    <button type="button" onClick={() => void loadOverview()} style={ghostBtn}>Refresh</button>
                    <button type="button" onClick={() => navigate("/account")} style={ghostBtn}>My Account</button>
                    <button type="button" onClick={() => void handleSwitchAccount()} style={ghostBtn}>Sign Out</button>
                </div>
            </div>

            {copiedNote && (
                <div style={{ marginBottom: 12, padding: "9px 13px", borderRadius: 10, background: C.primarySoft, border: "1px solid #BFDBFE", color: C.primary, fontSize: 12.5, fontWeight: 600 }}>
                    ✓ Copied {copiedNote} to clipboard.
                </div>
            )}

            {/* KPI Strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 20 }}>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending Orders</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingOrders}</div>
                </div>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending Top-Ups</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingTopups}</div>
                </div>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Total Customers</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.totalUsers}</div>
                </div>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Issued Cards</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.totalCards}</div>
                </div>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Total Card Balances</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>
                        ${data.stats.totalCardBalanceUsd.toFixed(2)}
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="vc-ops-tabs" style={{ marginBottom: 18 }}>
                {tabs.map((t) => {
                    const active = tab === t.key
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => setTab(t.key)}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 7,
                                padding: "9px 14px",
                                borderRadius: 10,
                                border: `1px solid ${active ? "#BFDBFE" : C.border}`,
                                background: active ? C.primarySoft : C.surface,
                                color: active ? C.primary : C.text,
                                fontSize: 13,
                                fontWeight: 600,
                                cursor: "pointer",
                                fontFamily: C.font,
                                whiteSpace: "nowrap",
                            }}
                        >
                            <span>{t.label}</span>
                            {typeof t.count === "number" && (
                                <span style={{ padding: "1px 7px", borderRadius: 999, background: active ? C.primary : C.borderSoft, color: active ? "#FFFFFF" : C.muted, fontSize: 11, fontWeight: 700 }}>
                                    {t.count}
                                </span>
                            )}
                        </button>
                    )
                })}
            </div>

            {err && <div style={{ marginBottom: 16, padding: "12px 15px", borderRadius: 10, background: C.dangerBg, border: `1px solid ${C.dangerBorder}`, color: C.dangerText, fontSize: 13.5 }}>{err}</div>}
            {msg && <div style={{ marginBottom: 16, padding: "12px 15px", borderRadius: 10, background: C.successBg, border: `1px solid ${C.successBorder}`, color: C.successText, fontSize: 13.5 }}>{msg}</div>}

            {/* CARD ORDERS */}
            {tab === "orders" && (
                <div style={card}>
                    {data.orders.length === 0 ? (
                        <div style={{ padding: 36, textAlign: "center", color: C.muted, fontSize: 14 }}>No card orders right now.</div>
                    ) : (
                        <div className="vc-table-wrap">
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Customer</th>
                                        <th style={{ padding: "10px 8px" }}>Card Plan &amp; Shipping</th>
                                        <th style={{ padding: "10px 8px" }}>Payment Proof</th>
                                        <th style={{ padding: "10px 8px" }}>Breakdown</th>
                                        <th style={{ padding: "10px 8px" }}>Status</th>
                                        <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.orders.map((o) => {
                                        const link = safeHttpsHref(o.tx_link)
                                        const hasShipping = Boolean(o.shipping_address)
                                        const shippingLine = [o.shipping_name, o.shipping_address, o.shipping_city, o.shipping_postal_code, o.shipping_country, o.shipping_phone]
                                            .filter(Boolean)
                                            .join(", ")
                                        return (
                                            <tr key={o.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 700 }}>{o.user_name || "Customer"}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{o.user_email}</div>
                                                    <div style={{ color: C.muted, fontSize: 11, fontFamily: "ui-monospace, monospace", marginTop: 2 }}>{o.id}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px", maxWidth: 260 }}>
                                                    <div style={{ fontWeight: 600 }}>{o.plan}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{o.network}</div>
                                                    {hasShipping && (
                                                        <div style={{ marginTop: 5, padding: "5px 8px", borderRadius: 8, background: C.surfaceMuted, border: `1px solid ${C.border}`, fontSize: 11.5, color: C.text }}>
                                                            <strong>Ship to:</strong> {shippingLine}
                                                        </div>
                                                    )}
                                                </td>
                                                <td style={{ padding: "12px 8px", maxWidth: 220, wordBreak: "break-all" }}>
                                                    {link && (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, fontWeight: 600, textDecoration: "underline", display: "inline-block", marginBottom: 4 }}>
                                                            Check Payment Link ↗
                                                        </a>
                                                    )}
                                                    {o.tx_hash && <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11.5, color: C.text }}>{o.tx_hash}</div>}
                                                    {!link && !o.tx_hash && <span style={{ color: C.muted }}>Awaiting TX</span>}
                                                </td>
                                                <td style={{ padding: "12px 8px", fontVariantNumeric: "tabular-nums" }}>
                                                    <div style={{ fontWeight: 700 }}>${Number(o.amount_usd).toFixed(2)} total</div>
                                                    {o.initial_load_usd != null && Number(o.initial_load_usd) > 0 && (
                                                        <div style={{ fontSize: 11.5, color: C.primary, fontWeight: 600 }}>
                                                            Card Load: ${Number(o.initial_load_usd).toFixed(2)}
                                                        </div>
                                                    )}
                                                    {o.issuance_fee_usd != null && (
                                                        <div style={{ fontSize: 11, color: C.muted }}>
                                                            Plan: ${Number(o.issuance_fee_usd).toFixed(2)}
                                                            {o.topup_fee_usd ? ` + $${Number(o.topup_fee_usd).toFixed(2)} fee` : ""}
                                                        </div>
                                                    )}
                                                </td>
                                                <td style={{ padding: "12px 8px" }}>{statusPill(o.status)}</td>
                                                <td style={{ padding: "12px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                    {o.status !== "fulfilled" && o.status !== "cancelled" && (
                                                        <div style={{ display: "inline-flex", gap: 6 }}>
                                                            <button
                                                                type="button"
                                                                style={primaryBtn}
                                                                onClick={() => openIssueOrderModal(o)}
                                                            >
                                                                Issue Card
                                                            </button>
                                                            <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} onClick={() => handleRejectOrder(o)}>
                                                                Reject
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TOP-UP REQUESTS */}
            {tab === "topups" && (
                <div style={card}>
                    {data.topups.length === 0 ? (
                        <div style={{ padding: 36, textAlign: "center", color: C.muted, fontSize: 14 }}>No top-up requests yet.</div>
                    ) : (
                        <div className="vc-table-wrap">
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Customer</th>
                                        <th style={{ padding: "10px 8px" }}>Card</th>
                                        <th style={{ padding: "10px 8px" }}>Payment Proof</th>
                                        <th style={{ padding: "10px 8px" }}>Load &amp; Expected Paid</th>
                                        <th style={{ padding: "10px 8px" }}>Status</th>
                                        <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.topups.map((t) => {
                                        const link = safeHttpsHref(t.tx_link)
                                        const feeUsd = Number(t.fee_usd ?? 0)
                                        const totalDue = Number(t.total_due_usd ?? t.requested_amount_usd)
                                        return (
                                            <tr key={t.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 700 }}>{t.user_name || "Customer"}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{t.user_email}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{t.card_label || "Card"}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{t.card_brand} •••• {t.card_last4} · {t.network}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px", maxWidth: 230, wordBreak: "break-all" }}>
                                                    {link && (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, fontWeight: 600, textDecoration: "underline", display: "inline-block", marginBottom: 4 }}>
                                                            Check Payment Link ↗
                                                        </a>
                                                    )}
                                                    {t.tx_hash && <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11.5, color: C.text }}>{t.tx_hash}</div>}
                                                </td>
                                                <td style={{ padding: "12px 8px", fontVariantNumeric: "tabular-nums" }}>
                                                    <div style={{ fontWeight: 700 }}>Load: ${Number(t.requested_amount_usd).toFixed(2)}</div>
                                                    <div style={{ fontSize: 11.5, color: C.muted }}>
                                                        Expected Paid: <strong>${totalDue.toFixed(2)}</strong>
                                                        {feeUsd > 0 ? ` (incl. $${feeUsd.toFixed(2)} fee)` : ""}
                                                    </div>
                                                    {t.verified_amount_usd !== null && (
                                                        <div style={{ fontSize: 12, color: C.successText, fontWeight: 600 }}>Credited: ${Number(t.verified_amount_usd).toFixed(2)}</div>
                                                    )}
                                                </td>
                                                <td style={{ padding: "12px 8px" }}>{statusPill(t.status)}</td>
                                                <td style={{ padding: "12px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                    {t.status === "pending_review" && (
                                                        <div style={{ display: "inline-flex", gap: 6 }}>
                                                            <button
                                                                type="button"
                                                                style={primaryBtn}
                                                                onClick={() => {
                                                                    setApprovingTopup(t)
                                                                    setTopVerifiedUsd(String(t.requested_amount_usd))
                                                                    setTopNote("")
                                                                }}
                                                            >
                                                                Approve &amp; Credit
                                                            </button>
                                                            <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} onClick={() => handleRejectTopup(t)}>
                                                                Reject
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TRANSACTIONS: VISUAL PICKER + SIMPLE CLICK MODE + OPTIONAL BULK PASTE */}
            {tab === "transactions" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    {/* Step 1: Visual Searchable Customer Picker */}
                    <div style={card}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
                            <div>
                                <div style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, textTransform: "uppercase", letterSpacing: "0.06em" }}>Step 1</div>
                                <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 700 }}>Click a Customer</h2>
                            </div>
                            <input
                                value={custSearch}
                                onChange={(e) => setCustSearch(e.target.value)}
                                placeholder="Filter name or email…"
                                style={{ ...inputStyle, maxWidth: 260, padding: "8px 12px", fontSize: 13 }}
                            />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10, maxHeight: 220, overflowY: "auto" }}>
                            {filteredUsers.map((u) => {
                                const selected = u.id === txUserId
                                const count = (data.cards || []).filter((c) => c.user_id === u.id).length
                                return (
                                    <button
                                        key={u.id}
                                        type="button"
                                        onClick={() => {
                                            setTxUserId(u.id)
                                            const firstCard = (data.cards || []).find((c) => c.user_id === u.id)
                                            setTxCardId(firstCard ? firstCard.id : "")
                                        }}
                                        style={{
                                            textAlign: "left",
                                            padding: "11px 13px",
                                            borderRadius: 12,
                                            border: selected ? `2px solid ${C.primary}` : `1px solid ${C.border}`,
                                            background: selected ? C.primarySoft : C.surfaceMuted,
                                            cursor: "pointer",
                                            fontFamily: C.font,
                                        }}
                                    >
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                                            <span style={{ fontWeight: 700, fontSize: 13.5, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name}</span>
                                            {selected && <span style={{ color: C.primary, fontWeight: 800, fontSize: 13 }}>✓</span>}
                                        </div>
                                        <div style={{ fontSize: 12, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>{u.email}</div>
                                        <div style={{ fontSize: 11, color: C.text, marginTop: 5 }}>
                                            Tier {u.kyc_tier} · {count} {count === 1 ? "card" : "cards"}
                                        </div>
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {/* Step 2: Clickable Mini VirtualCardArt Grid */}
                    {selectedCustomer && (
                        <div style={card}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
                                <div>
                                    <div style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, textTransform: "uppercase", letterSpacing: "0.06em" }}>Step 2</div>
                                    <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 700 }}>Click a Card for {selectedCustomer.name}</h2>
                                </div>
                                <button
                                    type="button"
                                    style={ghostBtn}
                                    onClick={() => openManualAddCardModal(selectedCustomer)}
                                >
                                    + Add Card
                                </button>
                            </div>
                            {customerCards.length === 0 ? (
                                <div style={{ padding: 18, borderRadius: 12, background: C.surfaceMuted, color: C.muted, fontSize: 13.5 }}>
                                    This customer has no cards yet. You can still record a transaction or click <strong>+ Add Card</strong> above.
                                </div>
                            ) : (
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 14 }}>
                                    {customerCards.map((c) => {
                                        const selected = c.id === txCardId
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => setTxCardId(selected ? "" : c.id)}
                                                style={{
                                                    position: "relative",
                                                    padding: 8,
                                                    borderRadius: 16,
                                                    border: selected ? `2.5px solid ${C.primary}` : `1px solid ${C.border}`,
                                                    background: selected ? C.primarySoft : C.surface,
                                                    cursor: "pointer",
                                                    textAlign: "left",
                                                    fontFamily: C.font,
                                                }}
                                            >
                                                {selected && (
                                                    <span style={{ position: "absolute", top: 12, right: 12, zIndex: 5, width: 22, height: 22, borderRadius: 999, background: C.primary, color: "#FFFFFF", fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                        ✓
                                                    </span>
                                                )}
                                                <VirtualCardArt
                                                    brand={c.brand}
                                                    theme={c.brand === "Mastercard" ? "obsidian-pro" : "indigo-premium"}
                                                    label={c.label}
                                                    last4={c.last4}
                                                    expMonth={c.exp_month}
                                                    expYear={c.exp_year}
                                                    holderLabel={c.cardholder_name || selectedCustomer.name}
                                                    status={c.status.toUpperCase()}
                                                    tierBadge={modelLabel(c.card_model).toUpperCase()}
                                                    balanceLabel={`$${Number(c.balance_usd ?? 0).toFixed(2)}`}
                                                    compact
                                                />
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 4px 2px" }}>
                                                    <span style={{ fontSize: 13.5, fontWeight: 700, color: C.ink }}>${Number(c.balance_usd ?? 0).toFixed(2)}</span>
                                                    {statusPill(c.status)}
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Step 3: Record Transaction */}
                    <div style={card}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                            <div>
                                <div style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, textTransform: "uppercase", letterSpacing: "0.06em" }}>Step 3</div>
                                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
                                    {showBulkPaste ? "Bulk Paste Multiple Lines" : "Add a Transaction"}
                                </h2>
                            </div>
                            <div style={{ display: "flex", gap: 6 }}>
                                <button
                                    type="button"
                                    onClick={() => setShowBulkPaste(false)}
                                    style={!showBulkPaste ? primaryBtn : ghostBtn}
                                >
                                    Simple Entry
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowBulkPaste(true)}
                                    style={showBulkPaste ? primaryBtn : ghostBtn}
                                >
                                    Bulk Paste
                                </button>
                            </div>
                        </div>

                        {!showBulkPaste ? (
                            <form onSubmit={requestSingleTxConfirm} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8 }}>
                                    {(
                                        [
                                            { id: "card_spend", label: "Spend (−)", color: C.dangerText, bg: C.dangerBg, border: C.dangerBorder },
                                            { id: "deposit", label: "Top-Up (+)", color: C.successText, bg: C.successBg, border: C.successBorder },
                                            { id: "refund", label: "Refund (+)", color: C.successText, bg: C.successBg, border: C.successBorder },
                                            { id: "fee", label: "Fee (−)", color: C.dangerText, bg: C.dangerBg, border: C.dangerBorder },
                                        ] as const
                                    ).map((opt) => {
                                        const active = sType === opt.id
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setSType(opt.id)}
                                                style={{
                                                    padding: "11px 12px",
                                                    borderRadius: 10,
                                                    border: active ? `2px solid ${opt.color}` : `1px solid ${C.border}`,
                                                    background: active ? opt.bg : C.surfaceMuted,
                                                    color: active ? opt.color : C.text,
                                                    fontSize: 13.5,
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                    fontFamily: C.font,
                                                }}
                                            >
                                                {opt.label}
                                            </button>
                                        )
                                    })}
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                                    <div className="vc-ops-span2">
                                        <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Merchant / Description</label>
                                        <input required value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="e.g., Google Cloud, ChatGPT Plus, OpenAI" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Amount (USD)</label>
                                        <input required type="number" step="0.01" min="0.01" value={sAmount} onChange={(e) => setSAmount(e.target.value)} placeholder="0.00" style={{ ...inputStyle, fontWeight: 700, fontSize: 16 }} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Date</label>
                                        <input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Status</label>
                                        <select value={sStatus} onChange={(e) => setSStatus(e.target.value as TxStatus)} style={inputStyle}>
                                            <option value="completed">Completed</option>
                                            <option value="pending">Pending</option>
                                            <option value="failed">Failed</option>
                                            <option value="refunded">Refunded</option>
                                        </select>
                                    </div>
                                </div>

                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                                    <span style={{ fontSize: 12, color: C.muted, marginRight: 4 }}>Quick amounts:</span>
                                    {PRESET_AMOUNTS.map((p) => (
                                        <button key={p} type="button" onClick={() => setSAmount(String(p))} style={{ ...ghostBtn, padding: "5px 11px", fontSize: 12 }}>
                                            ${p}
                                        </button>
                                    ))}
                                </div>

                                {selectedCard && (
                                    <div style={{ padding: "12px 15px", borderRadius: 12, background: C.primarySoft, border: "1px solid #BFDBFE", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                                        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: C.ink, cursor: "pointer" }}>
                                            <input type="checkbox" checked={txAdjustBal} onChange={(e) => setTxAdjustBal(e.target.checked)} />
                                            Update card balance automatically
                                        </label>
                                        {txAdjustBal && (
                                            <div style={{ fontSize: 14, fontWeight: 700, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                                                Current: ${Number(selectedCard.balance_usd ?? 0).toFixed(2)}{" "}
                                                <span style={{ color: singleTxDelta >= 0 ? C.successText : C.dangerText }}>
                                                    {singleTxDelta >= 0 ? "+" : "−"} ${Math.abs(singleTxDelta).toFixed(2)}
                                                </span>{" "}
                                                → New: ${Number((Number(selectedCard.balance_usd ?? 0) + singleTxDelta).toFixed(2)).toFixed(2)}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                    <button type="submit" disabled={busy} style={{ ...primaryBtn, padding: "12px 22px", fontSize: 14 }}>
                                        Review &amp; Save Transaction
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <p style={{ margin: "0 0 10px", fontSize: 13, color: C.muted }}>
                                    Paste one line per transaction (supports <code>|</code>, tab, or comma with <code>$1,250.00</code> amounts). Example: <code>2026-12-22 | Google Cloud | -$1,250.00 | completed</code>
                                </p>
                                <textarea
                                    rows={5}
                                    value={bulkText}
                                    onChange={(e) => setBulkText(e.target.value)}
                                    placeholder={"2026-12-22 | GOOGLE*CLOUD | -12.50 | completed\n2026-12-22 | ChatGPT Plus | -20.00 | completed\n2026-12-22 | Top-up credit | +$1,250.00 | completed"}
                                    style={{ ...inputStyle, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12.5, resize: "vertical" }}
                                />
                                {parsedPreview.length > 0 && (
                                    <div style={{ marginTop: 14 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                                            <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                                                {parsedPreview.length} rows ready
                                                {selectedCard && txAdjustBal && (
                                                    <span style={{ marginLeft: 8, color: previewNetDelta >= 0 ? C.successText : C.dangerText }}>
                                                        (Net: {previewNetDelta >= 0 ? "+" : ""}${previewNetDelta.toFixed(2)})
                                                    </span>
                                                )}
                                            </div>
                                            <button type="button" disabled={busy} style={primaryBtn} onClick={requestBulkImportConfirm}>
                                                Review &amp; Import {parsedPreview.length} Rows
                                            </button>
                                        </div>
                                        <div className="vc-table-wrap">
                                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                                                <thead>
                                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted }}>
                                                        <th style={{ padding: "7px 8px" }}>Merchant</th>
                                                        <th style={{ padding: "7px 8px" }}>Type</th>
                                                        <th style={{ padding: "7px 8px" }}>Date</th>
                                                        <th style={{ padding: "7px 8px" }}>Status</th>
                                                        <th style={{ padding: "7px 8px", textAlign: "right" }}>Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {parsedPreview.map((r, i) => (
                                                        <tr key={`${r.description}-${i}`} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                            <td style={{ padding: "7px 8px", fontWeight: 600 }}>{r.description}</td>
                                                            <td style={{ padding: "7px 8px", color: C.muted }}>{r.type.replace(/_/g, " ")}</td>
                                                            <td style={{ padding: "7px 8px", color: C.muted }}>{r.date || "Today"}</td>
                                                            <td style={{ padding: "7px 8px" }}>{statusPill(r.status)}</td>
                                                            <td style={{ padding: "7px 8px", textAlign: "right", fontWeight: 700, color: r.type === "deposit" || r.type === "refund" ? C.successText : C.dangerText }}>
                                                                {r.type === "deposit" || r.type === "refund" ? "+" : "-"}${r.amountUsd.toFixed(2)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Recent Transactions with Safe Undo */}
                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 700 }}>Recent Transactions</h2>
                        {(data.transactions || []).length === 0 ? (
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No transactions recorded yet.</div>
                        ) : (
                            <div className="vc-table-wrap">
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                    <thead>
                                        <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                            <th style={{ padding: "8px" }}>Customer</th>
                                            <th style={{ padding: "8px" }}>Description</th>
                                            <th style={{ padding: "8px" }}>Card</th>
                                            <th style={{ padding: "8px" }}>Date</th>
                                            <th style={{ padding: "8px" }}>Status</th>
                                            <th style={{ padding: "8px", textAlign: "right" }}>Amount</th>
                                            <th style={{ padding: "8px", textAlign: "right" }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(data.transactions || []).slice(0, 80).map((tx) => {
                                            const positive = tx.type === "deposit" || tx.type === "refund"
                                            const negative = tx.type === "card_spend" || tx.type === "fee"
                                            const isSystemRow = tx.type === "card_order" || Boolean(tx.order_id) || Boolean(tx.topup_id)
                                            return (
                                                <tr key={tx.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                    <td style={{ padding: "10px 8px" }}>
                                                        <div style={{ fontWeight: 600 }}>{tx.user_name || "Customer"}</div>
                                                        <div style={{ fontSize: 11.5, color: C.muted }}>{tx.user_email}</div>
                                                    </td>
                                                    <td style={{ padding: "10px 8px" }}>
                                                        <div style={{ fontWeight: 600 }}>{tx.description}</div>
                                                        <div style={{ fontSize: 11.5, color: C.muted }}>{tx.type.replace(/_/g, " ")}</div>
                                                    </td>
                                                    <td style={{ padding: "10px 8px", color: C.text }}>
                                                        {tx.card_last4 ? `${tx.card_brand} •••• ${tx.card_last4}` : tx.network || tx.currency}
                                                    </td>
                                                    <td style={{ padding: "10px 8px", color: C.muted, whiteSpace: "nowrap" }}>{new Date(tx.created_at).toLocaleDateString()}</td>
                                                    <td style={{ padding: "10px 8px" }}>{statusPill(tx.status)}</td>
                                                    <td style={{ padding: "10px 8px", textAlign: "right", fontWeight: 700, color: positive ? C.successText : negative ? C.dangerText : C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                                                        {positive ? "+" : negative ? "-" : ""}${Number(tx.amount_usd).toFixed(2)}
                                                    </td>
                                                    <td style={{ padding: "10px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                        {isSystemRow ? (
                                                            <span style={{ fontSize: 11.5, color: C.muted, fontWeight: 600 }}>System</span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => requestUndoTxConfirm(tx)}
                                                                style={{ ...ghostBtn, padding: "5px 10px", fontSize: 12, color: C.dangerText, borderColor: C.dangerBorder }}
                                                            >
                                                                Undo
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* USERS & CARDS */}
            {tab === "users" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={card}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Issued Cards ({(data.cards || []).length})</h2>
                            {data.users.length > 0 && (
                                <button
                                    type="button"
                                    style={primaryBtn}
                                    onClick={() => openManualAddCardModal(data.users[0])}
                                >
                                    + Manual Add Card
                                </button>
                            )}
                        </div>
                        {(data.cards || []).length === 0 ? (
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No cards issued yet.</div>
                        ) : (
                            <div className="vc-table-wrap">
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                    <thead>
                                        <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                            <th style={{ padding: "10px 8px" }}>Customer</th>
                                            <th style={{ padding: "10px 8px" }}>Card &amp; Model</th>
                                            <th style={{ padding: "10px 8px" }}>Billing &amp; Vault</th>
                                            <th style={{ padding: "10px 8px" }}>Balance / Limit</th>
                                            <th style={{ padding: "10px 8px" }}>Status</th>
                                            <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(data.cards || []).map((c) => {
                                            const reloadable = c.is_reloadable === undefined || c.is_reloadable === null ? true : Boolean(c.is_reloadable)
                                            return (
                                                <tr key={c.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                    <td style={{ padding: "11px 8px" }}>
                                                        <div style={{ fontWeight: 600 }}>{c.user_name || "Customer"}</div>
                                                        <div style={{ fontSize: 12, color: C.muted }}>{c.user_email}</div>
                                                    </td>
                                                    <td style={{ padding: "11px 8px" }}>
                                                        <div style={{ fontWeight: 600 }}>{c.label}</div>
                                                        <div style={{ fontSize: 12, color: C.muted }}>
                                                            {c.brand} •••• {c.last4} · Exp {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)}
                                                        </div>
                                                        <div style={{ fontSize: 11, color: C.primary, fontWeight: 600, marginTop: 2 }}>
                                                            {modelLabel(c.card_model)} · {reloadable ? `Reloadable (${Number(c.topup_fee_pct ?? 0)}% fee)` : "One-Time"}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: "11px 8px", fontSize: 12 }}>
                                                        {c.billing_zip ? (
                                                            <div style={{ fontWeight: 600, color: C.ink }}>
                                                                ZIP: <span style={{ fontFamily: "ui-monospace, monospace" }}>{c.billing_zip}</span>
                                                                {c.billing_state ? ` (${c.billing_state})` : ""}
                                                            </div>
                                                        ) : (
                                                            <div style={{ color: C.muted }}>No billing ZIP</div>
                                                        )}
                                                        <div style={{ fontSize: 11, color: c.bt_token_id ? C.successText : c.secure_reveal_url ? C.primary : C.muted, marginTop: 2 }}>
                                                            {c.bt_token_id ? "✓ BT Vault" : c.secure_reveal_url ? "✓ HTTPS Link" : "No reveal token"}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: "11px 8px", fontVariantNumeric: "tabular-nums" }}>
                                                        <div style={{ fontWeight: 700, color: C.primary }}>${Number(c.balance_usd ?? 0).toFixed(2)}</div>
                                                        <div style={{ fontSize: 11.5, color: C.muted }}>Limit: ${Number(c.spending_limit_usd).toLocaleString()}</div>
                                                    </td>
                                                    <td style={{ padding: "11px 8px" }}>{statusPill(c.status)}</td>
                                                    <td style={{ padding: "11px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                        <div style={{ display: "inline-flex", gap: 6 }}>
                                                            <button
                                                                type="button"
                                                                style={primaryBtn}
                                                                onClick={() => openEditCardModal(c, false)}
                                                            >
                                                                Balance / Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                style={ghostBtn}
                                                                onClick={() => {
                                                                    setTxUserId(c.user_id)
                                                                    setTxCardId(c.id)
                                                                    setShowBulkPaste(false)
                                                                    setTab("transactions")
                                                                }}
                                                            >
                                                                Add TX
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div style={card}>
                        <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700 }}>Registered Customers ({data.users.length})</h2>
                        <div className="vc-table-wrap">
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Name &amp; Email</th>
                                        <th style={{ padding: "10px 8px" }}>Status</th>
                                        <th style={{ padding: "10px 8px" }}>KYC Tier</th>
                                        <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.users.map((u) => {
                                        const isMe = u.id === currentUserId
                                        return (
                                            <tr key={u.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                <td style={{ padding: "11px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{u.name} {u.role === "admin" && <span style={{ fontSize: 11, color: C.primary }}>(Staff)</span>}</div>
                                                    <div style={{ fontSize: 12, color: C.muted }}>{u.email}</div>
                                                </td>
                                                <td style={{ padding: "11px 8px" }}>{statusPill(u.status || "active")}</td>
                                                <td style={{ padding: "11px 8px" }}>
                                                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                                        <select
                                                            value={String(u.kyc_tier ?? 0)}
                                                            disabled={busy}
                                                            onChange={(e) => void handleUpdateCustomerTier(u, Number(e.target.value))}
                                                            style={{ ...inputStyle, width: "auto", padding: "5px 8px", fontSize: 12 }}
                                                        >
                                                            <option value="0">Tier 0 ($250)</option>
                                                            <option value="1">Tier 1 ($5k)</option>
                                                            <option value="2">Tier 2 VIP ($100k)</option>
                                                        </select>
                                                        {statusPill(u.kyc_status)}
                                                    </div>
                                                </td>
                                                <td style={{ padding: "11px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                    <div style={{ display: "inline-flex", gap: 6 }}>
                                                        <button
                                                            type="button"
                                                            style={ghostBtn}
                                                            onClick={() => openManualAddCardModal(u)}
                                                        >
                                                            + Card
                                                        </button>
                                                        <button
                                                            type="button"
                                                            style={ghostBtn}
                                                            onClick={() => {
                                                                setTxUserId(u.id)
                                                                setTxCardId("")
                                                                setShowBulkPaste(false)
                                                                setTab("transactions")
                                                            }}
                                                        >
                                                            Add TX
                                                        </button>
                                                        {!isMe && (
                                                            <button
                                                                type="button"
                                                                style={{
                                                                    ...ghostBtn,
                                                                    color: u.status === "suspended" ? C.successText : C.dangerText,
                                                                    borderColor: u.status === "suspended" ? C.successBorder : C.dangerBorder,
                                                                }}
                                                                onClick={() => handleToggleUserSuspend(u)}
                                                            >
                                                                {u.status === "suspended" ? "Activate" : "Suspend"}
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* KYC REVIEWS */}
            {tab === "kyc" && (
                <div style={card}>
                    {data.kycRequests.length === 0 ? (
                        <div style={{ padding: 32, textAlign: "center", color: C.muted, fontSize: 14 }}>No KYC requests submitted.</div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {data.kycRequests.map((k) => (
                                <div key={k.id} style={{ padding: 14, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                                    <div>
                                        <div style={{ fontWeight: 700 }}>{k.full_name} <span style={{ color: C.muted, fontWeight: 500 }}>({k.user_email})</span></div>
                                        <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>{k.country} · {k.doc_type} · Current Tier {k.user_kyc_tier ?? 0}</div>
                                        {k.note && <div style={{ fontSize: 12.5, color: C.text, marginTop: 4 }}>{k.note}</div>}
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                        {statusPill(k.status)}
                                        {k.status === "pending" && (
                                            <>
                                                <button type="button" style={primaryBtn} disabled={busy} onClick={() => handleKycReview(k, "approved", 1)}>
                                                    Approve Tier 1
                                                </button>
                                                <button type="button" style={{ ...primaryBtn, background: "#0F172A" }} disabled={busy} onClick={() => handleKycReview(k, "approved", 2)}>
                                                    Approve Tier 2 (VIP)
                                                </button>
                                                <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} disabled={busy} onClick={() => handleKycReview(k, "rejected")}>
                                                    Reject
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* SUPPORT TICKETS & PUBLIC CONTACT INBOX */}
            {tab === "tickets" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 700 }}>Customer Support Tickets ({data.tickets.length})</h2>
                        {data.tickets.length === 0 ? (
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No support tickets yet.</div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                {data.tickets.map((t) => (
                                    <div key={t.id} style={{ padding: 15, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}` }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                                            <div>
                                                <strong style={{ fontSize: 14.5 }}>{t.subject}</strong>
                                                <div style={{ fontSize: 12, color: C.muted }}>
                                                    {t.user_name} ({t.user_email}) · {t.category}
                                                    {t.order_id ? ` · Order ${t.order_id}` : ""}
                                                </div>
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                {statusPill(t.status)}
                                                <select
                                                    value={t.status}
                                                    disabled={busy}
                                                    onChange={(e) => void handleTicketStatus(t.id, e.target.value)}
                                                    style={{ ...inputStyle, width: "auto", padding: "6px 10px", fontSize: 12.5 }}
                                                >
                                                    <option value="open">Open</option>
                                                    <option value="in_progress">In Progress</option>
                                                    <option value="resolved">Resolved</option>
                                                    <option value="closed">Closed</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div style={{ fontSize: 13.5, color: C.ink, lineHeight: 1.55, padding: "10px 12px", borderRadius: 10, background: C.surface, border: `1px solid ${C.border}` }}>
                                            {t.message}
                                        </div>

                                        {t.replies && t.replies.length > 0 && (
                                            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10, paddingLeft: 10, borderLeft: `2px solid ${C.border}` }}>
                                                {t.replies.map((r) => (
                                                    <div
                                                        key={r.id}
                                                        style={{
                                                            padding: "8px 11px",
                                                            borderRadius: 9,
                                                            background: r.sender_role === "admin" ? C.primarySoft : C.surface,
                                                            border: `1px solid ${r.sender_role === "admin" ? "#BFDBFE" : C.border}`,
                                                            fontSize: 13,
                                                        }}
                                                    >
                                                        <div style={{ fontSize: 11.5, fontWeight: 700, color: r.sender_role === "admin" ? C.primary : C.text, marginBottom: 3 }}>
                                                            {r.sender_name} · {new Date(r.created_at).toLocaleString()}
                                                        </div>
                                                        <div style={{ color: C.ink, whiteSpace: "pre-wrap" }}>{r.message}</div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                                            <input
                                                value={ticketReplyDrafts[t.id] || ""}
                                                onChange={(e) => setTicketReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                                                placeholder="Write a reply to the customer (sends email notification)…"
                                                style={{ ...inputStyle, flex: 1, minWidth: 220 }}
                                            />
                                            <button
                                                type="button"
                                                disabled={busy || !(ticketReplyDrafts[t.id] || "").trim()}
                                                onClick={() => void handleTicketReply(t)}
                                                style={primaryBtn}
                                            >
                                                Send Reply
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 700 }}>Public Contact Form Inbox ({(data.contactMessages || []).length})</h2>
                        {(data.contactMessages || []).length === 0 ? (
                            <div style={{ padding: 24, textAlign: "center", color: C.muted, fontSize: 13.5 }}>No public contact messages yet.</div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                {(data.contactMessages || []).map((cm) => (
                                    <div key={cm.id} style={{ padding: 12, borderRadius: 10, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}` }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
                                            <div>
                                                <strong>{cm.name}</strong> ({cm.email}) · <span style={{ color: C.primary, fontSize: 12, fontWeight: 600 }}>{cm.topic}</span>
                                            </div>
                                            <span style={{ fontSize: 11.5, color: C.muted }}>{new Date(cm.created_at).toLocaleString()}</span>
                                        </div>
                                        <div style={{ fontSize: 13, color: C.text, whiteSpace: "pre-wrap" }}>{cm.message}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* AUDIT LOG TAB */}
            {tab === "audit" && (
                <div style={card}>
                    <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 700 }}>Recent Operator &amp; Security Audit Trail</h2>
                    {(data.auditLogs || []).length === 0 ? (
                        <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No audit entries recorded yet.</div>
                    ) : (
                        <div className="vc-table-wrap">
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted }}>
                                        <th style={{ padding: "8px" }}>Time</th>
                                        <th style={{ padding: "8px" }}>Actor</th>
                                        <th style={{ padding: "8px" }}>Action</th>
                                        <th style={{ padding: "8px" }}>Target</th>
                                        <th style={{ padding: "8px" }}>Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(data.auditLogs || []).map((log) => (
                                        <tr key={log.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                            <td style={{ padding: "8px", whiteSpace: "nowrap", color: C.muted }}>{new Date(log.created_at).toLocaleString()}</td>
                                            <td style={{ padding: "8px", fontWeight: 600 }}>{log.actor_email || "System"}</td>
                                            <td style={{ padding: "8px" }}>{statusPill(log.action)}</td>
                                            <td style={{ padding: "8px", fontFamily: "ui-monospace, monospace", fontSize: 11.5 }}>
                                                {log.target_type}{log.target_id ? `:${log.target_id}` : ""}
                                            </td>
                                            <td style={{ padding: "8px", color: C.text, maxWidth: 320, wordBreak: "break-word", fontFamily: "ui-monospace, monospace", fontSize: 11.5 }}>
                                                {log.details_json || "—"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* STAFF ACCESS TAB */}
            {tab === "staff" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={card}>
                        <h2 style={{ margin: "0 0 6px", fontSize: 17, fontWeight: 700 }}>Operator Access Control</h2>
                        <p style={{ margin: "0 0 14px", fontSize: 13.5, color: C.muted }}>
                            Only accounts listed here can open <strong>/ops</strong>. Keep this restricted to yourself unless you explicitly need another admin.
                        </p>
                        <form onSubmit={(e) => void handleGrantStaff(e)} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <input
                                type="email"
                                required
                                value={staffEmail}
                                onChange={(e) => setStaffEmail(e.target.value)}
                                placeholder="admin@email.com"
                                style={{ ...inputStyle, flex: 1, minWidth: 240 }}
                            />
                            <button type="submit" disabled={busy} style={primaryBtn}>
                                {busy ? "Granting…" : "Grant Staff Access"}
                            </button>
                        </form>
                    </div>

                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 700 }}>Current Staff Members ({staffMembers.length})</h2>
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            {staffMembers.map((u) => {
                                const isMe = u.id === currentUserId
                                return (
                                    <div key={u.id} style={{ padding: "12px 14px", borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                        <div>
                                            <div style={{ fontWeight: 700 }}>
                                                {u.name} {isMe && <span style={{ fontSize: 11.5, color: C.primary, fontWeight: 600 }}>(You)</span>}
                                            </div>
                                            <div style={{ fontSize: 12.5, color: C.muted }}>{u.email}</div>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                            {statusPill("admin")}
                                            {!isMe && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRevokeStaff(u)}
                                                    style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }}
                                                >
                                                    Revoke
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: APPROVE & ISSUE CARD */}
            {approvingOrder && (() => {
                const shippingFull = [
                    approvingOrder.shipping_name,
                    approvingOrder.shipping_address,
                    approvingOrder.shipping_city,
                    approvingOrder.shipping_postal_code,
                    approvingOrder.shipping_country,
                    approvingOrder.shipping_phone,
                ]
                    .filter(Boolean)
                    .join(", ")

                return (
                    <div role="dialog" aria-modal="true" className="vc-modal-backdrop">
                        <form onSubmit={requestApproveOrderConfirm} className="vc-modal-card" style={{ ...card, width: "min(95vw, 580px)", maxHeight: "90vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
                            <h3 style={{ margin: 0, fontSize: 18 }}>Issue Card for {approvingOrder.user_name || "Customer"}</h3>
                            <div style={{ fontSize: 12.5, color: C.muted }}>
                                {approvingOrder.user_email} · <strong>{approvingOrder.plan}</strong> · Paid: <strong>${Number(approvingOrder.amount_usd).toFixed(2)}</strong>
                                {approvingOrder.initial_load_usd != null && Number(approvingOrder.initial_load_usd) > 0 && (
                                    <span> (includes <strong>${Number(approvingOrder.initial_load_usd).toFixed(2)}</strong> initial card load)</span>
                                )}
                            </div>

                            {shippingFull && (
                                <div style={{ padding: "10px 12px", borderRadius: 10, background: C.warnBg, border: `1px solid ${C.warnBorder}`, fontSize: 12.5, color: C.ink, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                    <div>
                                        <strong>Physical Shipping Address:</strong> {shippingFull}
                                    </div>
                                    <button type="button" style={{ ...ghostBtn, padding: "5px 9px", fontSize: 11.5 }} onClick={() => copyText(shippingFull, "shipping address")}>
                                        Copy
                                    </button>
                                </div>
                            )}

                            {/* Step 1: Basis Theory Vault Tokenizer (auto-fills Brand, BIN6, Last4, Exp Month & Year) */}
                            <BasisTheoryCardTokenizer
                                tokenId={ordBtTokenId}
                                onTokenized={(meta) => {
                                    setOrdBtTokenId(meta.btTokenId)
                                    setOrdBrand(meta.brand)
                                    if (meta.binFirst6) setOrdBin6(meta.binFirst6)
                                    if (meta.last4) setOrdLast4(meta.last4)
                                    if (meta.expMonth) setOrdExpMonth(String(meta.expMonth))
                                    if (meta.expYear) setOrdExpYear(String(meta.expYear))
                                }}
                                onClear={() => setOrdBtTokenId("")}
                            />

                            {/* Brand + Model */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                {(["Visa", "Mastercard"] as const).map((b) => (
                                    <button
                                        key={b}
                                        type="button"
                                        onClick={() => setOrdBrand(b)}
                                        style={{
                                            padding: "10px",
                                            borderRadius: 10,
                                            border: ordBrand === b ? `2px solid ${C.primary}` : `1px solid ${C.border}`,
                                            background: ordBrand === b ? C.primarySoft : C.surfaceMuted,
                                            color: ordBrand === b ? C.primary : C.text,
                                            fontWeight: 700,
                                            fontSize: 13.5,
                                            cursor: "pointer",
                                            fontFamily: C.font,
                                        }}
                                    >
                                        {b}
                                    </button>
                                ))}
                            </div>

                            <div className="vc-form-2col">
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Model</label>
                                    <select
                                        value={ordModel}
                                        onChange={(e) => {
                                            const next = e.target.value as VCardModel
                                            setOrdModel(next)
                                            if (next === "gift_onetime") setOrdReloadable(false)
                                        }}
                                        style={inputStyle}
                                    >
                                        {CARD_MODEL_OPTIONS.map((m) => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Top-Up Fee (%)</label>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="0"
                                            max="50"
                                            disabled={!ordReloadable}
                                            value={ordTopupFeePct}
                                            onChange={(e) => setOrdTopupFeePct(e.target.value)}
                                            style={{ ...inputStyle, width: 95 }}
                                        />
                                        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                                            <input type="checkbox" checked={ordReloadable} onChange={(e) => setOrdReloadable(e.target.checked)} />
                                            Reloadable
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="vc-form-2col">
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Last 4 digits (NOT CVV)</label>
                                    <input required maxLength={4} pattern="\d{4}" value={ordLast4} onChange={(e) => setOrdLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="e.g. 9674" style={{ ...inputStyle, fontWeight: 700, letterSpacing: "0.1em" }} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Expiry (MM / YYYY)</label>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                                        <select value={ordExpMonth} onChange={(e) => setOrdExpMonth(e.target.value)} style={inputStyle}>
                                            {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
                                                <option key={m} value={m}>{m.padStart(2, "0")}</option>
                                            ))}
                                        </select>
                                        <select value={ordExpYear} onChange={(e) => setOrdExpYear(e.target.value)} style={inputStyle}>
                                            {EXPIRY_YEARS.map((y) => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Starting Balance ($)</label>
                                    <input required type="number" step="0.01" min={0} value={ordBalance} onChange={(e) => setOrdBalance(e.target.value)} style={{ ...inputStyle, fontWeight: 700 }} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Monthly Limit ($)</label>
                                    <input required type="number" min={10} value={ordLimit} onChange={(e) => setOrdLimit(e.target.value)} style={inputStyle} />
                                </div>
                            </div>

                            <div className="vc-form-2col">
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Label</label>
                                    <input required value={ordLabel} onChange={(e) => setOrdLabel(e.target.value)} style={inputStyle} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Cardholder Name (on card)</label>
                                    <input value={ordHolder} onChange={(e) => setOrdHolder(e.target.value)} placeholder="Name on card" style={inputStyle} />
                                </div>
                            </div>

                            {/* Dedicated US / International Card Billing Address & ZIP Section */}
                            <div style={{ padding: 12, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
                                <div style={{ fontSize: 12.5, fontWeight: 700, color: C.ink }}>
                                    Card Billing Address &amp; Postal / ZIP Code (shown to customer for checkout)
                                </div>
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>Street Billing Address</label>
                                    <input value={ordBillingAddress} onChange={(e) => setOrdBillingAddress(e.target.value)} placeholder="e.g. 2952 Wilkinson Ct" style={inputStyle} />
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr 1fr 0.7fr", gap: 8 }}>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>City</label>
                                        <input value={ordBillingCity} onChange={(e) => setOrdBillingCity(e.target.value)} placeholder="Fort Myers" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>State</label>
                                        <input value={ordBillingState} onChange={(e) => setOrdBillingState(e.target.value)} placeholder="FL" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 700, display: "block", marginBottom: 3, color: C.primary }}>ZIP / Postal Code</label>
                                        <input value={ordBillingZip} onChange={(e) => setOrdBillingZip(e.target.value)} placeholder="33901" style={{ ...inputStyle, fontWeight: 700 }} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>Country</label>
                                        <input value={ordBillingCountry} onChange={(e) => setOrdBillingCountry(e.target.value)} placeholder="US" style={inputStyle} />
                                    </div>
                                </div>
                                <div className="vc-form-2col">
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>BIN / First 6 digits (optional)</label>
                                        <input maxLength={6} value={ordBin6} onChange={(e) => setOrdBin6(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="e.g. 456599" style={inputStyle} />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>Card Usage Note (optional)</label>
                                        <input value={ordIssuerNotes} onChange={(e) => setOrdIssuerNotes(e.target.value)} placeholder="e.g. US Visa — use exact billing ZIP" style={inputStyle} />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Backup Secure Reveal Link (optional, https://...)</label>
                                <input type="url" value={ordRevealUrl} onChange={(e) => setOrdRevealUrl(e.target.value)} placeholder="https://send.bitwarden.com/..." style={inputStyle} />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                                <button type="button" style={ghostBtn} onClick={() => setApprovingOrder(null)}>Cancel</button>
                                <button type="submit" disabled={busy} style={primaryBtn}>Review &amp; Issue Card</button>
                            </div>
                        </form>
                    </div>
                )
            })()}

            {/* MODAL: APPROVE & CREDIT TOP-UP */}
            {approvingTopup && (() => {
                const amt = Number(topVerifiedUsd || 0)
                const matchingCard = data.cards.find((c) => c.id === approvingTopup.card_id)
                const curBal = Number(matchingCard?.balance_usd ?? 0)
                const newBal = Number((curBal + amt).toFixed(2))
                const expectedDue = Number(approvingTopup.total_due_usd ?? approvingTopup.requested_amount_usd)
                const feeUsd = Number(approvingTopup.fee_usd ?? 0)
                const differs = Number.isFinite(amt) && Math.abs(amt - Number(approvingTopup.requested_amount_usd)) > 0.009
                const large = Number.isFinite(amt) && amt >= 500
                return (
                    <div role="dialog" aria-modal="true" className="vc-modal-backdrop">
                        <form onSubmit={requestApproveTopupConfirm} className="vc-modal-card" style={{ ...card, width: "min(94vw, 520px)", display: "flex", flexDirection: "column", gap: 13 }}>
                            <h3 style={{ margin: 0, fontSize: 18 }}>Approve &amp; Credit Balance</h3>
                            <div style={{ fontSize: 12.5, color: C.muted }}>
                                {approvingTopup.card_brand} •••• {approvingTopup.card_last4} · Network: <strong>{approvingTopup.network}</strong>
                            </div>
                            <div style={{ padding: "10px 12px", borderRadius: 10, background: C.surfaceMuted, border: `1px solid ${C.border}`, fontSize: 12.5, display: "flex", flexDirection: "column", gap: 4 }}>
                                <div>Expected On-Chain Payment: <strong>${expectedDue.toFixed(2)} USD</strong> {feeUsd > 0 ? `(includes $${feeUsd.toFixed(2)} plan top-up fee)` : "(0% fee)"}</div>
                                <div>Card Load to Credit: <strong style={{ color: C.primary }}>${Number(approvingTopup.requested_amount_usd).toFixed(2)} USD</strong></div>
                            </div>
                            <div>
                                <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Verified Card Credit Amount ($ USD)</label>
                                <input required type="number" step="0.01" min="0.01" value={topVerifiedUsd} onChange={(e) => setTopVerifiedUsd(e.target.value)} style={{ ...inputStyle, fontSize: 20, fontWeight: 700 }} />
                            </div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {PRESET_AMOUNTS.map((p) => (
                                    <button key={p} type="button" onClick={() => setTopVerifiedUsd(String(p))} style={{ ...ghostBtn, padding: "5px 10px", fontSize: 12 }}>
                                        +${p}
                                    </button>
                                ))}
                            </div>
                            <div style={{ padding: "11px 14px", borderRadius: 10, background: C.primarySoft, border: "1px solid #BFDBFE", fontSize: 14, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                                Current: ${curBal.toFixed(2)} + ${Number.isFinite(amt) ? amt.toFixed(2) : "0.00"} → New Balance: ${newBal.toFixed(2)}
                            </div>
                            {(differs || large) && (
                                <div style={{ padding: "10px 12px", borderRadius: 10, background: C.warnBg, border: `1px solid ${C.warnBorder}`, color: C.warnText, fontSize: 12.5, fontWeight: 600 }}>
                                    {differs
                                        ? `Note: Credit ($${amt.toFixed(2)}) differs from requested card load ($${Number(approvingTopup.requested_amount_usd).toFixed(2)}).`
                                        : `Warning: Large credit ($${amt.toFixed(2)}). Double-check the on-chain TX first.`}
                                </div>
                            )}
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Note (optional)</label>
                                <input value={topNote} onChange={(e) => setTopNote(e.target.value)} placeholder="Verified on-chain" style={inputStyle} />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                                <button type="button" style={ghostBtn} onClick={() => setApprovingTopup(null)}>Cancel</button>
                                <button type="submit" disabled={busy} style={primaryBtn}>Review &amp; Credit</button>
                            </div>
                        </form>
                    </div>
                )
            })()}

            {/* MODAL: MANUAL ADD CARD */}
            {addingCardUser && (
                <div role="dialog" aria-modal="true" className="vc-modal-backdrop">
                    <form onSubmit={requestManualCreateCardConfirm} className="vc-modal-card" style={{ ...card, width: "min(95vw, 580px)", maxHeight: "90vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Manual Add Card</h3>

                        <div className="vc-form-2col">
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Customer</label>
                                <select
                                    value={addingCardUser.id}
                                    onChange={(e) => {
                                        const found = data.users.find((u) => u.id === e.target.value)
                                        if (found) {
                                            setAddingCardUser(found)
                                            if (!mcHolder || mcHolder === addingCardUser.name) {
                                                setMcHolder(found.name || "")
                                            }
                                        }
                                    }}
                                    style={inputStyle}
                                >
                                    {data.users.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name} ({u.email})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Plan Preset (all 8 plans)</label>
                                <select
                                    value={mcPlanId}
                                    onChange={(e) => {
                                        const pid = e.target.value
                                        setMcPlanId(pid)
                                        const preset = OPS_PLAN_CATALOG.find((p) => p.id === pid)
                                        if (preset) {
                                            setMcLabel(preset.name)
                                            setMcModel(preset.cardModel)
                                            setMcReloadable(true)
                                            setMcTopupFeePct(String(preset.topUpFeePct))
                                            setMcLimit(String(preset.defaultLimitUsd))
                                        }
                                    }}
                                    style={inputStyle}
                                >
                                    <option value="">Custom / Manual Settings</option>
                                    {OPS_PLAN_CATALOG.map((p) => (
                                        <option key={p.id} value={p.id}>{p.name} ({p.topUpFeePct}% top-up)</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <BasisTheoryCardTokenizer
                            tokenId={mcBtTokenId}
                            onTokenized={(meta) => {
                                setMcBtTokenId(meta.btTokenId)
                                setMcBrand(meta.brand)
                                if (meta.binFirst6) setMcBin6(meta.binFirst6)
                                if (meta.last4) setMcLast4(meta.last4)
                                if (meta.expMonth) setMcExpMonth(String(meta.expMonth))
                                if (meta.expYear) setMcExpYear(String(meta.expYear))
                            }}
                            onClear={() => setMcBtTokenId("")}
                        />

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            {(["Visa", "Mastercard"] as const).map((b) => (
                                <button
                                    key={b}
                                    type="button"
                                    onClick={() => setMcBrand(b)}
                                    style={{
                                        padding: "10px",
                                        borderRadius: 10,
                                        border: mcBrand === b ? `2px solid ${C.primary}` : `1px solid ${C.border}`,
                                        background: mcBrand === b ? C.primarySoft : C.surfaceMuted,
                                        color: mcBrand === b ? C.primary : C.text,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                        fontFamily: C.font,
                                    }}
                                >
                                    {b}
                                </button>
                            ))}
                        </div>

                        <div className="vc-form-2col">
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Model</label>
                                <select
                                    value={mcModel}
                                    onChange={(e) => {
                                        const next = e.target.value as VCardModel
                                        setMcModel(next)
                                        if (next === "gift_onetime") setMcReloadable(false)
                                    }}
                                    style={inputStyle}
                                >
                                    {CARD_MODEL_OPTIONS.map((m) => (
                                        <option key={m.value} value={m.value}>{m.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Top-Up Fee (%)</label>
                                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min="0"
                                        max="50"
                                        disabled={!mcReloadable}
                                        value={mcTopupFeePct}
                                        onChange={(e) => setMcTopupFeePct(e.target.value)}
                                        style={{ ...inputStyle, width: 95 }}
                                    />
                                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                                        <input type="checkbox" checked={mcReloadable} onChange={(e) => setMcReloadable(e.target.checked)} />
                                        Reloadable
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div className="vc-form-2col">
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Last 4 digits (NOT CVV)</label>
                                <input required maxLength={4} pattern="\d{4}" value={mcLast4} onChange={(e) => setMcLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="e.g. 9674" style={{ ...inputStyle, fontWeight: 700, letterSpacing: "0.1em" }} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Expiry (MM / YYYY)</label>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                                    <select value={mcExpMonth} onChange={(e) => setMcExpMonth(e.target.value)} style={inputStyle}>
                                        {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
                                            <option key={m} value={m}>{m.padStart(2, "0")}</option>
                                        ))}
                                    </select>
                                    <select value={mcExpYear} onChange={(e) => setMcExpYear(e.target.value)} style={inputStyle}>
                                        {EXPIRY_YEARS.map((y) => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Starting Balance ($)</label>
                                <input required type="number" step="0.01" min={0} value={mcBalance} onChange={(e) => setMcBalance(e.target.value)} style={{ ...inputStyle, fontWeight: 700 }} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Spending Limit ($)</label>
                                <input required type="number" min={10} value={mcLimit} onChange={(e) => setMcLimit(e.target.value)} style={inputStyle} />
                            </div>
                        </div>

                        <div className="vc-form-2col">
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Label</label>
                                <input required value={mcLabel} onChange={(e) => setMcLabel(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Cardholder Name (on card)</label>
                                <input value={mcHolder} onChange={(e) => setMcHolder(e.target.value)} placeholder="Name on card" style={inputStyle} />
                            </div>
                        </div>

                        {/* Billing Address & ZIP */}
                        <div style={{ padding: 12, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: C.ink }}>
                                Card Billing Address &amp; Postal / ZIP Code
                            </div>
                            <div>
                                <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>Street Billing Address</label>
                                <input value={mcBillingAddress} onChange={(e) => setMcBillingAddress(e.target.value)} placeholder="e.g. 2952 Wilkinson Ct" style={inputStyle} />
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr 1fr 0.7fr", gap: 8 }}>
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>City</label>
                                    <input value={mcBillingCity} onChange={(e) => setMcBillingCity(e.target.value)} placeholder="Fort Myers" style={inputStyle} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>State</label>
                                    <input value={mcBillingState} onChange={(e) => setMcBillingState(e.target.value)} placeholder="FL" style={inputStyle} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 700, display: "block", marginBottom: 3, color: C.primary }}>ZIP / Postal Code</label>
                                    <input value={mcBillingZip} onChange={(e) => setMcBillingZip(e.target.value)} placeholder="33901" style={{ ...inputStyle, fontWeight: 700 }} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>Country</label>
                                    <input value={mcBillingCountry} onChange={(e) => setMcBillingCountry(e.target.value)} placeholder="US" style={inputStyle} />
                                </div>
                            </div>
                            <div className="vc-form-2col">
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>BIN / First 6 digits (optional)</label>
                                    <input maxLength={6} value={mcBin6} onChange={(e) => setMcBin6(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="e.g. 456599" style={inputStyle} />
                                </div>
                                <div>
                                    <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3, color: C.text }}>Card Usage Note (optional)</label>
                                    <input value={mcIssuerNotes} onChange={(e) => setMcIssuerNotes(e.target.value)} placeholder="e.g. US Visa — use exact billing ZIP" style={inputStyle} />
                                </div>
                            </div>
                        </div>

                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Backup Secure Reveal Link (optional, https://...)</label>
                            <input type="url" value={mcRevealUrl} onChange={(e) => setMcRevealUrl(e.target.value)} placeholder="https://send.bitwarden.com/..." style={inputStyle} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                            <button type="button" style={ghostBtn} onClick={() => setAddingCardUser(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>Review &amp; Attach Card</button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: ADJUST CARD BALANCE, STATUS & BILLING DETAILS */}
            {adjustingCard && (() => {
                const cur = Number(adjustingCard.balance_usd ?? 0)
                const raw = adjAmount.trim() === "" ? null : Number(adjAmount)
                const next = raw === null ? cur : adjMode === "delta" ? Number((cur + raw).toFixed(2)) : Number(raw.toFixed(2))
                const delta = Number((next - cur).toFixed(2))
                return (
                    <div role="dialog" aria-modal="true" className="vc-modal-backdrop">
                        <form onSubmit={requestAdjustBalanceConfirm} className="vc-modal-card" style={{ ...card, width: "min(95vw, 580px)", maxHeight: "90vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 18 }}>Balance, Status &amp; Billing Details</h3>
                                    <div style={{ fontSize: 12.5, color: C.muted }}>
                                        {adjustingCard.label} · {adjustingCard.brand} •••• {adjustingCard.last4} ({adjustingCard.user_email})
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    style={ghostBtn}
                                    onClick={() => setAdjShowDetails((v) => !v)}
                                >
                                    {adjShowDetails ? "Hide Card Info" : "Edit Billing / Vault"}
                                </button>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                <button
                                    type="button"
                                    onClick={() => setAdjMode("delta")}
                                    style={adjMode === "delta" ? primaryBtn : ghostBtn}
                                >
                                    Add / Deduct (+ / −)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAdjMode("set")
                                        if (adjAmount === "") setAdjAmount(cur.toFixed(2))
                                    }}
                                    style={adjMode === "set" ? primaryBtn : ghostBtn}
                                >
                                    Set Exact Balance
                                </button>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>
                                    {adjMode === "delta" ? "Amount to Add or Deduct (leave blank to keep current balance)" : "Exact New Balance ($ USD)"}
                                </label>
                                <input type="number" step="0.01" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="e.g., 50 or -15.50" style={{ ...inputStyle, fontSize: 18, fontWeight: 700 }} />
                            </div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {PRESET_AMOUNTS.map((p) => (
                                    <button
                                        key={p}
                                        type="button"
                                        onClick={() => {
                                            setAdjMode("delta")
                                            setAdjAmount(String(p))
                                        }}
                                        style={{ ...ghostBtn, padding: "5px 10px", fontSize: 12 }}
                                    >
                                        +${p}
                                    </button>
                                ))}
                            </div>
                            <div style={{ padding: "11px 14px", borderRadius: 10, background: next < 0 ? C.dangerBg : C.primarySoft, border: `1px solid ${next < 0 ? C.dangerBorder : "#BFDBFE"}`, fontSize: 14, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: next < 0 ? C.dangerText : C.ink }}>
                                Current: ${cur.toFixed(2)} {delta >= 0 ? "+" : "−"} ${Math.abs(delta).toFixed(2)} → New Balance: ${next.toFixed(2)}
                            </div>

                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Status</label>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                                    {(["active", "frozen", "expired"] as const).map((st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            onClick={() => setAdjStatus(st)}
                                            style={{
                                                padding: "8px",
                                                borderRadius: 10,
                                                border: adjStatus === st ? `2px solid ${C.primary}` : `1px solid ${C.border}`,
                                                background: adjStatus === st ? C.primarySoft : C.surfaceMuted,
                                                color: adjStatus === st ? C.primary : C.text,
                                                fontWeight: 600,
                                                fontSize: 13,
                                                textTransform: "capitalize",
                                                cursor: "pointer",
                                                fontFamily: C.font,
                                            }}
                                        >
                                            {st}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {adjShowDetails && (
                                <div style={{ padding: 12, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
                                    <div style={{ fontSize: 12.5, fontWeight: 700, color: C.ink }}>Card Metadata, Billing Address &amp; Vault</div>
                                    <div className="vc-form-2col">
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Card Label</label>
                                            <input value={adjLabel} onChange={(e) => setAdjLabel(e.target.value)} style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Spending Limit ($)</label>
                                            <input type="number" min={10} value={adjLimit} onChange={(e) => setAdjLimit(e.target.value)} style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Card Model</label>
                                            <select
                                                value={adjModel}
                                                onChange={(e) => {
                                                    const nextM = e.target.value as VCardModel
                                                    setAdjModel(nextM)
                                                    if (nextM === "gift_onetime") setAdjReloadable(false)
                                                }}
                                                style={inputStyle}
                                            >
                                                {CARD_MODEL_OPTIONS.map((m) => (
                                                    <option key={m.value} value={m.value}>{m.label}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Top-Up Fee (%)</label>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min="0"
                                                    max="50"
                                                    disabled={!adjReloadable}
                                                    value={adjTopupFeePct}
                                                    onChange={(e) => setAdjTopupFeePct(e.target.value)}
                                                    style={{ ...inputStyle, width: 90 }}
                                                />
                                                <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                                                    <input type="checkbox" checked={adjReloadable} onChange={(e) => setAdjReloadable(e.target.checked)} />
                                                    Reloadable
                                                </label>
                                            </div>
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Cardholder Name</label>
                                            <input value={adjHolder} onChange={(e) => setAdjHolder(e.target.value)} style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>BIN / First 6 digits</label>
                                            <input maxLength={6} value={adjBin6} onChange={(e) => setAdjBin6(e.target.value.replace(/\D/g, "").slice(0, 6))} style={inputStyle} />
                                        </div>
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Street Billing Address</label>
                                        <input value={adjBillingAddress} onChange={(e) => setAdjBillingAddress(e.target.value)} placeholder="2952 Wilkinson Ct" style={inputStyle} />
                                    </div>
                                    <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr 1fr 0.7fr", gap: 8 }}>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>City</label>
                                            <input value={adjBillingCity} onChange={(e) => setAdjBillingCity(e.target.value)} placeholder="Fort Myers" style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>State</label>
                                            <input value={adjBillingState} onChange={(e) => setAdjBillingState(e.target.value)} placeholder="FL" style={inputStyle} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 700, display: "block", marginBottom: 3, color: C.primary }}>ZIP / Postal</label>
                                            <input value={adjBillingZip} onChange={(e) => setAdjBillingZip(e.target.value)} placeholder="33901" style={{ ...inputStyle, fontWeight: 700 }} />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Country</label>
                                            <input value={adjBillingCountry} onChange={(e) => setAdjBillingCountry(e.target.value)} placeholder="US" style={inputStyle} />
                                        </div>
                                    </div>
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Card Usage Note</label>
                                        <input value={adjIssuerNotes} onChange={(e) => setAdjIssuerNotes(e.target.value)} placeholder="US Visa — use exact billing ZIP" style={inputStyle} />
                                    </div>
                                    <BasisTheoryCardTokenizer
                                        tokenId={adjBtTokenId}
                                        onTokenized={(meta) => {
                                            setAdjBtTokenId(meta.btTokenId)
                                            if (meta.binFirst6) setAdjBin6(meta.binFirst6)
                                        }}
                                        onClear={() => setAdjBtTokenId("")}
                                    />
                                    <div>
                                        <label style={{ fontSize: 11.5, fontWeight: 600, display: "block", marginBottom: 3 }}>Backup Secure Reveal Link (https://...)</label>
                                        <input type="url" value={adjRevealUrl} onChange={(e) => setAdjRevealUrl(e.target.value)} style={inputStyle} />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Reason Note (optional)</label>
                                <input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Daily reconciliation / billing update" style={inputStyle} />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                                <button type="button" style={ghostBtn} onClick={() => setAdjustingCard(null)}>Cancel</button>
                                <button type="submit" disabled={busy || next < 0} style={primaryBtn}>Review &amp; Save</button>
                            </div>
                        </form>
                    </div>
                )
            })()}

            {/* UNIVERSAL CONFIRMATION DIALOG */}
            {confirmDialog && (
                <div role="dialog" aria-modal="true" className="vc-modal-backdrop" style={{ zIndex: 1100 }}>
                    <div className="vc-modal-card" style={{ ...card, width: "min(94vw, 490px)", display: "flex", flexDirection: "column", gap: 14 }}>
                        <div>
                            <h3 style={{ margin: "0 0 4px", fontSize: 19, color: C.ink }}>{confirmDialog.title}</h3>
                            {confirmDialog.subtitle && <p style={{ margin: 0, fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{confirmDialog.subtitle}</p>}
                        </div>
                        <div style={{ borderRadius: 12, border: `1px solid ${C.border}`, background: C.surfaceMuted, padding: "10px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
                            {confirmDialog.rows.map((r) => (
                                <div key={r.label} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13 }}>
                                    <span style={{ color: C.muted }}>{r.label}</span>
                                    <strong style={{ color: r.highlight ? C.primary : C.ink, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{r.value}</strong>
                                </div>
                            ))}
                        </div>
                        {confirmDialog.warning && (
                            <div style={{ padding: "10px 12px", borderRadius: 10, background: C.warnBg, border: `1px solid ${C.warnBorder}`, color: C.warnText, fontSize: 12.5, fontWeight: 600 }}>
                                ⚠ {confirmDialog.warning}
                            </div>
                        )}
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                            <button type="button" style={ghostBtn} onClick={() => setConfirmDialog(null)}>Cancel / Edit</button>
                            <button
                                type="button"
                                style={{
                                    ...primaryBtn,
                                    background: confirmDialog.danger ? C.dangerText : C.primary,
                                }}
                                onClick={() => void runConfirmed()}
                            >
                                {confirmDialog.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
