import { type CSSProperties, type FormEvent, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { apiRequest, emitAuthUpdated, fetchSession, logoutSession } from "./vcartoneStore"
import { BasisTheoryCardTokenizer } from "./BasisTheoryCardTokenizer"
import VirtualCardArt from "./VirtualCardArt"

type OpsTab = "orders" | "topups" | "transactions" | "users" | "kyc" | "tickets" | "staff"
type TxType = "card_spend" | "deposit" | "refund" | "fee"
type TxStatus = "completed" | "pending" | "failed" | "refunded"

interface OpsOrder {
    id: string
    user_id: string
    user_name?: string
    user_email?: string
    plan: string
    network: string
    amount_usd: number
    tx_hash: string | null
    tx_link: string | null
    status: string
    notes: string | null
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
    full_name: string
    country: string
    doc_type: string
    note: string | null
    status: string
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
    label: string
    brand: "Visa" | "Mastercard"
    last4: string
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
    stats: {
        pendingOrders: number
        pendingTopups: number
        pendingKyc: number
        openTickets: number
        totalUsers: number
        totalCards: number
        totalCardBalanceUsd: number
    }
    orders: OpsOrder[]
    topups: OpsTopup[]
    kycRequests: OpsKyc[]
    tickets: OpsTicket[]
    users: OpsUser[]
    cards: OpsCard[]
    transactions: OpsTransaction[]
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

function parseBulkLines(raw: string): ParsedPasteRow[] {
    const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)

    const parsed: ParsedPasteRow[] = []
    for (const line of lines) {
        const delim = line.includes("|") ? "|" : line.includes("\t") ? "\t" : ","
        const parts = line
            .split(delim)
            .map((p) => p.trim())
            .filter((p) => p.length > 0)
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
    const [msg, setMsg] = useState("")
    const [err, setErr] = useState("")
    const [busy, setBusy] = useState(false)

    // Universal Confirmation Dialog
    const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null)

    // Order approval modal
    const [approvingOrder, setApprovingOrder] = useState<OpsOrder | null>(null)
    const [ordBrand, setOrdBrand] = useState<"Visa" | "Mastercard">("Visa")
    const [ordBin6, setOrdBin6] = useState("")
    const [ordLast4, setOrdLast4] = useState("")
    const [ordHolder, setOrdHolder] = useState("")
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
    const [mcBrand, setMcBrand] = useState<"Visa" | "Mastercard">("Visa")
    const [mcBin6, setMcBin6] = useState("")
    const [mcLast4, setMcLast4] = useState("")
    const [mcHolder, setMcHolder] = useState("")
    const [mcRevealUrl, setMcRevealUrl] = useState("")
    const [mcBtTokenId, setMcBtTokenId] = useState("")
    const [mcExpMonth, setMcExpMonth] = useState("12")
    const [mcExpYear, setMcExpYear] = useState("2029")
    const [mcLabel, setMcLabel] = useState("Virtual Card")
    const [mcBalance, setMcBalance] = useState("0")
    const [mcLimit, setMcLimit] = useState("5000")

    // Adjust Card Balance modal
    const [adjustingCard, setAdjustingCard] = useState<OpsCard | null>(null)
    const [adjMode, setAdjMode] = useState<"set" | "delta">("delta")
    const [adjAmount, setAdjAmount] = useState("")
    const [adjStatus, setAdjStatus] = useState<"active" | "frozen" | "expired">("active")
    const [adjReason, setAdjReason] = useState("")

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
        padding: "11px 13px",
        color: C.ink,
        fontSize: 14,
        fontFamily: C.font,
        outline: "none",
    }

    const primaryBtn: CSSProperties = {
        padding: "10px 17px",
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
        padding: "9px 14px",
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

    const loadOverview = async () => {
        const res = await apiRequest<OpsOverview>("/api/operator/overview")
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
        await loadOverview()
    }

    useEffect(() => {
        void verifySessionAndLoad()
    }, [])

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
        setConfirmDialog({
            title: "Confirm Card Issuance",
            subtitle: `Please double-check the card details before issuing to ${approvingOrder.user_name || approvingOrder.user_email}.`,
            rows: [
                { label: "Customer", value: `${approvingOrder.user_name || "Customer"} (${approvingOrder.user_email})` },
                { label: "Card", value: `${ordBrand} ${ordBin6 ? ordBin6 + "••" : "••••"} •••• ${ordLast4} (Exp ${String(ordExpMonth).padStart(2, "0")}/${String(ordExpYear).slice(-2)})` },
                { label: "Cardholder Name", value: ordHolder || approvingOrder.user_name || "—" },
                { label: "Vault Token", value: ordBtTokenId ? `Basis Theory (${ordBtTokenId.slice(0, 10)}…)` : "None" },
                { label: "Secure Reveal Link", value: ordRevealUrl ? "Attached (HTTPS)" : "None" },
                { label: "Label", value: ordLabel || approvingOrder.plan },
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
                        bin_first6: ordBin6 || undefined,
                        last4: ordLast4,
                        cardholder_name: ordHolder || undefined,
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
                setMsg(`Card ${ordBrand} •••• ${ordLast4} issued to ${approvingOrder.user_email}. An email notification has been sent.`)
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
        const diff = Math.abs(amt - Number(approvingTopup.requested_amount_usd)) > 0.009
        const big = amt >= 500
        setConfirmDialog({
            title: "Confirm Balance Credit",
            subtitle: "Please verify the exact amount received on-chain before crediting the customer's card.",
            rows: [
                { label: "Customer", value: `${approvingTopup.user_name || "Customer"} (${approvingTopup.user_email})` },
                { label: "Card", value: `${approvingTopup.card_brand} •••• ${approvingTopup.card_last4}` },
                { label: "Requested Amount", value: `$${Number(approvingTopup.requested_amount_usd).toFixed(2)}` },
                { label: "Amount to Credit", value: `+$${amt.toFixed(2)}`, highlight: true },
                { label: "New Card Balance", value: `$${curBal.toFixed(2)} → $${newBal.toFixed(2)}`, highlight: true },
            ],
            warning: diff
                ? `Amount ($${amt.toFixed(2)}) differs from customer's requested amount ($${Number(approvingTopup.requested_amount_usd).toFixed(2)}).`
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
                { label: "Requested", value: `$${Number(t.requested_amount_usd).toFixed(2)}` },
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
        setConfirmDialog({
            title: "Attach New Card to Customer",
            rows: [
                { label: "Customer", value: `${addingCardUser.name} (${addingCardUser.email})` },
                { label: "Card", value: `${mcBrand} ${mcBin6 ? mcBin6 + "••" : "••••"} •••• ${mcLast4} (Exp ${String(mcExpMonth).padStart(2, "0")}/${String(mcExpYear).slice(-2)})` },
                { label: "Cardholder Name", value: mcHolder || addingCardUser.name || "—" },
                { label: "Vault Token", value: mcBtTokenId ? `Basis Theory (${mcBtTokenId.slice(0, 10)}…)` : "None" },
                { label: "Secure Reveal Link", value: mcRevealUrl ? "Attached (HTTPS)" : "None" },
                { label: "Label", value: mcLabel },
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
                        brand: mcBrand,
                        bin_first6: mcBin6 || undefined,
                        last4: mcLast4,
                        cardholder_name: mcHolder || undefined,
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
        const rawAmt = adjAmount === "" ? null : Number(adjAmount)
        const nextBal = rawAmt === null ? cur : adjMode === "delta" ? Number((cur + rawAmt).toFixed(2)) : Number(rawAmt.toFixed(2))
        const delta = Number((nextBal - cur).toFixed(2))
        setConfirmDialog({
            title: "Confirm Balance & Status Update",
            rows: [
                { label: "Customer", value: `${adjustingCard.user_name || "Customer"} (${adjustingCard.user_email})` },
                { label: "Card", value: `${adjustingCard.brand} •••• ${adjustingCard.last4}` },
                { label: "Balance Change", value: `$${cur.toFixed(2)} → $${nextBal.toFixed(2)} (${delta >= 0 ? "+" : ""}$${delta.toFixed(2)})`, highlight: true },
                { label: "Card Status", value: adjStatus.toUpperCase() },
                { label: "Reason Note", value: adjReason || "—" },
            ],
            warning: Math.abs(delta) >= 500 ? `Large balance change (${delta >= 0 ? "+" : ""}$${delta.toFixed(2)}). Please double-check.` : undefined,
            confirmLabel: "Save Changes",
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
                    }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to adjust card balance.")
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

    const handleKycReview = (k: OpsKyc, decision: "approved" | "rejected") => {
        setConfirmDialog({
            title: decision === "approved" ? "Approve KYC Tier 1?" : "Reject KYC Request?",
            rows: [
                { label: "Applicant", value: `${k.full_name} (${k.user_email})` },
                { label: "Country / Doc", value: `${k.country} · ${k.doc_type}` },
            ],
            confirmLabel: decision === "approved" ? "Approve Tier 1" : "Reject Request",
            danger: decision === "rejected",
            onConfirm: async () => {
                setBusy(true)
                setErr("")
                setMsg("")
                const res = await apiRequest("/api/operator/kyc/review", {
                    method: "POST",
                    body: JSON.stringify({ kyc_id: k.id, decision, note: "" }),
                })
                setBusy(false)
                if (!res.ok) return setErr(res.error || "Failed to review KYC.")
                setMsg(`KYC request ${decision}.`)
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
        setMsg(`Staff access granted to ${email}. They can now sign in at vcartone.com/ops.`)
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
                            <div style={{ fontSize: 12, color: C.muted }}>Authorized team members only</div>
                        </div>
                    </div>

                    <h1 style={{ margin: "0 0 6px", fontSize: 22, fontWeight: 700, color: C.ink }}>Sign in to manage orders</h1>
                    <p style={{ margin: "0 0 20px", fontSize: 13.5, color: C.muted, lineHeight: 1.5 }}>
                        Use your staff email and password to review payments, issue cards, and update balances.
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
                        You are signed in as <strong>{currentEmail}</strong>. Ask the site owner to enable staff access for this email, or switch to a staff account.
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
        { key: "tickets", label: "Support", count: data.stats.openTickets },
        { key: "staff", label: "Staff Access", count: data.users.filter((u) => u.role === "admin").length },
    ]

    const staffMembers = data.users.filter((u) => u.role === "admin")

    return (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 20px 64px", fontFamily: C.font, color: C.ink }}>
            {/* Top Bar */}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 20 }}>
                <div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                        Vcartone Staff Portal
                    </div>
                    <h1 style={{ margin: "4px 0 4px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.025em" }}>
                        Orders, Cards &amp; Customer Balances
                    </h1>
                    <p style={{ margin: 0, fontSize: 13.5, color: C.muted }}>
                        Signed in as <strong>{currentEmail}</strong> · Every balance and card change asks for confirmation first.
                    </p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => void loadOverview()} style={ghostBtn}>Refresh</button>
                    <button type="button" onClick={() => void handleSwitchAccount()} style={ghostBtn}>Sign Out</button>
                    <button type="button" onClick={() => navigate("/account")} style={ghostBtn}>My Account</button>
                </div>
            </div>

            {/* KPI Strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12, marginBottom: 20 }}>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending Orders</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingOrders}</div>
                </div>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending Top-Ups</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingTopups}</div>
                </div>
                <div style={{ ...card, padding: "15px 18px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending KYC</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingKyc}</div>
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
            <div style={{ display: "flex", gap: 8, overflowX: "auto", marginBottom: 18, paddingBottom: 4 }}>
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
                                padding: "9px 15px",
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
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Customer</th>
                                        <th style={{ padding: "10px 8px" }}>Card Plan</th>
                                        <th style={{ padding: "10px 8px" }}>Payment Proof</th>
                                        <th style={{ padding: "10px 8px" }}>Amount</th>
                                        <th style={{ padding: "10px 8px" }}>Status</th>
                                        <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.orders.map((o) => {
                                        const link = safeHttpsHref(o.tx_link)
                                        return (
                                            <tr key={o.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 700 }}>{o.user_name || "Customer"}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{o.user_email}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{o.plan}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{o.network}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px", maxWidth: 230, wordBreak: "break-all" }}>
                                                    {link && (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, fontWeight: 600, textDecoration: "underline", display: "inline-block", marginBottom: 4 }}>
                                                            Check Payment Link ↗
                                                        </a>
                                                    )}
                                                    {o.tx_hash && <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11.5, color: C.text }}>{o.tx_hash}</div>}
                                                    {!link && !o.tx_hash && <span style={{ color: C.muted }}>Not provided</span>}
                                                </td>
                                                <td style={{ padding: "12px 8px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>${Number(o.amount_usd).toFixed(2)}</td>
                                                <td style={{ padding: "12px 8px" }}>{statusPill(o.status)}</td>
                                                <td style={{ padding: "12px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                    {o.status !== "fulfilled" && o.status !== "cancelled" && (
                                                        <div style={{ display: "inline-flex", gap: 6 }}>
                                                            <button
                                                                type="button"
                                                                style={primaryBtn}
                                                                onClick={() => {
                                                                    setApprovingOrder(o)
                                                                    setOrdBrand("Visa")
                                                                    setOrdLabel(o.plan)
                                                                    setOrdBin6("")
                                                                    setOrdLast4("")
                                                                    setOrdHolder(o.user_name || "")
                                                                    setOrdRevealUrl("")
                                                                setOrdBtTokenId("")
                                                                    setOrdBalance("0")
                                                                    setOrdLimit("5000")
                                                                    setOrdNote("")
                                                                }}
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
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Customer</th>
                                        <th style={{ padding: "10px 8px" }}>Card</th>
                                        <th style={{ padding: "10px 8px" }}>Payment Proof</th>
                                        <th style={{ padding: "10px 8px" }}>Amount</th>
                                        <th style={{ padding: "10px 8px" }}>Status</th>
                                        <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.topups.map((t) => {
                                        const link = safeHttpsHref(t.tx_link)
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
                                                    <div style={{ fontWeight: 700 }}>${Number(t.requested_amount_usd).toFixed(2)}</div>
                                                    {t.verified_amount_usd !== null && (
                                                        <div style={{ fontSize: 12, color: C.successText }}>Credited: ${Number(t.verified_amount_usd).toFixed(2)}</div>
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
                                placeholder="Search name or email…"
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
                                    onClick={() => {
                                        setAddingCardUser(selectedCustomer)
                                        setMcBin6("")
                                        setMcLast4("")
                                        setMcHolder(selectedCustomer.name || "")
                                        setMcRevealUrl("")
                                                            setMcBtTokenId("")
                                        setMcLabel("Virtual Card")
                                        setMcBalance("0")
                                        setMcLimit("5000")
                                    }}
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
                                                    holderLabel={selectedCustomer.name}
                                                    status={c.status.toUpperCase()}
                                                    tierBadge="CARD"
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

                    {/* Step 3: Record Transaction (Simple Click Mode default + Optional Bulk Paste) */}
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
                                {/* Big pill type selector */}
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
                                    <div style={{ gridColumn: "span 2", minWidth: 200 }}>
                                        <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Merchant / Description</label>
                                        <input required value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="e.g., Google Cloud, ChatGPT Plus" style={inputStyle} />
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

                                {/* Quick preset amount buttons */}
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                                    <span style={{ fontSize: 12, color: C.muted, marginRight: 4 }}>Quick amounts:</span>
                                    {PRESET_AMOUNTS.map((p) => (
                                        <button key={p} type="button" onClick={() => setSAmount(String(p))} style={{ ...ghostBtn, padding: "5px 11px", fontSize: 12 }}>
                                            ${p}
                                        </button>
                                    ))}
                                </div>

                                {/* Live balance preview banner */}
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
                                    Paste one line per transaction. Example: <code>2026-12-22 | Google Cloud | -15.99 | completed</code>
                                </p>
                                <textarea
                                    rows={5}
                                    value={bulkText}
                                    onChange={(e) => setBulkText(e.target.value)}
                                    placeholder={"2026-12-22 | GOOGLE*CLOUD | -12.50 | completed\n2026-12-22 | ChatGPT Plus | -20.00 | completed\n2026-12-22 | Top-up credit | +100.00 | completed"}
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
                                        <div style={{ overflowX: "auto" }}>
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

                    {/* Recent Transactions with 1-Click Undo / Remove */}
                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 700 }}>Recent Transactions (with Undo)</h2>
                        {(data.transactions || []).length === 0 ? (
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No transactions recorded yet.</div>
                        ) : (
                            <div style={{ overflowX: "auto" }}>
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
                                        {(data.transactions || []).slice(0, 60).map((tx) => {
                                            const positive = tx.type === "deposit" || tx.type === "refund"
                                            const negative = tx.type === "card_spend" || tx.type === "fee"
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
                                                        <button
                                                            type="button"
                                                            onClick={() => requestUndoTxConfirm(tx)}
                                                            style={{ ...ghostBtn, padding: "5px 10px", fontSize: 12, color: C.dangerText, borderColor: C.dangerBorder }}
                                                        >
                                                            Undo
                                                        </button>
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
                                    onClick={() => {
                                        setAddingCardUser(data.users[0])
                                        setMcBrand("Visa")
                                        setMcLast4("")
                                        setMcLabel("Virtual Card")
                                        setMcBalance("0")
                                        setMcLimit("5000")
                                    }}
                                >
                                    + Manual Add Card
                                </button>
                            )}
                        </div>
                        {(data.cards || []).length === 0 ? (
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No cards issued yet.</div>
                        ) : (
                            <div style={{ overflowX: "auto" }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                    <thead>
                                        <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                            <th style={{ padding: "10px 8px" }}>Customer</th>
                                            <th style={{ padding: "10px 8px" }}>Card</th>
                                            <th style={{ padding: "10px 8px" }}>Balance</th>
                                            <th style={{ padding: "10px 8px" }}>Limit</th>
                                            <th style={{ padding: "10px 8px" }}>Status</th>
                                            <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(data.cards || []).map((c) => (
                                            <tr key={c.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                <td style={{ padding: "11px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{c.user_name || "Customer"}</div>
                                                    <div style={{ fontSize: 12, color: C.muted }}>{c.user_email}</div>
                                                </td>
                                                <td style={{ padding: "11px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{c.label}</div>
                                                    <div style={{ fontSize: 12, color: C.muted }}>{c.brand} •••• {c.last4} · Exp {String(c.exp_month).padStart(2, "0")}/{String(c.exp_year).slice(-2)}</div>
                                                </td>
                                                <td style={{ padding: "11px 8px", fontWeight: 700, color: C.primary, fontVariantNumeric: "tabular-nums" }}>
                                                    ${Number(c.balance_usd ?? 0).toFixed(2)}
                                                </td>
                                                <td style={{ padding: "11px 8px", fontVariantNumeric: "tabular-nums" }}>${Number(c.spending_limit_usd).toLocaleString()}</td>
                                                <td style={{ padding: "11px 8px" }}>{statusPill(c.status)}</td>
                                                <td style={{ padding: "11px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                    <div style={{ display: "inline-flex", gap: 6 }}>
                                                        <button
                                                            type="button"
                                                            style={primaryBtn}
                                                            onClick={() => {
                                                                setAdjustingCard(c)
                                                                setAdjMode("delta")
                                                                setAdjAmount("")
                                                                setAdjStatus(c.status === "frozen" || c.status === "expired" ? c.status : "active")
                                                                setAdjReason("")
                                                            }}
                                                        >
                                                            Adjust Balance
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
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div style={card}>
                        <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700 }}>Registered Customers ({data.users.length})</h2>
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Name</th>
                                        <th style={{ padding: "10px 8px" }}>Email</th>
                                        <th style={{ padding: "10px 8px" }}>Access</th>
                                        <th style={{ padding: "10px 8px" }}>KYC</th>
                                        <th style={{ padding: "10px 8px", textAlign: "right" }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.users.map((u) => (
                                        <tr key={u.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                            <td style={{ padding: "11px 8px", fontWeight: 600 }}>{u.name}</td>
                                            <td style={{ padding: "11px 8px", color: C.text }}>{u.email}</td>
                                            <td style={{ padding: "11px 8px" }}>{statusPill(u.role)}</td>
                                            <td style={{ padding: "11px 8px" }}>Tier {u.kyc_tier} · {statusPill(u.kyc_status)}</td>
                                            <td style={{ padding: "11px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                <div style={{ display: "inline-flex", gap: 6 }}>
                                                    <button
                                                        type="button"
                                                        style={ghostBtn}
                                                        onClick={() => {
                                                            setAddingCardUser(u)
                                                            setMcBrand("Visa")
                                                            setMcLast4("")
                                                            setMcLabel("Virtual Card")
                                                            setMcBalance("0")
                                                            setMcLimit("5000")
                                                        }}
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
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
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
                                        <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>{k.country} · {k.doc_type}</div>
                                        {k.note && <div style={{ fontSize: 12.5, color: C.text, marginTop: 4 }}>{k.note}</div>}
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        {statusPill(k.status)}
                                        {k.status === "pending" && (
                                            <>
                                                <button type="button" style={primaryBtn} disabled={busy} onClick={() => handleKycReview(k, "approved")}>Approve Tier 1</button>
                                                <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} disabled={busy} onClick={() => handleKycReview(k, "rejected")}>Reject</button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* SUPPORT TICKETS */}
            {tab === "tickets" && (
                <div style={card}>
                    {data.tickets.length === 0 ? (
                        <div style={{ padding: 32, textAlign: "center", color: C.muted, fontSize: 14 }}>No support tickets yet.</div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {data.tickets.map((t) => (
                                <div key={t.id} style={{ padding: 14, borderRadius: 12, background: C.surfaceMuted, border: `1px solid ${C.borderSoft}` }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                                        <div>
                                            <strong>{t.subject}</strong>
                                            <div style={{ fontSize: 12, color: C.muted }}>{t.user_name} ({t.user_email}) · {t.category}</div>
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
                                    <div style={{ fontSize: 13.5, color: C.text, lineHeight: 1.5 }}>{t.message}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* STAFF ACCESS TAB */}
            {tab === "staff" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={card}>
                        <h2 style={{ margin: "0 0 6px", fontSize: 17, fontWeight: 700 }}>Add a Team Member</h2>
                        <p style={{ margin: "0 0 14px", fontSize: 13.5, color: C.muted }}>
                            Ask your employee to sign up on <strong>vcartone.com</strong> first, then enter their email below to let them sign in at <strong>vcartone.com/ops</strong>.
                        </p>
                        <form onSubmit={(e) => void handleGrantStaff(e)} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <input
                                type="email"
                                required
                                value={staffEmail}
                                onChange={(e) => setStaffEmail(e.target.value)}
                                placeholder="employee@email.com"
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
            {approvingOrder && (
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                    <form onSubmit={requestApproveOrderConfirm} style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 13 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Issue Card for {approvingOrder.user_name || "Customer"}</h3>
                        <div style={{ fontSize: 12.5, color: C.muted }}>{approvingOrder.user_email} · {approvingOrder.plan} (${Number(approvingOrder.amount_usd).toFixed(2)})</div>

                        {/* Big Brand Click Buttons */}
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            {(["Visa", "Mastercard"] as const).map((b) => (
                                <button
                                    key={b}
                                    type="button"
                                    onClick={() => setOrdBrand(b)}
                                    style={{
                                        padding: "11px",
                                        borderRadius: 10,
                                        border: ordBrand === b ? `2px solid ${C.primary}` : `1px solid ${C.border}`,
                                        background: ordBrand === b ? C.primarySoft : C.surfaceMuted,
                                        color: ordBrand === b ? C.primary : C.text,
                                        fontWeight: 700,
                                        fontSize: 14,
                                        cursor: "pointer",
                                        fontFamily: C.font,
                                    }}
                                >
                                    {b}
                                </button>
                            ))}
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Last 4 digits of card number (NOT CVV)</label>
                                <input required maxLength={4} pattern="\d{4}" value={ordLast4} onChange={(e) => setOrdLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="e.g. 9674" style={{ ...inputStyle, fontWeight: 700, letterSpacing: "0.1em" }} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Expiry (MM / YY)</label>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                                    <select value={ordExpMonth} onChange={(e) => setOrdExpMonth(e.target.value)} style={inputStyle}>
                                        {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
                                            <option key={m} value={m}>{m.padStart(2, "0")}</option>
                                        ))}
                                    </select>
                                    <select value={ordExpYear} onChange={(e) => setOrdExpYear(e.target.value)} style={inputStyle}>
                                        {Array.from({ length: 12 }, (_, i) => String(2026 + i)).map((y) => (
                                            <option key={y} value={y}>{y.slice(-2)}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Starting Balance ($)</label>
                                <input required type="number" step="0.01" min={0} value={ordBalance} onChange={(e) => setOrdBalance(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Monthly Limit ($)</label>
                                <input required type="number" min={10} value={ordLimit} onChange={(e) => setOrdLimit(e.target.value)} style={inputStyle} />
                            </div>
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Label</label>
                            <input required value={ordLabel} onChange={(e) => setOrdLabel(e.target.value)} style={inputStyle} />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>BIN / First 6 digits (optional)</label>
                                <input maxLength={6} value={ordBin6} onChange={(e) => setOrdBin6(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="e.g. 456599" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Cardholder Name (optional)</label>
                                <input value={ordHolder} onChange={(e) => setOrdHolder(e.target.value)} placeholder="Name on card" style={inputStyle} />
                            </div>
                        </div>
                        <BasisTheoryCardTokenizer
                            tokenId={ordBtTokenId}
                            onTokenized={(meta) => {
                                setOrdBtTokenId(meta.btTokenId)
                                setOrdBrand(meta.brand)
                                if (meta.binFirst6) setOrdBin6(meta.binFirst6)
                                if (meta.last4) setOrdLast4(meta.last4)
                            }}
                            onClear={() => setOrdBtTokenId("")}
                        />
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Secure Reveal Link (optional, https://...)</label>
                            <input type="url" value={ordRevealUrl} onChange={(e) => setOrdRevealUrl(e.target.value)} placeholder="https://send.bitwarden.com/..." style={inputStyle} />
                            <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>Paste a Bitwarden Send / OneTimeSecret / PCI vault HTTPS link so the customer can open full card number &amp; CVV safely without storing them in D1.</div>
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                            <button type="button" style={ghostBtn} onClick={() => setApprovingOrder(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>Review &amp; Issue Card</button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: APPROVE & CREDIT TOP-UP */}
            {approvingTopup && (() => {
                const amt = Number(topVerifiedUsd || 0)
                const matchingCard = data.cards.find((c) => c.id === approvingTopup.card_id)
                const curBal = Number(matchingCard?.balance_usd ?? 0)
                const newBal = Number((curBal + amt).toFixed(2))
                const differs = Number.isFinite(amt) && Math.abs(amt - Number(approvingTopup.requested_amount_usd)) > 0.009
                const large = Number.isFinite(amt) && amt >= 500
                return (
                    <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                        <form onSubmit={requestApproveTopupConfirm} style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 13 }}>
                            <h3 style={{ margin: 0, fontSize: 18 }}>Approve &amp; Credit Balance</h3>
                            <div style={{ fontSize: 12.5, color: C.muted }}>
                                {approvingTopup.card_brand} •••• {approvingTopup.card_last4} · Requested: <strong>${Number(approvingTopup.requested_amount_usd).toFixed(2)}</strong>
                            </div>
                            <div>
                                <label style={{ fontSize: 12.5, fontWeight: 600, display: "block", marginBottom: 5 }}>Verified Amount to Add ($ USD)</label>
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
                                        ? `Warning: This differs from the customer's requested $${Number(approvingTopup.requested_amount_usd).toFixed(2)}.`
                                        : `Warning: Large credit ($${amt.toFixed(2)}). Double-check the payment link first.`}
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
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                    <form onSubmit={requestManualCreateCardConfirm} style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 13 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Manual Add Card</h3>
                        <div style={{ fontSize: 12.5, color: C.muted }}>
                            Attaching to: <strong>{addingCardUser.name}</strong> ({addingCardUser.email})
                        </div>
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
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Last 4 digits of card number (NOT CVV)</label>
                                <input required maxLength={4} pattern="\d{4}" value={mcLast4} onChange={(e) => setMcLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="e.g. 9674" style={{ ...inputStyle, fontWeight: 700, letterSpacing: "0.1em" }} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Expiry (MM / YY)</label>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                                    <select value={mcExpMonth} onChange={(e) => setMcExpMonth(e.target.value)} style={inputStyle}>
                                        {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => (
                                            <option key={m} value={m}>{m.padStart(2, "0")}</option>
                                        ))}
                                    </select>
                                    <select value={mcExpYear} onChange={(e) => setMcExpYear(e.target.value)} style={inputStyle}>
                                        {Array.from({ length: 12 }, (_, i) => String(2026 + i)).map((y) => (
                                            <option key={y} value={y}>{y.slice(-2)}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Starting Balance ($)</label>
                                <input required type="number" step="0.01" value={mcBalance} onChange={(e) => setMcBalance(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Spending Limit ($)</label>
                                <input required type="number" min={10} value={mcLimit} onChange={(e) => setMcLimit(e.target.value)} style={inputStyle} />
                            </div>
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Label</label>
                            <input required value={mcLabel} onChange={(e) => setMcLabel(e.target.value)} style={inputStyle} />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>BIN / First 6 digits (optional)</label>
                                <input maxLength={6} value={mcBin6} onChange={(e) => setMcBin6(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="e.g. 456599" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Cardholder Name (optional)</label>
                                <input value={mcHolder} onChange={(e) => setMcHolder(e.target.value)} placeholder="Name on card" style={inputStyle} />
                            </div>
                        </div>
                        <BasisTheoryCardTokenizer
                            tokenId={mcBtTokenId}
                            onTokenized={(meta) => {
                                setMcBtTokenId(meta.btTokenId)
                                setMcBrand(meta.brand)
                                if (meta.binFirst6) setMcBin6(meta.binFirst6)
                                if (meta.last4) setMcLast4(meta.last4)
                            }}
                            onClear={() => setMcBtTokenId("")}
                        />
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Secure Reveal Link (optional, https://...)</label>
                            <input type="url" value={mcRevealUrl} onChange={(e) => setMcRevealUrl(e.target.value)} placeholder="https://send.bitwarden.com/..." style={inputStyle} />
                            <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>Paste a Bitwarden Send / OneTimeSecret / PCI vault HTTPS link so the customer can open full card number &amp; CVV safely without storing them in D1.</div>
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                            <button type="button" style={ghostBtn} onClick={() => setAddingCardUser(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>Review &amp; Attach Card</button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: ADJUST CARD BALANCE & STATUS */}
            {adjustingCard && (() => {
                const cur = Number(adjustingCard.balance_usd ?? 0)
                const raw = adjAmount === "" ? null : Number(adjAmount)
                const next = raw === null ? cur : adjMode === "delta" ? Number((cur + raw).toFixed(2)) : Number(raw.toFixed(2))
                const delta = Number((next - cur).toFixed(2))
                return (
                    <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                        <form onSubmit={requestAdjustBalanceConfirm} style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 13 }}>
                            <h3 style={{ margin: 0, fontSize: 18 }}>Adjust Balance &amp; Status</h3>
                            <div style={{ fontSize: 12.5, color: C.muted }}>
                                {adjustingCard.label} · {adjustingCard.brand} •••• {adjustingCard.last4}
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
                                    {adjMode === "delta" ? "Amount to Add or Deduct (use − to subtract)" : "Exact New Balance ($ USD)"}
                                </label>
                                <input type="number" step="0.01" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="e.g., 50 or -15.50" style={{ ...inputStyle, fontSize: 20, fontWeight: 700 }} />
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
                            <div style={{ padding: "11px 14px", borderRadius: 10, background: C.primarySoft, border: "1px solid #BFDBFE", fontSize: 14, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                                Current: ${cur.toFixed(2)} {delta >= 0 ? "+" : "−"} ${Math.abs(delta).toFixed(2)} → New Balance: ${next.toFixed(2)}
                            </div>
                            {Math.abs(delta) >= 500 && (
                                <div style={{ padding: "10px 12px", borderRadius: 10, background: C.warnBg, border: `1px solid ${C.warnBorder}`, color: C.warnText, fontSize: 12.5, fontWeight: 600 }}>
                                    Warning: Large balance change ({delta >= 0 ? "+" : ""}${delta.toFixed(2)}). Please double-check.
                                </div>
                            )}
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
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Reason Note (optional)</label>
                                <input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Daily reconciliation" style={inputStyle} />
                            </div>
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                                <button type="button" style={ghostBtn} onClick={() => setAdjustingCard(null)}>Cancel</button>
                                <button type="submit" disabled={busy} style={primaryBtn}>Review &amp; Save</button>
                            </div>
                        </form>
                    </div>
                )
            })()}

            {/* UNIVERSAL CONFIRMATION DIALOG */}
            {confirmDialog && (
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.65)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1100 }}>
                    <div style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 14 }}>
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
