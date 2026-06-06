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
    // Arc uses standard EVM 10^18 wei. Use BigInt constructor (not literals) to stay
    // within tsconfig target ES2017 while avoiding float precision loss.
    const raw = BigInt(data.result ?? '0x0')
    const microUsdc = raw / BigInt('1000000000000') // ÷10^12 → 6 decimal places remain
    const balance = Number(microUsdc) / 1_000_000   // final USDC float
    return NextResponse.json({ balance })
  } catch {
    return NextResponse.json({ balance: 0 })
  }
}
