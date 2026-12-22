-- Vcartone D1 Migration 0005: Non-sensitive card display metadata & secure vault reveal link
-- PCI Hygiene: NEVER store full PAN (13-19 digits) or plaintext CVV/CVC in D1.

ALTER TABLE cards ADD COLUMN bin_first6 TEXT;
ALTER TABLE cards ADD COLUMN cardholder_name TEXT;
ALTER TABLE cards ADD COLUMN secure_reveal_url TEXT;
