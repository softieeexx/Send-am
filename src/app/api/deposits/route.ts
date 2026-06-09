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

  // Fetch the last known deposit tx_hash so we can stop early once we hit it
  const existing = await sql`
    SELECT tx_hash FROM transactions
    WHERE user_id = ${userId} AND tx_type = 'deposit' AND tx_hash != ''
    ORDER BY created_at DESC LIMIT 1
  ` as { tx_hash: string }[]
  const lastKnownHash = existing[0]?.tx_hash ?? ''

  // Query ArcScan for all incoming transactions to this address
  const url = `${ARCSCAN}?module=account&action=txlist&address=${walletAddress}&sort=desc&page=1&offset=50`
  let arcTxs: Record<string, string>[] = []
  try {
    const res = await fetch(url, { next: { revalidate: 0 } })
    const data = await res.json()
    // Accept results regardless of top-level status — Arc testnet sometimes
    // returns status:'0' even when result contains valid transactions.
    if (Array.isArray(data.result) && data.result.length > 0) {
      arcTxs = data.result
    }
  } catch {
    return NextResponse.json({ synced: 0 })
  }

  // Filter: incoming (to == walletAddress) with non-zero value.
  // Arc testnet sets isError:"1" on many valid transfers, so we rely on
  // value > 0 rather than isError to determine a real deposit.
  const addr = walletAddress.toLowerCase()
  const incoming = arcTxs.filter(tx =>
    tx.to?.toLowerCase() === addr &&
    BigInt(tx.value ?? '0') > BigInt(0) &&
    tx.hash !== lastKnownHash
  )

  if (incoming.length === 0) return NextResponse.json({ synced: 0 })

  // Get all tx_hashes we already have to avoid duplicates
  const knownHashes = await sql`
    SELECT tx_hash FROM transactions WHERE user_id = ${userId} AND tx_hash != ''
  ` as { tx_hash: string }[]
  const knownSet = new Set(knownHashes.map(r => r.tx_hash))

  const toInsert = incoming.filter(tx => !knownSet.has(tx.hash))
  if (toInsert.length === 0) return NextResponse.json({ synced: 0 })

  // Ensure user row exists — deposits FK-reference users(id), so upsert a stub
  await sql`
    INSERT INTO users (id) VALUES (${userId})
    ON CONFLICT (id) DO NOTHING
  `

  // Look up user email once for notifications
  const [userRow] = await sql`
    SELECT email FROM users WHERE id = ${userId}
  ` as { email: string }[]
  const userEmail = userRow?.email ?? ''

  // Insert each deposit — value is in wei (10^18), divide to get USDC
  let synced = 0
  for (const tx of toInsert) {
    try {
      const rawWei = BigInt(tx.value ?? '0')
      const microUsdc = rawWei / BigInt('1000000000000')
      const usdcAmount = Number(microUsdc) / 1_000_000
      const createdAt = new Date(Number(tx.timeStamp) * 1000).toISOString()
      const fromAddr = tx.from ?? ''

      await sql`
        INSERT INTO transactions
          (user_id, usdc_amount, ngn_amount, status, tx_hash, tx_type, to_address, created_at, updated_at)
        SELECT ${userId}, ${usdcAmount}, 0, 'completed', ${tx.hash}, 'deposit', ${fromAddr}, ${createdAt}, ${createdAt}
        WHERE NOT EXISTS (
          SELECT 1 FROM transactions WHERE tx_hash = ${tx.hash} AND user_id = ${userId}
        )
      `
      synced++

      // Notify the user of the incoming deposit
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
      console.error('[deposits] insert failed for tx', tx.hash, err)
    }
  }

  return NextResponse.json({ synced })
}
