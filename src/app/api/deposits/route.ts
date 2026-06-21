import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { maybeSendNotification } from '@/lib/notify'

const ARCSCAN = 'https://testnet.arcscan.app/api'

export async function POST(req: NextRequest) {
  const { userId, walletAddress } = await req.json()
  if (!userId || !walletAddress) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()

  // Query ArcScan for the last 50 transactions involving this address
  const url = `${ARCSCAN}?module=account&action=txlist&address=${walletAddress}&sort=desc&page=1&offset=50`
  let arcTxs: Record<string, string>[] = []
  try {
    const res = await fetch(url, { cache: 'no-store' })
    const data = await res.json()
    if (Array.isArray(data.result) && data.result.length > 0) {
      arcTxs = data.result
    }
  } catch (err) {
    console.error('[deposits] ArcScan fetch failed', err)
    return NextResponse.json({ synced: 0 })
  }

  // Keep only genuine incoming transfers (to this wallet, non-zero value).
  // Arc testnet marks many valid transfers as isError:"1", so we check value > 0 only.
  const addr = walletAddress.toLowerCase()
  const incoming = arcTxs.filter(tx =>
    tx.to?.toLowerCase() === addr &&
    BigInt(tx.value ?? '0') > BigInt(0)
  )

  if (incoming.length === 0) return NextResponse.json({ synced: 0 })

  // Ensure the user row exists (FK constraint)
  await sql`INSERT INTO users (id) VALUES (${userId}) ON CONFLICT (id) DO NOTHING`

  // Look up the user's email for notifications
  const [userRow] = await sql`
    SELECT email FROM users WHERE id = ${userId}
  ` as { email: string }[]
  const userEmail = userRow?.email ?? ''

  let synced = 0
  for (const tx of incoming) {
    try {
      const rawWei = BigInt(tx.value ?? '0')
      const usdcAmount = Number(rawWei / BigInt('1000000000000')) / 1_000_000
      const createdAt = new Date(Number(tx.timeStamp) * 1000).toISOString()
      const fromAddr = tx.from ?? ''

      // ON CONFLICT DO NOTHING uses the unique index on (user_id, tx_hash)
      const rows = await sql`
        INSERT INTO transactions
          (user_id, usdc_amount, ngn_amount, status, tx_hash, tx_type, to_address, created_at, updated_at)
        VALUES
          (${userId}, ${usdcAmount}, 0, 'completed', ${tx.hash}, 'deposit', ${fromAddr}, ${createdAt}, ${createdAt})
        ON CONFLICT (user_id, tx_hash) WHERE tx_hash != '' AND tx_type = 'deposit' DO NOTHING
        RETURNING id
      ` as { id: string }[]

      if (rows.length === 0) continue // already in DB

      synced++

      if (userEmail) {
        maybeSendNotification({
          userId,
          email: userEmail,
          type: 'deposit_received',
          usdcAmount,
          txHash: tx.hash,
        }).catch(() => {})
      }
    } catch (err) {
      console.error('[deposits] insert failed', tx.hash, err)
    }
  }

  return NextResponse.json({ synced })
}
