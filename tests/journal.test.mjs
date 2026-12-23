import test from 'node:test'
import assert from 'node:assert/strict'
import { initialBook, newEntry } from '../src/model.ts'
import { totals, differences, publicHistory, periodReport, validPeriod } from '../src/journal.ts'

test('reports count the work date across leap days, year boundaries and private legacy notes', () => {
  const book = initialBook()
  const day = '2025-02-15'
  book.workers[2].archived = true
  book.workers[3].archived = true
  book.entries = [
    newEntry('01', '2023-12-31', 'Previous year'),
    newEntry('01', '2024-01-01', 'New year'),
    { ...newEntry('01', '2024-02-29', 'Leap day'), note: 'Private text' },
    { id: 'legacy', day: '2024-02-28', created: 1, worker: '01', note: 'Private legacy note' },
    newEntry('01', '2024-02-02', 'Early February'),
    newEntry('02', '2024-03-01', 'March'),
    newEntry('03', '2024-02-11', 'Archived'),
    newEntry('01', '2025-02-14', 'Other year'),
    newEntry('01', '2025-02-16', 'Future'),
  ]
  const month = periodReport(book, '2024-02', day)
  assert.equal(month.firstYear, 2023)
  assert.equal(month.workers.length, 12)
  assert.equal(month.workers[0].count, 3)
  assert.deepEqual(month.workers[0].items, [
    { day: '2024-02-29', reason: 'Leap day' },
    { day: '2024-02-02', reason: 'Early February' },
  ])
  assert.equal(month.workers[1].count, 0)
  assert.equal(month.workers[2].count, 1)
  assert.ok(
    !/note|Private|created|worker":"01|Previous year|Other year|March/.test(JSON.stringify(month)),
  )
  const year = periodReport(book, '2024', day)
  assert.deepEqual(year.months, [1, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal(year.workers[0].count, 4)
  assert.equal(
    year.workers.reduce((sum, w) => sum + w.count, 0),
    year.months.reduce((a, b) => a + b, 0),
  )
  assert.equal(periodReport(book, '2025', day).workers[0].count, 1)
  assert.ok(periodReport(book, '2024-10', day).workers.every((w) => !w.count && !w.items.length))
  for (const period of ['', '2024-00', '2024-13', '2024-2', '2025-03', '2026', '2024-01-02', 'x'])
    assert.equal(validPeriod(period, day), false)
})

test('public history shows only explicitly public reasons for the requested worker, newest first', () => {
  const book = initialBook()
  const day = '2026-12-23'
  book.entries = [
    { id: 'legacy', worker: '01', day, created: 60, note: 'Old private note' },
    { ...newEntry('01', '2026-12-21', 'Older'), note: 'Hidden note' },
    newEntry('02', day, 'Other worker'),
    { ...newEntry('01', day, 'Same day'), created: 10 },
    { ...newEntry('01', day, 'Newest'), created: 20 },
  ]
  assert.deepEqual(publicHistory(book, 1, day), {
    number: 1,
    name: '',
    items: [
      { day, reason: 'Newest' },
      { day, reason: 'Same day' },
      { day: '2026-12-21', reason: 'Older' },
    ],
  })
  book.workers[0].archived = true
  assert.equal(publicHistory(book, 1, '2026-12-24'), null)
})

test('the public projection exposes names, positions, row numbers and counts only', () => {
  const book = initialBook()
  book.workers[0].name = 'Example Worker'
  book.workers[0].role = 'QA'
  book.workers[0].extra = 'Sensitive'
  book.entries.push(
    { ...newEntry('01', '2026-12-22', 'Test reason'), note: 'Hidden' },
    newEntry('01', '2026-12-23', 'Test reason'),
  )
  book.workers[1].archived = true
  book.workers[2].id = 'private-record-id'
  const view = totals(book, '2026-12-23')
  assert.deepEqual(view.workers[0], {
    number: 1,
    name: 'Example Worker',
    role: 'QA',
    daily: 1,
    total: 2,
  })
  assert.equal(view.workers[1].number, 3)
  assert.equal(view.workers.length, 12)
  assert.ok(
    !/Hidden|Sensitive|private-record-id|archived|note|created|entries/.test(JSON.stringify(view)),
  )
})
test('changes include names and values before and after, including removed entries', () => {
  const original = initialBook()
  original.workers[0].name = 'A'
  original.entries.push({ ...newEntry('01', '2026-12-22', 'Test reason'), note: 'old' })
  const next = structuredClone(original)
  next.entries[0].note = 'new'
  next.workers[0].name = 'B'
  const diff = differences(original, next)
  assert.equal(diff.length, 2)
  assert.equal(diff[0].previousPerson, 'A')
  assert.equal(diff[1].person, 'B')
  assert.equal(diff[1].before.note, 'old')
  assert.equal(diff[1].after.note, 'new')
  next.entries = []
  assert.equal(differences(original, next)[1].before.note, 'old')
})
