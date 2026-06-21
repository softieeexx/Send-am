import { NextRequest, NextResponse } from 'next/server'
import { generateRegistrationOptions } from '@simplewebauthn/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { getRpConfig, saveChallenge } from '@/lib/webauthn'

export async function POST(req: NextRequest) {
  const { userId, deviceName } = await req.json()
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

  await ensureTables()
  const sql = getDb()
  const { rpName, rpID } = getRpConfig(req)

  // Fetch existing credentials to exclude them
  const existing = await sql`
    SELECT credential_id FROM user_passkeys WHERE user_id = ${userId}
  ` as { credential_id: string }[]

  const [userRow] = await sql`
    SELECT email, full_name FROM users WHERE id = ${userId}
  ` as { email: string; full_name: string }[]

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: new TextEncoder().encode(userId),
    userName: userRow?.email ?? userId,
    userDisplayName: userRow?.full_name || userRow?.email || 'SendAM User',
    excludeCredentials: existing.map(e => ({ id: e.credential_id })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  })

  await saveChallenge(options.challenge, 'register', userId)

  return NextResponse.json({ options, deviceName: deviceName ?? 'Passkey' })
}
