import { NextResponse } from 'next/server'

const FALLBACK_RATE = 1670
const TTL = 60_000

let cached: { rate: number; ts: number } | null = null

export async function GET() {
  const now = Date.now()
  if (cached && now - cached.ts < TTL) {
    return NextResponse.json({ rate: cached.rate })
  }

  try {
    const res = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=usd-coin&vs_currencies=ngn',
      { cache: 'no-store' }
    )
    if (!res.ok) throw new Error(`CoinGecko ${res.status}`)
    const data = await res.json()
    const rate: unknown = data?.['usd-coin']?.ngn
    if (typeof rate !== 'number' || rate <= 0) throw new Error('Bad rate')
    cached = { rate, ts: now }
    return NextResponse.json({ rate })
  } catch {
    if (cached) return NextResponse.json({ rate: cached.rate })
    return NextResponse.json({ rate: FALLBACK_RATE })
  }
}
