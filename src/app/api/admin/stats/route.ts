import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { privateKeyToAccount } from 'viem/accounts'

const ARC_RPC = 'https://rpc.testnet.arc.network'

type Sql = ReturnType<typeof getDb>

async function guardAdmin(sql: Sql, userId: string): Promise<boolean> {
  const [row] = await sql`SELECT is_admin FROM users WHERE id = ${userId}` as { is_admin: boolean }[]
  return !!row?.is_admin
}

async function getBalance(address: string): Promise<number> {
  try {
    const res = await fetch(ARC_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [address, 'latest'] }),
    })
    const data = await res.json()
    const raw = BigInt(data.result ?? '0x0')
    const micro = raw / BigInt('1000000000000')
    return Number(micro) / 1_000_000
  } catch { return 0 }
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  await ensureTables()
  const sql = getDb()

  if (!await guardAdmin(sql, userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [userCount] = await sql`SELECT COUNT(*)::int AS count FROM users` as { count: number }[]

  const [txStats] = await sql`
    SELECT
      COUNT(*)::int                                                                  AS total_txs,
      COALESCE(SUM(usdc_amount), 0)::float                                          AS total_usdc,
      COALESCE(SUM(ngn_amount), 0)::float                                           AS total_ngn,
      COALESCE(SUM(
        CASE WHEN COALESCE(tx_type,'sell') = 'sell' AND status = 'completed'
             THEN usdc_amount * 0.015 ELSE 0 END
      ), 0)::float                                                                   AS fees_usdc,
      COUNT(CASE WHEN status = 'pending'    THEN 1 END)::int                        AS pending,
      COUNT(CASE WHEN status = 'processing' THEN 1 END)::int                        AS processing,
      COUNT(CASE WHEN status = 'completed'  THEN 1 END)::int                        AS completed,
      COUNT(CASE WHEN status = 'failed'     THEN 1 END)::int                        AS failed,
      COUNT(CASE WHEN COALESCE(tx_type,'sell') = 'sell'    THEN 1 END)::int         AS sells,
      COUNT(CASE WHEN COALESCE(tx_type,'sell') = 'send'    THEN 1 END)::int         AS sends,
      COUNT(CASE WHEN COALESCE(tx_type,'sell') = 'deposit' THEN 1 END)::int         AS deposits
    FROM transactions
  ` as Record<string, number>[]

  const recentTxs = await sql`
    SELECT t.id, t.user_id, t.usdc_amount, t.ngn_amount, t.status,
           COALESCE(t.tx_type, 'sell') AS tx_type,
           t.bank_name, t.tx_hash, t.created_at, u.email
    FROM transactions t
    LEFT JOIN users u ON u.id = t.user_id
    ORDER BY t.created_at DESC
    LIMIT 25
  `

  // Protocol wallet info
  let protocolAddress = ''
  let protocolBalance = 0
  const privKey = process.env.ARC_DEPLOYER_PRIVATE_KEY
  if (privKey) {
    try {
      const account = privateKeyToAccount(privKey as `0x${string}`)
      protocolAddress = account.address
      protocolBalance = await getBalance(protocolAddress)
    } catch {}
  }

  return NextResponse.json({
    users: userCount?.count ?? 0,
    txStats: txStats ?? {},
    recentTxs,
    protocolAddress,
    protocolBalance,
  })
}
