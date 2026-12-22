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

export function isOriginAllowed(request: Request, env: Env): boolean {
    const origin = request.headers.get("Origin")
    if (!origin) {
        // Allow same-origin / non-browser requests without Origin header
        return true
    }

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
        const parsed = new URL(origin)
        if (allowed.has(parsed.origin)) return true
        // Allow preview subdomains on vcartone-site.pages.dev
        if (parsed.protocol === "https:" && parsed.hostname.endsWith(".vcartone-site.pages.dev")) return true
        // Allow localhost for local development
        if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") return true
        return false
    } catch {
        return false
    }
}
