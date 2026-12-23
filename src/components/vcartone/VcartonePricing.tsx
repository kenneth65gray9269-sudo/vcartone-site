import { type CSSProperties, type FormEvent, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import QRCode from "qrcode"
import { apiRequest, fetchSession, type VOrder, type VUser } from "./vcartoneStore"
import VirtualCardArt, { SupportedMerchantsStrip, type VirtualCardBrand, type VirtualCardTheme } from "./VirtualCardArt"

type CardCategory = "All" | "Virtual" | "Physical & Metal" | "Business & VIP"

interface CardPlan {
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
    cashbackLabel: string
    highlight: boolean
    requiresShipping?: boolean
    tagline: string
    features: string[]
}

interface CryptoNetwork {
    id: string
    symbol: string
    name: string
    network: string
    tag: string
    address: string
    warning: string
}

// All 8 plans preserved intact
const PLANS: CardPlan[] = [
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
        cashbackLabel: "—",
        highlight: false,
        tagline: "Fast email-signup virtual card for everyday online checkout.",
        features: ["Online payments worldwide", "5% crypto top-up fee", "1.5% foreign exchange fee", "$5,000/mo spend limit"],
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
        cashbackLabel: "1% AI/Ads",
        highlight: false,
        tagline: "Built for SaaS, AI tools, Meta/Google Ads & cloud billing.",
        features: ["1% cashback on software, AI & ads", "3.5% crypto top-up fee", "1.2% foreign exchange fee", "$25,000/mo spend limit"],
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
        cashbackLabel: "1% Travel",
        highlight: false,
        tagline: "Low-FX virtual card ready for mobile wallets anywhere.",
        features: ["Mobile wallet ready", "2% crypto top-up fee", "0.5% foreign exchange fee", "$50,000/mo spend limit"],
    },
    {
        id: "vcartone_plus",
        name: "Vcartone Plus (Virtual + Wallet)",
        category: "Virtual",
        badge: "Best Value",
        priceLabel: "$99",
        issuanceFee: 99,
        billingCycle: "one-time issuance",
        topUpFeePct: 1,
        topUpLabel: "1%",
        fxLabel: "0% up to $5k/mo",
        limitLabel: "$100,000/mo",
        cashbackLabel: "2%",
        highlight: true,
        tagline: "Power-user virtual card paired with your Vcartone wallet.",
        features: ["2% cashback on eligible spend", "1% crypto top-up fee", "0% FX up to $5,000/mo", "$100,000/mo spend limit"],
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
        cashbackLabel: "1%",
        highlight: false,
        requiresShipping: true,
        tagline: "Global tap-to-pay physical card with tracked courier delivery.",
        features: ["Global physical card shipping", "ATM withdrawal fee: 2%", "Contactless EMV chip", "Virtual card while shipping"],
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
        cashbackLabel: "2.5%",
        highlight: false,
        requiresShipping: true,
        tagline: "Brushed titanium metal card with zero FX and lounge perks.",
        features: ["0% foreign exchange fee", "0.5% crypto top-up fee", "2.5% cashback", "$250,000/mo spend limit"],
    },
    {
        id: "corporate_business",
        name: "Corporate Business Expense",
        category: "Business & VIP",
        priceLabel: "$499",
        issuanceFee: 499,
        billingCycle: "one-time issuance",
        topUpFeePct: 0,
        topUpLabel: "0%",
        fxLabel: "0%",
        limitLabel: "$500,000/mo",
        cashbackLabel: "2%",
        highlight: false,
        tagline: "Team spend controls and higher limits for scaling businesses.",
        features: ["0% crypto top-up fee", "0% FX fee", "$500,000/mo spend limit", "Dedicated onboarding"],
    },
    {
        id: "black_elite_vip",
        name: "Black Elite / Private VIP",
        category: "Business & VIP",
        badge: "VIP",
        priceLabel: "$1,200",
        issuanceFee: 1200,
        billingCycle: "one-time issuance",
        topUpFeePct: 0,
        topUpLabel: "0%",
        fxLabel: "0%",
        limitLabel: "Custom",
        cashbackLabel: "3%",
        highlight: false,
        tagline: "Private concierge issuance and custom global limits.",
        features: ["0% top-up & FX fees", "3% cashback", "Custom monthly limits", "Concierge support"],
    },
]

const CRYPTO_NETWORKS: CryptoNetwork[] = [
    { id: "usdt_trc20", symbol: "USDT", name: "Tether USD", network: "Tron (TRC-20)", tag: "Recommended • Low Fee", address: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB", warning: "Only send USDT (TRC-20) on the Tron network to this address. Other assets or networks will be lost forever." },
    { id: "trx", symbol: "TRX", name: "Tron", network: "Tron", tag: "Fast Finality", address: "TUm6Rk2rWs1j1HiSdHgHof4a3ScsxhENLB", warning: "Only send Tron (TRX) assets to this address. Other assets will be lost forever." },
    { id: "sol", symbol: "SOL", name: "Solana", network: "Solana", tag: "Ultra Fast", address: "E5QTCyEaqakYkWQNmn2BFpgJL9rvkCCV11XdZVm9GEp8", warning: "Only send Solana (SOL) assets to this address. Other assets will be lost forever." },
    { id: "eth_erc20", symbol: "ETH", name: "Ethereum", network: "Ethereum (ERC-20)", tag: "Mainnet", address: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12", warning: "Only send Ethereum (ERC-20) assets on Ethereum Mainnet to this address. Other networks will be lost forever." },
    { id: "bnb_bep20", symbol: "BNB", name: "BNB Smart Chain", network: "BNB Smart Chain (BEP-20)", tag: "Low Gas", address: "0x3ae2b72cC736268bde782Bca5AfbA162035f7E12", warning: "Only send BNB Smart Chain (BEP-20) assets to this address. Other networks will be lost forever." },
    { id: "btc", symbol: "BTC", name: "Bitcoin", network: "Bitcoin (Native SegWit)", tag: "bech32", address: "bc1qfca0la8737zka20vhtf29fcfjd6ud8ws0xhcyn", warning: "Only send Bitcoin (BTC) on the Bitcoin network to this address. Other assets will be lost forever." },
    { id: "ada", symbol: "ADA", name: "Cardano", network: "Cardano", tag: "Mainnet", address: "addr1q9qgavfrscrwmhhdeg3gwnqvdu008wpnum6t8ymdg8n3x8rl346hatyh3qkgwf5assdk908gkyfksaprwdg549w9lejqevc353", warning: "Only send Cardano (ADA) assets to this address. Other assets will be lost forever." },
]

const LOAD_PRESETS = [0, 100, 250, 500, 1000]
const CATEGORIES: CardCategory[] = ["All", "Virtual", "Physical & Metal", "Business & VIP"]

const THEME = {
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
    warnBg: "rgba(245, 158, 11, 0.12)",
    warnBorder: "rgba(245, 158, 11, 0.35)",
    font: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
}

interface PlanVisual {
    theme: VirtualCardTheme
    brand: VirtualCardBrand
    cardLabel: string
    tierBadge: string
    holderLabel: string
    cardStyle: CSSProperties
    badgeStyle: CSSProperties
    buttonStyle: CSSProperties
}

const PLAN_VISUALS: Record<string, PlanVisual> = {
    virtual_basic: {
        theme: "basic-starter",
        brand: "Visa",
        cardLabel: "Basic Virtual",
        tierBadge: "VIRTUAL",
        holderLabel: "STARTER MEMBER",
        cardStyle: { background: "#111620", border: "1px solid rgba(255,255,255,0.10)" },
        badgeStyle: { background: "rgba(255,255,255,0.08)", color: "#E2E8F0" },
        buttonStyle: { background: "#1E6BF1", color: "#FFFFFF" },
    },
    virtual_ai_ads: {
        theme: "ai-cobalt",
        brand: "Visa",
        cardLabel: "AI & Ads Virtual",
        tierBadge: "VIRTUAL",
        holderLabel: "AI & CLOUD MEMBER",
        cardStyle: { background: "linear-gradient(180deg, rgba(30,107,241,0.14), #111620)", border: "1px solid rgba(96,165,250,0.32)" },
        badgeStyle: { background: "rgba(30,107,241,0.24)", color: "#BFDBFE" },
        buttonStyle: { background: "#1E6BF1", color: "#FFFFFF" },
    },
    virtual_travel_pro: {
        theme: "travel-emerald",
        brand: "Mastercard",
        cardLabel: "Travel Pro",
        tierBadge: "VIRTUAL",
        holderLabel: "GLOBAL TRAVELER",
        cardStyle: { background: "linear-gradient(180deg, rgba(16,185,129,0.12), #111620)", border: "1px solid rgba(110,231,183,0.28)" },
        badgeStyle: { background: "rgba(16,185,129,0.22)", color: "#A7F3D0" },
        buttonStyle: { background: "#0D7A66", color: "#FFFFFF" },
    },
    vcartone_plus: {
        theme: "plus-indigo",
        brand: "Visa",
        cardLabel: "Vcartone Plus",
        tierBadge: "PLUS VIRTUAL",
        holderLabel: "PLUS MEMBER",
        cardStyle: {
            background: "linear-gradient(180deg, rgba(79,70,229,0.22), #101524)",
            border: "1px solid rgba(129,140,248,0.62)",
            boxShadow: "0 18px 42px -18px rgba(79,70,229,0.45)",
        },
        badgeStyle: { background: "#1E6BF1", color: "#FFFFFF" },
        buttonStyle: { background: "linear-gradient(135deg, #2563EB, #4F46E5)", color: "#FFFFFF" },
    },
    physical_standard: {
        theme: "physical-silver",
        brand: "Mastercard",
        cardLabel: "Standard Physical",
        tierBadge: "PHYSICAL",
        holderLabel: "CARD MEMBER",
        cardStyle: { background: "linear-gradient(180deg, rgba(203,213,225,0.12), #111620)", border: "1px solid rgba(203,213,225,0.32)" },
        badgeStyle: { background: "rgba(226,232,240,0.16)", color: "#E2E8F0" },
        buttonStyle: { background: "#E2E8F0", color: "#0F172A" },
    },
    physical_metal: {
        theme: "titanium-metal",
        brand: "Visa",
        cardLabel: "Titanium Metal",
        tierBadge: "METAL",
        holderLabel: "TITANIUM MEMBER",
        cardStyle: {
            background: "linear-gradient(180deg, rgba(148,163,184,0.16), #0D1016)",
            border: "1px solid rgba(226,232,240,0.42)",
            boxShadow: "0 18px 40px -20px rgba(148,163,184,0.35)",
        },
        badgeStyle: { background: "rgba(226,232,240,0.20)", color: "#F8FAFC" },
        buttonStyle: { background: "linear-gradient(135deg, #CBD5E1, #94A3B8)", color: "#0F172A" },
    },
    corporate_business: {
        theme: "corporate-sapphire",
        brand: "Mastercard",
        cardLabel: "Corporate Expense",
        tierBadge: "BUSINESS",
        holderLabel: "CORPORATE TEAM",
        cardStyle: {
            background: "linear-gradient(180deg, rgba(16,42,92,0.45), #090E1A)",
            border: "1px solid rgba(224,192,122,0.42)",
            boxShadow: "0 18px 42px -20px rgba(16,42,92,0.65)",
        },
        badgeStyle: { background: "rgba(224,192,122,0.18)", color: "#F3D999" },
        buttonStyle: { background: "linear-gradient(135deg, #D4AF37, #B8902E)", color: "#0B0D12" },
    },
    black_elite_vip: {
        theme: "vip-black-gold",
        brand: "Visa",
        cardLabel: "Black Elite",
        tierBadge: "PRIVATE VIP",
        holderLabel: "ELITE MEMBER",
        cardStyle: {
            background: "linear-gradient(180deg, rgba(24,22,18,0.98), #070706)",
            border: "1px solid rgba(222,184,96,0.65)",
            boxShadow: "0 22px 52px -18px rgba(0,0,0,0.9), 0 0 22px -10px rgba(212,175,55,0.28)",
        },
        badgeStyle: { background: "rgba(212,175,55,0.20)", color: "#F7E1A0", border: "1px solid rgba(234,193,98,0.45)" },
        buttonStyle: { background: "linear-gradient(135deg, #F2D17B, #C89B2C)", color: "#090806" },
    },
}

export default function VcartonePricing({ style }: { style?: CSSProperties }) {
    const [category, setCategory] = useState<CardCategory>("All")
    const [showcaseTier, setShowcaseTier] = useState<"lite" | "premium">("lite")
    const [user, setUser] = useState<VUser | null>(null)
    const [selectedPlan, setSelectedPlan] = useState<CardPlan | null>(null)
    const [selectedNet, setSelectedNet] = useState<CryptoNetwork>(CRYPTO_NETWORKS[0])
    const [initialLoadInput, setInitialLoadInput] = useState<string>("0")
    const [txHash, setTxHash] = useState("")
    const [notes, setNotes] = useState("")

    // Shipping address fields for Physical & Metal plans
    const [shipName, setShipName] = useState("")
    const [shipAddress, setShipAddress] = useState("")
    const [shipCity, setShipCity] = useState("")
    const [shipPostal, setShipPostal] = useState("")
    const [shipCountry, setShipCountry] = useState("")
    const [shipPhone, setShipPhone] = useState("")

    const [qrDataUrl, setQrDataUrl] = useState("")
    const [copied, setCopied] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState("")
    const [kycRequired, setKycRequired] = useState(false)
    const [submittedOrder, setSubmittedOrder] = useState<VOrder | null>(null)

    useEffect(() => {
        void fetchSession().then((s) => {
            setUser(s.user)
            if (s.user?.name) setShipName(s.user.name)
        })
    }, [])

    useEffect(() => {
        if (!selectedPlan) {
            setQrDataUrl("")
            return
        }
        let active = true
        QRCode.toDataURL(selectedNet.address, { width: 220, margin: 2 })
            .then((url) => {
                if (active) setQrDataUrl(url)
            })
            .catch(() => {
                if (active) setQrDataUrl("")
            })
        return () => {
            active = false
        }
    }, [selectedPlan, selectedNet])

    const visiblePlans = category === "All" ? PLANS : PLANS.filter((p) => p.category === category)

    const parsedLoad = Number(initialLoadInput)
    const initialLoad = Number.isFinite(parsedLoad) && parsedLoad >= 0 ? Number(parsedLoad.toFixed(2)) : 0
    const topUpFee = selectedPlan ? Number(((initialLoad * selectedPlan.topUpFeePct) / 100).toFixed(2)) : 0
    const totalUsd = selectedPlan ? Number((selectedPlan.issuanceFee + initialLoad + topUpFee).toFixed(2)) : 0

    const openCheckout = (plan: CardPlan) => {
        setSelectedPlan(plan)
        setSelectedNet(CRYPTO_NETWORKS[0])
        setInitialLoadInput("0")
        setTxHash("")
        setNotes("")
        setError("")
        setKycRequired(false)
        setSubmittedOrder(null)
    }

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(selectedNet.address)
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
        } catch {
            // ignore
        }
    }

    const handleSubmitOrder = async (e: FormEvent) => {
        e.preventDefault()
        if (!selectedPlan) return
        if (!user) {
            setError("Please sign in first to submit an order.")
            return
        }
        if (initialLoad < 0 || initialLoad > 100_000) {
            setError("Initial load must be between $0 and $100,000 USD.")
            return
        }
        if (selectedPlan.requiresShipping) {
            if (!shipName.trim() || !shipAddress.trim() || !shipCity.trim() || !shipPostal.trim() || !shipCountry.trim()) {
                setError("Please fill in all required shipping delivery fields for your physical/metal card.")
                return
            }
        }
        setError("")
        setKycRequired(false)
        setSubmitting(true)
        const res = await apiRequest<{ order?: VOrder }>("/api/orders", {
            method: "POST",
            body: JSON.stringify({
                plan: selectedPlan.id,
                network: selectedNet.id,
                initialLoadUsd: initialLoad,
                txHash: txHash.trim().startsWith("https://") ? undefined : txHash.trim() || undefined,
                txLink: txHash.trim().startsWith("https://") ? txHash.trim() : undefined,
                notes: notes.trim() || undefined,
                ...(selectedPlan.requiresShipping
                    ? {
                          shippingName: shipName.trim(),
                          shippingAddress: shipAddress.trim(),
                          shippingCity: shipCity.trim(),
                          shippingPostalCode: shipPostal.trim(),
                          shippingCountry: shipCountry.trim(),
                          shippingPhone: shipPhone.trim() || undefined,
                      }
                    : {}),
            }),
        })
        setSubmitting(false)

        if (!res.ok || !res.data?.order) {
            setError(res.error || "Unable to submit order right now.")
            if (res.code === "kyc_required") setKycRequired(true)
            return
        }
        setSubmittedOrder(res.data.order)
    }

    const litePlan = PLANS.find((p) => p.id === "virtual_basic") || PLANS[0]
    const premiumPlan = PLANS.find((p) => p.id === "vcartone_plus") || PLANS[3]

    const fieldStyle: CSSProperties = {
        width: "100%",
        boxSizing: "border-box",
        padding: "11px 13px",
        borderRadius: 10,
        border: `1px solid ${THEME.border}`,
        background: THEME.ink,
        color: THEME.white,
        fontSize: 13.5,
        fontFamily: THEME.font,
    }

    return (
        <div style={{ fontFamily: THEME.font, color: THEME.white, ...style }}>
            {/* Lite vs Premium Virtual Card Showcase */}
            <div
                style={{
                    background: "linear-gradient(180deg, rgba(17, 22, 32, 0.96), rgba(10, 12, 18, 0.98))",
                    border: `1px solid ${THEME.border}`,
                    borderRadius: 26,
                    padding: "clamp(20px, 4vw, 34px)",
                    marginBottom: 38,
                    display: "flex",
                    flexDirection: "column",
                    gap: 26,
                }}
            >
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
                    <div role="tablist" aria-label="Card tier switcher" className="vc-tier-tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={showcaseTier === "lite"}
                            onClick={() => setShowcaseTier("lite")}
                            style={{
                                padding: "9px 20px",
                                borderRadius: 999,
                                border: "none",
                                cursor: "pointer",
                                fontFamily: THEME.font,
                                fontSize: 13.5,
                                fontWeight: 700,
                                background: showcaseTier === "lite" ? THEME.blue : "transparent",
                                color: showcaseTier === "lite" ? THEME.white : THEME.muted,
                                transition: "all 0.2s ease",
                            }}
                        >
                            Lite Card · NO KYC
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={showcaseTier === "premium"}
                            onClick={() => setShowcaseTier("premium")}
                            style={{
                                padding: "9px 20px",
                                borderRadius: 999,
                                border: "none",
                                cursor: "pointer",
                                fontFamily: THEME.font,
                                fontSize: 13.5,
                                fontWeight: 700,
                                background: showcaseTier === "premium" ? THEME.blue : "transparent",
                                color: showcaseTier === "premium" ? THEME.white : THEME.muted,
                                transition: "all 0.2s ease",
                            }}
                        >
                            Premium &amp; VIP · KYC VERIFIED
                        </button>
                    </div>
                    <div style={{ fontSize: 13, color: THEME.muted, maxWidth: 620 }}>
                        {showcaseTier === "lite"
                            ? "Tier 0 (Email Verified) allows orders up to $250/order ($500 per 30 days) with US billing address & ZIP included."
                            : "Tier 1 unlocks up to $5,000/order ($25,000/30d) and Tier 2 Business/VIP unlocks up to $100,000/order ($500,000/30d)."}
                    </div>
                </div>

                {/* Visa & Mastercard Visual Showcase Grid */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 20 }}>
                    {showcaseTier === "lite" ? (
                        <>
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <VirtualCardArt
                                    brand="Visa"
                                    theme="crimson-lite"
                                    label="Lite Virtual"
                                    tierBadge="VIRTUAL"
                                    status="NO KYC"
                                    last4="0000"
                                    holderLabel="CARD PREVIEW"
                                />
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px", gap: 8 }}>
                                    <div>
                                        <div style={{ fontSize: 14, fontWeight: 700 }}>Crimson Lite Visa</div>
                                        <div style={{ fontSize: 12, color: THEME.muted }}>Tier 0 · From {litePlan.priceLabel}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openCheckout(litePlan)}
                                        style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: THEME.lime, color: THEME.textDark, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: THEME.font }}
                                    >
                                        Select
                                    </button>
                                </div>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <VirtualCardArt
                                    brand="Mastercard"
                                    theme="emerald-global"
                                    label="Global Virtual"
                                    tierBadge="VIRTUAL"
                                    status="NO KYC"
                                    last4="0000"
                                    holderLabel="CARD PREVIEW"
                                />
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px", gap: 8 }}>
                                    <div>
                                        <div style={{ fontSize: 14, fontWeight: 700 }}>Emerald Global Mastercard</div>
                                        <div style={{ fontSize: 12, color: THEME.muted }}>Tier 0 · From $25</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openCheckout(PLANS.find((p) => p.id === "virtual_ai_ads") || litePlan)}
                                        style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: "rgba(255,255,255,0.10)", color: THEME.white, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: THEME.font }}
                                    >
                                        Select
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <VirtualCardArt
                                    brand="Visa"
                                    theme="indigo-premium"
                                    label="Premium Virtual"
                                    tierBadge="VIRTUAL"
                                    status="KYC REQUIRED"
                                    last4="0000"
                                    holderLabel="CARD PREVIEW"
                                />
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px", gap: 8 }}>
                                    <div>
                                        <div style={{ fontSize: 14, fontWeight: 700 }}>Indigo Premium Visa</div>
                                        <div style={{ fontSize: 12, color: THEME.muted }}>Tier 1+ · From {premiumPlan.priceLabel}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openCheckout(premiumPlan)}
                                        style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: THEME.lime, color: THEME.textDark, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: THEME.font }}
                                    >
                                        Select
                                    </button>
                                </div>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <VirtualCardArt
                                    brand="Mastercard"
                                    theme="obsidian-pro"
                                    label="Pro Mastercard"
                                    tierBadge="VIRTUAL"
                                    status="KYC REQUIRED"
                                    last4="0000"
                                    holderLabel="CARD PREVIEW"
                                />
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 4px", gap: 8 }}>
                                    <div>
                                        <div style={{ fontSize: 14, fontWeight: 700 }}>Obsidian Pro Mastercard</div>
                                        <div style={{ fontSize: 12, color: THEME.muted }}>Tier 1 &amp; Tier 2 · Higher Limits</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openCheckout(PLANS.find((p) => p.id === "virtual_travel_pro") || premiumPlan)}
                                        style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: "rgba(255,255,255,0.10)", color: THEME.white, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: THEME.font }}
                                    >
                                        Select
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Supported Merchants Strip */}
                <div style={{ borderTop: `1px solid ${THEME.border}`, paddingTop: 20 }}>
                    <SupportedMerchantsStrip label="Accepted worldwide at popular online platforms" />
                </div>
            </div>

            {/* Category Filter */}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginBottom: 32 }}>
                {CATEGORIES.map((cat) => {
                    const active = category === cat
                    return (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            style={{
                                borderRadius: 999,
                                padding: "10px 18px",
                                fontSize: 14,
                                fontWeight: 700,
                                cursor: "pointer",
                                fontFamily: THEME.font,
                                border: active ? `1px solid ${THEME.lime}` : `1px solid ${THEME.border}`,
                                background: active ? THEME.lime : "rgba(255,255,255,0.05)",
                                color: active ? THEME.textDark : THEME.white,
                            }}
                        >
                            {cat}
                        </button>
                    )
                })}
            </div>

            {/* 8-Card Progressive Grid */}
            <div className="vc-pricing-grid">
                {visiblePlans.map((plan) => {
                    const visual = PLAN_VISUALS[plan.id] || PLAN_VISUALS.virtual_basic
                    const isVip = plan.id === "black_elite_vip"
                    return (
                        <div
                            key={plan.id}
                            style={{
                                ...visual.cardStyle,
                                borderRadius: 24,
                                padding: 20,
                                display: "flex",
                                flexDirection: "column",
                                gap: 15,
                                height: "100%",
                                boxSizing: "border-box",
                            }}
                        >
                            <VirtualCardArt
                                brand={visual.brand}
                                theme={visual.theme}
                                label={visual.cardLabel}
                                tierBadge={visual.tierBadge}
                                holderLabel={visual.holderLabel}
                                last4="0000"
                                compact
                            />

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                <span
                                    style={{
                                        fontSize: 11.5,
                                        fontWeight: 700,
                                        color: isVip ? "#E8CF92" : THEME.iceBlue,
                                        textTransform: "uppercase",
                                        letterSpacing: "0.07em",
                                    }}
                                >
                                    {plan.category}
                                </span>
                                {plan.badge && (
                                    <span
                                        style={{
                                            padding: "3px 10px",
                                            borderRadius: 999,
                                            fontSize: 11,
                                            fontWeight: 800,
                                            letterSpacing: "0.02em",
                                            ...visual.badgeStyle,
                                        }}
                                    >
                                        {plan.badge}
                                    </span>
                                )}
                            </div>
                            <div>
                                <h3 style={{ margin: "0 0 6px", fontSize: 20, letterSpacing: "-0.02em", color: isVip ? "#F7E1A0" : THEME.white }}>
                                    {plan.name}
                                </h3>
                                <p style={{ margin: 0, fontSize: 13.5, color: THEME.muted, lineHeight: 1.5 }}>{plan.tagline}</p>
                            </div>
                            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                                <span
                                    style={{
                                        fontSize: 36,
                                        fontWeight: 700,
                                        letterSpacing: "-0.03em",
                                        color: isVip ? "#F7E1A0" : THEME.white,
                                        fontVariantNumeric: "tabular-nums",
                                    }}
                                >
                                    {plan.priceLabel}
                                </span>
                                <span style={{ fontSize: 12.5, color: THEME.muted }}>{plan.billingCycle}</span>
                            </div>
                            <ul style={{ margin: 0, paddingLeft: 18, color: "#CBD5E1", fontSize: 13.5, lineHeight: 1.65 }}>
                                {plan.features.map((f) => (
                                    <li key={f}>{f}</li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                onClick={() => openCheckout(plan)}
                                style={{
                                    marginTop: "auto",
                                    width: "100%",
                                    padding: "13px 18px",
                                    borderRadius: 999,
                                    border: "none",
                                    fontSize: 14.5,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    fontFamily: THEME.font,
                                    ...visual.buttonStyle,
                                }}
                            >
                                Order {plan.priceLabel} Card
                            </button>
                        </div>
                    )
                })}
            </div>

            {/* Checkout Modal */}
            {selectedPlan && (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setSelectedPlan(null)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        zIndex: 9999,
                        background: "rgba(5, 7, 12, 0.78)",
                        backdropFilter: "blur(8px)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 16,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: THEME.ink2,
                            border: `1px solid ${THEME.border}`,
                            borderRadius: 24,
                            padding: "clamp(16px, 4vw, 26px)",
                            width: "100%",
                            maxWidth: 580,
                            maxHeight: "90dvh",
                            overflowY: "auto",
                            boxSizing: "border-box",
                        }}
                    >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                            <div>
                                <div style={{ fontSize: 12, color: THEME.lime, fontWeight: 700, textTransform: "uppercase" }}>Crypto Card Checkout</div>
                                <h3 style={{ margin: "2px 0 0", fontSize: 22 }}>{selectedPlan.name}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedPlan(null)}
                                aria-label="Close checkout"
                                style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 999,
                                    border: `1px solid ${THEME.border}`,
                                    background: THEME.surface,
                                    color: THEME.white,
                                    cursor: "pointer",
                                    fontSize: 18,
                                }}
                            >
                                ×
                            </button>
                        </div>

                        {submittedOrder ? (
                            <div style={{ textAlign: "center", padding: "16px 0" }}>
                                <div style={{ fontSize: 13, fontWeight: 700, color: THEME.lime, marginBottom: 8 }}>ORDER SAVED</div>
                                <h4 style={{ fontSize: 22, margin: "0 0 10px" }}>Thank you for your order</h4>
                                <p style={{ fontSize: 14, color: THEME.muted, lineHeight: 1.6, margin: "0 0 16px" }}>
                                    Order <strong style={{ color: THEME.white }}>{submittedOrder.id}</strong> for{" "}
                                    <strong style={{ color: THEME.white }}>${submittedOrder.amountUsd.toFixed(2)}</strong> is saved with status{" "}
                                    <strong style={{ color: THEME.lime }}>{submittedOrder.status.replace("_", " ")}</strong>.{" "}
                                    {submittedOrder.status === "awaiting_payment"
                                        ? "You can attach your payment TX hash anytime in your Orders tab."
                                        : "Once your payment is verified, your card and billing ZIP details will appear in My Cards."}
                                </p>
                                <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                                    <Link to="/account?tab=orders" style={{ textDecoration: "none", padding: "11px 20px", borderRadius: 999, background: THEME.blue, color: THEME.white, fontWeight: 700, fontSize: 14 }}>
                                        View My Orders
                                    </Link>
                                    <button type="button" onClick={() => setSelectedPlan(null)} style={{ padding: "11px 20px", borderRadius: 999, background: THEME.surface, border: `1px solid ${THEME.border}`, color: THEME.white, fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
                                        Close
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={(e) => void handleSubmitOrder(e)} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                {!user && (
                                    <div style={{ padding: 12, borderRadius: 12, background: THEME.warnBg, border: `1px solid ${THEME.warnBorder}`, color: "#FCD34D", fontSize: 13 }}>
                                        Please <Link to="/login" style={{ color: THEME.white, fontWeight: 700, textDecoration: "underline" }}>sign in</Link> before submitting your order so it links to your account.
                                    </div>
                                )}

                                <div>
                                    <div style={{ fontSize: 12.5, fontWeight: 600, color: THEME.muted, marginBottom: 8 }}>Initial Card Load (USD)</div>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                                        {LOAD_PRESETS.map((amt) => (
                                            <button
                                                key={amt}
                                                type="button"
                                                onClick={() => setInitialLoadInput(String(amt))}
                                                style={{
                                                    padding: "8px 14px",
                                                    borderRadius: 999,
                                                    border: initialLoad === amt ? `1px solid ${THEME.lime}` : `1px solid ${THEME.border}`,
                                                    background: initialLoad === amt ? THEME.lime : THEME.surface,
                                                    color: initialLoad === amt ? THEME.textDark : THEME.white,
                                                    fontSize: 13,
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                }}
                                            >
                                                {amt === 0 ? "Issuance Only" : `+$${amt}`}
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100000}
                                        step="0.01"
                                        value={initialLoadInput}
                                        onChange={(e) => setInitialLoadInput(e.target.value)}
                                        placeholder="Or enter custom load amount in USD (e.g. 150)"
                                        style={fieldStyle}
                                    />
                                </div>

                                {selectedPlan.requiresShipping && (
                                    <div style={{ background: THEME.ink, border: `1px solid ${THEME.border}`, borderRadius: 14, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                                        <div style={{ fontSize: 12.5, fontWeight: 700, color: THEME.lime }}>Physical / Metal Card Shipping Details</div>
                                        <div className="vc-form-2col">
                                            <div>
                                                <label style={{ display: "block", fontSize: 11.5, color: THEME.muted, marginBottom: 4 }}>Recipient Name *</label>
                                                <input required value={shipName} onChange={(e) => setShipName(e.target.value)} placeholder="Full recipient name" style={fieldStyle} />
                                            </div>
                                            <div>
                                                <label style={{ display: "block", fontSize: 11.5, color: THEME.muted, marginBottom: 4 }}>Phone (for courier)</label>
                                                <input value={shipPhone} onChange={(e) => setShipPhone(e.target.value)} placeholder="+1 555 0100" style={fieldStyle} />
                                            </div>
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 11.5, color: THEME.muted, marginBottom: 4 }}>Street Address *</label>
                                            <input required value={shipAddress} onChange={(e) => setShipAddress(e.target.value)} placeholder="Street address, apartment / suite" style={fieldStyle} />
                                        </div>
                                        <div className="vc-form-2col">
                                            <div>
                                                <label style={{ display: "block", fontSize: 11.5, color: THEME.muted, marginBottom: 4 }}>City *</label>
                                                <input required value={shipCity} onChange={(e) => setShipCity(e.target.value)} placeholder="City" style={fieldStyle} />
                                            </div>
                                            <div>
                                                <label style={{ display: "block", fontSize: 11.5, color: THEME.muted, marginBottom: 4 }}>Postal / ZIP Code *</label>
                                                <input required value={shipPostal} onChange={(e) => setShipPostal(e.target.value)} placeholder="ZIP / Postal code" style={fieldStyle} />
                                            </div>
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 11.5, color: THEME.muted, marginBottom: 4 }}>Country *</label>
                                            <input required value={shipCountry} onChange={(e) => setShipCountry(e.target.value)} placeholder="Country" style={fieldStyle} />
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <div style={{ fontSize: 12.5, fontWeight: 600, color: THEME.muted, marginBottom: 8 }}>Select Crypto Network</div>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                                        {CRYPTO_NETWORKS.map((net) => (
                                            <button
                                                key={net.id}
                                                type="button"
                                                onClick={() => setSelectedNet(net)}
                                                style={{
                                                    padding: "8px 12px",
                                                    borderRadius: 10,
                                                    border: selectedNet.id === net.id ? `1px solid ${THEME.blue}` : `1px solid ${THEME.border}`,
                                                    background: selectedNet.id === net.id ? "rgba(56,113,235,0.22)" : THEME.surface,
                                                    color: THEME.white,
                                                    fontSize: 12.5,
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                }}
                                            >
                                                {net.symbol} · {net.network}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div style={{ background: THEME.ink, border: `1px solid ${THEME.border}`, borderRadius: 16, padding: 16, textAlign: "center" }}>
                                    {qrDataUrl && (
                                        <img
                                            src={qrDataUrl}
                                            alt={`${selectedNet.symbol} deposit QR code`}
                                            style={{ width: 176, height: 176, borderRadius: 12, background: "#FFFFFF", padding: 6, marginBottom: 12 }}
                                        />
                                    )}
                                    <div style={{ fontSize: 12, color: THEME.muted, marginBottom: 6 }}>{selectedNet.network} Wallet Address</div>
                                    <div style={{ fontSize: 12.5, fontFamily: "monospace", wordBreak: "break-all", color: THEME.white, marginBottom: 10 }}>
                                        {selectedNet.address}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleCopy()}
                                        style={{
                                            padding: "7px 14px",
                                            borderRadius: 999,
                                            border: `1px solid ${THEME.border}`,
                                            background: THEME.surface,
                                            color: copied ? THEME.lime : THEME.white,
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            cursor: "pointer",
                                        }}
                                    >
                                        {copied ? "Copied!" : "Copy Address"}
                                    </button>
                                    <div style={{ marginTop: 10, fontSize: 12, color: "#FCD34D", lineHeight: 1.5 }}>
                                        {selectedNet.warning}
                                    </div>
                                </div>

                                {/* Itemized Breakdown */}
                                <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13.5, padding: "12px 14px", borderRadius: 12, background: THEME.surface }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", color: THEME.muted }}>
                                        <span>Card Issuance ({selectedPlan.name})</span>
                                        <span>${selectedPlan.issuanceFee.toFixed(2)}</span>
                                    </div>
                                    <div style={{ display: "flex", justifyContent: "space-between", color: THEME.muted }}>
                                        <span>Initial Card Load</span>
                                        <span>${initialLoad.toFixed(2)}</span>
                                    </div>
                                    {selectedPlan.topUpFeePct > 0 && initialLoad > 0 && (
                                        <div style={{ display: "flex", justifyContent: "space-between", color: THEME.muted }}>
                                            <span>Top-Up Fee ({selectedPlan.topUpFeePct}%)</span>
                                            <span>${topUpFee.toFixed(2)}</span>
                                        </div>
                                    )}
                                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14.5, paddingTop: 6, borderTop: `1px solid ${THEME.border}` }}>
                                        <span style={{ color: THEME.white, fontWeight: 600 }}>Total Due</span>
                                        <strong style={{ color: THEME.lime }}>${totalUsd.toFixed(2)} USD</strong>
                                    </div>
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 12.5, color: THEME.muted, marginBottom: 6 }}>
                                        Transaction Hash or Explorer Link (optional — can also add later in Orders)
                                    </label>
                                    <input
                                        type="text"
                                        value={txHash}
                                        onChange={(e) => setTxHash(e.target.value)}
                                        placeholder="Paste TX hash or https:// explorer link"
                                        style={fieldStyle}
                                    />
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 12.5, color: THEME.muted, marginBottom: 6 }}>
                                        Notes (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="Preferred brand (Visa/Mastercard) or instructions"
                                        style={fieldStyle}
                                    />
                                </div>

                                {error && (
                                    <div style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(239,68,68,0.14)", color: "#FCA5A5", fontSize: 13 }}>
                                        <div>{error}</div>
                                        {kycRequired && (
                                            <Link to="/account?tab=kyc" style={{ display: "inline-block", marginTop: 8, padding: "6px 12px", borderRadius: 999, background: "#D2FF3A", color: "#0C0E14", fontWeight: 700, textDecoration: "none", fontSize: 12.5 }}>
                                                Complete KYC Verification →
                                            </Link>
                                        )}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={submitting || !user}
                                    style={{
                                        width: "100%",
                                        padding: "14px 20px",
                                        borderRadius: 999,
                                        border: "none",
                                        background: THEME.blue,
                                        color: THEME.white,
                                        fontSize: 15,
                                        fontWeight: 700,
                                        cursor: submitting || !user ? "not-allowed" : "pointer",
                                        opacity: submitting || !user ? 0.65 : 1,
                                    }}
                                >
                                    {submitting ? "Submitting order..." : "Submit Order"}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
