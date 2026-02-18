#!/usr/bin/env bash
set -euo pipefail

# ============================================================
# Internal Wallet Service — Setup Script
# ============================================================
# Starts PostgreSQL via Docker Compose, waits for readiness,
# runs migrations, and seeds the database.
# ============================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "══════════════════════════════════════════════"
echo "  Internal Wallet Service — Setup"
echo "══════════════════════════════════════════════"

# ── 1. Start PostgreSQL ─────────────────────────────────────
echo ""
echo "▶ Starting PostgreSQL via Docker Compose..."
docker compose up -d

# ── 2. Wait for PostgreSQL readiness ────────────────────────
echo ""
echo "▶ Waiting for PostgreSQL to be ready..."

MAX_RETRIES=30
RETRY_COUNT=0

until docker exec wallet-db pg_isready -U wallet_user -d wallet_db > /dev/null 2>&1; do
  RETRY_COUNT=$((RETRY_COUNT + 1))
  if [ "$RETRY_COUNT" -ge "$MAX_RETRIES" ]; then
    echo "  ✗ PostgreSQL did not become ready in time. Aborting."
    exit 1
  fi
  echo "  Waiting... ($RETRY_COUNT/$MAX_RETRIES)"
  sleep 1
done
echo "  ✓ PostgreSQL is ready."

# ── 3. Install dependencies ─────────────────────────────────
echo ""
echo "▶ Installing Node.js dependencies..."
npm install

# ── 4. Run migrations ───────────────────────────────────────
echo ""
echo "▶ Running database migrations..."
npm run migrate

# ── 5. Seed database ────────────────────────────────────────
echo ""
echo "▶ Seeding database..."
npm run seed

# ── Done ─────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════"
echo "  ✓ Setup complete!"
echo ""
echo "  Start the server with:"
echo "    npm run dev"
echo ""
echo "  Or in production:"
echo "    npm start"
echo "══════════════════════════════════════════════"
