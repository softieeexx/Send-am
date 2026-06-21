import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    SELECT id, to_input, to_address, amount, send_type, scheduled_for, status, created_at
    FROM scheduled_transfers
    WHERE user_id = ${userId} AND status IN ('pending', 'notified')
    ORDER BY scheduled_for ASC
  `
  return NextResponse.json(rows)
}

export async function POST(req: NextRequest) {
  const { userId, toInput, toAddress, amount, sendType, scheduledFor, fromAddress } = await req.json()
  if (!userId || !toInput || !amount || !scheduledFor) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()
  const rows = await sql`
    INSERT INTO scheduled_transfers
      (user_id, to_input, to_address, from_address, amount, send_type, scheduled_for)
    VALUES
      (${userId}, ${toInput}, ${toAddress ?? ''}, ${fromAddress ?? ''}, ${amount}, ${sendType ?? 'address'}, ${scheduledFor})
    RETURNING id
  `
  return NextResponse.json({ id: (rows[0] as { id: string }).id })
}

export async function PATCH(req: NextRequest) {
  const { transferId, signedTx } = await req.json()
  if (!transferId || !signedTx) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  await sql`
    UPDATE scheduled_transfers SET signed_tx = ${signedTx}
    WHERE id = ${transferId} AND status = 'pending'
  `
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const { userId, transferId } = await req.json()
  if (!userId || !transferId) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  await sql`
    UPDATE scheduled_transfers SET status = 'cancelled'
    WHERE id = ${transferId} AND user_id = ${userId} AND status = 'pending'
  `
  return NextResponse.json({ ok: true })
}
