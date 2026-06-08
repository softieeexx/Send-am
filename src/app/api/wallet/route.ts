import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function POST(req: NextRequest) {
  const { userId, walletAddress } = await req.json()
  if (!userId || !walletAddress) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()
  await sql`
    INSERT INTO users (id, wallet_address)
    VALUES (${userId}, ${walletAddress})
    ON CONFLICT (id) DO UPDATE SET
      wallet_address = EXCLUDED.wallet_address,
      updated_at     = NOW()
  `
  return NextResponse.json({ ok: true })
}
