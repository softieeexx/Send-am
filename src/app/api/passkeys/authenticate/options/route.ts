import { NextRequest, NextResponse } from 'next/server'
import { generateAuthenticationOptions } from '@simplewebauthn/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'
import { getRpConfig, saveChallenge } from '@/lib/webauthn'

export async function POST(req: NextRequest) {
  const { userId, email, purpose = 'authenticate' } = await req.json() as {
    userId?: string
    email?: string
    purpose?: 'authenticate' | 'tx'
  }

  await ensureTables()
  const sql = getDb()
  const { rpID } = getRpConfig(req)

  let resolvedUserId = userId
  let allowCredentials: { id: string }[] = []

  if (!resolvedUserId && email) {
    const [u] = await sql`SELECT id FROM users WHERE email = ${email}` as { id: string }[]
    resolvedUserId = u?.id
  }

  if (resolvedUserId) {
    const creds = await sql`
      SELECT credential_id FROM user_passkeys WHERE user_id = ${resolvedUserId}
    ` as { credential_id: string }[]
    allowCredentials = creds.map(c => ({ id: c.credential_id }))
  }

  const options = await generateAuthenticationOptions({
    rpID,
    allowCredentials,
    userVerification: 'preferred',
  })

  await saveChallenge(options.challenge, purpose as 'register' | 'authenticate' | 'tx', resolvedUserId)

  return NextResponse.json({ options, userId: resolvedUserId ?? null })
}
