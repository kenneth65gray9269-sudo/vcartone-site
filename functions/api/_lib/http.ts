import type { Env } from "./types"

export function jsonResponse(body: unknown, status = 200, extraHeaders?: HeadersInit): Response {
    const headers = new Headers(extraHeaders)
    headers.set("Content-Type", "application/json; charset=utf-8")
    headers.set("Cache-Control", "no-store")
    headers.set("X-Content-Type-Options", "nosniff")
    return new Response(JSON.stringify(body), { status, headers })
}

export function errorResponse(message: string, status = 400, code?: string, extraHeaders?: HeadersInit): Response {
    return jsonResponse(code ? { error: message, code } : { error: message }, status, extraHeaders)
}

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
    try {
        const text = await request.text()
        if (!text || text.length > 65_536) return null
        return JSON.parse(text) as T
    } catch {
        return null
    }
}

export function getClientIp(request: Request): string {
    return (
        request.headers.get("CF-Connecting-IP") ||
        request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
        "unknown"
    )
}

export function getAppOrigin(env: Env, requestUrl?: string): string {
    if (env.APP_ORIGIN?.trim()) {
        try {
            return new URL(env.APP_ORIGIN.trim()).origin
        } catch {
            // fall through
        }
    }
    if (requestUrl) {
        try {
            const parsed = new URL(requestUrl)
            if (parsed.protocol === "https:" || parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
                return parsed.origin
            }
        } catch {
            // fall through
        }
    }
    return "https://vcartone.com"
}

export function getBasisTheoryPublicKey(env: Env): string | null {
    const k = (env.BASIS_THEORY_PUBLIC_KEY || env.VITE_BASIS_THEORY_PUBLIC_KEY || "").trim()
    return k || null
}

export function isValidEmail(email: string): boolean {
    if (!email || email.length > 254) return false
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function normalizeEmail(email: unknown): string {
    return typeof email === "string" ? email.trim().toLowerCase() : ""
}

export function cleanText(value: unknown, maxLen: number): string {
    if (typeof value !== "string") return ""
    return value.trim().slice(0, maxLen)
}

/**
 * Accepts only valid https:// URLs for blockchain explorer links (prevents javascript: XSS).
 */
export function sanitizeTxLink(value: unknown): string | null {
    if (typeof value !== "string") return null
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > 400) return null
    try {
        const parsed = new URL(trimmed)
        if (parsed.protocol !== "https:") return null
        return parsed.toString()
    } catch {
        return null
    }
}

/**
 * Accepts plain alphanumeric/hex/hyphen/underscore transaction hashes.
 */
export function sanitizeTxHash(value: unknown): string | null {
    if (typeof value !== "string") return null
    const trimmed = value.trim()
    if (!trimmed || trimmed.length < 6 || trimmed.length > 140) return null
    if (!/^[a-zA-Z0-9._:-]+$/.test(trimmed)) return null
    return trimmed
}

export function parsePaymentReference(rawHash: unknown, rawLink: unknown): { txHash: string | null; txLink: string | null } {
    let txLink = sanitizeTxLink(rawLink)
    let txHash = sanitizeTxHash(rawHash)

    if (!txLink && typeof rawHash === "string" && rawHash.trim().startsWith("https://")) {
        txLink = sanitizeTxLink(rawHash)
        txHash = null
    }
    return { txHash, txLink }
}

function isSingleOriginAllowed(candidateOrigin: string, requestUrl: string, env: Env): boolean {
    const allowed = new Set<string>([
        "https://vcartone.com",
        "https://www.vcartone.com",
        "https://vcartone-site.pages.dev",
    ])
    if (env.APP_ORIGIN?.trim()) {
        try {
            allowed.add(new URL(env.APP_ORIGIN.trim()).origin)
        } catch {
            // ignore invalid APP_ORIGIN
        }
    }

    try {
        const parsed = new URL(candidateOrigin)
        const reqParsed = new URL(requestUrl)
        if (parsed.origin === reqParsed.origin) return true
        if (allowed.has(parsed.origin)) return true
        if (parsed.protocol === "https:" && parsed.hostname.endsWith(".vcartone-site.pages.dev")) return true

        // Only allow localhost/127.0.0.1 origins when the target server itself is running locally
        const isLocalTarget = reqParsed.hostname === "localhost" || reqParsed.hostname === "127.0.0.1"
        if (isLocalTarget && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) {
            return true
        }
        return false
    } catch {
        return false
    }
}

export function isOriginAllowed(request: Request, env: Env): boolean {
    const origin = request.headers.get("Origin")
    if (origin) {
        return isSingleOriginAllowed(origin, request.url, env)
    }

    // Fallback checks when Origin header is omitted on mutating requests
    const fetchSite = request.headers.get("Sec-Fetch-Site")
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
        return false
    }

    const referer = request.headers.get("Referer")
    if (referer) {
        return isSingleOriginAllowed(referer, request.url, env)
    }

    return true
}
