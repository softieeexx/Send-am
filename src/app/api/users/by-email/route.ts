import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get('email')?.trim().toLowerCase()
  if (!email) return NextResponse.json({ error: 'Missing email' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT wallet_address FROM users
    WHERE LOWER(email) = ${email} AND wallet_address != ''
    LIMIT 1
  ` as { wallet_address: string }[]

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json({ walletAddress: rows[0].wallet_address })
}
