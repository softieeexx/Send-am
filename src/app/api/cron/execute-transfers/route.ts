import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://sendamapp.vercel.app'

export async function GET(req: NextRequest) {
  // Verify this is a legitimate Vercel cron call
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  await ensureTables()
  const sql = getDb()

  // Find all pending transfers whose scheduled_for is now or in the past
  const due = await sql`
    SELECT st.id, st.user_id, st.to_input, st.to_address, st.amount, st.send_type,
           st.scheduled_for, st.from_address,
           u.email, u.full_name
    FROM scheduled_transfers st
    JOIN users u ON u.id = st.user_id
    WHERE st.status = 'pending'
      AND st.scheduled_for <= NOW()
  ` as {
    id: string; user_id: string; to_input: string; to_address: string
    amount: string; send_type: string; scheduled_for: string
    from_address: string; email: string; full_name: string
  }[]

  if (due.length === 0) return NextResponse.json({ processed: 0 })

  let notified = 0
  for (const transfer of due) {
    if (!transfer.email) continue

    const usdcAmt = Number(transfer.amount).toFixed(2)
    const recipient = transfer.to_input
    const executeUrl = `${APP_URL}/dashboard`

    try {
      await resend.emails.send({
        from: 'SendAM <notifications@sendamapp.vercel.app>',
        to: transfer.email,
        subject: `Your scheduled transfer of ${usdcAmt} USDC is ready`,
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
            <h2 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#fff">Your transfer is ready to send</h2>
            <p style="margin:0 0 24px;font-size:14px;color:#888;line-height:1.6">
              Hi ${transfer.full_name || 'there'}, your scheduled USDC transfer is due. Tap below to confirm and send it now.
            </p>
            <div style="background:#1e1e1e;border:1px solid #2a2a2a;border-radius:12px;padding:20px;margin-bottom:24px">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#666;font-size:12px;padding-bottom:10px">Amount</td>
                  <td align="right" style="color:#fff;font-size:14px;font-weight:700;font-family:monospace;padding-bottom:10px">${usdcAmt} USDC</td>
                </tr>
                <tr>
                  <td style="color:#666;font-size:12px;border-top:1px solid #2a2a2a;padding-top:10px">To</td>
                  <td align="right" style="color:#aaa;font-size:12px;font-family:monospace;border-top:1px solid #2a2a2a;padding-top:10px;word-break:break-all">${recipient}</td>
                </tr>
              </table>
            </div>
            <a href="${executeUrl}" style="display:block;background:#53745f;color:#fff;text-align:center;padding:14px 24px;border-radius:10px;font-weight:600;font-size:14px;text-decoration:none">
              Go to dashboard to confirm →
            </a>
            <p style="margin:16px 0 0;font-size:11px;color:#555;text-align:center">
              This transfer will be cancelled automatically in 24 hours if not confirmed.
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
      })

      await sql`
        UPDATE scheduled_transfers SET status = 'notified'
        WHERE id = ${transfer.id}
      `
      notified++
    } catch {}
  }

  // Auto-cancel notified transfers older than 24 hours
  await sql`
    UPDATE scheduled_transfers SET status = 'cancelled'
    WHERE status = 'notified'
      AND scheduled_for < NOW() - INTERVAL '24 hours'
  `

  return NextResponse.json({ processed: due.length, notified })
}
