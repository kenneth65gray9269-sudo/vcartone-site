export interface RateLimitResult {
    allowed: boolean
    retryAfterSec: number
}

/**
 * Atomic single-statement D1 rate limiter using SQLite UPSERT + RETURNING.
 * Eliminates read-then-write race conditions across concurrent requests.
 */
export async function checkRateLimit(
    db: D1Database,
    key: string,
    limit: number,
    windowSeconds: number
): Promise<RateLimitResult> {
    const nowSec = Math.floor(Date.now() / 1000)
    const nextResetAt = nowSec + windowSeconds

    const row = await db
        .prepare(
            `INSERT INTO rate_limits (key, count, reset_at)
             VALUES (?, 1, ?)
             ON CONFLICT(key) DO UPDATE SET
                 count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
                 reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
             RETURNING count, reset_at`
        )
        .bind(key, nextResetAt, nowSec, nowSec)
        .first<{ count: number; reset_at: number }>()

    if (!row) {
        return { allowed: true, retryAfterSec: 0 }
    }

    if (row.count > limit) {
        return {
            allowed: false,
            retryAfterSec: Math.max(1, row.reset_at - nowSec),
        }
    }

    return { allowed: true, retryAfterSec: 0 }
}
