import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  const [row] = await sql`
    SELECT require_passkey_login, require_passkey_tx, passkey_dismissed
    FROM users WHERE id = ${userId}
  ` as { require_passkey_login: boolean; require_passkey_tx: boolean; passkey_dismissed: boolean }[]
  return NextResponse.json(row ?? { require_passkey_login: false, require_passkey_tx: false, passkey_dismissed: false })
}

export async function POST(req: NextRequest) {
  const { userId, requireLogin, requireTx } = await req.json()
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  await sql`
    UPDATE users
    SET require_passkey_login = ${requireLogin ?? false},
        require_passkey_tx    = ${requireTx ?? false}
    WHERE id = ${userId}
  `
  return NextResponse.json({ ok: true })
}
