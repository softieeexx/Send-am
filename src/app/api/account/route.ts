import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function DELETE(req: NextRequest) {
  const { userId } = await req.json()
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  const sql = getDb()
  // CASCADE on the users table handles avatars, bank_accounts, and transactions
  await sql`DELETE FROM users WHERE id = ${userId}`
  return NextResponse.json({ ok: true })
}
