import test from 'node:test'
import assert from 'node:assert/strict'
import {
  csv,
  initialBook,
  mergeRoster,
  newEntry,
  parseData,
  shiftDay,
  summarize,
  validDay,
} from '../src/model.ts'

test('blank records have zero totals and no identifying information', () => {
  const book = initialBook()
  assert.equal(book.workers.length, 13)
  assert.ok(book.workers.every((w) => !w.role))
  assert.ok(book.workers.every((w) => w.name === '' && Object.keys(w).length === 3))
  assert.ok(summarize(book, '2026-12-23').every((r) => !r.entries.length && !r.total))
})

test('daily counts are independent of all-time totals with no five-mark cap', () => {
  const book = initialBook()
  const day = '2026-12-23'
  book.entries.push(
    ...Array.from({ length: 27 }, () => newEntry('01', day, 'Test reason')),
    newEntry('01', '2026-12-22', 'Test reason'),
    newEntry('04', day, 'Test reason'),
  )
  const summary = summarize(book, day)
  assert.equal(summary[0].entries.length, 27)
  assert.equal(summary[0].total, 28)
  assert.equal(summary[3].total, 1)
  assert.equal(summary[1].total, 0)
  assert.equal(summarize(book, '2026-12-22')[0].entries.length, 1)
})

test('roster merges by id without moving or losing existing entries', () => {
  const book = initialBook()
  book.entries = [newEntry('02', '2026-12-23', 'Test reason')]
  const roster = parseData(
    JSON.stringify({
      type: 'errortracker-roster-v1',
      workers: [{ id: '02', name: 'Test', role: 'QA', ignored: 'discard' }],
    }),
  )
  const next = mergeRoster(book, roster)
  assert.equal(next.workers[1].name, 'Test')
  assert.equal(next.workers.length, 13)
  assert.ok(!('ignored' in next.workers[1]))
  assert.equal(summarize(next, '2026-12-23')[1].total, 1)
  assert.deepEqual(parseData(JSON.stringify(next)).entries, book.entries)
})

test('invalid data, duplicate identities, orphaned entries and bad dates are rejected', () => {
  const book = initialBook()
  const entry = newEntry('01', '2026-12-23', 'Test reason')
  for (const invalid of [
    { type: 'x' },
    { ...book, workers: [...book.workers, book.workers[0]] },
    { ...book, entries: [entry, entry] },
    { ...book, entries: [{ ...entry, worker: '99' }] },
    { ...book, entries: [{ ...entry, day: '2026-02-30' }] },
  ]) {
    assert.throws(() => parseData(JSON.stringify(invalid)))
  }
  assert.equal(shiftDay('2027-01-01', -1), '2026-12-31')
  assert.equal(shiftDay('2028-02-28', 1), '2028-02-29')
  assert.equal(validDay('2026-02-29'), false)
})

test('CSV supports Thai in spreadsheets and protects against formulas', () => {
  const output = csv([
    ['ฝ่ายแบบ', 'first "line"\nsecond', 4],
    ['  =SUM(A1)', '+1', '-x', '@x'],
  ])
  assert.equal(
    output,
    '\uFEFF"ฝ่ายแบบ","first ""line""\nsecond","4"\r\n"\'  =SUM(A1)","\'+1","\'-x","\'@x"',
  )
})
