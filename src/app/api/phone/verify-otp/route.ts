import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

export async function POST(req: NextRequest) {
  const { userId, phone, otp } = await req.json()
  if (!userId || !phone || !otp) return NextResponse.json({ error: 'Missing params' }, { status: 400 })

  await ensureTables()
  const sql = getDb()

  const rows = await sql`
    SELECT id FROM phone_otps
    WHERE user_id = ${userId}
      AND phone   = ${phone}
      AND otp     = ${otp}
      AND used    = FALSE
      AND expires_at > NOW()
    ORDER BY created_at DESC
    LIMIT 1
  `

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Invalid or expired code.' }, { status: 400 })
  }

  const otpId = (rows[0] as { id: string }).id

  // Mark OTP as used and update user's phone + phone_verified
  await Promise.all([
    sql`UPDATE phone_otps SET used = TRUE WHERE id = ${otpId}`,
    sql`
      UPDATE users SET phone = ${phone}, phone_verified = TRUE, updated_at = NOW()
      WHERE id = ${userId}
    `,
  ])

  return NextResponse.json({ ok: true })
}
