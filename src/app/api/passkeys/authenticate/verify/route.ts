import { NextRequest, NextResponse } from 'next/server'
import { verifyAuthenticationResponse } from '@simplewebauthn/server'
import type { AuthenticationResponseJSON } from '@simplewebauthn/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { getRpConfig, consumeChallenge } from '@/lib/webauthn'

export async function POST(req: NextRequest) {
  const { response, challenge } = await req.json() as {
    response: AuthenticationResponseJSON
    challenge: string
  }
  if (!response || !challenge) {
    return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  }

  await ensureTables()
  const { rpID, origin } = getRpConfig(req)

  const stored = await consumeChallenge(challenge)
  if (!stored) {
    return NextResponse.json({ error: 'Invalid or expired challenge' }, { status: 400 })
  }

  const sql = getDb()
  const credentialId = response.id

  const [passkey] = await sql`
    SELECT p.id, p.credential_id, p.public_key, p.counter, p.user_id
    FROM user_passkeys p
    WHERE p.credential_id = ${credentialId}
  ` as { id: string; credential_id: string; public_key: string; counter: number; user_id: string }[]

  if (!passkey) {
    return NextResponse.json({ error: 'Passkey not found' }, { status: 404 })
  }

  let verification
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: passkey.credential_id,
        publicKey: Buffer.from(passkey.public_key, 'base64url'),
        counter: passkey.counter,
      },
    })
  } catch (e) {
    return NextResponse.json({ error: 'Verification failed' }, { status: 400 })
  }

  if (!verification.verified) {
    return NextResponse.json({ error: 'Not verified' }, { status: 400 })
  }

  // Update counter to prevent replay attacks
  await sql`
    UPDATE user_passkeys
    SET counter = ${verification.authenticationInfo.newCounter}
    WHERE id = ${passkey.id}
  `

  // Look up user email for sign-in flow
  const [userRow] = await sql`
    SELECT email FROM users WHERE id = ${passkey.user_id}
  ` as { email: string }[]

  return NextResponse.json({ ok: true, userId: passkey.user_id, email: userRow?.email ?? null })
}
