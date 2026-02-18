-- ============================================================
-- Seed Data for Internal Wallet Service
-- ============================================================
-- Run this AFTER the migration (001_init.sql).
-- Inserts: 3 asset types, 1 system user + treasury wallets,
--          2 regular users with wallets and initial balances.
-- ============================================================

-- -----------------------------------------------------------
-- 1. Asset Types
-- -----------------------------------------------------------
INSERT INTO asset_types (id, code, name, decimal_places) VALUES
    (1, 'GOLD',     'Gold Coins',     0),
    (2, 'DIAMONDS', 'Diamonds',       0),
    (3, 'LOYALTY',  'Loyalty Points', 0)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------
-- 2. System User & Treasury Wallets
-- -----------------------------------------------------------
-- A system "user" row isn't needed (wallets use owner_type=SYSTEM),
-- but we create a sentinel row for clarity.
INSERT INTO users (id, username, email) VALUES
    (0, 'system_treasury', 'treasury@internal.system')
ON CONFLICT (id) DO NOTHING;

-- Treasury wallets — one per asset type.
-- Initial balance is 0; it will go negative when crediting users,
-- which is allowed for SYSTEM wallets.
INSERT INTO wallets (id, owner_id, owner_type, asset_type_id, balance) VALUES
    (1, 0, 'SYSTEM', 1, 0),
    (2, 0, 'SYSTEM', 2, 0),
    (3, 0, 'SYSTEM', 3, 0)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------
-- 3. Regular Users
-- -----------------------------------------------------------
INSERT INTO users (id, username, email) VALUES
    (1, 'alice', 'alice@example.com'),
    (2, 'bob',   'bob@example.com')
ON CONFLICT (id) DO NOTHING;

-- User wallets (one per asset type per user)
INSERT INTO wallets (id, owner_id, owner_type, asset_type_id, balance) VALUES
    -- Alice
    (4, 1, 'USER', 1, 1000),  -- 1000 Gold Coins
    (5, 1, 'USER', 2, 500),   -- 500 Diamonds
    (6, 1, 'USER', 3, 2000),  -- 2000 Loyalty Points
    -- Bob
    (7, 2, 'USER', 1, 750),   -- 750 Gold Coins
    (8, 2, 'USER', 2, 300),   -- 300 Diamonds
    (9, 2, 'USER', 3, 1500)   -- 1500 Loyalty Points
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------
-- 4. Seed Transactions & Ledger Entries (initial balances)
-- -----------------------------------------------------------
-- Record the initial balances as proper double-entry transactions
-- so the ledger is complete from day one.

-- Alice: 1000 Gold Coins
INSERT INTO transactions (id, type, idempotency_key, metadata) VALUES
    ('a0000001-0000-0000-0000-000000000001', 'TOPUP', 'seed-alice-gold', '{"description":"Initial seed: Alice Gold Coins"}');
INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES
    ('a0000001-0000-0000-0000-000000000001', 1, 'DEBIT',  1000, -1000),
    ('a0000001-0000-0000-0000-000000000001', 4, 'CREDIT', 1000,  1000);

-- Alice: 500 Diamonds
INSERT INTO transactions (id, type, idempotency_key, metadata) VALUES
    ('a0000001-0000-0000-0000-000000000002', 'TOPUP', 'seed-alice-diamonds', '{"description":"Initial seed: Alice Diamonds"}');
INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES
    ('a0000001-0000-0000-0000-000000000002', 2, 'DEBIT',  500, -500),
    ('a0000001-0000-0000-0000-000000000002', 5, 'CREDIT', 500,  500);

-- Alice: 2000 Loyalty Points
INSERT INTO transactions (id, type, idempotency_key, metadata) VALUES
    ('a0000001-0000-0000-0000-000000000003', 'TOPUP', 'seed-alice-loyalty', '{"description":"Initial seed: Alice Loyalty Points"}');
INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES
    ('a0000001-0000-0000-0000-000000000003', 3, 'DEBIT',  2000, -2000),
    ('a0000001-0000-0000-0000-000000000003', 6, 'CREDIT', 2000,  2000);

-- Bob: 750 Gold Coins
INSERT INTO transactions (id, type, idempotency_key, metadata) VALUES
    ('b0000001-0000-0000-0000-000000000001', 'TOPUP', 'seed-bob-gold', '{"description":"Initial seed: Bob Gold Coins"}');
INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES
    ('b0000001-0000-0000-0000-000000000001', 1, 'DEBIT',  750, -1750),
    ('b0000001-0000-0000-0000-000000000001', 7, 'CREDIT', 750,  750);

-- Bob: 300 Diamonds
INSERT INTO transactions (id, type, idempotency_key, metadata) VALUES
    ('b0000001-0000-0000-0000-000000000002', 'TOPUP', 'seed-bob-diamonds', '{"description":"Initial seed: Bob Diamonds"}');
INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES
    ('b0000001-0000-0000-0000-000000000002', 2, 'DEBIT',  300, -800),
    ('b0000001-0000-0000-0000-000000000002', 8, 'CREDIT', 300,  300);

-- Bob: 1500 Loyalty Points
INSERT INTO transactions (id, type, idempotency_key, metadata) VALUES
    ('b0000001-0000-0000-0000-000000000003', 'TOPUP', 'seed-bob-loyalty', '{"description":"Initial seed: Bob Loyalty Points"}');
INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after) VALUES
    ('b0000001-0000-0000-0000-000000000003', 3, 'DEBIT',  1500, -3500),
    ('b0000001-0000-0000-0000-000000000003', 9, 'CREDIT', 1500,  1500);

-- Update treasury balances to reflect seed transactions
UPDATE wallets SET balance = -1750 WHERE id = 1;  -- Gold treasury
UPDATE wallets SET balance = -800  WHERE id = 2;  -- Diamonds treasury
UPDATE wallets SET balance = -3500 WHERE id = 3;  -- Loyalty treasury

-- Reset sequences so next auto-generated IDs don't conflict
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('wallets_id_seq', (SELECT MAX(id) FROM wallets));
SELECT setval('asset_types_id_seq', (SELECT MAX(id) FROM asset_types));
