import { NextRequest, NextResponse } from 'next/server'

const ARC_RPC = 'https://rpc.testnet.arc.network'

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address')
  if (!address) return NextResponse.json({ error: 'Missing address' }, { status: 400 })

  try {
    const res = await fetch(ARC_RPC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1,
        method: 'eth_getBalance',
        params: [address, 'latest'],
      }),
    })
    const data = await res.json()
    const raw = parseInt(data.result ?? '0x0', 16)
    return NextResponse.json({ balance: raw / 1e6 })
  } catch {
    return NextResponse.json({ balance: 0 })
  }
}
