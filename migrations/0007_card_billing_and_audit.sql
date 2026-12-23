-- Vcartone D1 Migration 0007: Complete Multi-Model Cards, Billing Address & ZIP, Order Fee Breakdown, Ticket Replies, Session Metadata & Audit Logs
-- Non-destructive additive migration. Preserves all existing data and all 8 card plans.

PRAGMA foreign_keys = ON;

-- 1. Card billing address, postal/ZIP code, model type, reloadability, and fee metadata
ALTER TABLE cards ADD COLUMN plan_id TEXT;
ALTER TABLE cards ADD COLUMN card_model TEXT NOT NULL DEFAULT 'virtual';
ALTER TABLE cards ADD COLUMN is_reloadable INTEGER NOT NULL DEFAULT 1;
ALTER TABLE cards ADD COLUMN topup_fee_pct REAL NOT NULL DEFAULT 0;
ALTER TABLE cards ADD COLUMN billing_address TEXT;
ALTER TABLE cards ADD COLUMN billing_city TEXT;
ALTER TABLE cards ADD COLUMN billing_state TEXT;
ALTER TABLE cards ADD COLUMN billing_zip TEXT;
ALTER TABLE cards ADD COLUMN billing_country TEXT;
ALTER TABLE cards ADD COLUMN issuer_notes TEXT;

-- 2. Itemized order breakdown & physical card shipping details
ALTER TABLE orders ADD COLUMN plan_id TEXT;
ALTER TABLE orders ADD COLUMN issuance_fee_usd REAL;
ALTER TABLE orders ADD COLUMN initial_load_usd REAL;
ALTER TABLE orders ADD COLUMN topup_fee_usd REAL;
ALTER TABLE orders ADD COLUMN shipping_name TEXT;
ALTER TABLE orders ADD COLUMN shipping_address TEXT;
ALTER TABLE orders ADD COLUMN shipping_city TEXT;
ALTER TABLE orders ADD COLUMN shipping_postal_code TEXT;
ALTER TABLE orders ADD COLUMN shipping_country TEXT;
ALTER TABLE orders ADD COLUMN shipping_phone TEXT;

-- 3. Top-up fee breakdown & explicit transaction linkage
ALTER TABLE topup_requests ADD COLUMN fee_pct REAL NOT NULL DEFAULT 0;
ALTER TABLE topup_requests ADD COLUMN fee_usd REAL NOT NULL DEFAULT 0;
ALTER TABLE topup_requests ADD COLUMN total_due_usd REAL;

ALTER TABLE transactions ADD COLUMN topup_id TEXT;
CREATE INDEX IF NOT EXISTS idx_transactions_topup_id ON transactions (topup_id);

-- 4. Session device metadata
ALTER TABLE sessions ADD COLUMN user_agent TEXT;
ALTER TABLE sessions ADD COLUMN ip_hint TEXT;

-- 5. Two-way support ticket conversation replies
CREATE TABLE IF NOT EXISTS ticket_messages (
    id TEXT PRIMARY KEY,
    ticket_id TEXT NOT NULL,
    sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'admin')),
    sender_name TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (ticket_id) REFERENCES support_tickets (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id ON ticket_messages (ticket_id, created_at);

-- 6. Immutable operator & security audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    actor_email TEXT,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    details_json TEXT,
    ip_address TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON audit_logs (target_type, target_id);
