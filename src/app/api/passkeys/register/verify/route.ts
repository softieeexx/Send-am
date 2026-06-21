import { NextRequest, NextResponse } from 'next/server'
import { verifyRegistrationResponse } from '@simplewebauthn/server'
import type { RegistrationResponseJSON } from '@simplewebauthn/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { getRpConfig, consumeChallenge } from '@/lib/webauthn'

export async function POST(req: NextRequest) {
  const { userId, response, deviceName, challenge } = await req.json() as {
    userId: string
    response: RegistrationResponseJSON
    deviceName: string
    challenge: string
  }
  if (!userId || !response || !challenge) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const { rpID, origin } = getRpConfig(req)

  const stored = await consumeChallenge(challenge)
  if (!stored || stored.user_id !== userId) {
    return NextResponse.json({ error: 'Invalid or expired challenge' }, { status: 400 })
  }

  let verification
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    })
  } catch (e) {
    return NextResponse.json({ error: 'Verification failed' }, { status: 400 })
  }

  if (!verification.verified || !verification.registrationInfo) {
    return NextResponse.json({ error: 'Registration not verified' }, { status: 400 })
  }

  const { credential } = verification.registrationInfo
  const sql = getDb()

  // Store as base64url strings
  const credentialId = Buffer.from(credential.id).toString('base64url')
  const publicKey = Buffer.from(credential.publicKey).toString('base64url')

  const [row] = await sql`
    INSERT INTO user_passkeys (user_id, credential_id, public_key, counter, device_name)
    VALUES (${userId}, ${credentialId}, ${publicKey}, ${credential.counter}, ${deviceName || 'Passkey'})
    RETURNING id, device_name, created_at
  ` as { id: string; device_name: string; created_at: string }[]

  return NextResponse.json({ ok: true, passkey: row })
}
