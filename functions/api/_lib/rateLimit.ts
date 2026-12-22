export interface RateLimitResult {
    allowed: boolean
    retryAfterSec: number
}

export async function checkRateLimit(
    db: D1Database,
    key: string,
    limit: number,
    windowSeconds: number
): Promise<RateLimitResult> {
    const nowSec = Math.floor(Date.now() / 1000)

    const existing = await db
        .prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?")
        .bind(key)
        .first<{ count: number; reset_at: number }>()

    if (!existing || existing.reset_at <= nowSec) {
        const resetAt = nowSec + windowSeconds
        await db
            .prepare(
                "INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at"
            )
            .bind(key, resetAt)
            .run()
        return { allowed: true, retryAfterSec: 0 }
    }

    if (existing.count >= limit) {
        return { allowed: false, retryAfterSec: Math.max(1, existing.reset_at - nowSec) }
    }

    await db
        .prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?")
        .bind(key)
        .run()

    return { allowed: true, retryAfterSec: 0 }
}
