import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function POST() {
  const sql = getDb()
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id            TEXT PRIMARY KEY,
      email         TEXT,
      full_name     TEXT,
      phone         TEXT,
      country       TEXT NOT NULL DEFAULT 'NG',
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS user_avatars (
      user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data        BYTEA NOT NULL,
      mime_type   TEXT NOT NULL,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  return NextResponse.json({ ok: true })
}
