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
