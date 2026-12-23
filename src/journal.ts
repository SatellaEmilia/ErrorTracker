import type { Book, Entry, Worker } from './model'
export type Intent = 'edit' | 'undo' | 'restore' | 'import' | 'initialize'
export type Difference = {
  subject: 'worker' | 'error'
  before?: Worker | Entry
  after?: Worker | Entry
  person: string
  previousPerson?: string
  previousNumber?: number
  number?: number
}
export type JournalItem = {
  version: number
  time: number
  actor: string
  action: Intent
  changes: Difference[]
}
export type PublicRow = { number: number; name: string; role: string; daily: number; total: number }
export type Totals = { day: string; workers: PublicRow[] }

export type PublicHistory = {
  number: number
  name: string
  items: { day: string; reason: string }[]
}

export type ReportRow = PublicHistory & { role: string; count: number; archived: boolean }
export type PeriodReport = {
  day: string
  period: string
  firstYear: number
  workers: ReportRow[]
  months?: number[]
}

const newestFirst = (a: Entry, b: Entry) => b.day.localeCompare(a.day) || b.created - a.created
const publishedItems = (entries: Entry[]) =>
  entries
    .filter((e) => e.reason?.trim())
    .sort(newestFirst)
    .map((e) => ({ day: e.day, reason: e.reason! }))

export function validPeriod(period: string, day: string) {
  return /^[1-9]\d{3}(-(0[1-9]|1[0-2]))?$/.test(period) && period <= day.slice(0, period.length)
}

// Group by the selected work date, including backdated entries. Never copy a private note.
export function periodReport(book: Book, period: string, day: string): PeriodReport {
  if (!validPeriod(period, day)) throw Error('Invalid reporting period')
  const months = period.length === 4 ? Array<number>(12).fill(0) : undefined
  const groups = new Map<string, Entry[]>()
  let firstYear = Number(day.slice(0, 4))
  for (const e of book.entries) {
    firstYear = Math.min(firstYear, Number(e.day.slice(0, 4)))
    if (!e.day.startsWith(period) || e.day > day) continue
    if (!groups.has(e.worker)) groups.set(e.worker, [])
    groups.get(e.worker)!.push(e)
    if (months) months[Number(e.day.slice(5, 7)) - 1]++
  }
  const workers = book.workers.flatMap((w, i) => {
    const entries = groups.get(w.id) || []
    if (w.archived && !entries.length) return []
    return [
      {
        number: i + 1,
        name: w.name,
        role: w.role,
        archived: !!w.archived,
        count: entries.length,
        items: publishedItems(entries),
      },
    ]
  })
  return { day, period, firstYear, workers, ...(months ? { months } : {}) }
}

// Never use a note as a fallback for an old record. Only the separate public field is publishable.
export function publicHistory(book: Book, number: number, day: string): PublicHistory | null {
  const worker = book.workers[number - 1]
  if (!worker) return null
  const entries = book.entries.filter((e) => e.worker === worker.id)
  if (worker.archived && !entries.some((e) => e.day === day)) return null
  const items = publishedItems(entries)
  return { number, name: worker.name, items }
}

// The dashboard only needs the current roster labels and counts.
export function totals(book: Book, day: string): Totals {
  const rows = new Map(
    book.workers.map((w, i) => [
      w.id,
      { number: i + 1, name: w.name, role: w.role, daily: 0, total: 0 },
    ]),
  )
  for (const entry of book.entries) {
    const row = rows.get(entry.worker)!
    row.total++
    if (entry.day === day) row.daily++
  }
  return {
    day,
    workers: book.workers.flatMap((w) => {
      const row = rows.get(w.id)!
      return w.archived && !row.daily ? [] : [row]
    }),
  }
}

// Only the server calls this for saved revisions. Snapshots preserve the original
// names and values even when a later restore removes a worker or an error.
export function differences(previous: Book, current: Book): Difference[] {
  const result: Difference[] = []
  const names = (workers: Worker[]) =>
    new Map(workers.map((w, i) => [w.id, { name: w.name || '#' + (i + 1), number: i + 1 }]))
  const oldNames = names(previous.workers),
    newNames = names(current.workers)
  for (const subject of ['worker', 'error'] as const) {
    const list = (book: Book): (Entry | Worker)[] => (subject === 'worker' ? book.workers : book.entries)
    const old = new Map(list(previous).map((item) => [item.id, item]))
    const next = new Map(list(current).map((item) => [item.id, item]))
    for (const id of new Set([...old.keys(), ...next.keys()])) {
      const before = old.get(id),
        after = next.get(id)
      const who = (item: Entry | Worker) => ('worker' in item ? item.worker : item.id)
      const was = before && oldNames.get(who(before)),
        now = after && newNames.get(who(after))
      if (
        JSON.stringify(before) === JSON.stringify(after) &&
        (subject !== 'worker' || was?.number === now?.number)
      )
        continue
      result.push({
        subject,
        before,
        after,
        person: now?.name || was?.name || id,
        previousPerson: was?.name,
        number: now?.number,
        previousNumber: was?.number,
      })
    }
  }
  return result
}
