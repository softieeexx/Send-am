import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  const limit = parseInt(req.nextUrl.searchParams.get('limit') ?? '20', 10)
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT id, usdc_amount, ngn_amount, status, bank_name, account_tail,
           tx_hash, payout_ref, created_at
    FROM transactions
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  ` as Record<string, unknown>[]

  return NextResponse.json(rows)
}
