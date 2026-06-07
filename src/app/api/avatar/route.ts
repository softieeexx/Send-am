import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { ensureTables } from '@/lib/migrate'

const MAX_BYTES = 3 * 1024 * 1024
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return new NextResponse('Missing userId', { status: 400 })

  await ensureTables()
  const sql = getDb()
  const rows = await sql`SELECT data, mime_type FROM user_avatars WHERE user_id = ${userId}`
  if (rows.length === 0) return new NextResponse(null, { status: 404 })

  const row = rows[0]
  const data = row.data as Buffer | Uint8Array
  const mime_type = row.mime_type as string
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data)
  return new NextResponse(buf, {
    headers: {
      'Content-Type': mime_type,
      'Cache-Control': 'private, max-age=60',
    },
  })
}

export async function POST(req: NextRequest) {
  const form = await req.formData()
  const userId = form.get('userId')
  const file = form.get('file')

  if (!userId || typeof userId !== 'string') {
    return NextResponse.json({ error: 'Missing userId' }, { status: 400 })
  }
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: 'Missing file' }, { status: 400 })
  }
  if (!ALLOWED_MIME.includes(file.type)) {
    return NextResponse.json({ error: 'Invalid file type' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File too large (max 3 MB)' }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const buf = Buffer.from(bytes)

  await ensureTables()
  const sql = getDb()

  // Ensure user row exists — user_avatars FK-references users(id)
  await sql`INSERT INTO users (id) VALUES (${userId}) ON CONFLICT (id) DO NOTHING`

  await sql`
    INSERT INTO user_avatars (user_id, data, mime_type)
    VALUES (${userId}, ${buf}, ${file.type})
    ON CONFLICT (user_id) DO UPDATE SET
      data       = EXCLUDED.data,
      mime_type  = EXCLUDED.mime_type,
      updated_at = NOW()
  `
  return NextResponse.json({ ok: true })
}
