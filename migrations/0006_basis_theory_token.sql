-- Add non-sensitive Basis Theory vault token reference to cards.
-- Raw PAN and CVV are NEVER stored in D1.
ALTER TABLE cards ADD COLUMN bt_token_id TEXT;
