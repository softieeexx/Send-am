import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

const BOOTSTRAP_ADMIN = 'softieeexxxx@gmail.com'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  const email  = req.nextUrl.searchParams.get('email') ?? ''
  if (!userId) return NextResponse.json({ isAdmin: false })

  await ensureTables()
  const sql = getDb()

  // Ensure user row exists and sync email if we have it
  await sql`INSERT INTO users (id) VALUES (${userId}) ON CONFLICT (id) DO NOTHING`
  if (email) {
    await sql`
      UPDATE users SET email = ${email}
      WHERE id = ${userId} AND (email IS NULL OR email = '')
    `
  }

  const [user] = await sql`
    SELECT email, is_admin FROM users WHERE id = ${userId}
  ` as { email: string | null; is_admin: boolean }[]

  if (!user) return NextResponse.json({ isAdmin: false })

  // Auto-promote bootstrap admin on first check
  if (user.email === BOOTSTRAP_ADMIN && !user.is_admin) {
    await sql`UPDATE users SET is_admin = TRUE WHERE id = ${userId}`
    return NextResponse.json({ isAdmin: true })
  }

  return NextResponse.json({ isAdmin: !!user.is_admin })
}
