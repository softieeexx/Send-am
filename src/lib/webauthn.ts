import { getDb } from '@/lib/db'

export function getRpConfig(req: Request) {
  const origin = req.headers.get('origin') ?? 'https://sendamapp.vercel.app'
  const url = new URL(origin)
  return {
    rpName: 'SendAM',
    rpID: url.hostname,
    origin,
  }
}

export async function saveChallenge(
  challenge: string,
  purpose: 'register' | 'authenticate' | 'tx',
  userId?: string,
) {
  const sql = getDb()
  const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString()
  await sql`
    INSERT INTO webauthn_challenges (challenge, user_id, purpose, expires_at)
    VALUES (${challenge}, ${userId ?? null}, ${purpose}, ${expiresAt})
    ON CONFLICT (challenge) DO NOTHING
  `
}

export async function consumeChallenge(challenge: string) {
  const sql = getDb()
  const rows = await sql`
    DELETE FROM webauthn_challenges
    WHERE challenge = ${challenge} AND expires_at > NOW()
    RETURNING user_id, purpose
  ` as { user_id: string | null; purpose: string }[]
  return rows[0] ?? null
}
