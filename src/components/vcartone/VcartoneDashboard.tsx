import { type CSSProperties, type FormEvent, useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import {
    apiRequest,
    emitAuthUpdated,
    logoutSession,
    type VDashboardData,
    type VKycRequest,
    type VSessionInfo,
    type VTicket,
    type VTransaction,
    type VUser,
} from "./vcartoneStore"
import VirtualCardArt, { type VirtualCardTheme } from "./VirtualCardArt"

type TabKey = "overview" | "transactions" | "orders" | "cards" | "kyc" | "tickets" | "security"

const TABS: Array<{ key: TabKey; label: string }> = [
    { key: "overview", label: "Overview" },
    { key: "transactions", label: "Transactions" },
    { key: "orders", label: "My Orders" },
    { key: "cards", label: "My Cards" },
    { key: "kyc", label: "KYC & Limits" },
    { key: "tickets", label: "Support Tickets" },
    { key: "security", label: "Security & Settings" },
]

const T = {
    ink: "#0A0C12",
    ink2: "#111620",
    surface: "#151B28",
    border: "rgba(255, 255, 255, 0.10)",
    blue: "#3871EB",
    iceBlue: "#A7C3FF",
    lime: "#D2FF3A",
    white: "#FFFFFF",
    muted: "#939BAC",
    textDark: "#0C0E14",
    successBg: "rgba(34, 197, 94, 0.14)",
    successText: "#86EFAC",
    warnBg: "rgba(245, 158, 11, 0.14)",
    warnText: "#FCD34D",
    dangerBg: "rgba(239, 68, 68, 0.14)",
    dangerText: "#FCA5A5",
    font: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
}

function badgeColor(status: string): { bg: string; color: string } {
    const s = status.toLowerCase()
    if (["fulfilled", "completed", "active", "approved", "resolved"].includes(s)) {
        return { bg: T.successBg, color: T.successText }
    }
    if (["pending", "pending_review", "awaiting_payment", "open", "in_progress"].includes(s)) {
        return { bg: T.warnBg, color: T.warnText }
    }
    if (["cancelled", "failed", "rejected", "suspended", "frozen", "expired"].includes(s)) {
        return { bg: T.dangerBg, color: T.dangerText }
    }
    return { bg: "rgba(97,141,237,0.16)", color: T.iceBlue }
}

function pickCardTheme(brand: "Visa" | "Mastercard", label: string, index: number): VirtualCardTheme {
    const l = label.toLowerCase()
    if (l.includes("lite") || l.includes("basic") || l.includes("crimson")) return "crimson-lite"
    if (l.includes("obsidian") || l.includes("pro") || l.includes("metal") || l.includes("vip")) return "obsidian-pro"
    if (l.includes("emerald") || l.includes("global") || l.includes("travel")) return "emerald-global"
    if (l.includes("premium") || l.includes("plus") || l.includes("indigo")) return "indigo-premium"
    if (brand === "Mastercard") return index % 2 === 0 ? "obsidian-pro" : "emerald-global"
    return index % 2 === 0 ? "indigo-premium" : "crimson-lite"
}

function Pill({ label, status }: { label: string; status: string }) {
    const c = badgeColor(status)
    return (
        <span style={{ display: "inline-block", padding: "4px 10px", borderRadius: 999, background: c.bg, color: c.color, fontSize: 11.5, fontWeight: 700, textTransform: "capitalize", whiteSpace: "nowrap" }}>
            {label}
        </span>
    )
}

function exportTransactionsCsv(rows: VTransaction[]) {
    const headers = ["id", "order_id", "type", "amount_usd", "currency", "network", "tx_hash", "status", "description", "created_at"]
    const csvLines = [
        headers.join(","),
        ...rows.map((r) =>
            [
                r.id,
                r.orderId || "",
                r.type,
                r.amountUsd.toFixed(2),
                r.currency,
                r.network || "",
                r.txHash || "",
                r.status,
                `"${(r.description || "").replace(/"/g, '""')}"`,
                r.createdAt,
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

export default function VcartoneDashboard() {
    const navigate = useNavigate()
    const [searchParams, setSearchParams] = useSearchParams()
    const initialTab = (searchParams.get("tab") as TabKey) || "overview"
    const [tab, setTab] = useState<TabKey>(TABS.some((t) => t.key === initialTab) ? initialTab : "overview")

    const [loading, setLoading] = useState(true)
    const [data, setData] = useState<VDashboardData | null>(null)
    const [txList, setTxList] = useState<VTransaction[]>([])
    const [txType, setTxType] = useState("")
    const [txStatus, setTxStatus] = useState("")
    const [txQuery, setTxQuery] = useState("")

    const [kycRequests, setKycRequests] = useState<VKycRequest[]>([])
    const [kycFullName, setKycFullName] = useState("")
    const [kycCountry, setKycCountry] = useState("")
    const [kycDocType, setKycDocType] = useState("passport")
    const [kycNote, setKycNote] = useState("")

    const [tickets, setTickets] = useState<VTicket[]>([])
    const [tktSubject, setTktSubject] = useState("")
    const [tktCategory, setTktCategory] = useState("order_followup")
    const [tktOrderId, setTktOrderId] = useState("")
    const [tktMessage, setTktMessage] = useState("")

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

    const inputStyle: CSSProperties = {
        width: "100%",
        boxSizing: "border-box",
        background: T.ink,
        border: `1px solid ${T.border}`,
        borderRadius: 12,
        padding: "11px 13px",
        color: T.white,
        fontSize: 14,
        fontFamily: T.font,
        outline: "none",
    }

    const cardBox: CSSProperties = {
        background: T.ink2,
        border: `1px solid ${T.border}`,
        borderRadius: 20,
        padding: 22,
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
        setLoading(false)
    }

    useEffect(() => {
        void loadDashboard()
    }, [])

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
        const params = new URLSearchParams()
        if (typeVal) params.set("type", typeVal)
        if (statusVal) params.set("status", statusVal)
        if (qVal.trim()) params.set("q", qVal.trim())
        const res = await apiRequest<{ transactions?: VTransaction[] }>(`/api/transactions?${params.toString()}`)
        if (res.ok) setTxList(res.data.transactions || [])
    }

    const handleKycSubmit = async (e: FormEvent) => {
        e.preventDefault()
        setErr("")
        setMsg("")
        setBusy(true)
        const res = await apiRequest<{ message?: string }>("/api/kyc", {
            method: "POST",
            body: JSON.stringify({ fullName: kycFullName, country: kycCountry, docType: kycDocType, note: kycNote }),
        })
        setBusy(false)
        if (!res.ok) return setErr(res.error || "Unable to submit KYC request.")
        setMsg(res.data.message || "KYC verification request submitted for review.")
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
        setMsg("Support ticket created. Our team will follow up via email.")
        setTktSubject("")
        setTktOrderId("")
        setTktMessage("")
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
        setMsg(res.data.message || "Profile saved.")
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
        setMsg(res.data.message || "Password updated.")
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

    const handleLogout = async () => {
        await logoutSession()
        navigate("/login", { replace: true })
    }

    if (loading || !data) {
        return (
            <div style={{ ...cardBox, textAlign: "center", padding: "64px 20px", fontFamily: T.font, color: T.muted }}>
                Loading your Vcartone dashboard...
            </div>
        )
    }

    const { user, kyc } = data
    const pctUsed = kyc.monthlyLimitUsd > 0 ? Math.min(100, Math.round((kyc.usedMonthlyUsd / kyc.monthlyLimitUsd) * 100)) : 0

    return (
        <div style={{ fontFamily: T.font, color: T.white, display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Top Header */}
            <div style={{ ...cardBox, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                <div>
                    <div style={{ fontSize: 12.5, color: T.lime, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        Account Dashboard
                    </div>
                    <h1 style={{ margin: "4px 0 4px", fontSize: "clamp(24px, 4vw, 32px)", letterSpacing: "-0.02em" }}>
                        Welcome, {user.name.split(" ")[0]}
                    </h1>
                    <div style={{ fontSize: 13.5, color: T.muted, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                        <span>{user.email}</span>
                        <Pill label={user.emailVerified ? "Email Verified" : "Unverified"} status={user.emailVerified ? "active" : "pending"} />
                        <Pill label={`KYC Tier ${kyc.tier} (${kyc.status})`} status={kyc.tier >= 1 ? "approved" : kyc.status} />
                    </div>
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <a href="/pricing" style={{ textDecoration: "none", padding: "10px 18px", borderRadius: 999, background: T.lime, color: T.textDark, fontSize: 13.5, fontWeight: 700 }}>
                        + Order Card
                    </a>
                    <button type="button" onClick={() => void handleLogout()} style={{ padding: "10px 16px", borderRadius: 999, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13.5, fontWeight: 600, cursor: "pointer", fontFamily: T.font }}>
                        Sign Out
                    </button>
                </div>
            </div>

            {/* Tab Bar */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {TABS.map((t) => {
                    const active = tab === t.key
                    return (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => selectTab(t.key)}
                            style={{
                                padding: "9px 16px",
                                borderRadius: 999,
                                fontSize: 13.5,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: T.font,
                                border: active ? `1px solid ${T.blue}` : `1px solid ${T.border}`,
                                background: active ? T.blue : T.ink2,
                                color: active ? T.white : T.muted,
                            }}
                        >
                            {t.label}
                        </button>
                    )
                })}
            </div>

            {err && (
                <div style={{ padding: "12px 16px", borderRadius: 12, background: T.dangerBg, border: "1px solid rgba(239,68,68,0.35)", color: T.dangerText, fontSize: 14 }}>
                    {err}
                </div>
            )}
            {msg && (
                <div style={{ padding: "12px 16px", borderRadius: 12, background: T.successBg, border: "1px solid rgba(34,197,94,0.35)", color: T.successText, fontSize: 14 }}>
                    {msg}
                </div>
            )}

            {/* OVERVIEW */}
            {tab === "overview" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14 }}>
                        <div style={cardBox}><div style={{ fontSize: 12.5, color: T.muted }}>Total Orders</div><div style={{ fontSize: 30, fontWeight: 700, marginTop: 4 }}>{data.ordersCount}</div></div>
                        <div style={cardBox}><div style={{ fontSize: 12.5, color: T.muted }}>Active Cards</div><div style={{ fontSize: 30, fontWeight: 700, marginTop: 4 }}>{data.cards.length}</div></div>
                        <div style={cardBox}><div style={{ fontSize: 12.5, color: T.muted }}>Open Tickets</div><div style={{ fontSize: 30, fontWeight: 700, marginTop: 4 }}>{data.openTicketsCount}</div></div>
                        <div style={cardBox}><div style={{ fontSize: 12.5, color: T.muted }}>Active Sessions</div><div style={{ fontSize: 30, fontWeight: 700, marginTop: 4 }}>{data.activeSessionsCount}</div></div>
                    </div>

                    {/* Monthly Limit Progress Bar */}
                    <div style={cardBox}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
                            <div>
                                <div style={{ fontWeight: 700, fontSize: 16 }}>Rolling 30-Day Order Limit (KYC Tier {kyc.tier})</div>
                                <div style={{ fontSize: 13, color: T.muted }}>Max ${kyc.perOrderLimitUsd.toLocaleString()} per order · ${kyc.monthlyLimitUsd.toLocaleString()} / 30 days</div>
                            </div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: T.lime }}>
                                ${kyc.usedMonthlyUsd.toFixed(2)} / ${kyc.monthlyLimitUsd.toLocaleString()}
                            </div>
                        </div>
                        <div style={{ height: 10, borderRadius: 999, background: T.ink, overflow: "hidden", border: `1px solid ${T.border}` }}>
                            <div style={{ height: "100%", width: `${pctUsed}%`, background: pctUsed >= 90 ? "#EF4444" : T.lime, borderRadius: 999, transition: "width 0.3s ease" }} />
                        </div>
                        {kyc.tier === 0 && (
                            <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                                <span style={{ fontSize: 13, color: T.muted }}>Upgrade to Tier 1 ($2,500/order · $10,000/30d) with manual KYC review.</span>
                                <button type="button" onClick={() => selectTab("kyc")} style={{ padding: "7px 14px", borderRadius: 999, background: T.surface, border: `1px solid ${T.border}`, color: T.iceBlue, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                                    Verify Identity →
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Card Preview Strip in Overview */}
                    <div style={{ ...cardBox, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, alignItems: "center" }}>
                        <div style={{ maxWidth: 360, width: "100%" }}>
                            {data.cards.length > 0 ? (
                                <VirtualCardArt
                                    brand={data.cards[0].brand}
                                    theme={pickCardTheme(data.cards[0].brand, data.cards[0].label, 0)}
                                    label={data.cards[0].label}
                                    last4={data.cards[0].last4}
                                    expMonth={data.cards[0].expMonth}
                                    expYear={data.cards[0].expYear}
                                    holderLabel={user.name}
                                    status={data.cards[0].status.toUpperCase()}
                                    tierBadge="VIRTUAL"
                                    balanceLabel={`$${data.cards[0].spendingLimitUsd.toLocaleString()} limit`}
                                    compact
                                />
                            ) : (
                                <VirtualCardArt
                                    brand="Visa"
                                    theme={kyc.tier >= 1 ? "indigo-premium" : "crimson-lite"}
                                    label={kyc.tier >= 1 ? "Premium Preview" : "Lite Preview"}
                                    last4="0000"
                                    holderLabel="ILLUSTRATIVE PREVIEW"
                                    status={kyc.tier >= 1 ? "KYC REQUIRED" : "NO KYC"}
                                    tierBadge="VIRTUAL"
                                    faded
                                    compact
                                />
                            )}
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: T.lime, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                                {data.cards.length > 0 ? "Primary Virtual Card" : "Ready for Your First Card"}
                            </div>
                            <h2 style={{ margin: 0, fontSize: 20 }}>
                                {data.cards.length > 0 ? data.cards[0].label : "No active card issued yet"}
                            </h2>
                            <p style={{ margin: 0, fontSize: 13.5, color: T.muted, lineHeight: 1.55 }}>
                                {data.cards.length > 0
                                    ? `Masked ${data.cards[0].brand} ending in ${data.cards[0].last4} with a $${data.cards[0].spendingLimitUsd.toLocaleString()} spending limit.`
                                    : "Choose a Visa or Mastercard virtual card design on the Pricing page. After we verify your crypto payment, your issued card summary will appear here."}
                            </p>
                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                                {data.cards.length > 0 ? (
                                    <button type="button" onClick={() => selectTab("cards")} style={{ padding: "9px 16px", borderRadius: 999, border: "none", background: T.blue, color: T.white, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: T.font }}>
                                        Manage My Cards →
                                    </button>
                                ) : (
                                    <a href="/pricing" style={{ textDecoration: "none", padding: "9px 18px", borderRadius: 999, background: T.lime, color: T.textDark, fontSize: 13, fontWeight: 700 }}>
                                        Order Your First Card →
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 14 }}>
                        <div style={cardBox}>
                            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                                <h2 style={{ margin: 0, fontSize: 17 }}>Recent Orders</h2>
                                <button type="button" onClick={() => selectTab("orders")} style={{ background: "none", border: "none", color: T.iceBlue, cursor: "pointer", fontSize: 12.5 }}>View all</button>
                            </div>
                            {data.orders.length === 0 ? (
                                <p style={{ color: T.muted, fontSize: 14, margin: 0 }}>No orders submitted yet.</p>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                    {data.orders.slice(0, 4).map((o) => (
                                        <div key={o.id} style={{ padding: 12, borderRadius: 12, background: T.surface, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                            <div><div style={{ fontWeight: 600, fontSize: 14 }}>{o.plan}</div><div style={{ fontSize: 12, color: T.muted }}>${o.amountUsd.toFixed(2)} · {o.network}</div></div>
                                            <Pill label={o.status.replace("_", " ")} status={o.status} />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div style={cardBox}>
                            <h2 style={{ margin: "0 0 12px", fontSize: 17 }}>Quick Actions</h2>
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                <a href="/pricing" style={{ textDecoration: "none", padding: 12, borderRadius: 12, background: T.surface, color: T.white, fontWeight: 600, fontSize: 14 }}>Order a New Card →</a>
                                <button type="button" onClick={() => selectTab("kyc")} style={{ textAlign: "left", padding: 12, borderRadius: 12, background: T.surface, border: "none", color: T.white, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>Request KYC Verification →</button>
                                <button type="button" onClick={() => selectTab("tickets")} style={{ textAlign: "left", padding: 12, borderRadius: 12, background: T.surface, border: "none", color: T.white, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>Open Support Ticket →</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TRANSACTIONS */}
            {tab === "transactions" && (
                <div style={cardBox}>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16 }}>
                        <h2 style={{ margin: 0, fontSize: 20 }}>Transactions</h2>
                        <button type="button" onClick={() => exportTransactionsCsv(txList)} disabled={txList.length === 0} style={{ padding: "8px 14px", borderRadius: 999, background: T.surface, border: `1px solid ${T.border}`, color: T.white, fontSize: 13, fontWeight: 600, cursor: txList.length ? "pointer" : "not-allowed", opacity: txList.length ? 1 : 0.5 }}>
                            Export CSV
                        </button>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 16 }}>
                        <input value={txQuery} onChange={(e) => { setTxQuery(e.target.value); void loadFilteredTransactions(txType, txStatus, e.target.value) }} placeholder="Search description or TX..." style={inputStyle} />
                        <select value={txType} onChange={(e) => { setTxType(e.target.value); void loadFilteredTransactions(e.target.value, txStatus, txQuery) }} style={inputStyle}>
                            <option value="">All types</option>
                            <option value="card_order">Card Order</option>
                            <option value="deposit">Deposit</option>
                            <option value="refund">Refund</option>
                            <option value="fee">Fee</option>
                        </select>
                        <select value={txStatus} onChange={(e) => { setTxStatus(e.target.value); void loadFilteredTransactions(txType, e.target.value, txQuery) }} style={inputStyle}>
                            <option value="">All statuses</option>
                            <option value="pending">Pending</option>
                            <option value="completed">Completed</option>
                            <option value="failed">Failed</option>
                            <option value="refunded">Refunded</option>
                        </select>
                    </div>
                    {txList.length === 0 ? (
                        <div style={{ padding: 32, textAlign: "center", color: T.muted, background: T.surface, borderRadius: 14 }}>No transactions found.</div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            {txList.map((tx) => (
                                <div key={tx.id} style={{ padding: 14, borderRadius: 14, background: T.surface, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: 14.5 }}>{tx.description}</div>
                                        <div style={{ fontSize: 12.5, color: T.muted }}>{tx.type} · {tx.network || "USD"} · {new Date(tx.createdAt).toLocaleString()}</div>
                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                        <strong>${tx.amountUsd.toFixed(2)}</strong>
                                        <Pill label={tx.status} status={tx.status} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ORDERS */}
            {tab === "orders" && (
                <div style={cardBox}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                        <h2 style={{ margin: 0, fontSize: 20 }}>My Orders</h2>
                        <a href="/pricing" style={{ textDecoration: "none", padding: "9px 16px", borderRadius: 999, background: T.blue, color: T.white, fontSize: 13.5, fontWeight: 700 }}>+ New Order</a>
                    </div>
                    {data.orders.length === 0 ? (
                        <div style={{ padding: 32, textAlign: "center", color: T.muted, background: T.surface, borderRadius: 14 }}>You have no orders yet. Choose a plan on the Pricing page to start.</div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {data.orders.map((o) => (
                                <div key={o.id} style={{ padding: 16, borderRadius: 14, background: T.surface, display: "flex", flexDirection: "column", gap: 6 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                                        <strong style={{ fontSize: 15.5 }}>{o.plan}</strong>
                                        <Pill label={o.status.replace("_", " ")} status={o.status} />
                                    </div>
                                    <div style={{ fontSize: 13.5, color: T.muted }}>${o.amountUsd.toFixed(2)} USD · {o.network} · ID: {o.id}</div>
                                    {o.txHash && <div style={{ fontSize: 12, color: T.iceBlue, wordBreak: "break-all" }}>TX: {o.txHash}</div>}
                                    <div style={{ fontSize: 12, color: T.muted }}>Created {new Date(o.createdAt).toLocaleString()}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* CARDS */}
            {tab === "cards" && (
                <div style={cardBox}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
                        <h2 style={{ margin: 0, fontSize: 20 }}>My Cards</h2>
                        <a href="/pricing" style={{ textDecoration: "none", padding: "9px 16px", borderRadius: 999, background: T.blue, color: T.white, fontSize: 13.5, fontWeight: 700 }}>+ Order Card</a>
                    </div>
                    {data.cards.length === 0 ? (
                        <div style={{ padding: "32px 20px", textAlign: "center", background: T.surface, borderRadius: 18, border: `1px solid ${T.border}`, color: T.muted, display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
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
                            <div style={{ maxWidth: 460 }}>
                                <div style={{ fontSize: 16, fontWeight: 700, color: T.white, marginBottom: 6 }}>No cards issued yet</div>
                                <p style={{ margin: "0 0 16px", fontSize: 14, lineHeight: 1.55 }}>
                                    After you submit a card order and we verify your crypto payment, your issued masked card summary will appear here.
                                </p>
                                <a href="/pricing" style={{ display: "inline-block", textDecoration: "none", padding: "11px 22px", borderRadius: 999, background: T.lime, color: T.textDark, fontSize: 13.5, fontWeight: 700 }}>
                                    Order Your First Card
                                </a>
                            </div>
                        </div>
                    ) : (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 18 }}>
                            {data.cards.map((c, idx) => (
                                <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 22, background: T.surface, border: `1px solid ${T.border}` }}>
                                    <VirtualCardArt
                                        brand={c.brand}
                                        theme={pickCardTheme(c.brand, c.label, idx)}
                                        label={c.label}
                                        last4={c.last4}
                                        expMonth={c.expMonth}
                                        expYear={c.expYear}
                                        holderLabel={user.name}
                                        status={c.status.toUpperCase()}
                                        tierBadge="VIRTUAL"
                                        compact
                                    />
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "2px 6px", fontSize: 13, color: T.muted, gap: 8 }}>
                                        <span>{c.brand} · {c.currency}</span>
                                        <span style={{ color: T.white, fontWeight: 700 }}>Limit: ${c.spendingLimitUsd.toLocaleString()}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* KYC & LIMITS */}
            {tab === "kyc" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
                        <div style={{ ...cardBox, border: kyc.tier === 0 ? `1px solid ${T.lime}` : `1px solid ${T.border}` }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>TIER 0 (BASIC / UNVERIFIED)</div>
                            <h3 style={{ margin: "6px 0 8px", fontSize: 22 }}>$250 / order</h3>
                            <p style={{ margin: 0, fontSize: 13.5, color: T.muted }}>Up to $500 rolling 30-day total.</p>
                        </div>
                        <div style={{ ...cardBox, border: kyc.tier >= 1 ? `1px solid ${T.lime}` : `1px solid ${T.border}` }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: T.lime }}>TIER 1 (KYC VERIFIED)</div>
                            <h3 style={{ margin: "6px 0 8px", fontSize: 22 }}>$2,500 / order</h3>
                            <p style={{ margin: 0, fontSize: 13.5, color: T.muted }}>Up to $10,000 rolling 30-day total.</p>
                        </div>
                    </div>

                    <div style={cardBox}>
                        <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>Request KYC Verification</h2>
                        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: T.muted }}>Submit non-sensitive metadata only (no ID image uploads). Our team will follow up securely by email to complete manual review.</p>
                        <form onSubmit={(e) => void handleKycSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                                <input required value={kycFullName} onChange={(e) => setKycFullName(e.target.value)} placeholder="Legal full name" style={inputStyle} />
                                <input required value={kycCountry} onChange={(e) => setKycCountry(e.target.value)} placeholder="Country of residence" style={inputStyle} />
                                <select value={kycDocType} onChange={(e) => setKycDocType(e.target.value)} style={inputStyle}>
                                    <option value="passport">Passport</option>
                                    <option value="national_id">National ID</option>
                                    <option value="drivers_license">Driver's License</option>
                                </select>
                            </div>
                            <input value={kycNote} onChange={(e) => setKycNote(e.target.value)} placeholder="Optional reference note (do NOT enter ID numbers)" style={inputStyle} />
                            <button type="submit" disabled={busy} style={{ alignSelf: "flex-start", padding: "11px 22px", borderRadius: 999, border: "none", background: T.blue, color: T.white, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                                {busy ? "Submitting..." : "Submit Verification Request"}
                            </button>
                        </form>

                        {kycRequests.length > 0 && (
                            <div style={{ marginTop: 22, borderTop: `1px solid ${T.border}`, paddingTop: 16 }}>
                                <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>Submitted Requests</h3>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {kycRequests.map((r) => (
                                        <div key={r.id} style={{ padding: 12, borderRadius: 12, background: T.surface, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                                            <div><strong style={{ fontSize: 14 }}>{r.fullName}</strong><div style={{ fontSize: 12.5, color: T.muted }}>{r.country} · {r.docType} · {new Date(r.createdAt).toLocaleDateString()}</div></div>
                                            <Pill label={r.status} status={r.status} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TICKETS */}
            {tab === "tickets" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={cardBox}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 20 }}>Open a Support Ticket</h2>
                        <form onSubmit={(e) => void handleTicketSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
                                <input required value={tktSubject} onChange={(e) => setTktSubject(e.target.value)} placeholder="Subject" style={inputStyle} />
                                <select value={tktCategory} onChange={(e) => setTktCategory(e.target.value)} style={inputStyle}>
                                    <option value="order_followup">Order follow-up</option>
                                    <option value="card_issue">Card issue</option>
                                    <option value="refund">Refund request</option>
                                    <option value="general">General question</option>
                                </select>
                                <input value={tktOrderId} onChange={(e) => setTktOrderId(e.target.value)} placeholder="Order ID (optional)" style={inputStyle} />
                            </div>
                            <textarea required rows={4} value={tktMessage} onChange={(e) => setTktMessage(e.target.value)} placeholder="Describe your question or issue..." style={{ ...inputStyle, resize: "vertical" }} />
                            <button type="submit" disabled={busy} style={{ alignSelf: "flex-start", padding: "11px 22px", borderRadius: 999, border: "none", background: T.blue, color: T.white, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                                {busy ? "Sending..." : "Submit Ticket"}
                            </button>
                        </form>
                    </div>
                    <div style={cardBox}>
                        <h3 style={{ margin: "0 0 12px", fontSize: 18 }}>Your Tickets</h3>
                        {tickets.length === 0 ? (
                            <p style={{ color: T.muted, fontSize: 14, margin: 0 }}>No support tickets yet.</p>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                {tickets.map((t) => (
                                    <div key={t.id} style={{ padding: 14, borderRadius: 12, background: T.surface }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                            <strong>{t.subject}</strong>
                                            <Pill label={t.status.replace("_", " ")} status={t.status} />
                                        </div>
                                        <div style={{ fontSize: 12, color: T.muted, marginBottom: 6 }}>{t.id} · {t.category} · {new Date(t.createdAt).toLocaleString()}</div>
                                        <div style={{ fontSize: 13.5, color: "#CBD5E1" }}>{t.message}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* SECURITY & SETTINGS */}
            {tab === "security" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={cardBox}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 19 }}>Profile & Email Preferences</h2>
                        <form onSubmit={(e) => void handleProfileSave(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div><label style={{ display: "block", fontSize: 12.5, color: T.muted, marginBottom: 6 }}>Display Name</label><input required value={profileName} onChange={(e) => setProfileName(e.target.value)} style={inputStyle} /></div>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={optOrders} onChange={(e) => setOptOrders(e.target.checked)} /> Order confirmation & status emails</label>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={optSecurity} onChange={(e) => setOptSecurity(e.target.checked)} /> Security alert emails</label>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}><input type="checkbox" checked={optMarketing} onChange={(e) => setOptMarketing(e.target.checked)} /> Product news & updates</label>
                            <button type="submit" disabled={busy} style={{ alignSelf: "flex-start", padding: "10px 20px", borderRadius: 999, border: "none", background: T.blue, color: T.white, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Save Preferences</button>
                        </form>
                    </div>

                    <div style={cardBox}>
                        <h2 style={{ margin: "0 0 12px", fontSize: 19 }}>Change Password</h2>
                        <form onSubmit={(e) => void handlePasswordChange(e)} style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 420 }}>
                            <input type="password" required value={curPass} onChange={(e) => setCurPass(e.target.value)} placeholder="Current password" style={inputStyle} />
                            <input type="password" required minLength={8} value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="New password (min. 8 characters)" style={inputStyle} />
                            <button type="submit" disabled={busy} style={{ alignSelf: "flex-start", padding: "10px 20px", borderRadius: 999, border: "none", background: T.blue, color: T.white, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Update Password</button>
                        </form>
                    </div>

                    <div style={cardBox}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                            <h2 style={{ margin: 0, fontSize: 19 }}>Active Sessions</h2>
                            <button type="button" onClick={() => void handleRevokeOthers()} disabled={busy} style={{ padding: "8px 14px", borderRadius: 999, background: T.dangerBg, border: "1px solid rgba(239,68,68,0.35)", color: T.dangerText, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                                Log out other devices
                            </button>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {sessions.map((s) => (
                                <div key={s.id} style={{ padding: 12, borderRadius: 12, background: T.surface, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                                    <div><div style={{ fontSize: 13.5, fontWeight: 600 }}>{s.isCurrent ? "This device (Current)" : "Other active session"}</div><div style={{ fontSize: 12, color: T.muted }}>Started {new Date(s.createdAt).toLocaleString()} · Expires {new Date(s.expiresAt).toLocaleDateString()}</div></div>
                                    <Pill label={s.isCurrent ? "Current" : "Active"} status="active" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
