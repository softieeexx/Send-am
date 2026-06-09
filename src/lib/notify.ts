// Sends an email notification to a user if they have the relevant pref enabled.
// Requires RESEND_API_KEY in env. Fails silently if not configured.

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

const SUBJECTS: Record<NotifType, string> = {
  trade_confirmed:  'Trade confirmed',
  payout_sent:      'NGN payout initiated',
  payout_complete:  'Payout complete',
  deposit_received: 'USDC received',
}

export async function maybeSendNotification(payload: NotifPayload) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return

  const sql = getDb()

  const [row] = await sql`
    SELECT trade_confirmed, payout_sent, payout_complete, deposit_received
    FROM notification_prefs WHERE user_id = ${payload.userId}
  ` as { trade_confirmed: boolean; payout_sent: boolean; payout_complete: boolean; deposit_received: boolean }[]

  // All types default to ON; only skip if user explicitly disabled
  if (row) {
    if (payload.type === 'trade_confirmed'  && !row.trade_confirmed)  return
    if (payload.type === 'payout_sent'      && !row.payout_sent)      return
    if (payload.type === 'payout_complete'  && !row.payout_complete)  return
    if (payload.type === 'deposit_received' && !row.deposit_received) return
  }

  const bodies: Record<NotifType, string> = {
    trade_confirmed:  `Your sell of ${payload.usdcAmount} USDC has been confirmed on-chain.${payload.txHash ? ` Tx: ${payload.txHash}` : ''}`,
    payout_sent:      `Your NGN payout of ₦${(payload.ngnAmount ?? 0).toLocaleString('en-NG')} has been initiated to ${payload.bankName ?? 'your bank'}. It should arrive within minutes.`,
    payout_complete:  `Your NGN payout of ₦${(payload.ngnAmount ?? 0).toLocaleString('en-NG')} has been deposited to ${payload.bankName ?? 'your bank'}.`,
    deposit_received: `${payload.usdcAmount} USDC has been deposited to your SendAM wallet.${payload.txHash ? ` Tx: ${payload.txHash}` : ''}`,
  }

  try {
    const { Resend } = await import('resend')
    const resend = new Resend(apiKey)
    await resend.emails.send({
      from: 'SendAM <notify@sendAM.xyz>',
      to: payload.email,
      subject: `${SUBJECTS[payload.type]} — SendAM`,
      text: `${bodies[payload.type]}\n\nView history: https://send-am-app.vercel.app/history`,
    })
  } catch {}
}
