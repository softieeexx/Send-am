import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await ensureTables()
  const sql = getDb()

  const [admin] = await sql`SELECT is_admin FROM users WHERE id = ${userId}` as { is_admin: boolean }[]
  if (!admin?.is_admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const logs = await sql`
    SELECT al.id, al.action, al.target_id, al.details, al.created_at,
           u.email AS admin_email, u.full_name AS admin_name
    FROM admin_logs al
    LEFT JOIN users u ON u.id = al.admin_id
    ORDER BY al.created_at DESC
    LIMIT 100
  `

  return NextResponse.json(logs)
}
