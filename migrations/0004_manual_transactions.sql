-- Vcartone D1 Migration 0004: Add card_id and 'card_spend' transaction type for manual daily imports
-- Non-destructive rebuild of transactions preserving all existing rows.

PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS transactions_new (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    order_id TEXT,
    card_id TEXT,
    type TEXT NOT NULL CHECK (type IN ('card_order', 'card_spend', 'deposit', 'refund', 'fee')),
    amount_usd REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    network TEXT,
    tx_hash TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    description TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

INSERT INTO transactions_new (id, user_id, order_id, card_id, type, amount_usd, currency, network, tx_hash, status, description, created_at)
SELECT id, user_id, order_id, NULL, type, amount_usd, currency, network, tx_hash, status, description, created_at
FROM transactions;

DROP TABLE transactions;
ALTER TABLE transactions_new RENAME TO transactions;

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_order_id ON transactions (order_id);
CREATE INDEX IF NOT EXISTS idx_transactions_card_id ON transactions (card_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at);

PRAGMA foreign_keys = ON;
