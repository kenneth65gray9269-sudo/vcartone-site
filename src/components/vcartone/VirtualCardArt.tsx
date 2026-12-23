import { type CSSProperties, useEffect, useRef, useState } from "react"
import type { BasisTheorySDK, CardDisplayElement } from "@basis-theory/web-elements"
import { createScopedBasisTheory } from "./basisTheory"

export type VirtualCardTheme =
    | "crimson-lite"
    | "indigo-premium"
    | "obsidian-pro"
    | "emerald-global"
    | "basic-starter"
    | "ai-cobalt"
    | "travel-emerald"
    | "plus-indigo"
    | "physical-silver"
    | "titanium-metal"
    | "corporate-sapphire"
    | "vip-black-gold"

export type VirtualCardBrand = "Visa" | "Mastercard"

export interface VirtualCardArtProps {
    brand?: VirtualCardBrand
    theme?: VirtualCardTheme
    label?: string
    binFirst6?: string | null
    last4?: string
    expMonth?: number | string
    expYear?: number | string
    cvv?: string
    holderLabel?: string
    cardId?: string
    btTokenId?: string | null
    secureRevealUrl?: string | null
    allowReveal?: boolean
    status?: string
    tierBadge?: string
    balanceLabel?: string
    faded?: boolean
    compact?: boolean
    className?: string
    style?: CSSProperties
}

type OverlayKind =
    | "crimson"
    | "indigo"
    | "obsidian"
    | "emerald"
    | "cobalt"
    | "silver"
    | "titanium"
    | "sapphire"
    | "vip-gold"

interface ThemeSpec {
    background: string
    border: string
    shadow: string
    textPrimary: string
    textMuted: string
    pillBg: string
    pillBorder: string
    pillColor: string
    networkColor: string
    chipVariant: "gold" | "silver" | "dark-gold"
    overlay: OverlayKind
    goldSheen?: boolean
}

const THEME_CONFIG: Record<VirtualCardTheme, ThemeSpec> = {
    // === 8 UNIQUE PRICE-TIER LUXURY THEMES ===
    "basic-starter": {
        background:
            "radial-gradient(110% 95% at 14% 12%, rgba(225, 82, 106, 0.30) 0%, rgba(120, 26, 48, 0) 52%), linear-gradient(135deg, #3B2430 0%, #581D31 54%, #261922 100%)",
        border: "rgba(255, 196, 208, 0.22)",
        shadow: "0 14px 30px -16px rgba(88, 29, 49, 0.55), 0 6px 14px -8px rgba(0, 0, 0, 0.6)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(255, 228, 234, 0.70)",
        pillBg: "rgba(255, 255, 255, 0.12)",
        pillBorder: "rgba(255, 255, 255, 0.18)",
        pillColor: "#FFEAF0",
        networkColor: "#FFFFFF",
        chipVariant: "silver",
        overlay: "crimson",
    },
    "ai-cobalt": {
        background:
            "radial-gradient(120% 95% at 86% 10%, rgba(34, 211, 238, 0.42) 0%, rgba(30, 107, 241, 0) 50%), radial-gradient(100% 95% at 12% 90%, rgba(56, 189, 248, 0.28) 0%, rgba(12, 42, 128, 0) 56%), linear-gradient(135deg, #0D2E87 0%, #1E6BF1 48%, #0C1E5C 100%)",
        border: "rgba(125, 211, 252, 0.38)",
        shadow: "0 18px 38px -16px rgba(30, 107, 241, 0.58), 0 6px 18px -8px rgba(0, 0, 0, 0.6)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(224, 242, 254, 0.78)",
        pillBg: "rgba(125, 211, 252, 0.18)",
        pillBorder: "rgba(186, 230, 253, 0.36)",
        pillColor: "#E0F2FE",
        networkColor: "#FFFFFF",
        chipVariant: "silver",
        overlay: "cobalt",
    },
    "travel-emerald": {
        background:
            "radial-gradient(115% 100% at 18% 8%, rgba(52, 211, 153, 0.36) 0%, rgba(6, 95, 70, 0) 50%), radial-gradient(95% 90% at 88% 92%, rgba(45, 212, 191, 0.26) 0%, rgba(0, 0, 0, 0) 55%), linear-gradient(135deg, #063834 0%, #0D7A66 48%, #042529 100%)",
        border: "rgba(110, 231, 183, 0.32)",
        shadow: "0 18px 38px -16px rgba(13, 122, 102, 0.56), 0 6px 18px -8px rgba(0, 0, 0, 0.62)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(209, 250, 229, 0.76)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillBorder: "rgba(167, 243, 208, 0.30)",
        pillColor: "#ECFDF5",
        networkColor: "#FFFFFF",
        chipVariant: "gold",
        overlay: "emerald",
    },
    "plus-indigo": {
        background:
            "radial-gradient(115% 100% at 88% 8%, rgba(167, 139, 250, 0.42) 0%, rgba(55, 48, 163, 0) 50%), radial-gradient(95% 90% at 10% 92%, rgba(96, 165, 250, 0.32) 0%, rgba(14, 22, 74, 0) 55%), linear-gradient(138deg, #1E1B5E 0%, #3730A3 46%, #14194A 100%)",
        border: "rgba(196, 181, 253, 0.42)",
        shadow: "0 20px 44px -16px rgba(67, 56, 202, 0.62), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(224, 231, 255, 0.78)",
        pillBg: "rgba(196, 181, 253, 0.18)",
        pillBorder: "rgba(221, 214, 254, 0.36)",
        pillColor: "#F5F3FF",
        networkColor: "#FFFFFF",
        chipVariant: "silver",
        overlay: "indigo",
    },
    "physical-silver": {
        background:
            "radial-gradient(110% 95% at 18% 12%, rgba(255, 255, 255, 0.72) 0%, rgba(203, 213, 225, 0) 48%), linear-gradient(135deg, #E2E8F0 0%, #CBD5E1 42%, #94A3B8 100%)",
        border: "rgba(255, 255, 255, 0.68)",
        shadow: "0 18px 38px -16px rgba(148, 163, 184, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.85)",
        textPrimary: "#0F172A",
        textMuted: "rgba(30, 41, 59, 0.72)",
        pillBg: "rgba(15, 23, 42, 0.10)",
        pillBorder: "rgba(15, 23, 42, 0.22)",
        pillColor: "#0F172A",
        networkColor: "#0F172A",
        chipVariant: "silver",
        overlay: "silver",
    },
    "titanium-metal": {
        background:
            "radial-gradient(100% 90% at 22% 10%, rgba(226, 232, 240, 0.22) 0%, rgba(51, 65, 85, 0) 52%), linear-gradient(135deg, #3A404B 0%, #23272F 48%, #16191F 100%)",
        border: "rgba(226, 232, 240, 0.36)",
        shadow: "0 20px 44px -16px rgba(15, 23, 42, 0.82), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
        textPrimary: "#F1F5F9",
        textMuted: "rgba(203, 213, 225, 0.72)",
        pillBg: "rgba(226, 232, 240, 0.12)",
        pillBorder: "rgba(226, 232, 240, 0.30)",
        pillColor: "#E2E8F0",
        networkColor: "#E2E8F0",
        chipVariant: "silver",
        overlay: "titanium",
    },
    "corporate-sapphire": {
        background:
            "radial-gradient(110% 95% at 85% 10%, rgba(234, 198, 122, 0.24) 0%, rgba(15, 34, 74, 0) 48%), linear-gradient(135deg, #0A1B3D 0%, #102A5C 48%, #07122B 100%)",
        border: "rgba(224, 192, 122, 0.42)",
        shadow: "0 22px 46px -16px rgba(10, 27, 61, 0.84), inset 0 1px 0 rgba(242, 216, 152, 0.26)",
        textPrimary: "#F8FAFC",
        textMuted: "rgba(226, 213, 185, 0.76)",
        pillBg: "rgba(224, 192, 122, 0.14)",
        pillBorder: "rgba(224, 192, 122, 0.42)",
        pillColor: "#F3D999",
        networkColor: "#F3D999",
        chipVariant: "gold",
        overlay: "sapphire",
    },
    "vip-black-gold": {
        background:
            "radial-gradient(115% 100% at 82% 8%, rgba(234, 193, 98, 0.26) 0%, rgba(0, 0, 0, 0) 46%), radial-gradient(90% 85% at 14% 92%, rgba(212, 175, 55, 0.16) 0%, rgba(0, 0, 0, 0) 52%), linear-gradient(135deg, #171614 0%, #0C0B09 48%, #050504 100%)",
        border: "rgba(222, 184, 96, 0.62)",
        shadow: "0 24px 52px -16px rgba(0, 0, 0, 0.92), 0 0 0 1px rgba(212, 175, 55, 0.18), inset 0 1px 0 rgba(245, 215, 132, 0.35)",
        textPrimary: "#F7E1A0",
        textMuted: "rgba(232, 207, 146, 0.72)",
        pillBg: "rgba(212, 175, 55, 0.16)",
        pillBorder: "rgba(234, 193, 98, 0.56)",
        pillColor: "#F7E1A0",
        networkColor: "#F2D17B",
        chipVariant: "dark-gold",
        overlay: "vip-gold",
        goldSheen: true,
    },

    // === EXISTING ALIASES FOR DASHBOARD / SHOWCASE COMPATIBILITY ===
    "crimson-lite": {
        background:
            "radial-gradient(120% 100% at 12% 10%, rgba(235, 64, 90, 0.42) 0%, rgba(160, 16, 46, 0.0) 48%), radial-gradient(95% 90% at 92% 95%, rgba(255, 118, 128, 0.18) 0%, rgba(0, 0, 0, 0) 55%), linear-gradient(135deg, #6B0B24 0%, #9E1232 42%, #4E071B 100%)",
        border: "rgba(255, 155, 175, 0.28)",
        shadow: "0 20px 44px -18px rgba(158, 18, 50, 0.55), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(255, 224, 232, 0.72)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillBorder: "rgba(255, 255, 255, 0.22)",
        pillColor: "#FFE8EE",
        networkColor: "#FFFFFF",
        chipVariant: "gold",
        overlay: "crimson",
    },
    "indigo-premium": {
        background:
            "radial-gradient(110% 100% at 88% 8%, rgba(120, 132, 255, 0.36) 0%, rgba(45, 58, 184, 0) 52%), radial-gradient(90% 90% at 10% 92%, rgba(96, 165, 250, 0.26) 0%, rgba(14, 22, 74, 0) 55%), linear-gradient(140deg, #1E1B5E 0%, #2B39A8 46%, #131B4F 100%)",
        border: "rgba(167, 195, 255, 0.32)",
        shadow: "0 22px 48px -18px rgba(43, 57, 168, 0.62), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(214, 226, 255, 0.74)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillBorder: "rgba(255, 255, 255, 0.22)",
        pillColor: "#E8F0FF",
        networkColor: "#FFFFFF",
        chipVariant: "silver",
        overlay: "indigo",
    },
    "obsidian-pro": {
        background:
            "radial-gradient(115% 100% at 15% 12%, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0) 48%), radial-gradient(100% 90% at 90% 90%, rgba(56, 113, 235, 0.16) 0%, rgba(0, 0, 0, 0) 52%), linear-gradient(135deg, #1E222B 0%, #0E1117 52%, #07080B 100%)",
        border: "rgba(226, 232, 240, 0.24)",
        shadow: "0 22px 48px -18px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(203, 213, 225, 0.68)",
        pillBg: "rgba(255, 255, 255, 0.12)",
        pillBorder: "rgba(255, 255, 255, 0.22)",
        pillColor: "#E2E8F0",
        networkColor: "#FFFFFF",
        chipVariant: "silver",
        overlay: "obsidian",
    },
    "emerald-global": {
        background:
            "radial-gradient(115% 100% at 18% 8%, rgba(52, 211, 153, 0.34) 0%, rgba(6, 95, 70, 0) 50%), radial-gradient(95% 90% at 88% 92%, rgba(45, 212, 191, 0.22) 0%, rgba(0, 0, 0, 0) 55%), linear-gradient(135deg, #063834 0%, #0B6B5C 48%, #042829 100%)",
        border: "rgba(110, 231, 183, 0.28)",
        shadow: "0 20px 44px -18px rgba(11, 107, 92, 0.56), 0 8px 20px -10px rgba(0, 0, 0, 0.65)",
        textPrimary: "#FFFFFF",
        textMuted: "rgba(209, 250, 229, 0.72)",
        pillBg: "rgba(255, 255, 255, 0.14)",
        pillBorder: "rgba(255, 255, 255, 0.22)",
        pillColor: "#ECFDF5",
        networkColor: "#FFFFFF",
        chipVariant: "gold",
        overlay: "emerald",
    },
}

function statusPillStyle(status: string, lightCard: boolean): CSSProperties {
    const s = status.toLowerCase()
    if (s === "active") {
        return { background: "rgba(34, 197, 94, 0.22)", border: "1px solid rgba(134, 239, 172, 0.48)", color: lightCard ? "#065F46" : "#BBF7D0" }
    }
    if (s === "no kyc") {
        return { background: "rgba(30, 107, 241, 0.22)", border: "1px solid rgba(147, 197, 253, 0.48)", color: lightCard ? "#1E3A8A" : "#DBEAFE" }
    }
    if (s === "kyc required") {
        return { background: "rgba(245, 158, 11, 0.20)", border: "1px solid rgba(252, 211, 77, 0.48)", color: lightCard ? "#92400E" : "#FDE68A" }
    }
    if (s === "frozen" || s === "expired" || s === "suspended") {
        return { background: "rgba(239, 68, 68, 0.22)", border: "1px solid rgba(252, 165, 165, 0.48)", color: lightCard ? "#991B1B" : "#FECACA" }
    }
    return {
        background: lightCard ? "rgba(15, 23, 42, 0.10)" : "rgba(255, 255, 255, 0.14)",
        border: lightCard ? "1px solid rgba(15, 23, 42, 0.22)" : "1px solid rgba(255, 255, 255, 0.28)",
        color: lightCard ? "#0F172A" : "#F8FAFC",
    }
}

function NetworkMark({ brand, compact, color }: { brand: VirtualCardBrand; compact?: boolean; color: string }) {
    if (brand === "Mastercard") {
        const w = compact ? 36 : 44
        const h = compact ? 22 : 26
        return (
            <svg width={w} height={h} viewBox="0 0 48 30" fill="none" aria-label="Mastercard">
                <circle cx="18" cy="15" r="11.5" fill="#EB001B" fillOpacity="0.94" />
                <circle cx="30" cy="15" r="11.5" fill="#F79E1B" fillOpacity="0.92" />
                <path
                    d="M24 5.7C26.5 7.7 28.1 11.1 28.1 15C28.1 18.9 26.5 22.3 24 24.3C21.5 22.3 19.9 18.9 19.9 15C19.9 11.1 21.5 7.7 24 5.7Z"
                    fill="#FF5F00"
                />
            </svg>
        )
    }

    return (
        <svg width={compact ? 48 : 58} height={compact ? 17 : 21} viewBox="0 0 84 28" fill="none" aria-label="Visa">
            <text
                x="0"
                y="23"
                fill={color}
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

function ChipSvg({ compact, variant }: { compact?: boolean; variant: "gold" | "silver" | "dark-gold" }) {
    const w = compact ? 32 : 38
    const h = compact ? 23 : 27
    const stops =
        variant === "silver"
            ? ["#F8FAFC", "#CBD5E1", "#64748B"]
            : variant === "dark-gold"
              ? ["#FBE8A6", "#D4AF37", "#7A5B14"]
              : ["#F8E7B9", "#D7B46A", "#9C7A36"]
    const gradId = `vc-chip-${variant}`

    return (
        <svg width={w} height={h} viewBox="0 0 44 32" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="44" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={stops[0]} />
                    <stop offset="48%" stopColor={stops[1]} />
                    <stop offset="100%" stopColor={stops[2]} />
                </linearGradient>
            </defs>
            <rect x="1" y="1" width="42" height="30" rx="6" fill={`url(#${gradId})`} stroke="rgba(255,255,255,0.42)" strokeWidth="1" />
            <path d="M1 11H15M29 11H43M1 21H15M29 21H43M15 1V31M29 1V31M15 16H29" stroke="rgba(40, 28, 8, 0.42)" strokeWidth="1.2" />
            <rect x="15" y="10" width="14" height="12" rx="3" stroke="rgba(40, 28, 8, 0.42)" strokeWidth="1.2" fill="none" />
        </svg>
    )
}

function ContactlessSvg({ color }: { color: string }) {
    return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ opacity: 0.7 }}>
            <path d="M8.5 8.5C10.5 10.5 10.5 13.5 8.5 15.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12 6C15.3 9.3 15.3 14.7 12 18" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M15.5 3.5C20.2 8.2 20.2 15.8 15.5 20.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
    )
}

function ThemeOverlay({ overlay }: { overlay: OverlayKind }) {
    if (overlay === "vip-gold") {
        // Carbon-weave micro-texture + delicate 24k gold rim hairline & diagonal corner accents
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage:
                            "repeating-linear-gradient(45deg, rgba(255,220,130,0.03) 0px, rgba(255,220,130,0.03) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 6px)",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        inset: 6,
                        borderRadius: 13,
                        border: "1px solid rgba(234, 193, 98, 0.24)",
                    }}
                />
                <svg
                    viewBox="0 0 360 220"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.4 }}
                >
                    <path d="M210 -10L370 150" stroke="rgba(242, 209, 123, 0.42)" strokeWidth="1" />
                    <path d="M245 -10L370 115" stroke="rgba(242, 209, 123, 0.25)" strokeWidth="1" />
                    <circle cx="315" cy="40" r="68" stroke="rgba(242, 209, 123, 0.22)" strokeWidth="1" />
                </svg>
            </div>
        )
    }

    if (overlay === "sapphire") {
        // Executive champagne-gold pinstripe + geometric foil arc
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        left: 0,
                        right: 0,
                        top: 52,
                        height: 1,
                        background: "linear-gradient(90deg, transparent 0%, rgba(234,198,122,0.5) 25%, rgba(234,198,122,0.2) 80%, transparent 100%)",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        left: 0,
                        right: 0,
                        bottom: 48,
                        height: 1,
                        background: "linear-gradient(90deg, transparent 0%, rgba(234,198,122,0.35) 35%, rgba(234,198,122,0.12) 90%, transparent 100%)",
                    }}
                />
                <svg
                    viewBox="0 0 360 220"
                    fill="none"
                    preserveAspectRatio="xMidYMid slice"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.3 }}
                >
                    <circle cx="310" cy="110" r="95" stroke="rgba(234, 198, 122, 0.35)" strokeWidth="1" />
                    <circle cx="310" cy="110" r="65" stroke="rgba(234, 198, 122, 0.22)" strokeWidth="1" />
                </svg>
            </div>
        )
    }

    if (overlay === "titanium") {
        // Horizontal brushed gunmetal titanium grain
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage:
                            "repeating-linear-gradient(180deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 3px)",
                        opacity: 0.75,
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        left: "-10%",
                        top: "20%",
                        width: "120%",
                        height: "45%",
                        transform: "rotate(-12deg)",
                        background: "linear-gradient(180deg, transparent 0%, rgba(255,255,255,0.09) 50%, transparent 100%)",
                    }}
                />
            </div>
        )
    }

    if (overlay === "silver") {
        // Satin brushed pearl-silver metallic bevel sheen
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage:
                            "repeating-linear-gradient(180deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 1px, transparent 1px, transparent 4px)",
                        opacity: 0.5,
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        left: "18%",
                        top: "-45%",
                        width: "42%",
                        height: "190%",
                        transform: "rotate(28deg)",
                        background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%)",
                    }}
                />
            </div>
        )
    }

    if (overlay === "cobalt") {
        // Crisp tech micro-dot pattern + bright glass sheen
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: "radial-gradient(rgba(186, 230, 253, 0.24) 0.9px, transparent 0.9px)",
                        backgroundSize: "10px 10px",
                        opacity: 0.45,
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        right: "-14%",
                        top: "-22%",
                        width: 210,
                        height: 210,
                        borderRadius: "50%",
                        background: "radial-gradient(circle, rgba(56, 189, 248, 0.28) 0%, transparent 70%)",
                    }}
                />
            </div>
        )
    }

    if (overlay === "indigo") {
        // 3D-style translucent diagonal embossed pills + micro-dot sheen
        return (
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 0.8px, transparent 0.8px)",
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
                        height: 44,
                        borderRadius: 999,
                        transform: "rotate(-34deg)",
                        background: "linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(167,139,250,0.04) 100%)",
                        border: "1px solid rgba(255,255,255,0.18)",
                    }}
                />
                <div
                    style={{
                        position: "absolute",
                        right: "-6%",
                        top: "28%",
                        width: 205,
                        height: 44,
                        borderRadius: 999,
                        transform: "rotate(-34deg)",
                        background: "linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(96,125,255,0.03) 100%)",
                        border: "1px solid rgba(255,255,255,0.12)",
                    }}
                />
            </div>
        )
    }

    if (overlay === "crimson") {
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
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.28 }}
                >
                    <circle cx="315" cy="52" r="92" stroke="rgba(255,205,215,0.28)" strokeWidth="1" />
                    <path d="M-20 190L140 10L210 10L50 190H-20Z" fill="rgba(255,255,255,0.07)" />
                </svg>
            </div>
        )
    }

    if (overlay === "obsidian") {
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
            </div>
        )
    }

    // emerald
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
                    background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.12) 50%, transparent 100%)",
                }}
            />
            <svg
                viewBox="0 0 360 220"
                fill="none"
                preserveAspectRatio="xMidYMid slice"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.28 }}
            >
                <ellipse cx="300" cy="180" rx="115" ry="60" stroke="rgba(167,243,208,0.38)" strokeWidth="1" />
                <ellipse cx="300" cy="180" rx="75" ry="38" stroke="rgba(167,243,208,0.28)" strokeWidth="1" />
            </svg>
        </div>
    )
}

function safeHttpsLink(raw?: string | null): string | null {
    if (!raw) return null
    try {
        const u = new URL(raw.trim())
        return u.protocol === "https:" ? u.toString() : null
    } catch {
        return null
    }
}

export function VirtualCardArt({
    brand = "Visa",
    theme = "indigo-premium",
    label,
    binFirst6,
    last4 = "0000",
    expMonth,
    expYear,
    cvv = "•••",
    holderLabel = "VCARTONE MEMBER",
    cardId,
    btTokenId,
    secureRevealUrl,
    allowReveal = false,
    status,
    tierBadge = "VIRTUAL",
    balanceLabel,
    faded = false,
    compact = false,
    className = "",
    style,
}: VirtualCardArtProps) {
    const cfg = THEME_CONFIG[theme]
    const lightCard = theme === "physical-silver"
    const [revealed, setRevealed] = useState(false)
    const [copiedLast4, setCopiedLast4] = useState(false)
    const [secondsLeft, setSecondsLeft] = useState(0)
    const btContainerRef = useRef<HTMLDivElement | null>(null)
    const [btLoading, setBtLoading] = useState(false)
    const [btLoaded, setBtLoaded] = useState(false)
    const [btError, setBtError] = useState("")

    const safeLast4 = (last4 || "0000").replace(/\D/g, "").slice(-4).padStart(4, "0")
    const safeBin = binFirst6 ? binFirst6.replace(/\D/g, "").slice(0, 6) : ""
    const revealHref = safeHttpsLink(secureRevealUrl)
    const hasRealExp = expMonth !== undefined && expYear !== undefined && String(expMonth).trim() !== ""
    const realExpText = hasRealExp
        ? `${String(expMonth).padStart(2, "0")}/${String(expYear).slice(-2)}`
        : "MM/YY"

    useEffect(() => {
        if (!revealed) return
        setSecondsLeft(30)
        const interval = window.setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    setRevealed(false)
                    return 0
                }
                return prev - 1
            })
        }, 1000)
        return () => window.clearInterval(interval)
    }, [revealed])

    const useVaultReveal = Boolean(allowReveal && revealed && btTokenId && cardId)

    useEffect(() => {
        if (!useVaultReveal || !btTokenId || !cardId) {
            setBtLoading(false)
            setBtLoaded(false)
            setBtError("")
            return
        }
        let cancelled = false
        let bt: BasisTheorySDK | null = null
        let el: CardDisplayElement | null = null
        let unsubChange: (() => void) | undefined
        let unsubError: (() => void) | undefined

        const mountReveal = async () => {
            setBtLoading(true)
            setBtLoaded(false)
            setBtError("")
            try {
                bt = createScopedBasisTheory(`/api/cards/reveal-session?card_id=${encodeURIComponent(cardId)}`)
                el = bt.createElement("cardDisplay", {
                    tokenId: btTokenId,
                    readOnly: true,
                    layout: "inline",
                    showToggle: false,
                    allowClipboard: false,
                    number: { display: "visible", label: false },
                    expiration: { display: "visible", label: "EXP" },
                    cvc: { display: "visible", label: "CVV" },
                })
                unsubChange = el.on("change", (event) => {
                    if (cancelled) return
                    const detail = event.detail as { loaded?: boolean }
                    if (detail?.loaded) {
                        setBtLoaded(true)
                        setBtLoading(false)
                    }
                })
                unsubError = el.on("error", (event) => {
                    if (cancelled) return
                    const detail = event.detail as { message?: string }
                    setBtError(detail?.message || "Unable to load secure card details.")
                    setBtLoading(false)
                })
                if (btContainerRef.current && !cancelled) {
                    await el.mount(btContainerRef.current)
                }
            } catch {
                if (!cancelled) {
                    setBtError("Secure reveal is unavailable right now.")
                    setBtLoading(false)
                }
            }
        }

        void mountReveal()

        return () => {
            cancelled = true
            unsubChange?.()
            unsubError?.()
            try {
                el?.unmount()
            } catch {}
            if (bt) {
                void bt.destroy().catch(() => {})
            }
        }
    }, [useVaultReveal, btTokenId, cardId])

    const displayNumber = revealed
        ? safeBin.length === 6
            ? `${safeBin.slice(0, 4)} ${safeBin.slice(4, 6)}•• •••• ${safeLast4}`
            : `•••• •••• •••• ${safeLast4}`
        : `•••• •••• •••• ${safeLast4}`

    const displayExp = allowReveal ? (revealed ? realExpText : "••/••") : realExpText
    const displayCvv = allowReveal ? (revealed ? (useVaultReveal ? "VAULT" : revealHref ? "VIA LINK" : "ENCRYPTED") : "•••") : cvv

    const handleToggleReveal = (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setRevealed((v) => !v)
    }

    const handleCopyLast4 = (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        navigator.clipboard?.writeText(safeLast4).then(() => {
            setCopiedLast4(true)
            window.setTimeout(() => setCopiedLast4(false), 1600)
        }).catch(() => {})
    }

    return (
        <div
            className={`vc-vcard ${cfg.goldSheen ? "vc-vcard-gold" : ""} ${className}`.trim()}
            style={{
                position: "relative",
                width: "100%",
                aspectRatio: "1.586 / 1",
                borderRadius: compact ? 15 : 19,
                padding: compact ? "clamp(11px, 3.2vw, 14px) clamp(12px, 3.6vw, 16px)" : "clamp(14px, 4vw, 20px) clamp(15px, 4.4vw, 22px)",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                overflow: "hidden",
                background: cfg.background,
                border: `1px solid ${cfg.border}`,
                boxShadow: cfg.shadow,
                color: cfg.textPrimary,
                fontFamily: '"Satoshi", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
                opacity: faded ? 0.56 : 1,
                filter: faded ? "grayscale(0.28)" : undefined,
                userSelect: "none",
                ...style,
            }}
        >
            <ThemeOverlay overlay={cfg.overlay} />
            <div className={cfg.goldSheen ? "vc-vcard-shine vc-vcard-shine-gold" : "vc-vcard-shine"} aria-hidden="true" />

            {/* Top Row */}
            <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <img
                        src="/vcartone-logo.jpg"
                        alt="Vcartone"
                        style={{
                            width: compact ? 20 : 25,
                            height: compact ? 20 : 25,
                            borderRadius: 6,
                            objectFit: "cover",
                            border: theme === "vip-black-gold" ? "1px solid rgba(234,193,98,0.55)" : "1px solid rgba(255,255,255,0.22)",
                        }}
                    />
                    <div style={{ lineHeight: 1.1 }}>
                        <div style={{ fontSize: compact ? 12.5 : 14, fontWeight: 700, letterSpacing: "-0.02em" }}>
                            Vcartone
                        </div>
                        {label && (
                            <div style={{ fontSize: compact ? 9.5 : 10.5, color: cfg.textMuted, fontWeight: 600, marginTop: 1 }}>
                                {label}
                            </div>
                        )}
                    </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        {allowReveal && !faded && (
                            <button
                                type="button"
                                onClick={handleToggleReveal}
                                aria-label={revealed ? "Hide card details" : "Reveal card details"}
                                title={revealed ? `Hide (${secondsLeft}s)` : "Show card details"}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "3px 7px",
                                    borderRadius: 999,
                                    background: revealed ? "rgba(255,255,255,0.28)" : cfg.pillBg,
                                    border: `1px solid ${cfg.pillBorder}`,
                                    color: cfg.textPrimary,
                                    cursor: "pointer",
                                    fontSize: 9,
                                    fontWeight: 700,
                                    lineHeight: 1,
                                }}
                            >
                                {revealed ? (
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                                        <line x1="1" y1="1" x2="23" y2="23" />
                                    </svg>
                                ) : (
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                        <circle cx="12" cy="12" r="3" />
                                    </svg>
                                )}
                                {revealed && <span>{secondsLeft}s</span>}
                            </button>
                        )}
                        <span
                            style={{
                                padding: "2px 7px",
                                borderRadius: 999,
                                background: cfg.pillBg,
                                border: `1px solid ${cfg.pillBorder}`,
                                color: cfg.pillColor,
                                fontSize: 9,
                                fontWeight: 800,
                                letterSpacing: "0.08em",
                                textTransform: "uppercase",
                            }}
                        >
                            {tierBadge}
                        </span>
                    </div>
                    <div style={{ fontSize: 9.5, color: cfg.textMuted, letterSpacing: "0.06em", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                        CVV <span style={{ color: cfg.textPrimary, fontWeight: 700 }}>{displayCvv}</span>
                    </div>
                </div>
            </div>

            {/* Middle Row */}
            <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", gap: compact ? 6 : 10 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                        <ChipSvg compact={compact} variant={cfg.chipVariant} />
                        <ContactlessSvg color={cfg.textPrimary} />
                    </div>
                    {balanceLabel && (
                        <div style={{ fontSize: compact ? 13 : 16, fontWeight: 700, letterSpacing: "-0.02em" }}>
                            {balanceLabel}
                        </div>
                    )}
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <div
                        style={{
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                            fontSize: compact ? "clamp(11.5px, 3.4vw, 15px)" : "clamp(13px, 3.9vw, 19px)",
                            fontWeight: 600,
                            letterSpacing: compact ? "0.06em" : "0.10em",
                            textShadow: lightCard ? "none" : "0 1px 2px rgba(0,0,0,0.35)",
                            whiteSpace: "nowrap",
                        }}
                    >
                        {displayNumber}
                    </div>
                    {allowReveal && revealed && (
                        <button
                            type="button"
                            onClick={handleCopyLast4}
                            aria-label="Copy last 4 digits"
                            title={copiedLast4 ? "Copied!" : "Copy last 4"}
                            style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 3,
                                padding: "2px 6px",
                                borderRadius: 6,
                                background: cfg.pillBg,
                                border: `1px solid ${cfg.pillBorder}`,
                                color: cfg.textPrimary,
                                fontSize: 9.5,
                                fontWeight: 700,
                                cursor: "pointer",
                                flexShrink: 0,
                            }}
                        >
                            {copiedLast4 ? "✓" : "Copy"}
                        </button>
                    )}
                </div>
                {useVaultReveal && (
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            borderRadius: 10,
                            padding: "6px 9px",
                            background: "rgba(255, 255, 255, 0.94)",
                            border: "1px solid rgba(255, 255, 255, 0.65)",
                            color: "#0F172A",
                            boxShadow: "0 6px 18px rgba(0, 0, 0, 0.25)",
                            minHeight: 34,
                        }}
                    >
                        {btLoading && !btLoaded && !btError && (
                            <div style={{ fontSize: 10.5, fontWeight: 600, color: "#475569" }}>
                                Decrypting securely via Basis Theory…
                            </div>
                        )}
                        {btError && (
                            <div style={{ fontSize: 10.5, fontWeight: 600, color: "#B91C1C" }}>
                                {btError}
                            </div>
                        )}
                        <div ref={btContainerRef} style={{ display: btError ? "none" : "block" }} />
                    </div>
                )}
                {allowReveal && revealed && revealHref && (
                    <a
                        href={revealHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            alignSelf: "flex-start",
                            gap: 5,
                            padding: "3px 9px",
                            borderRadius: 8,
                            background: lightCard ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.22)",
                            border: `1px solid ${cfg.pillBorder}`,
                            color: lightCard ? "#FFFFFF" : cfg.textPrimary,
                            fontSize: 10,
                            fontWeight: 700,
                            textDecoration: "none",
                        }}
                    >
                        Open Secure Vault / Card Details ↗
                    </a>
                )}
            </div>

            {/* Bottom Row */}
            <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: compact ? 10 : 14, minWidth: 0 }}>
                    <div>
                        <div style={{ fontSize: 8.5, color: cfg.textMuted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                            EXP
                        </div>
                        <div style={{ fontSize: compact ? 10.5 : 12, fontWeight: 700, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                            {displayExp}
                        </div>
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 8.5, color: cfg.textMuted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                            HOLDER
                        </div>
                        <div
                            style={{
                                fontSize: compact ? 9.5 : 11,
                                fontWeight: 700,
                                letterSpacing: "0.05em",
                                textTransform: "uppercase",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                maxWidth: compact ? 96 : 135,
                            }}
                        >
                            {holderLabel}
                        </div>
                    </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
                    {status && (
                        <span
                            style={{
                                ...statusPillStyle(status, lightCard),
                                padding: "1.5px 7px",
                                borderRadius: 999,
                                fontSize: 8.5,
                                fontWeight: 800,
                                letterSpacing: "0.06em",
                                textTransform: "uppercase",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {status}
                        </span>
                    )}
                    <NetworkMark brand={brand} compact={compact} color={cfg.networkColor} />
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
