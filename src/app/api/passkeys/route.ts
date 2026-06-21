import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT id, credential_id, device_name, created_at
    FROM user_passkeys WHERE user_id = ${userId}
    ORDER BY created_at DESC
  ` as { id: string; credential_id: string; device_name: string; created_at: string }[]
  return NextResponse.json(rows)
}

export async function DELETE(req: NextRequest) {
  const { userId, passkeyId } = await req.json()
  if (!userId || !passkeyId) return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  await ensureTables()
  const sql = getDb()
  await sql`DELETE FROM user_passkeys WHERE id = ${passkeyId} AND user_id = ${userId}`
  return NextResponse.json({ ok: true })
}
