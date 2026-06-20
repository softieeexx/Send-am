import { getDb } from '@/lib/db'

let migrated = false

export async function ensureTables() {
  if (migrated) return
  const sql = getDb()
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id         TEXT PRIMARY KEY,
      email      TEXT,
      full_name  TEXT,
      phone      TEXT,
      country    TEXT NOT NULL DEFAULT 'NG',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS user_avatars (
      user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data       BYTEA NOT NULL,
      mime_type  TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS bank_accounts (
      id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      bank_name      TEXT NOT NULL,
      bank_code      TEXT NOT NULL,
      account_number TEXT NOT NULL,
      account_name   TEXT NOT NULL,
      is_primary     BOOLEAN NOT NULL DEFAULT FALSE,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS transactions (
      id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      usdc_amount    NUMERIC(18,6) NOT NULL,
      ngn_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
      status         TEXT NOT NULL DEFAULT 'pending',
      bank_name      TEXT NOT NULL DEFAULT '',
      account_tail   TEXT NOT NULL DEFAULT '',
      tx_hash        TEXT NOT NULL DEFAULT '',
      payout_ref     TEXT NOT NULL DEFAULT '',
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  // Add tx_type column to support 'sell' and 'send' transaction types
  await sql`
    ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS tx_type TEXT NOT NULL DEFAULT 'sell'
  `
  await sql`
    ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS to_address TEXT NOT NULL DEFAULT ''
  `
  await sql`
    CREATE TABLE IF NOT EXISTS beneficiaries (
      id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name       TEXT NOT NULL,
      address    TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  // wallet_address: embedded wallet address stored so email→address lookup works
  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS wallet_address TEXT NOT NULL DEFAULT ''
  `
  // email field on beneficiaries for email-type contacts
  await sql`
    ALTER TABLE beneficiaries
    ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT ''
  `
  // is_admin: marks protocol administrators
  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE
  `
  // Auto-promote bootstrap admin by email (only if user has registered)
  await sql`
    UPDATE users SET is_admin = TRUE
    WHERE email = 'softieeexxxx@gmail.com' AND is_admin = FALSE
  `
  // admin_logs: audit trail for all admin actions
  await sql`
    CREATE TABLE IF NOT EXISTS admin_logs (
      id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      admin_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action     TEXT NOT NULL,
      target_id  TEXT NOT NULL DEFAULT '',
      details    TEXT NOT NULL DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  // notification_prefs: per-user email notification settings
  await sql`
    CREATE TABLE IF NOT EXISTS notification_prefs (
      user_id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      trade_confirmed  BOOLEAN NOT NULL DEFAULT TRUE,
      payout_sent      BOOLEAN NOT NULL DEFAULT TRUE,
      payout_complete  BOOLEAN NOT NULL DEFAULT TRUE,
      rate_alerts      BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    ALTER TABLE notification_prefs
    ADD COLUMN IF NOT EXISTS deposit_received BOOLEAN NOT NULL DEFAULT TRUE
  `
  // Unique index on (user_id, tx_hash) to support ON CONFLICT upsert for deposits
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_user_txhash
    ON transactions (user_id, tx_hash)
    WHERE tx_hash != ''
  `
  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE
  `
  await sql`
    CREATE TABLE IF NOT EXISTS phone_otps (
      id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      phone      TEXT NOT NULL,
      otp        TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used       BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS scheduled_transfers (
      id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_input      TEXT NOT NULL,
      to_address    TEXT NOT NULL,
      from_address  TEXT NOT NULL DEFAULT '',
      amount        NUMERIC(18,6) NOT NULL,
      send_type     TEXT NOT NULL DEFAULT 'address',
      scheduled_for TIMESTAMPTZ NOT NULL,
      status        TEXT NOT NULL DEFAULT 'pending',
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS user_sessions (
      id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      user_agent  TEXT NOT NULL DEFAULT '',
      ip          TEXT NOT NULL DEFAULT '',
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  migrated = true
}

