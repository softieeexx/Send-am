import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { Resend } from 'resend'
import { createPublicClient, http, defineChain } from 'viem'

const resend = new Resend(process.env.RESEND_API_KEY)
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://sendamapp.vercel.app'

const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.testnet.arc.network'] } },
  testnet: true,
})

const publicClient = createPublicClient({ chain: arcTestnet, transport: http('https://rpc.testnet.arc.network') })

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  await ensureTables()
  const sql = getDb()

  const due = await sql`
    SELECT st.id, st.user_id, st.to_input, st.to_address, st.amount, st.signed_tx,
           u.email, u.full_name
    FROM scheduled_transfers st
    JOIN users u ON u.id = st.user_id
    WHERE st.status = 'pending'
      AND st.signed_tx != ''
      AND st.scheduled_for <= NOW()
  ` as {
    id: string; user_id: string; to_input: string; to_address: string
    amount: string; signed_tx: string; email: string; full_name: string
  }[]

  if (due.length === 0) return NextResponse.json({ processed: 0 })

  let completed = 0
  let failed = 0

  for (const transfer of due) {
    try {
      const txHash = await publicClient.sendRawTransaction({
        serializedTransaction: transfer.signed_tx as `0x${string}`,
      })

      await sql`
        INSERT INTO transactions (user_id, usdc_amount, status, tx_hash, tx_type, to_address)
        VALUES (${transfer.user_id}, ${transfer.amount}, 'confirmed', ${txHash}, 'send', ${transfer.to_input})
        ON CONFLICT DO NOTHING
      `

      await sql`
        UPDATE scheduled_transfers SET status = 'completed', tx_hash = ${txHash}
        WHERE id = ${transfer.id}
      `

      if (transfer.email) {
        const usdcAmt = Number(transfer.amount).toFixed(2)
        await resend.emails.send({
          from: 'SendAM <notifications@sendamapp.vercel.app>',
          to: transfer.email,
          subject: `Your scheduled transfer of ${usdcAmt} USDC has been sent`,
          html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0d0d0d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0d0d0d;padding:40px 0">
    <tr><td align="center">
      <table width="480" cellpadding="0" cellspacing="0" style="background:#161616;border-radius:16px;border:1px solid #2a2a2a;overflow:hidden;max-width:480px">
        <tr>
          <td style="padding:28px 32px;border-bottom:1px solid #2a2a2a">
            <span style="font-weight:900;font-size:20px;color:#fff;letter-spacing:-0.5px">
              Send<span style="color:#53745f">AM</span>
            </span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px">
            <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.15em;text-transform:uppercase;color:#666;font-family:monospace">Scheduled Transfer</p>
            <h2 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#fff">Transfer sent successfully</h2>
            <p style="margin:0 0 24px;font-size:14px;color:#888;line-height:1.6">
              Hi ${transfer.full_name || 'there'}, your scheduled USDC transfer has been automatically executed on-chain.
            </p>
            <div style="background:#1e1e1e;border:1px solid #2a2a2a;border-radius:12px;padding:20px;margin-bottom:24px">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#666;font-size:12px;padding-bottom:10px">Amount</td>
                  <td align="right" style="color:#fff;font-size:14px;font-weight:700;font-family:monospace;padding-bottom:10px">${usdcAmt} USDC</td>
                </tr>
                <tr>
                  <td style="color:#666;font-size:12px;border-top:1px solid #2a2a2a;padding-top:10px">To</td>
                  <td align="right" style="color:#aaa;font-size:12px;font-family:monospace;border-top:1px solid #2a2a2a;padding-top:10px;word-break:break-all">${transfer.to_input}</td>
                </tr>
                <tr>
                  <td style="color:#666;font-size:12px;border-top:1px solid #2a2a2a;padding-top:10px">Tx hash</td>
                  <td align="right" style="color:#aaa;font-size:11px;font-family:monospace;border-top:1px solid #2a2a2a;padding-top:10px;word-break:break-all">${txHash}</td>
                </tr>
              </table>
            </div>
            <a href="https://testnet.arcscan.app/tx/${txHash}" style="display:block;background:#53745f;color:#fff;text-align:center;padding:14px 24px;border-radius:10px;font-weight:600;font-size:14px;text-decoration:none">
              View on ArcScan →
            </a>
            <p style="margin:16px 0 0;font-size:11px;color:#555;text-align:center">
              You can view this transfer in your transaction history on the dashboard.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 32px;border-top:1px solid #2a2a2a">
            <p style="margin:0;font-size:11px;color:#444;text-align:center">
              SendAM · Built on Arc · Nigeria USDC Offramp
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
        }).catch(() => {})
      }

      completed++
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      await sql`
        UPDATE scheduled_transfers SET status = 'failed', error_msg = ${msg}
        WHERE id = ${transfer.id}
      `
      failed++
    }
  }

  return NextResponse.json({ processed: due.length, completed, failed })
}
