import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

async function sendViaTwilio(to: string, body: string) {
  const sid   = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN
  const from  = process.env.TWILIO_PHONE_NUMBER
  if (!sid || !token || !from) throw new Error('Twilio not configured')

  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ From: from, To: to, Body: body }).toString(),
    }
  )
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message ?? 'Twilio error')
  }
}

export async function POST(req: NextRequest) {
  const { userId, phone } = await req.json()
  if (!userId || !phone) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  // Rate-limit: block if a non-expired OTP was sent in the last 60s
  const recent = await sql`
    SELECT id FROM phone_otps
    WHERE user_id = ${userId} AND phone = ${phone} AND used = FALSE
      AND expires_at > NOW() AND created_at > NOW() - INTERVAL '60 seconds'
    LIMIT 1
  `
  if (recent.length > 0) {
    return NextResponse.json({ error: 'Please wait before requesting another code.' }, { status: 429 })
  }

  const otp = generateOtp()
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()

  // Invalidate previous unused OTPs for this user+phone
  await sql`
    UPDATE phone_otps SET used = TRUE
    WHERE user_id = ${userId} AND phone = ${phone} AND used = FALSE
  `

  await sql`
    INSERT INTO phone_otps (user_id, phone, otp, expires_at)
    VALUES (${userId}, ${phone}, ${otp}, ${expiresAt})
  `

  try {
    await sendViaTwilio(phone, `Your SendAM verification code is: ${otp}. Valid for 10 minutes.`)
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to send SMS' },
      { status: 502 }
    )
  }

  return NextResponse.json({ ok: true })
}
