import test from 'node:test'
import assert from 'node:assert/strict'
import { initialBook, newEntry } from '../src/model.ts'
import { totals, differences } from '../src/journal.ts'

test('the public projection exposes names, positions, row numbers and counts only', () => {
  const book = initialBook()
  book.workers[0].name = 'Example Worker'
  book.workers[0].role = 'QA'
  book.workers[0].extra = 'Sensitive'
  book.entries.push({ ...newEntry('01', '2026-12-22'), note: 'Hidden' }, newEntry('01', '2026-12-23'))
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
  original.entries.push({ ...newEntry('01', '2026-12-22'), note: 'old' })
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
