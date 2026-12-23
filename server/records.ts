import { env } from 'cloudflare:workers'
import { answer, db, owner } from './password'
import { hasReason, parseData, type Book } from './tracker/model'
import {
  differences,
  totals,
  publicHistory,
  periodReport,
  validPeriod,
  type Intent,
} from './tracker/journal'

type State = { version: number; book: string }
async function latest() {
  const row = await db()
    .prepare('SELECT version, book FROM revisions ORDER BY version DESC LIMIT 1')
    .first<State>()
  if (row) return { version: row.version, book: JSON.parse(row.book) as Book }
  const file = parseData((env as typeof env & { INITIAL_ROSTER?: string }).INITIAL_ROSTER || '')
  const book: Book = {
    type: 'errortracker-backup-v1',
    workers: file.workers,
    entries: file.type === 'errortracker-backup-v1' ? file.entries : [],
  }
  return { version: 0, book }
}
const bangkokDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
function publicResponse(result: unknown, status = 200) {
  return Response.json(result, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': 'https://satellaemilia.github.io',
    },
  })
}
export async function readTotals() {
  return publicResponse(totals((await latest()).book, bangkokDay()))
}
export async function readReport(req: Request) {
  const day = bangkokDay()
  const period = new URL(req.url).searchParams.get('period') || ''
  if (!validPeriod(period, day)) return publicResponse({ error: 'invalid' }, 400)
  return publicResponse(periodReport((await latest()).book, period, day))
}
export async function readHistory(req: Request) {
  const number = new URL(req.url).searchParams.get('worker')
  if (!number || !/^[1-9]\d{0,7}$/.test(number)) return publicResponse({ error: 'invalid' }, 400)
  const result = publicHistory((await latest()).book, Number(number), bangkokDay())
  return result ? publicResponse(result) : publicResponse({ error: 'missing' }, 404)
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
  // Unchanged legacy records can stay in the book until the owner edits them.
  if (
    action !== 'initialize' &&
    changes.some(({ after }) => after && 'worker' in after && !hasReason(after.reason))
  )
    return answer({ error: 'reason' }, 422)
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
