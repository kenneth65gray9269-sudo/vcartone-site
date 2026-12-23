import { generateId } from "./crypto"

let schemaEnsured = false

interface PragmaCol {
    name: string
}

export async function ensureSchema(db: D1Database): Promise<void> {
    if (schemaEnsured) return
    try {
        const [cardsInfo, ordersInfo, topupsInfo, txInfo, sessionsInfo] = await db.batch<PragmaCol>([
            db.prepare("PRAGMA table_info(cards)"),
            db.prepare("PRAGMA table_info(orders)"),
            db.prepare("PRAGMA table_info(topup_requests)"),
            db.prepare("PRAGMA table_info(transactions)"),
            db.prepare("PRAGMA table_info(sessions)"),
        ])

        const cardCols = new Set((cardsInfo.results || []).map((c) => c.name))
        const orderCols = new Set((ordersInfo.results || []).map((c) => c.name))
        const topupCols = new Set((topupsInfo.results || []).map((c) => c.name))
        const txCols = new Set((txInfo.results || []).map((c) => c.name))
        const sessionCols = new Set((sessionsInfo.results || []).map((c) => c.name))

        const migrations: D1PreparedStatement[] = []

        const addCol = (existing: Set<string>, table: string, col: string, ddlType: string) => {
            if (!existing.has(col)) {
                migrations.push(db.prepare(`ALTER TABLE ${table} ADD COLUMN ${col} ${ddlType}`))
            }
        }

        // Cards columns (0005, 0006, 0007)
        addCol(cardCols, "cards", "balance_usd", "REAL NOT NULL DEFAULT 0")
        addCol(cardCols, "cards", "bin_first6", "TEXT")
        addCol(cardCols, "cards", "cardholder_name", "TEXT")
        addCol(cardCols, "cards", "secure_reveal_url", "TEXT")
        addCol(cardCols, "cards", "bt_token_id", "TEXT")
        addCol(cardCols, "cards", "plan_id", "TEXT")
        addCol(cardCols, "cards", "card_model", "TEXT NOT NULL DEFAULT 'virtual'")
        addCol(cardCols, "cards", "is_reloadable", "INTEGER NOT NULL DEFAULT 1")
        addCol(cardCols, "cards", "topup_fee_pct", "REAL NOT NULL DEFAULT 0")
        addCol(cardCols, "cards", "billing_address", "TEXT")
        addCol(cardCols, "cards", "billing_city", "TEXT")
        addCol(cardCols, "cards", "billing_state", "TEXT")
        addCol(cardCols, "cards", "billing_zip", "TEXT")
        addCol(cardCols, "cards", "billing_country", "TEXT")
        addCol(cardCols, "cards", "issuer_notes", "TEXT")

        // Orders columns
        addCol(orderCols, "orders", "tx_link", "TEXT")
        addCol(orderCols, "orders", "plan_id", "TEXT")
        addCol(orderCols, "orders", "issuance_fee_usd", "REAL")
        addCol(orderCols, "orders", "initial_load_usd", "REAL")
        addCol(orderCols, "orders", "topup_fee_usd", "REAL")
        addCol(orderCols, "orders", "shipping_name", "TEXT")
        addCol(orderCols, "orders", "shipping_address", "TEXT")
        addCol(orderCols, "orders", "shipping_city", "TEXT")
        addCol(orderCols, "orders", "shipping_postal_code", "TEXT")
        addCol(orderCols, "orders", "shipping_country", "TEXT")
        addCol(orderCols, "orders", "shipping_phone", "TEXT")

        // Top-up columns
        addCol(topupCols, "topup_requests", "fee_pct", "REAL NOT NULL DEFAULT 0")
        addCol(topupCols, "topup_requests", "fee_usd", "REAL NOT NULL DEFAULT 0")
        addCol(topupCols, "topup_requests", "total_due_usd", "REAL")

        // Transactions columns
        addCol(txCols, "transactions", "card_id", "TEXT")
        addCol(txCols, "transactions", "topup_id", "TEXT")

        // Sessions columns
        addCol(sessionCols, "sessions", "user_agent", "TEXT")
        addCol(sessionCols, "sessions", "ip_hint", "TEXT")

        migrations.push(
            db.prepare(
                `CREATE TABLE IF NOT EXISTS ticket_messages (
                    id TEXT PRIMARY KEY,
                    ticket_id TEXT NOT NULL,
                    sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'admin')),
                    sender_name TEXT NOT NULL,
                    message TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (ticket_id) REFERENCES support_tickets (id) ON DELETE CASCADE
                )`
            ),
            db.prepare("CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id ON ticket_messages (ticket_id, created_at)"),
            db.prepare(
                `CREATE TABLE IF NOT EXISTS audit_logs (
                    id TEXT PRIMARY KEY,
                    actor_user_id TEXT,
                    actor_email TEXT,
                    action TEXT NOT NULL,
                    target_type TEXT NOT NULL,
                    target_id TEXT,
                    details_json TEXT,
                    ip_address TEXT,
                    created_at TEXT NOT NULL
                )`
            ),
            db.prepare("CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at)"),
            db.prepare("CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs (target_type, target_id)")
        )

        if (migrations.length > 0) {
            await db.batch(migrations)
        }
        schemaEnsured = true
    } catch {
        // Do not block requests if schema introspection encounters a transient issue
    }
}

export function getKycLimits(kycTier: number): { perOrderUsd: number; monthly30dUsd: number } {
    if (kycTier >= 2) {
        return { perOrderUsd: 100_000, monthly30dUsd: 500_000 }
    }
    if (kycTier === 1) {
        return { perOrderUsd: 5_000, monthly30dUsd: 25_000 }
    }
    return { perOrderUsd: 250, monthly30dUsd: 500 }
}

/**
 * Computes rolling 30-day volume across BOTH paid/submitted card orders AND card top-up requests.
 * Excludes unpaid 'awaiting_payment' and 'cancelled' orders so unpaid drafts never lock out a customer.
 */
export async function getRolling30DayOrderTotal(db: D1Database, userId: string): Promise<number> {
    const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const [ordRow, topRow] = await Promise.all([
        db
            .prepare(
                `SELECT COALESCE(SUM(amount_usd), 0) AS total
                 FROM orders
                 WHERE user_id = ? AND status IN ('pending_review', 'fulfilled') AND created_at >= ?`
            )
            .bind(userId, cutoffIso)
            .first<{ total: number }>(),
        db
            .prepare(
                `SELECT COALESCE(SUM(COALESCE(verified_amount_usd, total_due_usd, requested_amount_usd)), 0) AS total
                 FROM topup_requests
                 WHERE user_id = ? AND status IN ('pending_review', 'approved') AND created_at >= ?`
            )
            .bind(userId, cutoffIso)
            .first<{ total: number }>(),
    ])
    const sum = Number(ordRow?.total || 0) + Number(topRow?.total || 0)
    return Number(sum.toFixed(2))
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

export async function writeAuditLog(
    db: D1Database,
    entry: {
        actorUserId?: string | null
        actorEmail?: string | null
        action: string
        targetType: string
        targetId?: string | null
        details?: Record<string, unknown>
        ipAddress?: string | null
    }
): Promise<void> {
    try {
        const now = new Date().toISOString()
        await db
            .prepare(
                `INSERT INTO audit_logs (id, actor_user_id, actor_email, action, target_type, target_id, details_json, ip_address, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
                generateId("aud"),
                entry.actorUserId || null,
                entry.actorEmail || null,
                entry.action,
                entry.targetType,
                entry.targetId || null,
                entry.details ? JSON.stringify(entry.details) : null,
                entry.ipAddress || null,
                now
            )
            .run()
    } catch {
        // Never fail primary mutation if audit logging fails
    }
}
