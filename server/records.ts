import { env } from 'cloudflare:workers'
import { cookies } from 'next/headers'
import { parseData, type Book } from './tracker/model'
import { differences, totals, type Intent } from './tracker/journal'

export const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Cookie',
}
export const answer = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: privateHeaders })
const db = () => {
  if (!env.DB) throw Error('Missing database')
  return env.DB
}
const settings = () => env as typeof env & { OWNER_KEY_HASH?: string; INITIAL_ROSTER?: string }
type State = { version: number; book: string }
export const dashboard = 'https://satellaemilia.github.io/ErrorTracker/'
const cookieName = '__Host-errortracker'
const cookieFlags = '; Path=/; HttpOnly; Secure; SameSite=Lax'
async function authorized(key = '') {
  const digest = settings().OWNER_KEY_HASH
  if (!digest || !/^[a-f0-9]{64}$/.test(digest) || !/^[a-f0-9]{64}$/.test(key)) return false
  const result = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))
  const hex = Array.from(result, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex === digest
}
export async function owner() {
  return authorized((await cookies()).get(cookieName)?.value)
}
function navigate(location: string, value: string) {
  return new Response(null, {
    status: 303,
    headers: {
      ...privateHeaders,
      Location: location,
      'Referrer-Policy': 'no-referrer',
      'Set-Cookie': cookieName + '=' + value + cookieFlags + (value ? '' : '; Max-Age=0'),
    },
  })
}
// A local shortcut submits the capability in the form body, never in a link.
export async function openOwner(req: Request) {
  if (
    req.headers.get('content-type')?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
    Number(req.headers.get('content-length')) > 160
  )
    return answer({ error: 'forbidden' }, 403)
  const key = new URLSearchParams(await req.text()).get('access') || ''
  if (!(await authorized(key))) return answer({ error: 'forbidden' }, 403)
  return navigate('/', key)
}
export async function lockOwner(req: Request) {
  if (req.headers.get('origin') !== new URL(req.url).origin) return answer({ error: 'forbidden' }, 403)
  return navigate(dashboard, '')
}
async function latest() {
  const row = await db()
    .prepare('SELECT version, book FROM revisions ORDER BY version DESC LIMIT 1')
    .first<State>()
  if (row) return { version: row.version, book: JSON.parse(row.book) as Book }
  const file = parseData(settings().INITIAL_ROSTER || '')
  const book: Book = {
    type: 'errortracker-backup-v1',
    workers: file.workers,
    entries: file.type === 'errortracker-backup-v1' ? file.entries : [],
  }
  return { version: 0, book }
}
export async function readTotals() {
  const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
  const result = totals((await latest()).book, day)
  return Response.json(result, {
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': 'https://satellaemilia.github.io',
    },
  })
}
export async function readBook() {
  if (!(await owner())) return answer({ error: 'forbidden' }, 403)
  return answer(await latest())
}
export async function saveBook(req: Request) {
  const origin = req.headers.get('origin')
  if (
    !origin ||
    origin !== new URL(req.url).origin ||
    req.headers.get('x-errortracker') !== 'save' ||
    req.headers.get('content-type')?.split(';')[0] !== 'application/json'
  )
    return answer({ error: 'forbidden' }, 403)
  if (!(await owner())) return answer({ error: 'forbidden' }, 403)
  const text = await req.text()
  if (new TextEncoder().encode(text).length > 900000) return answer({ error: 'size' }, 413)
  let action: Intent, expected: number, book: Book
  const current = await latest()
  try {
    const input = JSON.parse(text)
    action = input.action
    expected = input.version
    if (
      !Number.isSafeInteger(expected) ||
      !['edit', 'restore', 'import', 'undo', 'initialize'].includes(action)
    )
      throw Error()
    if (action === 'initialize') {
      if (current.version) return answer({ error: 'conflict' }, 409)
      book = current.book
    } else {
      const file = parseData(JSON.stringify(input.book))
      if (file.type !== 'errortracker-backup-v1') throw Error()
      book = file
    }
  } catch {
    return answer({ error: 'invalid' }, 400)
  }
  if (expected !== current.version) return answer({ error: 'conflict' }, 409)
  const changes = differences(
    action === 'initialize' ? { ...book, workers: [], entries: [] } : current.book,
    book,
  )
  if (!changes.length && action === 'edit')
    return answer({ version: current.version, book: current.book })
  const details = JSON.stringify(changes)
  if (new TextEncoder().encode(details).length > 950000) return answer({ error: 'size' }, 413)
  const version = expected + 1
  // The primary key serializes competing saves for the same version. One INSERT
  // holds the data and the audit entry. No update or delete route exists.
  const inserted = await db()
    .prepare(
      'INSERT INTO revisions(version,owner,actor,time,action,book,changes) VALUES(?,?,?,?,?,?,?) ON CONFLICT(version) DO NOTHING',
    )
    .bind(version, 'owner', 'Owner', Date.now(), action, JSON.stringify(book), details)
    .run()
  if (inserted.meta.changes !== 1) return answer({ error: 'conflict' }, 409)
  return answer({ version, book })
}
export async function readChanges(req: Request) {
  if (!(await owner())) return answer({ error: 'forbidden' }, 403)
  const cursor = Number(new URL(req.url).searchParams.get('before') || Number.MAX_SAFE_INTEGER)
  if (!Number.isSafeInteger(cursor) || cursor < 1) return answer({ error: 'invalid' }, 400)
  const { results } = await db()
    .prepare(
      'SELECT version,time,actor,action,changes FROM revisions WHERE version < ? ORDER BY version DESC LIMIT 21',
    )
    .bind(cursor)
    .all<{ version: number; time: number; actor: string; action: Intent; changes: string }>()
  return answer({
    more: results.length > 20,
    items: results.slice(0, 20).map((r) => ({ ...r, changes: JSON.parse(r.changes) })),
  })
}
