import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  const [row] = await sql`
    SELECT trade_confirmed, payout_sent, payout_complete, rate_alerts
    FROM notification_prefs WHERE user_id = ${userId}
  ` as { trade_confirmed: boolean; payout_sent: boolean; payout_complete: boolean; rate_alerts: boolean }[]

  // Return defaults if no prefs exist yet
  return NextResponse.json(row ?? {
    trade_confirmed: true,
    payout_sent: true,
    payout_complete: true,
    rate_alerts: false,
  })
}

export async function POST(req: NextRequest) {
  const { userId, tradeConfirmed, payoutSent, payoutComplete, rateAlerts } = await req.json()
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  await sql`
    INSERT INTO notification_prefs (user_id, trade_confirmed, payout_sent, payout_complete, rate_alerts, updated_at)
    VALUES (${userId}, ${!!tradeConfirmed}, ${!!payoutSent}, ${!!payoutComplete}, ${!!rateAlerts}, NOW())
    ON CONFLICT (user_id) DO UPDATE SET
      trade_confirmed = EXCLUDED.trade_confirmed,
      payout_sent     = EXCLUDED.payout_sent,
      payout_complete = EXCLUDED.payout_complete,
      rate_alerts     = EXCLUDED.rate_alerts,
      updated_at      = NOW()
  `

  return NextResponse.json({ ok: true })
}
