import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const local = 'http://127.0.0.1:5179'
async function submitReason(page: Page, text = 'Test record') {
  await page.locator('#reason').fill(text)
  await page.locator('dialog button[type=submit]').click()
  await expect(page.locator('dialog')).not.toBeVisible()
}
test.describe.configure({ mode: 'serial' })
test.skip(!process.env.TEST_OWNER, 'Requires the isolated local Sites editor with a test password.')
test.beforeEach(async ({ page }) => {
  await page.goto(local + '/?edit=th')
  await page.locator('#password').fill('test-only-unlock')
  await page.locator('form button[type=submit]').click()
  await expect(page.locator('.worker-row').first()).toBeVisible()
  const current = await (await page.request.get(local + '/api/book')).json()
  const book = {
    type: 'errortracker-backup-v1',
    workers: Array.from({ length: 13 }, (_, i) => ({
      id: String(i + 1).padStart(2, '0'),
      name: 'Demo ' + (i + 1),
      role: 'Test',
    })),
    entries: [],
  }
  const result = await page.request.post(local + '/api/book', {
    headers: { origin: local, 'x-errortracker': 'save' },
    data: { version: current.version, book, action: 'restore' },
  })
  expect(result.status()).toBe(200)
  await page.reload()
  await expect(page.locator('.worker-row')).toHaveCount(13)
  await expect(page.locator('.brand')).toHaveText('ErrorTracker')
  await expect(page).toHaveTitle(/^ErrorTracker · /)
})

test('targeted recording requires a reason and publishes only that reason for the right worker', async ({
  page,
  request,
}) => {
  await page.goto(local + '/?edit=th&worker=3')
  await page.locator('#password').fill('test-only-unlock')
  await page.locator('form button[type=submit]').click()
  await expect(page.locator('.worker-row')).toHaveCount(1)
  await expect(page.locator('.worker-row')).toContainText('Demo 3')
  await page.locator('.mark').first().click()
  const save = page.locator('dialog button[type=submit]')
  await expect(save).toBeDisabled()
  await page.locator('#reason').fill('  \n\u200b ')
  await expect(save).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.locator('.checked')).toHaveCount(0)
  const current = await (await page.request.get(local + '/api/book')).json()
  const headers = { origin: local, 'x-errortracker': 'save' }
  const missing = {
    id: 'missing',
    worker: '03',
    day: '2026-12-23',
    created: Date.now(),
    note: 'private',
    reason: '    ',
  }
  for (const action of ['edit', 'restore', 'undo', 'import']) {
    const result = await page.request.post(local + '/api/book', {
      headers,
      data: { version: current.version, action, book: { ...current.book, entries: [missing] } },
    })
    expect(result.status()).toBe(422)
  }
  await page.locator('.more-mark').click()
  await page.locator('.private-details summary').click()
  await page.locator('#private-note').fill('Private detail')
  await submitReason(page, '  Public detail  ')
  await expect(page.locator('.checked')).toHaveCount(1)
  await page.locator('.filter-reset button').click()
  await expect(page.locator('.worker-row')).toHaveCount(13)
  await page.locator('.worker-row').nth(2).locator('.worker-name').click()
  await expect(page.locator('.history-person')).toContainText('Demo 3')
  await expect(page.locator('.log-entry')).toContainText('Private detail')
  await page.locator('.log-entry').click()
  await page.locator('#reason').fill('')
  await expect(save).toBeDisabled()
  await submitReason(page, 'Revised detail')
  const history = await (await request.get(local + '/api/history?worker=3')).json()
  expect(history).toEqual({
    number: 3,
    name: 'Demo 3',
    items: [{ day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), reason: 'Revised detail' }],
  })
  expect((await (await request.get(local + '/api/history?worker=2')).json()).items).toEqual([])
  expect((await request.get(local + '/api/history?worker=0')).status()).toBe(400)
  expect((await request.get(local + '/api/history?worker=999')).status()).toBe(404)
  await page.locator('.log-entry').click()
  await page.getByText('ลบรายการ').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  expect((await (await request.get(local + '/api/history?worker=3')).json()).items).toEqual([])
})

test('anonymous reports publish only the requested month or year and never private notes', async ({
  page,
  request,
}) => {
  const { version, book } = await (await page.request.get(local + '/api/book')).json()
  book.entries = ['2024-02-29', '2024-02-01', '2024-01-31', '2023-02-01'].map((day, i) => ({
    day,
    worker: i === 2 ? '02' : '01',
    id: 'example-' + i,
    created: Date.now(),
    reason: 'Reason ' + i,
    note: 'Not public',
  }))
  const saved = await page.request.post(local + '/api/book', {
    headers: { origin: local, 'x-errortracker': 'save' },
    data: { version, book, action: 'edit' },
  })
  expect(saved.status()).toBe(200)
  const url = local + '/api/report?period='
  const response = await request.get(url + '2024-02')
  expect(response.status()).toBe(200)
  expect(response.headers()['cache-control']).toBe('no-store')
  const month = await response.json()
  expect(month.workers[0].items).toEqual([
    { day: '2024-02-29', reason: 'Reason 0' },
    { day: '2024-02-01', reason: 'Reason 1' },
  ])
  expect(month.workers[0].count).toBe(2)
  expect(month.workers[1].count).toBe(0)
  const year = await (await request.get(url + '2024')).json()
  expect(year.months).toEqual([1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  expect(year.workers[1].count).toBe(1)
  expect(JSON.stringify([month, year])).not.toMatch(/Not public|note|example-|created|Reason 3|changes/)
  expect((await request.get(url + '2024-13')).status()).toBe(400)
})

test('Thai quick checks, overflow, undo, daily navigation, calendar, notes and history', async ({
  page,
}) => {
  const row = page.locator('.worker-row').first()
  const stats = page.locator('.stat-value strong')
  await expect(stats).toHaveText(['13', '0', '13'])
  await row.locator('.mark').first().click()
  await submitReason(page)
  await expect(stats).toHaveText(['13', '1', '12'])
  await expect(row.locator('.checked')).toHaveCount(1)
  await row.locator('.checked').click()
  await page.getByText('ลบรายการ').click()
  await expect(stats).toHaveText(['13', '0', '13'])
  await page.getByText('เลิกทำ').click()
  await expect(row.locator('.checked')).toHaveCount(1)
  for (let i = 1; i <= 6; i++) {
    await row.locator('.more-mark').click()
    await submitReason(page)
    await expect(stats.nth(1)).toHaveText(String(i + 1))
  }
  await expect(row.locator('.checked')).toHaveCount(5)
  await expect(row.locator('.marks small')).toHaveText('+2')
  await page.getByText('ดูรายการ', { exact: true }).click()
  await page.locator('#reason').fill('Test QA')
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.reload()
  await expect(stats).toHaveText(['13', '7', '12'])
  await page.getByLabel('วันก่อนหน้า').click()
  await expect(stats).toHaveText(['13', '0', '13'])
  await row.locator('.more-mark').click()
  await submitReason(page)
  await expect(row.locator('.all-count')).toContainText('8')
  await page.locator('.date-button').click()
  await page.getByText('กลับไปวันนี้').click()
  await expect(stats).toHaveText(['13', '7', '12'])
  await row.locator('.all-count').click()
  await expect(page.locator('.log-entry')).toHaveCount(8)
  await page.getByText('Test QA').click()
  await page.getByText('ลบรายการ').click()
  await expect(page.locator('.log-entry')).toHaveCount(7)
})

test('private roster import, CSV export, backup, restore and invalid imports', async ({ page }) => {
  const input = page.locator('input[type=file]')
  const file = (data: object) => ({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  const row = page.locator('.worker-row').nth(1)
  await row.locator('.more-mark').click()
  await submitReason(page)
  await expect(row.locator('.checked')).toHaveCount(1)
  await input.setInputFiles(
    file({ type: 'tally-roster-v1', workers: [{ id: '02', name: 'Test Worker', role: 'ฝ่ายแบบ' }] }),
  )
  await page.getByText('ยืนยันการนำเข้า').click()
  await expect(row).toContainText('Test Worker')
  await expect(row.locator('.checked')).toHaveCount(1)
  await page.locator('.export').click()
  const download = page.waitForEvent('download')
  await page.getByText('สรุปรายคน (CSV)').click()
  expect((await download).suggestedFilename()).toMatch(/^ErrorTracker-summary-/)
  expect(await readFile(await (await download).path(), 'utf8')).toContain('"Test Worker","ฝ่ายแบบ","1"')
  await page.locator('.export').click()
  const backup = page.waitForEvent('download')
  await page.getByText('สำรองข้อมูล (JSON)').click()
  expect((await backup).suggestedFilename()).toMatch(/^ErrorTracker-backup-/)
  const path = await (await backup).path()
  expect(JSON.parse(await readFile(path, 'utf8')).type).toBe('errortracker-backup-v1')
  await row.locator('.more-mark').click()
  await submitReason(page)
  await expect(row.locator('.checked')).toHaveCount(2)
  await input.setInputFiles(path)
  await page.getByText('แทนที่ข้อมูล').click()
  await expect(row.locator('.checked')).toHaveCount(1)
  await input.setInputFiles(file({ type: 'wrong' }))
  await expect(page.locator('dialog')).toContainText('นำเข้าไม่สำเร็จ')
  await page.keyboard.press('Escape')
  await expect(row.locator('.checked')).toHaveCount(1)
})

test('English add, search, edit, archive and restore', async ({ page }) => {
  await page.locator('.language').click()
  await page.getByText('Add worker').click()
  await page.getByLabel('Name', { exact: true }).fill('Test person')
  await page.locator('dialog input').nth(1).fill('QA')
  await page.getByText('Save', { exact: true }).click()
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.getByLabel('Search workers').fill('Test person')
  await expect(page.locator('.worker-row')).toHaveCount(1)
  await page.locator('.more').click()
  await page.getByLabel('Name', { exact: true }).fill('QA Tester')
  await page.getByText('Save', { exact: true }).click()
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.getByLabel('Filter by position').selectOption('QA')
  await page.locator('.more').click()
  await page.getByText('Archive worker').click()
  await page.getByText('Confirm').click()
  await expect(page.locator('.worker-row')).toHaveCount(13)
  await page.getByLabel('Settings').click()
  await page.getByText('Restore', { exact: true }).click()
  await expect(page.locator('.worker-row')).toHaveCount(14)
  await expect(page.locator('.worker-row').last()).toContainText('QA Tester')
})

test('phone, tablet and desktop layouts, both languages', async ({ page }) => {
  for (const width of [320, 375, 390, 430, 600, 741, 768, 910, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    for (const language of ['th', 'en']) {
      if ((await page.locator('html').getAttribute('lang')) !== language)
        await page.locator('.language').click()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      const row = page.locator('.worker-row').first()
      await expect(row.locator('.more-mark')).toBeVisible()
      expect((await row.locator('.more-mark').boundingBox())!.x).toBeLessThan(width - 24)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.worker-row').first().locator('.more-mark').click()
  await submitReason(page)
  await expect(page.locator('.checked')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.checked')).toHaveCount(1)
  await page.locator('nav button').nth(1).click()
  await expect(page.locator('.log-entry')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('owner change log retains the error, its note, deletion and undo', async ({ page }) => {
  await page.locator('.more-mark').first().click()
  await submitReason(page)
  await page.getByText('ดูรายการ', { exact: true }).click()
  await page.locator('.private-details summary').click()
  await page.locator('#private-note').fill('owner only note')
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.locator('.mark.checked').first().click()
  await page.getByText('ลบรายการ').click()
  await expect(page.locator('.checked')).toHaveCount(0)
  await page.getByText('เลิกทำ').click()
  await expect(page.locator('.checked')).toHaveCount(1)
  await page.locator('nav button').last().click()
  const changes = page.locator('details')
  await expect(changes.first()).toContainText('เลิกทำ')
  await expect(changes.nth(1)).toContainText('ลบข้อผิดพลาด')
  await expect(changes.nth(2)).toContainText('owner only note')
  await changes.nth(2).locator('summary').click()
  await expect(changes.nth(2).locator('.difference')).toBeVisible()
  const publicData = await (await page.request.get(local + '/api/totals')).json()
  expect(publicData.workers[0]).toEqual({ number: 1, name: 'Demo 1', role: 'Test', daily: 1, total: 1 })
  expect(JSON.stringify(publicData)).not.toMatch(/note|changes|created|Seedy/)
})
test('anonymous requests, cross-origin posts and stale revisions cannot write', async ({
  page,
  request,
}) => {
  for (const url of ['/api/book', '/api/changes']) {
    expect((await request.get(local + url)).status()).toBe(403)
  }
  const current = await (await page.request.get(local + '/api/book')).json()
  const data = { ...current, action: 'restore' }
  const headers = { origin: local, 'x-errortracker': 'save' }
  expect((await request.post(local + '/api/book', { data, headers })).status()).toBe(403)
  expect(
    (
      await page.request.post(local + '/api/book', {
        data,
        headers: { ...headers, origin: 'https://example.org' },
      })
    ).status(),
  ).toBe(403)
  const writes = await Promise.all(
    [1, 2].map(() => page.request.post(local + '/api/book', { data, headers })),
  )
  expect(writes.map((r) => r.status()).sort()).toEqual([200, 409])
  const v = await (await page.request.get(local + '/api/book')).json()
  expect(v.version).toBe(current.version + 1)
})

test('password prompt, old shortcut rejection and lock revocation', async ({ page, request }) => {
  const target = 'https://satellaemilia.github.io/ErrorTracker/'
  const direct = await request.get(local + '/', { maxRedirects: 0 })
  expect(direct.status()).toBe(200)
  expect(await direct.text()).toContain('type="password"')
  expect((await request.post(local + '/api/open', { form: { access: 'b'.repeat(64) } })).status()).toBe(
    403,
  )
  const cookie = (await page.context().cookies()).find((c) => c.name === '__Host-errortracker-edit')
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' })
  await page.route(target, (route) => route.fulfill({ body: 'Public' }))
  await page.locator('form[action="/api/lock"] button').click()
  await expect(page).toHaveURL(target)
  expect((await page.request.get(local + '/api/book')).status()).toBe(403)
  expect((await page.request.get(local + '/api/changes')).status()).toBe(403)
  await page.context().addCookies([cookie!])
  expect((await page.request.get(local + '/api/book')).status()).toBe(403)
  await page.goto(local + '/?edit=en')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await page.getByLabel('Password', { exact: true }).fill('wrong-test-value')
  await page.getByRole('button', { name: 'Unlock', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Incorrect password')
  await expect(page.locator('.worker-row')).toHaveCount(0)
  await expect(page.locator('#password')).toHaveValue('')
  expect((await page.request.get(local + '/api/book')).status()).toBe(403)
})
