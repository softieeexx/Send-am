import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT id, name, address, created_at
    FROM beneficiaries
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  ` as Record<string, unknown>[]

  return NextResponse.json(rows)
}

export async function POST(req: NextRequest) {
  const { userId, name, address } = await req.json()
  if (!userId || !name?.trim() || !address?.trim()) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()

  // Ensure user exists
  await sql`INSERT INTO users (id) VALUES (${userId}) ON CONFLICT (id) DO NOTHING`

  const rows = await sql`
    INSERT INTO beneficiaries (user_id, name, address)
    VALUES (${userId}, ${name.trim()}, ${address.trim()})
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
