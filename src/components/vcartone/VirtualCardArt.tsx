import type { CSSProperties } from "react"

export type VirtualCardTheme =
    | "crimson-lite"
    | "indigo-premium"
    | "obsidian-pro"
    | "emerald-global"

export type VirtualCardBrand = "Visa" | "Mastercard"

export interface VirtualCardArtProps {
    brand?: VirtualCardBrand
    theme?: VirtualCardTheme
    label?: string
    last4?: string
    expMonth?: number | string
    expYear?: number | string
    cvv?: string
    holderLabel?: string
    status?: string
    tierBadge?: "NO KYC" | "KYC REQUIRED" | "VIRTUAL" | string
    balanceLabel?: string
    faded?: boolean
    compact?: boolean
    className?: string
    style?: CSSProperties
}

const THEME_CONFIG: Record<
    VirtualCardTheme,
    {
        background: string
        border: string
        shadow: string
        accent: string
        textMuted: string
        pillBg: string
        pillColor: string
        overlay: "crimson" | "indigo" | "obsidian" | "emerald"
    }
> = {
    "crimson-lite": {
        background:
            "radial-gradient(120% 100% at 12% 10%, rgba(235, 64, 90, 0.42) 0%, rgba(160, 16, 46, 0.0) 48%), radial-gradient(95% 90% at 92% 95%, rgba(255, 118, 128, 0.18) 0%, rgba(0, 0, 0, 0) 55%), linear-gradient(135deg, #6B0B24 0%, #9E1232 42%, #4E071B 100%)",
        border: "rgba(255, 155, 175, 0.28)",
        shadow: "0 20px 44px -18px rgba(158, 18, 50, 0.55), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        accent: "#FFD1DC",
        textMuted: "rgba(255, 224, 232, 0.72)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillColor: "#FFE8EE",
        overlay: "crimson",
    },
    "indigo-premium": {
        background:
            "radial-gradient(110% 100% at 88% 8%, rgba(120, 132, 255, 0.36) 0%, rgba(45, 58, 184, 0) 52%), radial-gradient(90% 90% at 10% 92%, rgba(96, 165, 250, 0.26) 0%, rgba(14, 22, 74, 0) 55%), linear-gradient(140deg, #1E1B5E 0%, #2B39A8 46%, #131B4F 100%)",
        border: "rgba(167, 195, 255, 0.32)",
        shadow: "0 22px 48px -18px rgba(43, 57, 168, 0.62), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        accent: "#C7D8FF",
        textMuted: "rgba(214, 226, 255, 0.74)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillColor: "#E8F0FF",
        overlay: "indigo",
    },
    "obsidian-pro": {
        background:
            "radial-gradient(115% 100% at 15% 12%, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0) 48%), radial-gradient(100% 90% at 90% 90%, rgba(210, 255, 58, 0.12) 0%, rgba(0, 0, 0, 0) 52%), linear-gradient(135deg, #1E222B 0%, #0E1117 52%, #07080B 100%)",
        border: "rgba(226, 232, 240, 0.22)",
        shadow: "0 22px 48px -18px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
        accent: "#D2FF3A",
        textMuted: "rgba(203, 213, 225, 0.68)",
        pillBg: "rgba(210, 255, 58, 0.14)",
        pillColor: "#D2FF3A",
        overlay: "obsidian",
    },
    "emerald-global": {
        background:
            "radial-gradient(115% 100% at 18% 8%, rgba(52, 211, 153, 0.34) 0%, rgba(6, 95, 70, 0) 50%), radial-gradient(95% 90% at 88% 92%, rgba(45, 212, 191, 0.22) 0%, rgba(0, 0, 0, 0) 55%), linear-gradient(135deg, #063834 0%, #0B6B5C 48%, #042829 100%)",
        border: "rgba(110, 231, 183, 0.28)",
        shadow: "0 20px 44px -18px rgba(11, 107, 92, 0.56), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        accent: "#A7F3D0",
        textMuted: "rgba(209, 250, 229, 0.72)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillColor: "#ECFDF5",
        overlay: "emerald",
    },
}

function statusPillStyle(status: string): CSSProperties {
    const s = status.toLowerCase()
    if (s === "active") {
        return { background: "rgba(34, 197, 94, 0.22)", border: "1px solid rgba(134, 239, 172, 0.45)", color: "#BBF7D0" }
    }
    if (s === "no kyc") {
        return { background: "rgba(210, 255, 58, 0.18)", border: "1px solid rgba(210, 255, 58, 0.45)", color: "#D2FF3A" }
    }
    if (s === "kyc required") {
        return { background: "rgba(251, 191, 36, 0.20)", border: "1px solid rgba(252, 211, 77, 0.48)", color: "#FDE68A" }
    }
    if (s === "frozen" || s === "expired" || s === "suspended") {
        return { background: "rgba(239, 68, 68, 0.22)", border: "1px solid rgba(252, 165, 165, 0.45)", color: "#FECACA" }
    }
    return { background: "rgba(255, 255, 255, 0.14)", border: "1px solid rgba(255, 255, 255, 0.28)", color: "#F8FAFC" }
}

function NetworkMark({ brand, compact }: { brand: VirtualCardBrand; compact?: boolean }) {
    if (brand === "Mastercard") {
        const w = compact ? 38 : 46
        const h = compact ? 24 : 28
        return (
            <svg width={w} height={h} viewBox="0 0 48 30" fill="none" aria-label="Mastercard">
                <circle cx="18" cy="15" r="11.5" fill="#EB001B" fillOpacity="0.95" />
                <circle cx="30" cy="15" r="11.5" fill="#F79E1B" fillOpacity="0.92" />
                <path
                    d="M24 5.7C26.5 7.7 28.1 11.1 28.1 15C28.1 18.9 26.5 22.3 24 24.3C21.5 22.3 19.9 18.9 19.9 15C19.9 11.1 21.5 7.7 24 5.7Z"
                    fill="#FF5F00"
                />
            </svg>
        )
    }

    return (
        <svg
            width={compact ? 50 : 60}
            height={compact ? 18 : 22}
            viewBox="0 0 84 28"
            fill="none"
            aria-label="Visa"
        >
            <text
                x="0"
                y="23"
                fill="#FFFFFF"
                fontFamily="Inter, 'Helvetica Neue', Arial, sans-serif"
                fontSize="26"
                fontWeight="800"
                fontStyle="italic"
                letterSpacing="-1.2"
            >
                VISA
            </text>
        </svg>
    )
}

function ChipSvg({ compact }: { compact?: boolean }) {
    const w = compact ? 34 : 40
    const h = compact ? 25 : 29
    return (
        <svg width={w} height={h} viewBox="0 0 44 32" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id="vc-chip-grad" x1="0" y1="0" x2="44" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F8E7B9" />
                    <stop offset="48%" stopColor="#D7B46A" />
                    <stop offset="100%" stopColor="#9C7A36" />
                </linearGradient>
            </defs>
            <rect x="1" y="1" width="42" height="30" rx="6" fill="url(#vc-chip-grad)" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
            <path d="M1 11H15M29 11H43M1 21H15M29 21H43M15 1V31M29 1V31M15 16H29" stroke="rgba(68, 48, 12, 0.45)" strokeWidth="1.2" />
            <rect x="15" y="10" width="14" height="12" rx="3" stroke="rgba(68, 48, 12, 0.45)" strokeWidth="1.2" fill="none" />
        </svg>
    )
}

function ContactlessSvg() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ opacity: 0.72 }}>
            <path d="M8.5 8.5C10.5 10.5 10.5 13.5 8.5 15.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12 6C15.3 9.3 15.3 14.7 12 18" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M15.5 3.5C20.2 8.2 20.2 15.8 15.5 20.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
    )
}

function ThemeOverlay({ overlay }: { overlay: "crimson" | "indigo" | "obsidian" | "emerald" }) {
    if (overlay === "indigo") {
        // 3D-style translucent diagonal embossed pills + subtle micro-dot sheen
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 0.8px, transparent 0.8px)",
                        backgroundSize: "7px 7px",
                        opacity: 0.45,
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        right: "-10%",
                        top: "-18%",
                        width: 190,
                        height: 46,
                        borderRadius: 999,
                        transform: "rotate(-34deg)",
                        background: "linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(120,145,255,0.04) 100%)",
                        border: "1px solid rgba(255,255,255,0.16)",
                        boxShadow: "inset 0 1px 1px rgba(255,255,255,0.22)",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        right: "-6%",
                        top: "26%",
                        width: 210,
                        height: 46,
                        borderRadius: 999,
                        transform: "rotate(-34deg)",
                        background: "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(96,125,255,0.03) 100%)",
                        border: "1px solid rgba(255,255,255,0.12)",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        left: "-12%",
                        bottom: "-12%",
                        width: 170,
                        height: 42,
                        borderRadius: 999,
                        transform: "rotate(-34deg)",
                        background: "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(96,165,250,0.02) 100%)",
                        border: "1px solid rgba(255,255,255,0.10)",
                    }}
                />
            </div>
        )
    }

    if (overlay === "crimson") {
        // Satin burgundy embossed diagonal geometric sheen
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: "-20%",
                        background:
                            "repeating-linear-gradient(128deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 14px)",
                    }}
                />
                <svg
                    viewBox="0 0 360 220"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.3 }}
                >
                    <circle cx="315" cy="52" r="92" stroke="rgba(255,205,215,0.28)" strokeWidth="1" />
                    <circle cx="315" cy="52" r="62" stroke="rgba(255,205,215,0.22)" strokeWidth="1" />
                    <path d="M-20 190L140 10L210 10L50 190H-20Z" fill="rgba(255,255,255,0.08)" />
                </svg>
            </div>
        )
    }

    if (overlay === "obsidian") {
        // Matte charcoal silver-foil micro-grid
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage:
                            "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
                        backgroundSize: "18px 18px",
                        maskImage: "radial-gradient(ellipse at 70% 35%, black 20%, transparent 78%)",
                        WebkitMaskImage: "radial-gradient(ellipse at 70% 35%, black 20%, transparent 78%)",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        background:
                            "linear-gradient(125deg, rgba(255,255,255,0.09) 0%, transparent 32%, transparent 68%, rgba(210,255,58,0.08) 100%)",
                    }}
                />
            </div>
        )
    }

    // emerald-global
    return (
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
            <div
                style={{
                    position: "absolute",
                    left: "28%",
                    top: "-40%",
                    width: "45%",
                    height: "180%",
                    transform: "rotate(26deg)",
                    background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.11) 50%, transparent 100%)",
                }}
            />
            <svg
                viewBox="0 0 360 220"
                fill="none"
                preserveAspectRatio="xMidYMid slice"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.25 }}
            >
                <ellipse cx="300" cy="180" rx="115" ry="60" stroke="rgba(167,243,208,0.35)" strokeWidth="1" />
                <ellipse cx="300" cy="180" rx="75" ry="38" stroke="rgba(167,243,208,0.28)" strokeWidth="1" />
            </svg>
        </div>
    )
}

export function VirtualCardArt({
    brand = "Visa",
    theme = "indigo-premium",
    label,
    last4 = "0000",
    expMonth,
    expYear,
    cvv = "•••",
    holderLabel = "VCARTONE MEMBER",
    status,
    tierBadge = "VIRTUAL",
    balanceLabel,
    faded = false,
    compact = false,
    className = "",
    style,
}: VirtualCardArtProps) {
    const cfg = THEME_CONFIG[theme]
    const safeLast4 = (last4 || "0000").replace(/\D/g, "").slice(-4).padStart(4, "0")
    const expText =
        expMonth !== undefined && expYear !== undefined && String(expMonth).trim() !== ""
            ? `${String(expMonth).padStart(2, "0")}/${String(expYear).slice(-2)}`
            : "MM/YY"

    return (
        <div
            className={`vc-vcard ${className}`.trim()}
            style={{
                position: "relative",
                width: "100%",
                aspectRatio: "1.586 / 1",
                borderRadius: compact ? 16 : 20,
                padding: compact ? "16px 18px" : "20px 22px",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                overflow: "hidden",
                background: cfg.background,
                border: `1px solid ${cfg.border}`,
                boxShadow: cfg.shadow,
                color: "#FFFFFF",
                fontFamily: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
                opacity: faded ? 0.56 : 1,
                filter: faded ? "grayscale(0.28)" : undefined,
                userSelect: "none",
                ...style,
            }}
        >
            <ThemeOverlay overlay={cfg.overlay} />
            <div className="vc-vcard-shine" aria-hidden="true" />

            {/* Top Row: Vcartone logo + wordmark, VIRTUAL pill + CVV */}
            <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <img
                        src="/vcartone-logo.jpg"
                        alt="Vcartone"
                        style={{
                            width: compact ? 22 : 26,
                            height: compact ? 22 : 26,
                            borderRadius: 6,
                            objectFit: "cover",
                            border: "1px solid rgba(255,255,255,0.22)",
                        }}
                    />
                    <div style={{ lineHeight: 1.1 }}>
                        <div style={{ fontSize: compact ? 13 : 14.5, fontWeight: 700, letterSpacing: "-0.02em" }}>
                            Vcartone
                        </div>
                        {label && (
                            <div style={{ fontSize: 10.5, color: cfg.textMuted, fontWeight: 600, marginTop: 2 }}>
                                {label}
                            </div>
                        )}
                    </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    <span
                        style={{
                            padding: "2.5px 8px",
                            borderRadius: 999,
                            background: cfg.pillBg,
                            border: "1px solid rgba(255,255,255,0.18)",
                            color: cfg.pillColor,
                            fontSize: 9.5,
                            fontWeight: 800,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                        }}
                    >
                        {tierBadge}
                    </span>
                    <div style={{ fontSize: 10, color: cfg.textMuted, letterSpacing: "0.06em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                        CVV <span style={{ color: "#FFFFFF", fontWeight: 700 }}>{cvv}</span>
                    </div>
                </div>
            </div>

            {/* Middle Row: EMV Chip + Contactless + Masked PAN (or optional balance) */}
            <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", gap: compact ? 8 : 10 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <ChipSvg compact={compact} />
                        <ContactlessSvg />
                    </div>
                    {balanceLabel && (
                        <div style={{ fontSize: compact ? 14 : 17, fontWeight: 700, letterSpacing: "-0.02em", color: "#FFFFFF" }}>
                            {balanceLabel}
                        </div>
                    )}
                </div>

                <div
                    style={{
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                        fontSize: compact ? "clamp(14px, 3.6vw, 17px)" : "clamp(16px, 2.3vw, 21px)",
                        fontWeight: 600,
                        letterSpacing: compact ? "0.10em" : "0.13em",
                        color: "#FFFFFF",
                        textShadow: "0 1px 2px rgba(0,0,0,0.35)",
                        whiteSpace: "nowrap",
                    }}
                >
                    •••• •••• •••• {safeLast4}
                </div>
            </div>

            {/* Bottom Row: Cardholder + EXP + Status Badge + Network Logo */}
            <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                        <div>
                            <div style={{ fontSize: 9, color: cfg.textMuted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                                EXP
                            </div>
                            <div style={{ fontSize: compact ? 11.5 : 12.5, fontWeight: 700, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                                {expText}
                            </div>
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 9, color: cfg.textMuted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                                CARDHOLDER
                            </div>
                            <div
                                style={{
                                    fontSize: compact ? 10.5 : 11.5,
                                    fontWeight: 700,
                                    letterSpacing: "0.05em",
                                    textTransform: "uppercase",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    maxWidth: 145,
                                }}
                            >
                                {holderLabel}
                            </div>
                        </div>
                    </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5, flexShrink: 0 }}>
                    {status && (
                        <span
                            style={{
                                ...statusPillStyle(status),
                                padding: "2px 8px",
                                borderRadius: 999,
                                fontSize: 9.5,
                                fontWeight: 800,
                                letterSpacing: "0.06em",
                                textTransform: "uppercase",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {status}
                        </span>
                    )}
                    <NetworkMark brand={brand} compact={compact} />
                </div>
            </div>
        </div>
    )
}

const SUPPORTED_MERCHANTS: Array<{ name: string; color: string }> = [
    { name: "ChatGPT", color: "#10A37F" },
    { name: "GitHub", color: "#E2E8F0" },
    { name: "Cloudflare", color: "#F38020" },
    { name: "DigitalOcean", color: "#0080FF" },
    { name: "Hetzner", color: "#D50C2D" },
    { name: "AWS", color: "#FF9900" },
    { name: "Google Cloud", color: "#4285F4" },
    { name: "Stripe", color: "#635BFF" },
    { name: "Spotify", color: "#1DB954" },
    { name: "Netflix", color: "#E50914" },
]

export function SupportedMerchantsStrip({ label = "Works worldwide with popular online services" }: { label?: string }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "#939BAC", letterSpacing: "0.04em", textTransform: "uppercase", textAlign: "center" }}>
                {label}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                {SUPPORTED_MERCHANTS.map((m) => (
                    <span
                        key={m.name}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 7,
                            padding: "6px 12px",
                            borderRadius: 999,
                            background: "rgba(255, 255, 255, 0.04)",
                            border: "1px solid rgba(255, 255, 255, 0.10)",
                            color: "#E2E8F0",
                            fontSize: 12.5,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                        }}
                    >
                        <span
                            aria-hidden="true"
                            style={{
                                width: 8,
                                height: 8,
                                borderRadius: 999,
                                background: m.color,
                                boxShadow: `0 0 8px ${m.color}66`,
                                flexShrink: 0,
                            }}
                        />
                        {m.name}
                    </span>
                ))}
            </div>
        </div>
    )
}

export default VirtualCardArt
