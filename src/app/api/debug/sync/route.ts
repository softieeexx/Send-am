import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

const ARCSCAN = 'https://testnet.arcscan.app/api'

// Debug endpoint — returns raw ArcScan data + DB state for a wallet.
// Usage: GET /api/debug/sync?userId=...&walletAddress=...
export async function GET(req: NextRequest) {
  const walletAddress = req.nextUrl.searchParams.get('walletAddress') ?? ''
  const userId        = req.nextUrl.searchParams.get('userId') ?? ''
  if (!walletAddress) return NextResponse.json({ error: 'Missing walletAddress' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  // Query ArcScan
  const url = `${ARCSCAN}?module=account&action=txlist&address=${walletAddress}&sort=desc&page=1&offset=20`
  let arcRaw: unknown = null
  let arcError: string | null = null
  let incoming: unknown[] = []
  try {
    const res = await fetch(url, { cache: 'no-store' })
    arcRaw = await res.json()
    const data = arcRaw as { result?: unknown[] }
    if (Array.isArray(data?.result)) {
      const addr = walletAddress.toLowerCase()
      incoming = data.result.filter((tx: any) =>
        tx.to?.toLowerCase() === addr && BigInt(tx.value ?? '0') > BigInt(0)
      )
    }
  } catch (e) {
    arcError = String(e)
  }

  // DB deposits for this user
  let dbDeposits: unknown[] = []
  if (userId) {
    dbDeposits = await sql`
      SELECT id, usdc_amount, tx_hash, created_at
      FROM transactions WHERE user_id = ${userId} AND tx_type = 'deposit'
      ORDER BY created_at DESC LIMIT 20
    ` as unknown[]
  }

  return NextResponse.json({
    walletAddress,
    arcscanUrl: url,
    arcError,
    incomingCount: incoming.length,
    incomingTxs: (incoming as any[]).map(tx => ({
      hash: tx.hash,
      from: tx.from,
      value: tx.value,
      usdc: Number(BigInt(tx.value ?? '0') / BigInt('1000000000000')) / 1_000_000,
      timeStamp: tx.timeStamp,
      isError: tx.isError,
    })),
    dbDepositCount: dbDeposits.length,
    dbDeposits,
  })
}
