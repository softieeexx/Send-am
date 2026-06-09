import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'

const arcTestnet = {
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.testnet.arc.network'] }, public: { http: ['https://rpc.testnet.arc.network'] } },
} as const

export async function POST(req: NextRequest) {
  const { adminId, toAddress, amount } = await req.json()
  if (!adminId || !toAddress || !amount) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const sql = getDb()

  const [admin] = await sql`SELECT is_admin FROM users WHERE id = ${adminId}` as { is_admin: boolean }[]
  if (!admin?.is_admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const privKey = process.env.ARC_DEPLOYER_PRIVATE_KEY
  if (!privKey) return NextResponse.json({ error: 'Protocol wallet not configured' }, { status: 500 })

  try {
    const account = privateKeyToAccount(privKey as `0x${string}`)
    const client = createWalletClient({
      account,
      chain: arcTestnet,
      transport: http('https://rpc.testnet.arc.network'),
    })

    // Convert USDC float → wei (Arc native token uses 10^18 precision)
    const weiAmount = BigInt(Math.round(Number(amount) * 1_000_000)) * BigInt('1000000000000')

    const hash = await client.sendTransaction({
      to: toAddress as `0x${string}`,
      value: weiAmount,
    })

    await sql`
      INSERT INTO admin_logs (admin_id, action, target_id, details)
      VALUES (
        ${adminId}, 'withdraw_fees', '',
        ${JSON.stringify({ toAddress, amount: Number(amount), txHash: hash })}
      )
    `

    return NextResponse.json({ success: true, txHash: hash })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Withdrawal failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
