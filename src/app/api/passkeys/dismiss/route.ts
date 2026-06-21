import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function POST(req: NextRequest) {
  const { userId } = await req.json()
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  await sql`UPDATE users SET passkey_dismissed = TRUE WHERE id = ${userId}`
  return NextResponse.json({ ok: true })
}
