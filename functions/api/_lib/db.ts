export function getKycLimits(kycTier: number): { perOrderUsd: number; monthly30dUsd: number } {
    if (kycTier >= 1) {
        return { perOrderUsd: 2500, monthly30dUsd: 10000 }
    }
    return { perOrderUsd: 250, monthly30dUsd: 500 }
}

export async function getRolling30DayOrderTotal(db: D1Database, userId: string): Promise<number> {
    const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const row = await db
        .prepare(
            `SELECT COALESCE(SUM(amount_usd), 0) AS total
             FROM orders
             WHERE user_id = ? AND status != 'cancelled' AND created_at >= ?`
        )
        .bind(userId, cutoffIso)
        .first<{ total: number }>()
    return Number((row?.total || 0).toFixed(2))
}

export async function cleanupExpiredRows(db: D1Database): Promise<void> {
    try {
        const nowIso = new Date().toISOString()
        const nowSec = Math.floor(Date.now() / 1000)
        await db.batch([
            db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(nowIso),
            db.prepare("DELETE FROM email_verifications WHERE expires_at <= ?").bind(nowIso),
            db.prepare("DELETE FROM rate_limits WHERE reset_at <= ?").bind(nowSec),
        ])
    } catch {
        // Non-fatal cleanup error; never block primary request
    }
}
