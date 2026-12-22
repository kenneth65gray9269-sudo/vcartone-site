import { generateId, randomHex, sha256Hex } from "./crypto"
import { errorResponse } from "./http"
import type { OrderRow, PublicOrder, PublicUser, UserRow } from "./types"

export const SESSION_COOKIE_NAME = "vcartone_session"
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60 // 7 days

export const USER_SELECT_COLS = `id, name, email, password_hash, password_salt, email_verified, status, role, kyc_tier, kyc_status, email_orders_opt_in, email_security_opt_in, email_marketing_opt_in, created_at, updated_at`

export function toPublicUser(row: UserRow): PublicUser {
    return {
        id: row.id,
        name: row.name,
        email: row.email,
        emailVerified: row.email_verified === 1,
        status: row.status,
        role: row.role === "admin" ? "admin" : "user",
        kycTier: row.kyc_tier ?? 0,
        kycStatus: row.kyc_status || "unverified",
        emailOrdersOptIn: row.email_orders_opt_in !== 0,
        emailSecurityOptIn: row.email_security_opt_in !== 0,
        emailMarketingOptIn: row.email_marketing_opt_in === 1,
        createdAt: row.created_at,
    }
}

export function toPublicOrder(row: OrderRow): PublicOrder {
    return {
        id: row.id,
        plan: row.plan,
        network: row.network,
        amountUsd: row.amount_usd,
        walletAddress: row.wallet_address,
        txHash: row.tx_hash,
        txLink: row.tx_link || null,
        status: row.status,
        notes: row.notes,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    }
}

export function parseSessionCookie(request: Request): string | null {
    const cookieHeader = request.headers.get("Cookie")
    if (!cookieHeader) return null
    const parts = cookieHeader.split(";")
    for (const part of parts) {
        const [rawKey, ...rest] = part.trim().split("=")
        if (rawKey === SESSION_COOKIE_NAME) {
            const val = rest.join("=").trim()
            return val ? decodeURIComponent(val) : null
        }
    }
    return null
}

export async function getCurrentSessionHash(request: Request): Promise<string | null> {
    const token = parseSessionCookie(request)
    if (!token) return null
    return sha256Hex(token)
}

export function buildSessionCookie(token: string, requestUrl: string): string {
    const isHttps = requestUrl.startsWith("https://")
    const secure = isHttps ? "; Secure" : ""
    return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}`
}

export function buildClearSessionCookie(requestUrl: string): string {
    const isHttps = requestUrl.startsWith("https://")
    const secure = isHttps ? "; Secure" : ""
    return `${SESSION_COOKIE_NAME}=; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=0`
}

export async function createSession(db: D1Database, userId: string): Promise<{ token: string; expiresAt: string }> {
    const token = randomHex(32)
    const tokenHash = await sha256Hex(token)
    const now = new Date()
    const expires = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000)

    await db
        .prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(generateId("ses"), userId, tokenHash, expires.toISOString(), now.toISOString())
        .run()

    return { token, expiresAt: expires.toISOString() }
}

export async function getAuthenticatedUser(db: D1Database, request: Request): Promise<UserRow | null> {
    const tokenHash = await getCurrentSessionHash(request)
    if (!tokenHash) return null

    const nowIso = new Date().toISOString()
    const row = await db
        .prepare(
            `SELECT u.id, u.name, u.email, u.password_hash, u.password_salt, u.email_verified, u.status, u.role,
                    u.kyc_tier, u.kyc_status, u.email_orders_opt_in, u.email_security_opt_in, u.email_marketing_opt_in,
                    u.created_at, u.updated_at
             FROM sessions s
             INNER JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'
             LIMIT 1`
        )
        .bind(tokenHash, nowIso)
        .first<UserRow>()

    return row || null
}

/**
 * Server-side RBAC guard for /api/operator/* endpoints.
 * Requires BOTH a valid HttpOnly session cookie AND user.role === 'admin' in D1.
 */
export async function requireAdmin(
    db: D1Database,
    request: Request
): Promise<{ ok: true; user: UserRow } | { ok: false; response: Response }> {
    const user = await getAuthenticatedUser(db, request)
    if (!user) {
        return {
            ok: false,
            response: errorResponse("Authentication required.", 401, "unauthorized"),
        }
    }
    if (user.role !== "admin") {
        return {
            ok: false,
            response: errorResponse("Operator access required.", 403, "forbidden"),
        }
    }
    return { ok: true, user }
}

export async function deleteSessionFromRequest(db: D1Database, request: Request): Promise<void> {
    const tokenHash = await getCurrentSessionHash(request)
    if (!tokenHash) return
    await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run()
}

export async function createVerificationCode(
    db: D1Database,
    userId: string,
    email: string,
    code: string,
    purpose: "verify_email" | "reset_password"
): Promise<string> {
    const now = new Date()
    const expires = new Date(now.getTime() + 15 * 60 * 1000)
    const codeHash = await sha256Hex(`${purpose}:${email.toLowerCase()}:${code}`)

    await db
        .prepare("UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND purpose = ? AND used_at IS NULL")
        .bind(now.toISOString(), userId, purpose)
        .run()

    await db
        .prepare(
            `INSERT INTO email_verifications (id, user_id, email, code_hash, purpose, attempts, expires_at, created_at)
             VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .bind(generateId("ver"), userId, email.toLowerCase(), codeHash, purpose, expires.toISOString(), now.toISOString())
        .run()

    return expires.toISOString()
}
