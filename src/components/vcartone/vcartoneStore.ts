// Shared typed API client for Vcartone Cloudflare Pages Functions (/api/*).
// Sessions are managed exclusively via HttpOnly; Secure; SameSite=Lax cookies.
// Zero passwords or session tokens are stored in localStorage.

export interface VUser {
    id: string
    name: string
    email: string
    emailVerified: boolean
    status: "active" | "suspended"
    createdAt: string
}

export interface VOrder {
    id: string
    plan: string
    network: string
    amountUsd: number
    walletAddress: string
    txHash: string | null
    status: "awaiting_payment" | "pending_review" | "fulfilled" | "cancelled"
    notes: string | null
    createdAt: string
    updatedAt: string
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
        const data = (await resp.json().catch(() => ({}))) as T & { error?: string; code?: string }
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
