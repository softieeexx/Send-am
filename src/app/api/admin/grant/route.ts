import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function POST(req: NextRequest) {
  const { adminId, targetEmail } = await req.json()
  if (!adminId || !targetEmail) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()

  const [admin] = await sql`SELECT is_admin FROM users WHERE id = ${adminId}` as { is_admin: boolean }[]
  if (!admin?.is_admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [target] = await sql`
    SELECT id, email, is_admin FROM users WHERE email = ${targetEmail}
  ` as { id: string; email: string; is_admin: boolean }[]

  if (!target) return NextResponse.json({ error: 'User not found — they must have signed up first' }, { status: 404 })
  if (target.is_admin) return NextResponse.json({ error: 'User is already an admin' }, { status: 400 })

  await sql`UPDATE users SET is_admin = TRUE WHERE id = ${target.id}`

  await sql`
    INSERT INTO admin_logs (admin_id, action, target_id, details)
    VALUES (${adminId}, 'grant_admin', ${target.id}, ${JSON.stringify({ targetEmail })})
  `

  return NextResponse.json({ success: true, targetEmail })
}
