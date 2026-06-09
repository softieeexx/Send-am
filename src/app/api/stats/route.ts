import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET() {
  try {
    await ensureTables()
    const sql = getDb()

    const [userRow] = await sql`
      SELECT COUNT(*)::int AS count FROM users
    ` as { count: number }[]

    const [volRow] = await sql`
      SELECT COALESCE(SUM(usdc_amount), 0)::float AS total
      FROM transactions
      WHERE COALESCE(tx_type, 'sell') = 'sell' AND status = 'completed'
    ` as { total: number }[]

    return NextResponse.json({
      users: userRow?.count ?? 0,
      usdcOfframped: volRow?.total ?? 0,
    })
  } catch {
    return NextResponse.json({ users: 0, usdcOfframped: 0 })
  }
}
