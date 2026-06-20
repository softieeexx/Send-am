import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`SELECT id, email, full_name, phone, phone_verified, country FROM users WHERE id = ${userId}`
  if (rows.length === 0) return NextResponse.json(null)
  return NextResponse.json(rows[0] as Record<string, unknown>)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { userId, email, fullName, phone, country = 'NG' } = body
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  await sql`
    INSERT INTO users (id, email, full_name, phone, country)
    VALUES (${userId}, ${email ?? null}, ${fullName ?? null}, ${phone ?? null}, ${country})
    ON CONFLICT (id) DO UPDATE SET
      email      = COALESCE(EXCLUDED.email, users.email),
      full_name  = COALESCE(EXCLUDED.full_name, users.full_name),
      phone      = COALESCE(EXCLUDED.phone, users.phone),
      country    = EXCLUDED.country,
      updated_at = NOW()
  `
  return NextResponse.json({ ok: true })
}
