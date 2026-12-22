-- Vcartone D1 Migration 0003: Server-side RBAC operator role, card balances, payment tx_link, and top-up requests
-- Non-destructive additive migration. Zero default/seed admin accounts or mock data.

ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE cards ADD COLUMN balance_usd REAL NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN tx_link TEXT;

CREATE TABLE IF NOT EXISTS topup_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    card_id TEXT NOT NULL,
    network TEXT NOT NULL,
    requested_amount_usd REAL NOT NULL,
    verified_amount_usd REAL,
    tx_hash TEXT,
    tx_link TEXT,
    status TEXT NOT NULL DEFAULT 'pending_review',
    operator_note TEXT,
    reviewed_by TEXT,
    reviewed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_topup_requests_user_id ON topup_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_topup_requests_status ON topup_requests(status);
CREATE INDEX IF NOT EXISTS idx_topup_requests_card_id ON topup_requests(card_id);
