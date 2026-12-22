import { type CSSProperties, type FormEvent, useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { apiRequest, fetchSession } from "./vcartoneStore"

type OpsTab = "orders" | "topups" | "transactions" | "kyc" | "tickets" | "users"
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
    const style = ["fulfilled", "approved", "resolved", "active", "verified", "completed"].includes(s)
        ? { bg: C.successBg, color: C.successText, border: C.successBorder }
        : ["pending", "pending_review", "awaiting_payment", "open", "in_progress"].includes(s)
          ? { bg: C.warnBg, color: C.warnText, border: C.warnBorder }
          : ["cancelled", "rejected", "failed", "closed", "suspended", "frozen", "expired"].includes(s)
            ? { bg: C.dangerBg, color: C.dangerText, border: C.dangerBorder }
            : { bg: C.primarySoft, color: C.primary, border: "#BFDBFE" }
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
            {status.replace(/_/g, " ")}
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
    const [forbidden, setForbidden] = useState(false)
    const [data, setData] = useState<OpsOverview | null>(null)
    const [tab, setTab] = useState<OpsTab>("orders")
    const [msg, setMsg] = useState("")
    const [err, setErr] = useState("")
    const [busy, setBusy] = useState(false)

    // Order approval modal
    const [approvingOrder, setApprovingOrder] = useState<OpsOrder | null>(null)
    const [ordBrand, setOrdBrand] = useState<"Visa" | "Mastercard">("Visa")
    const [ordLast4, setOrdLast4] = useState("")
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
    const [mcLast4, setMcLast4] = useState("")
    const [mcExpMonth, setMcExpMonth] = useState("12")
    const [mcExpYear, setMcExpYear] = useState("2029")
    const [mcLabel, setMcLabel] = useState("Virtual Card")
    const [mcBalance, setMcBalance] = useState("0")
    const [mcLimit, setMcLimit] = useState("5000")

    // Adjust Card Balance modal
    const [adjustingCard, setAdjustingCard] = useState<OpsCard | null>(null)
    const [adjMode, setAdjMode] = useState<"set" | "delta">("set")
    const [adjAmount, setAdjAmount] = useState("")
    const [adjStatus, setAdjStatus] = useState<"active" | "frozen" | "expired">("active")
    const [adjReason, setAdjReason] = useState("")

    // Manual Transactions & Paste state
    const [txUserId, setTxUserId] = useState("")
    const [txCardId, setTxCardId] = useState("")
    const [txAdjustBal, setTxAdjustBal] = useState(true)
    const [sDesc, setSDesc] = useState("")
    const [sType, setSType] = useState<TxType>("card_spend")
    const [sAmount, setSAmount] = useState("")
    const [sStatus, setSStatus] = useState<TxStatus>("completed")
    const [sDate, setSDate] = useState("")
    const [bulkText, setBulkText] = useState("")

    const parsedPreview = useMemo(() => parseBulkLines(bulkText), [bulkText])

    const customerCards = useMemo(() => {
        if (!data || !txUserId) return []
        return (data.cards || []).filter((c) => c.user_id === txUserId)
    }, [data, txUserId])

    const previewNetDelta = useMemo(() => {
        return Number(
            parsedPreview
                .filter((r) => r.status === "completed")
                .reduce((sum, r) => sum + (r.type === "deposit" || r.type === "refund" ? r.amountUsd : -r.amountUsd), 0)
                .toFixed(2)
        )
    }, [parsedPreview])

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
        padding: "9px 16px",
        borderRadius: 10,
        border: "none",
        background: C.primary,
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: C.font,
    }

    const ghostBtn: CSSProperties = {
        padding: "8px 14px",
        borderRadius: 10,
        border: `1px solid ${C.border}`,
        background: C.surface,
        color: C.ink,
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: C.font,
        textDecoration: "none",
    }

    const loadOverview = async () => {
        const res = await apiRequest<OpsOverview>("/api/operator/overview")
        if (res.status === 401) {
            navigate("/login", { replace: true })
            return
        }
        if (res.status === 403) {
            setForbidden(true)
            setChecking(false)
            return
        }
        if (res.ok) {
            setData(res.data)
            if (!txUserId && res.data.users.length > 0) {
                setTxUserId(res.data.users[0].id)
            }
        } else {
            setErr(res.error || "Unable to load operator console.")
        }
        setChecking(false)
    }

    useEffect(() => {
        void (async () => {
            const session = await fetchSession()
            if (!session.authenticated || !session.user) {
                navigate("/login", { replace: true })
                return
            }
            if (session.user.role !== "admin") {
                setForbidden(true)
                setChecking(false)
                return
            }
            await loadOverview()
        })()
    }, [])

    const handleApproveOrder = async (e: FormEvent) => {
        e.preventDefault()
        if (!approvingOrder) return
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/orders/approve", {
            method: "POST",
            body: JSON.stringify({
                order_id: approvingOrder.id,
                brand: ordBrand,
                last4: ordLast4,
                exp_month: Number(ordExpMonth),
                exp_year: Number(ordExpYear),
                label: ordLabel || approvingOrder.plan,
                initial_balance_usd: Number(ordBalance || 0),
                spending_limit_usd: Number(ordLimit || 5000),
                note: ordNote,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to approve order.")
        setMsg(`Order ${approvingOrder.id} approved and card issued.`)
        setApprovingOrder(null)
        await loadOverview()
    }

    const handleRejectOrder = async (orderId: string) => {
        const note = window.prompt("Optional reason for rejecting this order:") ?? ""
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/orders/reject", {
            method: "POST",
            body: JSON.stringify({ order_id: orderId, note }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to reject order.")
        setMsg(`Order ${orderId} rejected.`)
        await loadOverview()
    }

    const handleApproveTopup = async (e: FormEvent) => {
        e.preventDefault()
        if (!approvingTopup) return
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/topups/approve", {
            method: "POST",
            body: JSON.stringify({
                topup_id: approvingTopup.id,
                verified_amount_usd: Number(topVerifiedUsd),
                note: topNote,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to approve top-up.")
        setMsg(`Top-up ${approvingTopup.id} approved and balance credited.`)
        setApprovingTopup(null)
        await loadOverview()
    }

    const handleRejectTopup = async (topupId: string) => {
        const note = window.prompt("Optional reason for rejecting this top-up:") ?? ""
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/topups/reject", {
            method: "POST",
            body: JSON.stringify({ topup_id: topupId, note }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to reject top-up.")
        setMsg(`Top-up ${topupId} rejected.`)
        await loadOverview()
    }

    const handleKycReview = async (kycId: string, decision: "approved" | "rejected") => {
        const note = window.prompt(`Optional note for ${decision}:`) ?? ""
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/kyc/review", {
            method: "POST",
            body: JSON.stringify({ kyc_id: kycId, decision, note }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to review KYC.")
        setMsg(`KYC request ${kycId} ${decision}.`)
        await loadOverview()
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
        setMsg(`Ticket ${ticketId} marked ${status}.`)
        await loadOverview()
    }

    const handleManualCreateCard = async (e: FormEvent) => {
        e.preventDefault()
        if (!addingCardUser) return
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest("/api/operator/cards/manual-create", {
            method: "POST",
            body: JSON.stringify({
                user_id: addingCardUser.id,
                brand: mcBrand,
                last4: mcLast4,
                exp_month: Number(mcExpMonth),
                exp_year: Number(mcExpYear),
                label: mcLabel,
                balance_usd: Number(mcBalance || 0),
                spending_limit_usd: Number(mcLimit || 5000),
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to add card.")
        setMsg(`Added ${mcBrand} •••• ${mcLast4} to ${addingCardUser.email}.`)
        setAddingCardUser(null)
        await loadOverview()
    }

    const handleAdjustBalance = async (e: FormEvent) => {
        e.preventDefault()
        if (!adjustingCard) return
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest<{ card?: { balance_usd: number; status: string } }>("/api/operator/cards/adjust-balance", {
            method: "POST",
            body: JSON.stringify({
                card_id: adjustingCard.id,
                mode: adjMode,
                balance_usd: adjAmount === "" ? undefined : Number(adjAmount),
                status: adjStatus,
                reason: adjReason,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to adjust card balance.")
        setMsg(`Updated ${adjustingCard.brand} •••• ${adjustingCard.last4} — new balance $${Number(res.data.card?.balance_usd ?? 0).toFixed(2)} (${res.data.card?.status || adjStatus}).`)
        setAdjustingCard(null)
        await loadOverview()
    }

    const handleSingleTxSubmit = async (e: FormEvent) => {
        e.preventDefault()
        if (!txUserId) return setErr("Please select a customer.")
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest<{ insertedCount?: number; updatedBalanceUsd?: number | null }>("/api/operator/transactions/add", {
            method: "POST",
            body: JSON.stringify({
                user_id: txUserId,
                card_id: txCardId || undefined,
                adjust_card_balance: txAdjustBal && Boolean(txCardId),
                description: sDesc,
                type: sType,
                amount_usd: Number(sAmount),
                status: sStatus,
                date: sDate || undefined,
            }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Failed to add transaction.")
        const balSuffix = res.data.updatedBalanceUsd != null ? ` Updated card balance: $${Number(res.data.updatedBalanceUsd).toFixed(2)}.` : ""
        setMsg(`Transaction added to customer profile.${balSuffix}`)
        setSDesc("")
        setSAmount("")
        await loadOverview()
    }

    const handleBulkImport = async () => {
        if (!txUserId) return setErr("Please select a customer.")
        if (parsedPreview.length === 0) return setErr("No valid transaction lines found to import.")
        setBusy(true)
        setErr("")
        setMsg("")
        const res = await apiRequest<{ insertedCount?: number; balanceDeltaUsd?: number; updatedBalanceUsd?: number | null }>(
            "/api/operator/transactions/add",
            {
                method: "POST",
                body: JSON.stringify({
                    user_id: txUserId,
                    card_id: txCardId || undefined,
                    adjust_card_balance: txAdjustBal && Boolean(txCardId),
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
        const balSuffix = res.data.updatedBalanceUsd != null ? ` Updated card balance: $${Number(res.data.updatedBalanceUsd).toFixed(2)}.` : ""
        setMsg(`Imported ${res.data.insertedCount ?? parsedPreview.length} transactions.${balSuffix}`)
        setBulkText("")
        await loadOverview()
    }

    if (checking) {
        return (
            <div style={{ maxWidth: 1120, margin: "0 auto", padding: "72px 24px", textAlign: "center", fontFamily: C.font, color: C.muted }}>
                Verifying operator access…
            </div>
        )
    }

    if (forbidden) {
        return (
            <div style={{ maxWidth: 520, margin: "64px auto", padding: "0 20px", fontFamily: C.font }}>
                <div style={{ ...card, textAlign: "center", padding: "44px 28px" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.dangerText, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 8 }}>
                        403 · Access Denied
                    </div>
                    <h1 style={{ margin: "0 0 10px", fontSize: 24, color: C.ink }}>Operator access required</h1>
                    <p style={{ margin: "0 0 22px", fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
                        Your account does not have operator privileges for this console.
                    </p>
                    <Link to="/account" style={{ ...primaryBtn, textDecoration: "none", display: "inline-block" }}>
                        Go to My Account
                    </Link>
                </div>
            </div>
        )
    }

    if (!data) {
        return (
            <div style={{ maxWidth: 720, margin: "64px auto", padding: "0 20px", fontFamily: C.font, color: C.dangerText }}>
                {err || "Unable to load operator console."}
            </div>
        )
    }

    const tabs: Array<{ key: OpsTab; label: string; count?: number }> = [
        { key: "orders", label: "Card Orders", count: data.stats.pendingOrders },
        { key: "topups", label: "Top-Up Requests", count: data.stats.pendingTopups },
        { key: "transactions", label: "Transactions & Paste", count: (data.transactions || []).length },
        { key: "users", label: "Users & Cards", count: data.stats.totalCards },
        { key: "kyc", label: "KYC Reviews", count: data.stats.pendingKyc },
        { key: "tickets", label: "Support Tickets", count: data.stats.openTickets },
    ]

    return (
        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 20px 64px", fontFamily: C.font, color: C.ink }}>
            {/* Top Bar */}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 22 }}>
                <div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, letterSpacing: "0.1em", textTransform: "uppercase" }}>
                        Operator Console
                    </div>
                    <h1 style={{ margin: "4px 0 4px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.025em" }}>
                        Payment Verification & Card Management
                    </h1>
                    <p style={{ margin: 0, fontSize: 14, color: C.muted }}>
                        Review payment links, issue masked cards, adjust balances, and paste daily transactions into customer profiles.
                    </p>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                    <button type="button" onClick={() => void loadOverview()} style={ghostBtn}>Refresh</button>
                    <Link to="/account" style={ghostBtn}>My Account</Link>
                </div>
            </div>

            {/* KPI Strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 14, marginBottom: 22 }}>
                <div style={{ ...card, padding: "16px 20px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending Orders</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingOrders}</div>
                </div>
                <div style={{ ...card, padding: "16px 20px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending Top-Ups</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingTopups}</div>
                </div>
                <div style={{ ...card, padding: "16px 20px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Pending KYC</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.pendingKyc}</div>
                </div>
                <div style={{ ...card, padding: "16px 20px" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>Issued Cards</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{data.stats.totalCards}</div>
                </div>
                <div style={{ ...card, padding: "16px 20px" }}>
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

            {err && <div style={{ marginBottom: 16, padding: "11px 14px", borderRadius: 10, background: C.dangerBg, border: `1px solid ${C.dangerBorder}`, color: C.dangerText, fontSize: 13.5 }}>{err}</div>}
            {msg && <div style={{ marginBottom: 16, padding: "11px 14px", borderRadius: 10, background: C.successBg, border: `1px solid ${C.successBorder}`, color: C.successText, fontSize: 13.5 }}>{msg}</div>}

            {/* CARD ORDERS */}
            {tab === "orders" && (
                <div style={card}>
                    {data.orders.length === 0 ? (
                        <div style={{ padding: 32, textAlign: "center", color: C.muted, fontSize: 14 }}>No orders found.</div>
                    ) : (
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Order / Customer</th>
                                        <th style={{ padding: "10px 8px" }}>Plan & Network</th>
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
                                                    <div style={{ fontWeight: 600, fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{o.id}</div>
                                                    <div style={{ color: C.text }}>{o.user_name || "User"}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{o.user_email}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{o.plan}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{o.network}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px", maxWidth: 220, wordBreak: "break-all" }}>
                                                    {link && (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, fontWeight: 600, textDecoration: "underline", display: "inline-block", marginBottom: 4 }}>
                                                            Open Explorer Link ↗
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
                                                                    setOrdLabel(o.plan)
                                                                    setOrdLast4("")
                                                                    setOrdBalance("0")
                                                                    setOrdLimit("5000")
                                                                    setOrdNote("")
                                                                }}
                                                            >
                                                                Approve & Issue
                                                            </button>
                                                            <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} onClick={() => void handleRejectOrder(o.id)}>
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
                        <div style={{ padding: 32, textAlign: "center", color: C.muted, fontSize: 14 }}>No top-up requests yet.</div>
                    ) : (
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Top-Up / Customer</th>
                                        <th style={{ padding: "10px 8px" }}>Card</th>
                                        <th style={{ padding: "10px 8px" }}>Payment Proof</th>
                                        <th style={{ padding: "10px 8px" }}>Requested / Verified</th>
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
                                                    <div style={{ fontWeight: 600, fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{t.id}</div>
                                                    <div style={{ color: C.text }}>{t.user_name || "User"}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{t.user_email}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px" }}>
                                                    <div style={{ fontWeight: 600 }}>{t.card_label || t.card_id}</div>
                                                    <div style={{ color: C.muted, fontSize: 12 }}>{t.card_brand} •••• {t.card_last4} · {t.network}</div>
                                                </td>
                                                <td style={{ padding: "12px 8px", maxWidth: 220, wordBreak: "break-all" }}>
                                                    {link && (
                                                        <a href={link} target="_blank" rel="noopener noreferrer" style={{ color: C.primary, fontWeight: 600, textDecoration: "underline", display: "inline-block", marginBottom: 4 }}>
                                                            Open Explorer Link ↗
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
                                                                Approve & Credit
                                                            </button>
                                                            <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} onClick={() => void handleRejectTopup(t.id)}>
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

            {/* TRANSACTIONS & BULK PASTE */}
            {tab === "transactions" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    {/* Customer & Card Selector */}
                    <div style={card}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, alignItems: "end" }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Customer Profile</label>
                                <select
                                    value={txUserId}
                                    onChange={(e) => {
                                        setTxUserId(e.target.value)
                                        setTxCardId("")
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
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Target Card (optional)</label>
                                <select value={txCardId} onChange={(e) => setTxCardId(e.target.value)} style={inputStyle}>
                                    <option value="">No specific card</option>
                                    {customerCards.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.brand} •••• {c.last4} — {c.label} (${Number(c.balance_usd ?? 0).toFixed(2)})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: C.text, paddingBottom: 10, cursor: "pointer" }}>
                                <input type="checkbox" checked={txAdjustBal} onChange={(e) => setTxAdjustBal(e.target.checked)} disabled={!txCardId} />
                                Auto-adjust card balance on completed rows
                            </label>
                        </div>
                    </div>

                    {/* Bulk Paste Box */}
                    <div style={card}>
                        <h2 style={{ margin: "0 0 6px", fontSize: 17, fontWeight: 700 }}>Bulk Paste Daily Transactions</h2>
                        <p style={{ margin: "0 0 12px", fontSize: 13, color: C.muted }}>
                            Paste one transaction per line (comma, pipe <code>|</code>, or tab separated). Example:<br />
                            <code>2026-12-22 | Google Cloud | -15.99 | completed</code> &nbsp;or&nbsp; <code>ChatGPT Plus, 20.00, completed, 2026-12-22</code>
                        </p>
                        <textarea
                            rows={5}
                            value={bulkText}
                            onChange={(e) => setBulkText(e.target.value)}
                            placeholder={"2026-12-22 | GOOGLE*CLOUD | -12.50 | completed\n2026-12-22 | ChatGPT Plus | -20.00 | completed\n2026-12-22 | Top-up credit | +100.00 | completed"}
                            style={{ ...inputStyle, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12.5, resize: "vertical" }}
                        />

                        {parsedPreview.length > 0 && (
                            <div style={{ marginTop: 14, borderTop: `1px solid ${C.borderSoft}`, paddingTop: 14 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                                        Preview: {parsedPreview.length} {parsedPreview.length === 1 ? "row" : "rows"}
                                        {txAdjustBal && txCardId && (
                                            <span style={{ marginLeft: 10, color: previewNetDelta >= 0 ? C.successText : C.dangerText, fontSize: 12.5 }}>
                                                (Net balance impact: {previewNetDelta >= 0 ? "+" : ""}${previewNetDelta.toFixed(2)})
                                            </span>
                                        )}
                                    </div>
                                    <div style={{ display: "flex", gap: 8 }}>
                                        <button type="button" style={ghostBtn} onClick={() => setBulkText("")}>Clear</button>
                                        <button type="button" disabled={busy} style={primaryBtn} onClick={() => void handleBulkImport()}>
                                            {busy ? "Importing…" : `Import ${parsedPreview.length} to Customer Profile`}
                                        </button>
                                    </div>
                                </div>
                                <div style={{ overflowX: "auto" }}>
                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                                        <thead>
                                            <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted }}>
                                                <th style={{ padding: "7px 8px" }}>Merchant / Description</th>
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
                                                    <td style={{ padding: "7px 8px", textAlign: "right", fontWeight: 700, color: r.type === "deposit" || r.type === "refund" ? C.successText : C.dangerText, fontVariantNumeric: "tabular-nums" }}>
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

                    {/* Single Entry Form */}
                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 700 }}>Quick Single Transaction Entry</h2>
                        <form onSubmit={(e) => void handleSingleTxSubmit(e)} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: 10, alignItems: "end" }}>
                            <div style={{ gridColumn: "span 2", minWidth: 200 }}>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Merchant / Description</label>
                                <input required value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="e.g., GOOGLE*CLOUD" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Type</label>
                                <select value={sType} onChange={(e) => setSType(e.target.value as TxType)} style={inputStyle}>
                                    <option value="card_spend">Card Spend</option>
                                    <option value="deposit">Deposit / Top-Up</option>
                                    <option value="refund">Refund</option>
                                    <option value="fee">Fee</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Amount (USD)</label>
                                <input required type="number" step="0.01" min="0.01" value={sAmount} onChange={(e) => setSAmount(e.target.value)} placeholder="15.99" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Status</label>
                                <select value={sStatus} onChange={(e) => setSStatus(e.target.value as TxStatus)} style={inputStyle}>
                                    <option value="completed">Completed</option>
                                    <option value="pending">Pending</option>
                                    <option value="failed">Failed</option>
                                    <option value="refunded">Refunded</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Date (optional)</label>
                                <input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <button type="submit" disabled={busy} style={{ ...primaryBtn, width: "100%", padding: "10px 14px" }}>
                                    {busy ? "Saving…" : "Add Entry"}
                                </button>
                            </div>
                        </form>
                    </div>

                    {/* Recent Transactions Log */}
                    <div style={card}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 700 }}>Recent Transactions (All Customers)</h2>
                        {(data.transactions || []).length === 0 ? (
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>No transactions recorded yet.</div>
                        ) : (
                            <div style={{ overflowX: "auto" }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                    <thead>
                                        <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                            <th style={{ padding: "8px" }}>Customer</th>
                                            <th style={{ padding: "8px" }}>Description</th>
                                            <th style={{ padding: "8px" }}>Card / Network</th>
                                            <th style={{ padding: "8px" }}>Date</th>
                                            <th style={{ padding: "8px" }}>Status</th>
                                            <th style={{ padding: "8px", textAlign: "right" }}>Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(data.transactions || []).slice(0, 60).map((tx) => {
                                            const positive = tx.type === "deposit" || tx.type === "refund"
                                            const negative = tx.type === "card_spend" || tx.type === "fee"
                                            return (
                                                <tr key={tx.id} style={{ borderBottom: `1px solid ${C.borderSoft}` }}>
                                                    <td style={{ padding: "10px 8px" }}>
                                                        <div style={{ fontWeight: 600 }}>{tx.user_name || "User"}</div>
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
                    {/* Issued Cards Management */}
                    <div style={card}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Issued Cards ({(data.cards || []).length})</h2>
                            {data.users.length > 0 && (
                                <button
                                    type="button"
                                    style={primaryBtn}
                                    onClick={() => {
                                        setAddingCardUser(data.users[0])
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
                            <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 14 }}>
                                No cards issued yet. Use <strong>+ Manual Add Card</strong> above or approve a card order.
                            </div>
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
                                                    <div style={{ fontWeight: 600 }}>{c.user_name || "User"}</div>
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
                                                                setAdjMode("set")
                                                                setAdjAmount(String(Number(c.balance_usd ?? 0).toFixed(2)))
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

                    {/* Users Directory */}
                    <div style={card}>
                        <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 700 }}>Registered Users ({data.users.length})</h2>
                        <div style={{ overflowX: "auto" }}>
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `1px solid ${C.border}`, textAlign: "left", color: C.muted, fontSize: 12 }}>
                                        <th style={{ padding: "10px 8px" }}>Name</th>
                                        <th style={{ padding: "10px 8px" }}>Email</th>
                                        <th style={{ padding: "10px 8px" }}>Role</th>
                                        <th style={{ padding: "10px 8px" }}>KYC</th>
                                        <th style={{ padding: "10px 8px" }}>Joined</th>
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
                                            <td style={{ padding: "11px 8px", color: C.muted }}>{new Date(u.created_at).toLocaleDateString()}</td>
                                            <td style={{ padding: "11px 8px", textAlign: "right", whiteSpace: "nowrap" }}>
                                                <div style={{ display: "inline-flex", gap: 6 }}>
                                                    <button
                                                        type="button"
                                                        style={ghostBtn}
                                                        onClick={() => {
                                                            setAddingCardUser(u)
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
                                                            setTab("transactions")
                                                        }}
                                                    >
                                                        Paste TX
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
                                        <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>{k.country} · {k.doc_type} · {k.id}</div>
                                        {k.note && <div style={{ fontSize: 12.5, color: C.text, marginTop: 4 }}>{k.note}</div>}
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        {statusPill(k.status)}
                                        {k.status === "pending" && (
                                            <>
                                                <button type="button" style={primaryBtn} disabled={busy} onClick={() => void handleKycReview(k.id, "approved")}>Approve Tier 1</button>
                                                <button type="button" style={{ ...ghostBtn, color: C.dangerText, borderColor: C.dangerBorder }} disabled={busy} onClick={() => void handleKycReview(k.id, "rejected")}>Reject</button>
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
                                            <div style={{ fontSize: 12, color: C.muted }}>{t.user_name} ({t.user_email}) · {t.category} · {t.id}</div>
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

            {/* MODAL: APPROVE & ISSUE CARD */}
            {approvingOrder && (
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                    <form onSubmit={(e) => void handleApproveOrder(e)} style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Approve & Issue Card</h3>
                        <div style={{ fontSize: 12.5, color: C.muted }}>Order {approvingOrder.id} · ${Number(approvingOrder.amount_usd).toFixed(2)} USD</div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Brand</label>
                                <select value={ordBrand} onChange={(e) => setOrdBrand(e.target.value as "Visa" | "Mastercard")} style={inputStyle}>
                                    <option value="Visa">Visa</option>
                                    <option value="Mastercard">Mastercard</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Last 4 digits (no PAN/CVV)</label>
                                <input required maxLength={4} pattern="\d{4}" value={ordLast4} onChange={(e) => setOrdLast4(e.target.value.replace(/\D/g, ""))} placeholder="1234" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Exp Month (1-12)</label>
                                <input required type="number" min={1} max={12} value={ordExpMonth} onChange={(e) => setOrdExpMonth(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Exp Year (4-digit)</label>
                                <input required type="number" min={2026} max={2045} value={ordExpYear} onChange={(e) => setOrdExpYear(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Initial Balance (USD)</label>
                                <input required type="number" step="0.01" min={0} value={ordBalance} onChange={(e) => setOrdBalance(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Spending Limit (USD)</label>
                                <input required type="number" min={10} value={ordLimit} onChange={(e) => setOrdLimit(e.target.value)} style={inputStyle} />
                            </div>
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Label</label>
                            <input required value={ordLabel} onChange={(e) => setOrdLabel(e.target.value)} style={inputStyle} />
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Note (optional)</label>
                            <input value={ordNote} onChange={(e) => setOrdNote(e.target.value)} style={inputStyle} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                            <button type="button" style={ghostBtn} onClick={() => setApprovingOrder(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>{busy ? "Issuing…" : "Confirm & Issue Card"}</button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: APPROVE & CREDIT TOP-UP */}
            {approvingTopup && (
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                    <form onSubmit={(e) => void handleApproveTopup(e)} style={{ ...card, width: "100%", maxWidth: 440, display: "flex", flexDirection: "column", gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Approve & Credit Balance</h3>
                        <div style={{ fontSize: 12.5, color: C.muted }}>
                            {approvingTopup.id} · {approvingTopup.card_brand} •••• {approvingTopup.card_last4} (Requested: ${Number(approvingTopup.requested_amount_usd).toFixed(2)})
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Verified Amount to Credit (USD)</label>
                            <input required type="number" step="0.01" min="0.01" value={topVerifiedUsd} onChange={(e) => setTopVerifiedUsd(e.target.value)} style={inputStyle} />
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Operator Note (optional)</label>
                            <input value={topNote} onChange={(e) => setTopNote(e.target.value)} placeholder="Verified on-chain" style={inputStyle} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                            <button type="button" style={ghostBtn} onClick={() => setApprovingTopup(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>{busy ? "Crediting…" : "Credit Balance"}</button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: MANUAL ADD CARD */}
            {addingCardUser && (
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                    <form onSubmit={(e) => void handleManualCreateCard(e)} style={{ ...card, width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Manual Add Card</h3>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Customer</label>
                            <select
                                value={addingCardUser.id}
                                onChange={(e) => {
                                    const found = data.users.find((u) => u.id === e.target.value)
                                    if (found) setAddingCardUser(found)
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
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Brand</label>
                                <select value={mcBrand} onChange={(e) => setMcBrand(e.target.value as "Visa" | "Mastercard")} style={inputStyle}>
                                    <option value="Visa">Visa</option>
                                    <option value="Mastercard">Mastercard</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Last 4 digits (no PAN/CVV)</label>
                                <input required maxLength={4} pattern="\d{4}" value={mcLast4} onChange={(e) => setMcLast4(e.target.value.replace(/\D/g, ""))} placeholder="1234" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Exp Month (1-12)</label>
                                <input required type="number" min={1} max={12} value={mcExpMonth} onChange={(e) => setMcExpMonth(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Exp Year (4-digit)</label>
                                <input required type="number" min={2025} max={2050} value={mcExpYear} onChange={(e) => setMcExpYear(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Initial Balance (USD)</label>
                                <input required type="number" step="0.01" value={mcBalance} onChange={(e) => setMcBalance(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Spending Limit (USD)</label>
                                <input required type="number" min={10} value={mcLimit} onChange={(e) => setMcLimit(e.target.value)} style={inputStyle} />
                            </div>
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Label</label>
                            <input required value={mcLabel} onChange={(e) => setMcLabel(e.target.value)} style={inputStyle} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                            <button type="button" style={ghostBtn} onClick={() => setAddingCardUser(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>{busy ? "Saving…" : "Attach Card"}</button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: ADJUST CARD BALANCE & STATUS */}
            {adjustingCard && (
                <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, zIndex: 1000 }}>
                    <form onSubmit={(e) => void handleAdjustBalance(e)} style={{ ...card, width: "100%", maxWidth: 440, display: "flex", flexDirection: "column", gap: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 18 }}>Adjust Card Balance & Status</h3>
                        <div style={{ fontSize: 12.5, color: C.muted }}>
                            {adjustingCard.label} · {adjustingCard.brand} •••• {adjustingCard.last4} (Current: ${Number(adjustingCard.balance_usd ?? 0).toFixed(2)})
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Mode</label>
                                <select value={adjMode} onChange={(e) => setAdjMode(e.target.value as "set" | "delta")} style={inputStyle}>
                                    <option value="set">Set exact balance</option>
                                    <option value="delta">Add / deduct (+/-)</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Amount (USD)</label>
                                <input type="number" step="0.01" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="e.g., 150.00" style={inputStyle} />
                            </div>
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Card Status</label>
                            <select value={adjStatus} onChange={(e) => setAdjStatus(e.target.value as "active" | "frozen" | "expired")} style={inputStyle}>
                                <option value="active">Active</option>
                                <option value="frozen">Frozen</option>
                                <option value="expired">Expired</option>
                            </select>
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 4 }}>Reason / Note (optional — logs in history)</label>
                            <input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Daily reconciliation" style={inputStyle} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                            <button type="button" style={ghostBtn} onClick={() => setAdjustingCard(null)}>Cancel</button>
                            <button type="submit" disabled={busy} style={primaryBtn}>{busy ? "Saving…" : "Save Changes"}</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    )
}
