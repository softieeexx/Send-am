import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { maybeSendNotification } from '@/lib/notify'

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  const limit = parseInt(req.nextUrl.searchParams.get('limit') ?? '20', 10)
  const status = req.nextUrl.searchParams.get('status') // optional filter
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = status
    ? await sql`
        SELECT id, usdc_amount, ngn_amount, status, bank_name, account_tail,
               tx_hash, payout_ref, created_at,
               COALESCE(tx_type, 'sell') AS tx_type,
               COALESCE(to_address, '') AS to_address
        FROM transactions
        WHERE user_id = ${userId} AND status = ${status}
        ORDER BY created_at DESC LIMIT ${limit}
      ` as Record<string, unknown>[]
    : await sql`
        SELECT id, usdc_amount, ngn_amount, status, bank_name, account_tail,
               tx_hash, payout_ref, created_at,
               COALESCE(tx_type, 'sell') AS tx_type,
               COALESCE(to_address, '') AS to_address
        FROM transactions
        WHERE user_id = ${userId}
        ORDER BY created_at DESC LIMIT ${limit}
      ` as Record<string, unknown>[]

  return NextResponse.json(rows)
}

export async function POST(req: NextRequest) {
  const { userId, usdcAmount, ngnAmount, bankName, accountTail, txHash, txType, toAddress } = await req.json()
  if (!userId || !usdcAmount) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const type = txType === 'send' ? 'send' : 'sell'
  const rows = await sql`
    INSERT INTO transactions (user_id, usdc_amount, ngn_amount, status, bank_name, account_tail, tx_hash, tx_type, to_address)
    VALUES (
      ${userId}, ${usdcAmount}, ${ngnAmount ?? 0}, 'completed',
      ${bankName ?? ''}, ${accountTail ?? ''}, ${txHash ?? ''},
      ${type}, ${toAddress ?? ''}
    )
    RETURNING id
  ` as Record<string, unknown>[]

  // Fire email notification — look up user email from DB
  const [userRow] = await sql`
    SELECT email FROM users WHERE id = ${userId}
  ` as { email: string }[]

  if (userRow?.email) {
    maybeSendNotification({
      userId,
      email: userRow.email,
      type: 'trade_confirmed',
      usdcAmount: Number(usdcAmount),
      ngnAmount: Number(ngnAmount ?? 0),
      txHash: txHash ?? '',
      bankName: bankName ?? '',
    }).catch(() => {})
  }

  return NextResponse.json({ id: rows[0].id })
}
