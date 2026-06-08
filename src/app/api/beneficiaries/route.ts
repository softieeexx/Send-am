import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT id, name, address, COALESCE(email, '') AS email, created_at
    FROM beneficiaries
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  ` as Record<string, unknown>[]

  return NextResponse.json(rows)
}

export async function POST(req: NextRequest) {
  const { userId, name, address, email } = await req.json()
  const addr = address?.trim() ?? ''
  const mail = email?.trim() ?? ''

  if (!userId || !name?.trim() || (!addr && !mail)) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()

  await sql`INSERT INTO users (id) VALUES (${userId}) ON CONFLICT (id) DO NOTHING`

  const rows = await sql`
    INSERT INTO beneficiaries (user_id, name, address, email)
    VALUES (${userId}, ${name.trim()}, ${addr}, ${mail})
    RETURNING id
  ` as Record<string, unknown>[]

  return NextResponse.json({ id: rows[0].id })
}

export async function DELETE(req: NextRequest) {
  const { userId, beneficiaryId } = await req.json()
  if (!userId || !beneficiaryId) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  const sql = getDb()
  await sql`DELETE FROM beneficiaries WHERE id = ${beneficiaryId} AND user_id = ${userId}`
  return NextResponse.json({ ok: true })
}
