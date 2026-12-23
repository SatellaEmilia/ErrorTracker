export type Worker = { id: string; name: string; role: string; archived?: boolean }
export type Entry = {
  id: string
  worker: string
  day: string
  created: number
  note: string
  reason?: string
}
export type Book = { type: 'errortracker-backup-v1'; workers: Worker[]; entries: Entry[] }
export type Roster = { type: 'errortracker-roster-v1'; workers: Worker[] }
export type Text = (th: string, en: string) => string

const roles: Record<string, string> = {
  แม่บ้าน: 'Housekeeping',
  เขียนแบบ: 'Drafting',
  โฟร์แมน: 'Foreman',
  ธุรการ: 'Administration',
  ช่างเทคนิค: 'Technician',
  วิศวกร: 'Engineer',
  ฝ่ายแบบ: 'Design',
  ฝ่ายผลิต: 'Production',
}

export function initialBook(): Book {
  return {
    type: 'errortracker-backup-v1',
    entries: [],
    workers: Array.from({ length: 13 }, (_, i) => ({
      id: String(i + 1).padStart(2, '0'),
      role: '',
      name: '',
    })),
  }
}

export const displayName = (w: Worker, t: Text) => w.name || t('พนักงาน ', 'Worker ') + w.id
export const displayRole = (role: string, t: Text) =>
  !role ? t('ไม่ระบุ', 'Unspecified') : t(role, Object.hasOwn(roles, role) ? roles[role] : role)
export const localDay = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
export function shiftDay(day: string, steps: number) {
  const date = new Date(day + 'T12:00:00')
  date.setDate(date.getDate() + steps)
  return localDay(date)
}
export const validDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && shiftDay(day, 0) === day
export function formatDay(day: string, t: Text, withYear = true) {
  return new Date(day + 'T12:00:00').toLocaleDateString(t('th-TH', 'en-GB'), {
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
  })
}
export function formatTime(epoch: number) {
  return new Date(epoch).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}
export const hasReason = (value: string | undefined) =>
  !!value && value.length <= 500 && /[^\s\p{C}\p{Z}]/u.test(value)
export const newEntry = (worker: string, day: string, reason: string): Entry => ({
  id: crypto.randomUUID(),
  worker,
  day,
  created: Date.now(),
  note: '',
  reason: reason.trim(),
})

export function summarize(book: Book, day: string) {
  const daily = new Map<string, Entry[]>()
  const total = new Map<string, number>()
  for (const e of book.entries) {
    total.set(e.worker, 1 + (total.get(e.worker) ?? 0))
    if (e.day === day) {
      if (!daily.has(e.worker)) daily.set(e.worker, [])
      daily.get(e.worker)!.push(e)
    }
  }
  return book.workers.map((worker) => ({
    worker,
    entries: daily.get(worker.id) ?? [],
    total: total.get(worker.id) ?? 0,
  }))
}

const plain = (v: unknown, max: number) => typeof v === 'string' && v.length <= max
const validId = (id: string) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id)
export function parseData(raw: string): Book | Roster {
  const file = JSON.parse(raw.replace(/^\uFEFF/, ''))
  // Accept files and browser records saved before the name change.
  if (file.type === 'tally-roster-v1') file.type = 'errortracker-roster-v1'
  if (file.type === 'tally-backup-v1') file.type = 'errortracker-backup-v1'
  if (
    !['errortracker-roster-v1', 'errortracker-backup-v1'].includes(file.type) ||
    !Array.isArray(file.workers)
  ) {
    throw Error('Invalid ErrorTracker file')
  }
  const ids = new Set<string>()
  const workers = file.workers.map((w: Worker) => {
    if (
      !validId(w.id) ||
      ids.has(w.id) ||
      !plain(w.name, 100) ||
      !plain(w.role, 60) ||
      (w.archived !== undefined && typeof w.archived !== 'boolean') ||
      (file.type === 'errortracker-roster-v1' && !w.name.trim())
    )
      throw Error('Invalid worker')
    ids.add(w.id)
    return { id: w.id, name: w.name.trim(), role: w.role.trim(), archived: Boolean(w.archived) }
  })
  if (file.type === 'errortracker-roster-v1') {
    if (!workers.length) throw Error('Empty roster')
    return { type: file.type, workers }
  }
  if (!Array.isArray(file.entries)) throw Error('Missing entries')
  const seen = new Set<string>()
  const entries = file.entries.map((e: Entry) => {
    if (
      !validId(e.id) ||
      seen.has(e.id) ||
      !ids.has(e.worker) ||
      typeof e.day !== 'string' ||
      !validDay(e.day) ||
      !Number.isSafeInteger(e.created) ||
      e.created <= 0 ||
      !Number.isFinite(new Date(e.created).getTime()) ||
      !plain(e.note, 500) ||
      (e.reason !== undefined && !plain(e.reason, 500))
    )
      throw Error('Invalid entry')
    seen.add(e.id)
    return {
      id: e.id,
      worker: e.worker,
      day: e.day,
      created: e.created,
      note: e.note,
      ...(e.reason !== undefined ? { reason: e.reason.trim() } : {}),
    }
  })
  return { type: file.type, workers, entries }
}

// Matching by stable ID preserves counts even after sorting or renaming a worker.
export function mergeRoster(book: Book, roster: Roster): Book {
  const byId = new Map(roster.workers.map((w) => [w.id, w]))
  const workers = book.workers.map((w) => {
    const incoming = byId.get(w.id)
    byId.delete(w.id)
    return incoming ? { ...w, name: incoming.name, role: incoming.role } : w
  })
  return { ...book, workers: [...workers, ...byId.values()] }
}

export function csv(rows: (string | number)[][]) {
  const escape = (cell: string | number) => {
    let value = String(cell)
    if (/^\s*[=+\-@\t\r]/.test(value)) value = "'" + value
    return '"' + value.replaceAll('"', '""') + '"'
  }
  return '\uFEFF' + rows.map((row) => row.map(escape).join(',')).join('\r\n')
}

export function download(name: string, body: string, mime: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([body], { type: mime }))
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
