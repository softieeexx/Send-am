import { getDb } from './db'

type NotifType = 'trade_confirmed' | 'payout_sent' | 'payout_complete' | 'deposit_received'

interface NotifPayload {
  userId: string
  email: string
  type: NotifType
  usdcAmount: number
  ngnAmount?: number
  txHash?: string
  bankName?: string
}

function fmt(n: number) {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 }).replace(/\.?0+$/, '')
}
function fmtNgn(n: number) {
  return `&#8358;${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function buildHtml(title: string, preheader: string, body: string, amountLine?: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f4ece5;font-family:Arial,Helvetica,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}&zwnj;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;&hairsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4ece5;">
<tr><td align="center" style="padding:40px 16px;">
  <table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;width:100%;">

    <tr>
      <td style="background:#231f20;padding:22px 32px;border-radius:14px 14px 0 0;">
        <span style="font-size:20px;font-weight:700;color:#fef8f5;letter-spacing:-0.5px;">SendAM</span>
      </td>
    </tr>

    <tr>
      <td style="background:#fef8f5;padding:32px;border-left:1px solid rgba(35,31,32,0.08);border-right:1px solid rgba(35,31,32,0.08);">
        <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#231f20;letter-spacing:-0.4px;line-height:1.2;">${title}</h1>
        ${amountLine ? `<p style="margin:0 0 20px;font-size:26px;font-weight:700;color:#53745f;letter-spacing:-0.5px;line-height:1.2;">${amountLine}</p>` : ''}
        <p style="margin:0 0 28px;font-size:15px;color:#53745f;line-height:1.7;">${body}</p>
        <a href="https://sendamapp.vercel.app/history"
           style="display:inline-block;background:#53745f;color:#fef8f5;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;font-weight:600;letter-spacing:-0.1px;">
          View in SendAM &#x2192;
        </a>
      </td>
    </tr>

    <tr>
      <td style="background:#ecddd5;padding:18px 32px;border-radius:0 0 14px 14px;border:1px solid rgba(35,31,32,0.08);border-top:none;">
        <p style="margin:0;font-size:12px;color:#8a9e8d;line-height:1.6;">
          You&#8217;re receiving this because email notifications are enabled on your
          <a href="https://sendamapp.vercel.app" style="color:#53745f;text-decoration:none;">SendAM</a> account.
          <a href="https://sendamapp.vercel.app/settings" style="color:#53745f;text-decoration:none;">Manage preferences</a>.
        </p>
      </td>
    </tr>

  </table>
</td></tr>
</table>
</body>
</html>`
}

const SUBJECTS: Record<NotifType, string> = {
  trade_confirmed:  'Trade confirmed',
  payout_sent:      'Payout initiated',
  payout_complete:  'Payout complete',
  deposit_received: 'USDC received',
}

function buildContent(payload: NotifPayload): { subject: string; html: string; text: string } {
  const { type, usdcAmount, ngnAmount, txHash, bankName } = payload
  const subject = `${SUBJECTS[type]} — SendAM`
  const txLine  = txHash ? `<br/><br/><span style="font-size:12px;color:#8a9e8d;font-family:monospace,monospace;">Tx: ${txHash}</span>` : ''
  const txText  = txHash ? ` Tx: ${txHash}` : ''

  switch (type) {
    case 'trade_confirmed': {
      const amountLine = ngnAmount && ngnAmount > 0
        ? `${fmt(usdcAmount)} USDC &#x2192; ${fmtNgn(ngnAmount)}`
        : `${fmt(usdcAmount)} USDC`
      const body = `Your trade has been confirmed on-chain and is now being processed. You'll get another notification once your NGN payout is sent.${txLine}`
      const text = `Your trade of ${fmt(usdcAmount)} USDC has been confirmed.${txText}\n\nView history: https://sendamapp.vercel.app/history`
      return { subject, html: buildHtml(SUBJECTS[type], subject, body, amountLine), text }
    }
    case 'deposit_received': {
      const body = `${fmt(usdcAmount)} USDC has arrived in your SendAM wallet and is ready to sell.${txLine}`
      const text = `${fmt(usdcAmount)} USDC has arrived in your SendAM wallet.${txText}\n\nView history: https://sendamapp.vercel.app/history`
      return { subject, html: buildHtml(SUBJECTS[type], subject, body, `${fmt(usdcAmount)} USDC`), text }
    }
    case 'payout_sent': {
      const amount = ngnAmount && ngnAmount > 0 ? fmtNgn(ngnAmount) : ''
      const body = `Your NGN payout${amount ? ` of ${amount}` : ''} has been initiated to ${bankName ?? 'your bank'}. It typically arrives within 1&#x2013;5 minutes.`
      const text = `Your NGN payout${amount ? ` of ${amount}` : ''} has been sent to ${bankName ?? 'your bank'}.\n\nView history: https://sendamapp.vercel.app/history`
      return { subject, html: buildHtml(SUBJECTS[type], subject, body, amount || undefined), text }
    }
    case 'payout_complete': {
      const amount = ngnAmount && ngnAmount > 0 ? fmtNgn(ngnAmount) : ''
      const body = `${amount ? `${amount} has` : 'Your payout has'} been deposited to ${bankName ?? 'your bank'}. That&#8217;s it &#x2014; all done.`
      const text = `${amount ? `${amount} has` : 'Your payout has'} been deposited to ${bankName ?? 'your bank'}.\n\nView history: https://sendamapp.vercel.app/history`
      return { subject, html: buildHtml(SUBJECTS[type], subject, body, amount || undefined), text }
    }
  }
}

export async function maybeSendNotification(payload: NotifPayload) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return

  const sql = getDb()

  const [row] = await sql`
    SELECT trade_confirmed, payout_sent, payout_complete, deposit_received
    FROM notification_prefs WHERE user_id = ${payload.userId}
  ` as { trade_confirmed: boolean; payout_sent: boolean; payout_complete: boolean; deposit_received: boolean }[]

  if (row) {
    if (payload.type === 'trade_confirmed'  && !row.trade_confirmed)  return
    if (payload.type === 'payout_sent'      && !row.payout_sent)      return
    if (payload.type === 'payout_complete'  && !row.payout_complete)  return
    if (payload.type === 'deposit_received' && !row.deposit_received) return
  }

  const { subject, html, text } = buildContent(payload)

  try {
    const { Resend } = await import('resend')
    const resend = new Resend(apiKey)
    await resend.emails.send({
      // Use onboarding@resend.dev until a custom domain is verified in Resend
      from: 'SendAM <onboarding@resend.dev>',
      to: payload.email,
      subject,
      html,
      text,
    })
  } catch (err) {
    console.error('[notify] send failed', payload.type, payload.userId, err)
  }
}
