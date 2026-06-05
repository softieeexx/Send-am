import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT id, bank_name, bank_code, account_number, account_name, is_primary
    FROM bank_accounts WHERE user_id = ${userId} ORDER BY is_primary DESC, created_at ASC
  ` as Record<string, unknown>[]
  return NextResponse.json(rows)
}

export async function POST(req: NextRequest) {
  const { userId, bankName, bankCode, accountNumber, accountName } = await req.json()
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    INSERT INTO bank_accounts (user_id, bank_name, bank_code, account_number, account_name)
    VALUES (${userId}, ${bankName}, ${bankCode}, ${accountNumber}, ${accountName})
    RETURNING id
  ` as Record<string, unknown>[]
  return NextResponse.json({ id: rows[0].id })
}

export async function DELETE(req: NextRequest) {
  const { userId, bankId } = await req.json()
  if (!userId || !bankId) return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  const sql = getDb()
  await sql`DELETE FROM bank_accounts WHERE id = ${bankId} AND user_id = ${userId}`
  return NextResponse.json({ ok: true })
}

export async function PATCH(req: NextRequest) {
  const { userId, bankId } = await req.json()
  if (!userId || !bankId) return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  const sql = getDb()
  await sql`UPDATE bank_accounts SET is_primary = FALSE WHERE user_id = ${userId}`
  await sql`UPDATE bank_accounts SET is_primary = TRUE WHERE id = ${bankId} AND user_id = ${userId}`
  return NextResponse.json({ ok: true })
}
