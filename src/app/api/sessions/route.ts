import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

const SESSION_IDLE_MS = 30 * 24 * 60 * 60 * 1000 // prune sessions older than 30 days

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  // Prune stale sessions first
  const cutoff = new Date(Date.now() - SESSION_IDLE_MS).toISOString()
  await sql`DELETE FROM user_sessions WHERE user_id = ${userId} AND last_seen < ${cutoff}`

  const sessions = await sql`
    SELECT id, user_agent, ip, created_at, last_seen
    FROM user_sessions WHERE user_id = ${userId}
    ORDER BY last_seen DESC
  `

  return NextResponse.json(sessions)
}

export async function POST(req: NextRequest) {
  const { userId, sessionId, userAgent, ip } = await req.json()
  if (!userId || !sessionId) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  // Ensure user row exists
  await sql`INSERT INTO users (id) VALUES (${userId}) ON CONFLICT (id) DO NOTHING`

  await sql`
    INSERT INTO user_sessions (id, user_id, user_agent, ip, created_at, last_seen)
    VALUES (${sessionId}, ${userId}, ${userAgent ?? ''}, ${ip ?? ''}, NOW(), NOW())
    ON CONFLICT (id) DO UPDATE SET last_seen = NOW(), user_agent = EXCLUDED.user_agent
  `

  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const { userId, sessionId } = await req.json()
  if (!userId || !sessionId) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  await sql`DELETE FROM user_sessions WHERE id = ${sessionId} AND user_id = ${userId}`

  return NextResponse.json({ ok: true })
}
