import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

// Check whether a user (by userId or email) has any passkeys registered
export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  const email  = req.nextUrl.searchParams.get('email')
  if (!userId && !email) return NextResponse.json({ hasPasskey: false })

  await ensureTables()
  const sql = getDb()

  if (userId) {
    const [row] = await sql`
      SELECT COUNT(*) AS cnt FROM user_passkeys WHERE user_id = ${userId}
    ` as { cnt: string }[]
    return NextResponse.json({ hasPasskey: parseInt(row.cnt) > 0 })
  }

  // Lookup by email
  const [user] = await sql`SELECT id FROM users WHERE email = ${email}` as { id: string }[]
  if (!user) return NextResponse.json({ hasPasskey: false })
  const [row] = await sql`
    SELECT COUNT(*) AS cnt FROM user_passkeys WHERE user_id = ${user.id}
  ` as { cnt: string }[]
  return NextResponse.json({ hasPasskey: parseInt(row.cnt) > 0, userId: user.id })
}
