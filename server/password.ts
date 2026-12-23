import { env } from 'cloudflare:workers'
import { cookies } from 'next/headers'
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { Buffer } from 'node:buffer'

export const dashboard = 'https://satellaemilia.github.io/ErrorTracker/'
export const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Cookie',
}
export const answer = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: privateHeaders })
export const db = () => {
  if (!env.DB) throw Error('Missing database')
  return env.DB
}
const cookieName = '__Host-errortracker-edit'
const duration = 30 * 60
const cookie = (key: string) =>
  cookieName + '=' + key + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + (key ? duration : 0)

function verifier() {
  const value = (env as typeof env & { OWNER_PASSWORD_HASH?: string }).OWNER_PASSWORD_HASH
  return value && /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(value) ? value : null
}
// Tie grants to this verifier so a password rotation also revokes old grants.
function digest(key: string, hash: string) {
  return createHash('sha256').update(hash).update(key).digest('hex')
}
async function currentDigest() {
  const key = (await cookies()).get(cookieName)?.value
  const hash = verifier()
  return hash && key && /^[a-f0-9]{64}$/.test(key) ? digest(key, hash) : null
}
export async function owner() {
  const id = await currentDigest()
  if (!id) return 0
  const row = await db()
    .prepare('SELECT expires FROM edit_grants WHERE digest = ?')
    .bind(id)
    .first<{ expires: number }>()
  return row ? Math.max(0, row.expires - Date.now()) : 0
}
export async function openOwner(req: Request) {
  if (
    req.headers.get('origin') !== new URL(req.url).origin ||
    req.headers.get('x-errortracker') !== 'unlock' ||
    req.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    Number(req.headers.get('content-length')) > 2048
  )
    return answer({ error: 'forbidden' }, 403)
  const hash = verifier()
  if (!hash) return answer({ error: 'unavailable' }, 503)
  let password: string
  try {
    const body = await req.text()
    if (body.length > 2048) throw Error()
    password = JSON.parse(body).password
    if (typeof password !== 'string' || !password || password.length > 256) throw Error()
  } catch {
    return answer({ error: 'invalid' }, 400)
  }

  const database = db()
  const now = Date.now()
  const attempt = crypto.randomUUID()
  // Reserve a check before password verification. A batch runs atomically even
  // when several clients submit at once. Successful checks free their slots.
  const [, reservation] = await database.batch([
    database.prepare('DELETE FROM unlock_attempts WHERE time <= ?').bind(now - 60000),
    database
      .prepare(
        'INSERT INTO unlock_attempts(id,time) SELECT ?,? WHERE (SELECT COUNT(*) FROM unlock_attempts) < 5',
      )
      .bind(attempt, now),
  ])
  if (!reservation.meta.changes)
    return Response.json(
      { error: 'limited' },
      { status: 429, headers: { ...privateHeaders, 'Retry-After': '60' } },
    )

  const [salt, expected] = hash.split(':')
  const actual = scryptSync(password, Buffer.from(salt, 'hex'), 32, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  })
  if (!timingSafeEqual(actual, Buffer.from(expected, 'hex'))) return answer({ error: 'incorrect' }, 401)

  const key = randomBytes(32).toString('hex')
  const old = await currentDigest()
  await database.batch([
    database.prepare('DELETE FROM unlock_attempts WHERE id = ?').bind(attempt),
    database.prepare('DELETE FROM edit_grants WHERE expires <= ? OR digest = ?').bind(now, old),
    database
      .prepare('INSERT INTO edit_grants(digest,expires) VALUES(?,?)')
      .bind(digest(key, hash), now + duration * 1000),
  ])
  return new Response(null, { status: 204, headers: { ...privateHeaders, 'Set-Cookie': cookie(key) } })
}
export async function lockOwner(req: Request) {
  if (req.headers.get('origin') !== new URL(req.url).origin) return answer({ error: 'forbidden' }, 403)
  const id = await currentDigest()
  if (id) await db().prepare('DELETE FROM edit_grants WHERE digest = ?').bind(id).run()
  return new Response(null, {
    status: 303,
    headers: {
      ...privateHeaders,
      Location: dashboard,
      'Referrer-Policy': 'no-referrer',
      'Set-Cookie': cookie(''),
    },
  })
}
