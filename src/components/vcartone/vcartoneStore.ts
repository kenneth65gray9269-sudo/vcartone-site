// Shared typed API client for Vcartone Cloudflare Pages Functions (/api/*).
// Sessions are managed exclusively via HttpOnly; Secure; SameSite=Lax cookies.

import { setRuntimeBasisTheoryPublicKey } from "./basisTheory"

export type VCardModel = "virtual" | "physical" | "metal" | "vip" | "gift_onetime"

export interface VUser {
    id: string
    name: string
    email: string
    emailVerified: boolean
    status: "active" | "suspended"
    role?: "user" | "admin"
    kycTier?: number
    kycStatus?: "unverified" | "pending" | "approved" | "rejected" | "verified"
    emailOrdersOptIn?: boolean
    emailSecurityOptIn?: boolean
    emailMarketingOptIn?: boolean
    createdAt: string
}

export interface VOrder {
    id: string
    planId?: string | null
    plan: string
    network: string
    amountUsd: number
    issuanceFeeUsd?: number | null
    initialLoadUsd?: number | null
    topupFeeUsd?: number | null
    walletAddress: string
    txHash: string | null
    txLink?: string | null
    status: "awaiting_payment" | "pending_review" | "fulfilled" | "cancelled"
    notes: string | null
    shippingName?: string | null
    shippingAddress?: string | null
    shippingCity?: string | null
    shippingPostalCode?: string | null
    shippingCountry?: string | null
    shippingPhone?: string | null
    createdAt: string
    updatedAt: string
}

export interface VTransaction {
    id: string
    orderId: string | null
    topupId?: string | null
    cardId?: string | null
    type: "card_order" | "card_spend" | "deposit" | "refund" | "fee"
    amountUsd: number
    currency: string
    network: string | null
    txHash: string | null
    status: "pending" | "completed" | "failed" | "refunded"
    description: string
    createdAt: string
}

export interface VCard {
    id: string
    orderId: string | null
    planId?: string | null
    cardModel?: VCardModel
    isReloadable?: boolean
    topupFeePct?: number
    label: string
    brand: "Visa" | "Mastercard"
    binFirst6?: string | null
    last4: string
    cardholderName?: string | null
    billingAddress?: string | null
    billingCity?: string | null
    billingState?: string | null
    billingZip?: string | null
    billingCountry?: string | null
    issuerNotes?: string | null
    secureRevealUrl?: string | null
    btTokenId?: string | null
    expMonth: number
    expYear: number
    currency: string
    status: "active" | "frozen" | "expired" | "pending"
    balanceUsd: number
    spendingLimitUsd: number
    createdAt: string
    updatedAt?: string
}

export interface VTopupRequest {
    id: string
    cardId: string
    network: string
    requestedAmountUsd: number
    feePct?: number
    feeUsd?: number
    totalDueUsd?: number
    verifiedAmountUsd: number | null
    txHash: string | null
    txLink: string | null
    status: "pending_review" | "approved" | "rejected"
    operatorNote: string | null
    reviewedAt: string | null
    createdAt: string
}

export interface VKycInfo {
    tier: number
    status: "unverified" | "pending" | "approved" | "rejected" | "verified"
    perOrderLimitUsd: number
    monthlyLimitUsd: number
    usedMonthlyUsd: number
    remainingMonthlyUsd: number
}

export interface VKycRequest {
    id: string
    fullName: string
    country: string
    docType: string
    note: string | null
    status: "pending" | "approved" | "rejected"
    reviewedAt?: string | null
    createdAt: string
}

export interface VTicketReply {
    id: string
    senderRole: "user" | "admin"
    senderName: string
    message: string
    createdAt: string
}

export interface VTicket {
    id: string
    subject: string
    category: string
    orderId: string | null
    message: string
    status: "open" | "in_progress" | "resolved" | "closed"
    createdAt: string
    updatedAt: string
    replies?: VTicketReply[]
}

export interface VSessionInfo {
    id: string
    isCurrent: boolean
    userAgent?: string | null
    createdAt: string
    expiresAt: string
}

export interface VDashboardData {
    btPublicKey?: string | null
    user: VUser
    kyc: VKycInfo
    ordersCount: number
    activeCardsCount?: number
    openTicketsCount: number
    activeSessionsCount: number
    orders: VOrder[]
    transactions: VTransaction[]
    cards: VCard[]
    topups?: VTopupRequest[]
}

export interface ApiResult<T = Record<string, unknown>> {
    ok: boolean
    status: number
    data: T
    error?: string
    code?: string
}

export const AUTH_EVENT = "vcartone-auth-updated"

export function emitAuthUpdated(): void {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(AUTH_EVENT))
    }
}

export async function apiRequest<T = Record<string, unknown>>(
    path: string,
    options?: RequestInit
): Promise<ApiResult<T>> {
    try {
        const headers = new Headers(options?.headers)
        if (options?.body && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json")
        }
        const resp = await fetch(path, {
            ...options,
            headers,
            credentials: "include",
        })
        const data = (await resp.json().catch(() => ({}))) as T & {
            error?: string
            code?: string
            btPublicKey?: string | null
        }
        if (data && typeof data.btPublicKey === "string" && data.btPublicKey.trim()) {
            setRuntimeBasisTheoryPublicKey(data.btPublicKey)
        }
        if (!resp.ok) {
            return {
                ok: false,
                status: resp.status,
                data,
                error: data?.error || "Request failed. Please try again.",
                code: data?.code,
            }
        }
        return { ok: true, status: resp.status, data }
    } catch {
        return {
            ok: false,
            status: 0,
            data: {} as T,
            error: "Network error. Please check your connection and try again.",
            code: "network_error",
        }
    }
}

export async function fetchSession(): Promise<{
    authenticated: boolean
    user: VUser | null
    orders: VOrder[]
}> {
    const res = await apiRequest<{ authenticated?: boolean; user?: VUser | null; orders?: VOrder[] }>(
        "/api/auth/me",
        { method: "GET" }
    )
    if (!res.ok) {
        return { authenticated: false, user: null, orders: [] }
    }
    return {
        authenticated: Boolean(res.data?.authenticated && res.data?.user),
        user: res.data?.user || null,
        orders: Array.isArray(res.data?.orders) ? res.data.orders : [],
    }
}

export async function logoutSession(): Promise<boolean> {
    const res = await apiRequest("/api/auth/logout", { method: "POST" })
    emitAuthUpdated()
    return res.ok
}
