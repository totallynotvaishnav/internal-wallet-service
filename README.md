# Internal Wallet Service

A high-integrity, double-entry ledger wallet service for managing virtual currencies (Gold Coins, Diamonds, Loyalty Points) in a gaming or loyalty-rewards platform. Built with **Node.js**, **Express**, and **PostgreSQL**.

🚀 **Live Demo**: https://internal-wallet-service-d80n.onrender.com

## Table of Contents

- [Quick Start](#quick-start)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Database Schema](#database-schema)
- [Concurrency & Deadlock Strategy](#concurrency--deadlock-strategy)
- [Idempotency](#idempotency)
- [API Reference](#api-reference)
- [Seed Data](#seed-data)
- [Deployment (Render)](#deployment-render)

---

## Quick Start

### Prerequisites

- **Node.js** ≥ 18
- **PostgreSQL** 18 (runs via Docker, or install locally)
- **Docker** & **Docker Compose**

### 1. Clone & Setup

```bash
git clone <repo-url>
cd internal-wallet-service
```

### 2. Run Setup Script

The `setup.sh` script handles everything: starts PostgreSQL via Docker, installs dependencies, runs migrations, and seeds the database.

```bash
chmod +x setup.sh
./setup.sh
```

### 3. Start the Server

```bash
npm run dev     # development (auto-restart on file changes)
# or
npm start       # production
```

The server starts on `http://localhost:3000`. Verify with:

```bash
curl http://localhost:3000/health
```

### Manual Setup (Alternative)

If you prefer to run steps individually:

```bash
# Start PostgreSQL
docker compose up -d

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Run migrations
npm run migrate

# Seed database
npm run seed

# Start server
npm run dev
```

---

## Technology Stack

| Component | Choice | Rationale |
|-----------|--------|-----------|
| **Runtime** | Node.js | Async I/O, large ecosystem |
| **Framework** | Express.js | Lightweight, battle-tested, middleware-friendly |
| **Database** | PostgreSQL 18 | ACID compliance, row-level locking (`SELECT ... FOR UPDATE`), CHECK constraints |
| **Query Layer** | `pg` (node-postgres) | Raw SQL for full control over transactions, locking, and query optimization |
| **Idempotency** | PostgreSQL table | Atomic with transaction (rolls back together); no extra infrastructure |

### Why Not an ORM?

For a financial ledger service, we need precise control over:
- Transaction boundaries (`BEGIN` / `COMMIT` / `ROLLBACK`)
- Row-level locking (`SELECT ... FOR UPDATE`)
- Lock ordering (deadlock avoidance)

ORMs abstract these away, which introduces risk in a system where data integrity is paramount.

---

## Architecture

The project follows **SOLID principles** with clean layer separation:

```
Routes → Controllers → Services → Repositories → PostgreSQL
```

| Layer | Responsibility |
|-------|---------------|
| **Routes** | Endpoint declarations + validation middleware |
| **Controllers** | Parse HTTP request, call service, format response |
| **Services** | Business logic & transaction orchestration (no SQL) |
| **Repositories** | Raw SQL queries & data-access methods (no business logic) |
| **Errors** | Domain-specific error classes with HTTP status codes |
| **Middleware** | Idempotency, validation, error handling |

### Dependency Injection

`WalletService` receives its repositories via constructor, making it testable with mocks:

```javascript
const service = new WalletService({
  walletRepository: mockWalletRepo,
  ledgerRepository: mockLedgerRepo,
  transactionRepository: mockTxnRepo,
});
```

---

## Database Schema

### Double-Entry Ledger

Every transaction creates **exactly two ledger entries**: one DEBIT and one CREDIT. This ensures the system is always balanced and fully auditable.

| Table | Purpose |
|-------|---------|
| `asset_types` | Defines virtual currencies (Gold Coins, Diamonds, Loyalty Points) |
| `users` | User accounts |
| `wallets` | Balance holders — linked to a user + asset type |
| `transactions` | Groups a pair of ledger entries; stores type and metadata |
| `ledger_entries` | Individual DEBIT/CREDIT records with `balance_after` for audit trail |
| `idempotency_keys` | Request deduplication with TTL |

### Transaction Flows

| Flow | Debit Wallet | Credit Wallet |
|------|-------------|---------------|
| **Top-up** (purchase credits) | System Treasury | User Wallet |
| **Bonus** (free credits) | System Treasury | User Wallet |
| **Spend** (use credits) | User Wallet | System Treasury |

### Flow: Top-up (Purchase Credits)

```
External Payment System confirms charge
        │
        ▼
┌──────────────────────────────────────────────────┐
│  POST /api/transactions/topup                    │
│  {                                               │
│    "userId": 1, "assetTypeId": 1, "amount": 500, │
│    "metadata": { "paymentId": "pay_xyz" }        │
│  }                                               │
│  Idempotency-Key: pay_xyz                        │
└────────┬─────────────────────────────────────────┘
         │
         ▼
  Inside a single DB transaction:
  1. lockWallets([treasuryWallet, userWallet])  ← ordered by ID
  2. DEBIT  treasury wallet  (system −500)
  3. CREDIT user wallet      (user +500)
  4. Insert 2 ledger entries (double-entry)
  5. Record transaction with type = 'TOPUP'
  6. COMMIT
```

### Flow: Bonus (Issue Free Credits)

```
Internal system event (referral, promo, etc.)
        │
        ▼
┌──────────────────────────────────────────────────┐
│  POST /api/transactions/bonus                    │
│  {                                               │
│    "userId": 1, "assetTypeId": 1, "amount": 50,  │
│    "metadata": { "reason": "referral_bonus" }    │
│  }                                               │
│  Idempotency-Key: referral-user1-user2           │
└────────┬─────────────────────────────────────────┘
         │
         ▼
  Inside a single DB transaction:
  1. lockWallets([treasuryWallet, userWallet])  ← ordered by ID
  2. DEBIT  treasury wallet  (system −50)
  3. CREDIT user wallet      (user +50)
  4. Insert 2 ledger entries (double-entry)
  5. Record transaction with type = 'BONUS'
  6. COMMIT
```

### Flow: Spend (Purchase In-App Item)

```
User clicks "Buy Legendary Sword for 300 Gold"
        │
        ▼
  App backend validates the purchase
  (item exists, user is eligible, etc.)
        │
        ▼
┌──────────────────────────────────────────────────┐
│  POST /api/transactions/spend                    │
│  {                                               │
│    "userId": 1, "assetTypeId": 1, "amount": 300, │
│    "metadata": { "itemId": "sword_01",           │
│                  "itemName": "Legendary Sword" } │
│  }                                               │
│  Idempotency-Key: purchase-user1-sword01-uuid    │
└────────┬─────────────────────────────────────────┘
         │
         ▼
  Inside a single DB transaction:
  1. lockWallets([userWallet, treasuryWallet])  ← ordered by ID
  2. Check: does user have ≥ 300 Gold?
     ├── NO  → throw InsufficientBalanceError (400)
     └── YES ↓
  3. DEBIT  user wallet      (user −300)
  4. CREDIT treasury wallet  (system +300)
  5. Insert 2 ledger entries (double-entry)
  6. Record transaction with type = 'SPEND'
  7. COMMIT
```

---

## Concurrency & Deadlock Strategy

### Row-Level Locking

All balance-mutating operations use `SELECT ... FOR UPDATE` within a database transaction to serialize concurrent writes to the same wallet.

### Centralized `lockWallets()` — Deadlock Avoidance

A **single centralized function** handles all wallet locking:

```javascript
// walletRepository.js
async lockWallets(client, walletIds) {
  const uniqueSorted = [...new Set(walletIds)].sort((a, b) => a - b);
  const { rows } = await client.query(
    'SELECT * FROM wallets WHERE id = ANY($1) ORDER BY id FOR UPDATE',
    [uniqueSorted]
  );
  return rows;
}
```

**Why this prevents deadlocks:**
1. **Deduplication** — `new Set()` prevents locking the same row twice
2. **Sorted input** — JavaScript sort ensures consistent ordering
3. **`ORDER BY id` in SQL** — PostgreSQL acquires row locks in result-set order
4. **Centralization** — All code paths go through this one function; the ordering rule cannot be accidentally skipped

This eliminates **circular wait**, the prerequisite for deadlocks.

---

## Idempotency

Clients include an `Idempotency-Key` header on mutating requests (POST):

```bash
curl -X POST http://localhost:3000/api/transactions/topup \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: unique-request-id-123" \
  -d '{"userId": 1, "assetTypeId": 1, "amount": 100}'
```

**Behavior:**
- **First request**: Processes normally, stores response in `idempotency_keys` table
- **Repeated request** (same key): Returns cached response without re-processing
- **Keys expire** after 24 hours (configurable via `IDEMPOTENCY_TTL_HOURS`)

**Why PostgreSQL instead of Redis:**
- The idempotency key is stored in the **same DB transaction** as the ledger entries — if the transaction rolls back, the key also rolls back (atomic)
- No extra infrastructure to deploy/monitor
- Single-row PK lookup is O(1) on a B-tree index

---

## API Reference

### Health Check

```
GET /health
→ { "status": "ok", "timestamp": "..." }
```

### Transactions

All transaction endpoints accept an optional `Idempotency-Key` header.

#### Top-up (Purchase Credits)

```
POST /api/transactions/topup
Content-Type: application/json

{
  "userId": 1,
  "assetTypeId": 1,
  "amount": 100,
  "metadata": { "paymentId": "pay_abc123" }   // optional
}
```

#### Bonus (Issue Free Credits)

```
POST /api/transactions/bonus
Content-Type: application/json

{
  "userId": 1,
  "assetTypeId": 1,
  "amount": 50,
  "metadata": { "reason": "referral_bonus" }   // optional
}
```

#### Spend (Use Credits)

```
POST /api/transactions/spend
Content-Type: application/json

{
  "userId": 1,
  "assetTypeId": 1,
  "amount": 30,
  "metadata": { "itemId": "sword_01" }         // optional
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "transactionId": "uuid",
    "type": "TOPUP",
    "status": "COMPLETED",
    "amount": 100,
    "debitWalletId": 1,
    "creditWalletId": 4,
    "debitBalanceAfter": -1850,
    "creditBalanceAfter": 1100,
    "createdAt": "2026-02-18T..."
  }
}
```

### Wallets

#### Get User Wallets

```
GET /api/wallets/user/:userId
→ { "success": true, "data": [ { "walletId": 4, "balance": 1000, ... } ] }
```

#### Get Wallet Balance

```
GET /api/wallets/:walletId/balance
→ { "success": true, "data": { "walletId": 4, "balance": 1000, ... } }
```

#### Get Wallet History (Paginated)

```
GET /api/wallets/:walletId/history?limit=20&offset=0
→ { "success": true, "data": { "entries": [...], "total": 5 } }
```

---

## Seed Data

The `seed.sql` file initializes:

| Entity | Details |
|--------|---------|
| **Asset Types** | Gold Coins, Diamonds, Loyalty Points |
| **System Treasury** | 3 wallets (one per asset type) |
| **Alice** (user 1) | 1000 Gold, 500 Diamonds, 2000 Loyalty |
| **Bob** (user 2) | 750 Gold, 300 Diamonds, 1500 Loyalty |

All initial balances are recorded as proper double-entry transactions in the ledger.

---

## Deployment (Render)

1. Create a **PostgreSQL** database on Render
2. Create a **Web Service** pointing to your repo
3. Set environment variables:
   - `DATABASE_URL` → Render provides this automatically when you link the DB
   - `NODE_ENV=production`
   - `PORT` → Render assigns this automatically, no need to set it
4. **Build Command**: `npm install`
5. **Start Command**: `npm start`
6. Run migrations on first deploy:
   - Use Render's **Shell** tab: `npm run migrate && npm run seed`

---

## Project Structure

```
internal-wallet-service/
├── docker-compose.yml        # Local PostgreSQL
├── setup.sh                  # One-command setup
├── seed.sql                  # Seed data
├── package.json
├── .env.example
├── README.md
└── src/
    ├── app.js                # Express app factory
    ├── server.js             # Entry point + graceful shutdown
    ├── config/
    │   ├── index.js          # Centralized config
    │   └── db.js             # pg Pool
    ├── migrations/
    │   └── 001_init.sql      # Schema DDL
    ├── repositories/         # Data access layer
    │   ├── walletRepository.js
    │   ├── ledgerRepository.js
    │   ├── transactionRepository.js
    │   └── idempotencyRepository.js
    ├── services/
    │   └── walletService.js  # Business logic
    ├── controllers/
    │   ├── transactionController.js
    │   └── walletController.js
    ├── routes/
    │   ├── transactions.js
    │   └── wallets.js
    ├── middleware/
    │   ├── errorHandler.js
    │   ├── idempotency.js
    │   └── validateRequest.js
    ├── errors/
    │   └── index.js          # Custom error classes
    ├── scripts/
    │   ├── migrate.js
    │   └── seed.js
    └── utils/
        └── logger.js
```
