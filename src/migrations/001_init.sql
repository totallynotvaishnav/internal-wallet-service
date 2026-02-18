CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


CREATE TABLE asset_types (
    id              SERIAL PRIMARY KEY,
    code            VARCHAR(32)  NOT NULL UNIQUE,
    name            VARCHAR(128) NOT NULL,
    decimal_places  INTEGER      NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);


CREATE TABLE users (
    id          SERIAL PRIMARY KEY,
    username    VARCHAR(64)  NOT NULL UNIQUE,
    email       VARCHAR(256) NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);


CREATE TABLE wallets (
    id              SERIAL PRIMARY KEY,
    owner_id        INTEGER      NOT NULL,
    owner_type      VARCHAR(16)  NOT NULL DEFAULT 'USER'
                        CHECK (owner_type IN ('USER', 'SYSTEM')),
    asset_type_id   INTEGER      NOT NULL REFERENCES asset_types(id),
    balance         BIGINT       NOT NULL DEFAULT 0
                        CHECK (
                            -- User wallets must never go negative
                            -- System wallets (treasury) can go negative
                            (owner_type = 'USER' AND balance >= 0) OR
                            (owner_type = 'SYSTEM')
                        ),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (owner_id, owner_type, asset_type_id)
);

CREATE INDEX idx_wallets_owner ON wallets (owner_id, owner_type);


CREATE TABLE transactions (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type             VARCHAR(32)  NOT NULL
                        CHECK (type IN ('TOPUP', 'BONUS', 'SPEND')),
    status           VARCHAR(16)  NOT NULL DEFAULT 'COMPLETED'
                        CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED')),
    idempotency_key  VARCHAR(256) UNIQUE,
    metadata         JSONB        NOT NULL DEFAULT '{}',
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_created ON transactions (created_at DESC);


CREATE TABLE ledger_entries (
    id              BIGSERIAL PRIMARY KEY,
    transaction_id  UUID         NOT NULL REFERENCES transactions(id),
    wallet_id       INTEGER      NOT NULL REFERENCES wallets(id),
    entry_type      VARCHAR(8)   NOT NULL
                        CHECK (entry_type IN ('CREDIT', 'DEBIT')),
    amount          BIGINT       NOT NULL CHECK (amount > 0),
    balance_after   BIGINT       NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ledger_wallet    ON ledger_entries (wallet_id, created_at DESC);
CREATE INDEX idx_ledger_txn       ON ledger_entries (transaction_id);


CREATE TABLE idempotency_keys (
    key             VARCHAR(256) PRIMARY KEY,
    status_code     INTEGER      NOT NULL,
    response_body   JSONB        NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ  NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX idx_idempotency_expires ON idempotency_keys (expires_at);
