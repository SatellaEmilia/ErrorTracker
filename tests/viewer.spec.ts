import { test, expect } from '@playwright/test'

test('monthly and yearly tabs, dated reasons, previous periods and chart drill-down', async ({
  page,
}) => {
  const demo = [
    { number: 1, name: 'Demo A', role: 'Test' },
    { number: 2, name: 'Demo B', role: 'QA' },
  ]
  if (!process.env.ERRORTRACKER_URL) {
    const headers = { 'access-control-allow-origin': '*' }
    const day = '2025-03-10'
    await page.route('**/api/totals', (r) =>
      r.fulfill({ headers, json: { day, workers: demo.map((w) => ({ ...w, daily: 0, total: 2 })) } }),
    )
    await page.route('**/api/report?*', (r) => {
      const period = new URL(r.request().url()).searchParams.get('period')!
      const activity = [
        { day: '2024-02-29', reason: 'Leap day' },
        { day: '2024-02-01', reason: 'Earlier issue' },
        { day: '2024-01-31', reason: 'January case' },
      ].filter((e) => e.day.startsWith(period))
      const workers = demo.map((w, i) => ({
        ...w,
        archived: false,
        count: i ? 0 : activity.length,
        items: i ? [] : activity,
      }))
      const months =
        period.length === 4
          ? Array.from(
              { length: 12 },
              (_, i) => activity.filter((e) => Number(e.day.slice(5, 7)) === i + 1).length,
            )
          : undefined
      return r.fulfill({ headers, json: { day, period, firstYear: 2024, workers, months } })
    })
  }
  const totals = page.waitForResponse((r) => r.url().endsWith('/api/totals'))
  await page.goto('./')
  const { day } = await (await totals).json()
  const monthly = page.getByRole('button', { name: 'รายเดือน', exact: true })
  await monthly.click()
  const rows = page.locator('.period-roster article')
  await expect(rows.first()).toBeVisible()
  await expect(page.getByLabel('เลือกเดือน')).toHaveValue(day.slice(0, 7))
  await expect(page.getByLabel('เดือนถัดไป')).toBeDisabled()
  const prior = String(Number(day.slice(0, 4)) - 1)
  await page.getByLabel('เลือกปี').selectOption(prior)
  await page.getByLabel('เลือกเดือน').selectOption(prior + '-02')
  await expect(page).toHaveURL(new RegExp('#' + prior + '-02$'))
  await expect(rows.first()).toBeVisible()
  for (const width of [320, 390, 740, 741, 960, 1024, 1366]) {
    await page.setViewportSize({ width, height: 830 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  if (!process.env.ERRORTRACKER_URL) {
    await expect(page.locator('.overview .stat-value strong')).toHaveText(['2', '2', '1'])
    await expect(rows.first().locator('.latest-reason')).toContainText('Leap day')
    await expect(rows.last().locator('.day-value strong')).toHaveText('0')
  }
  await rows.first().locator('.numbered').click()
  await expect(page.locator('.period-caption')).toContainText('กุมภาพันธ์ ' + (Number(prior) + 543))
  if (!process.env.ERRORTRACKER_URL) {
    await expect(page.locator('dialog li p')).toHaveText(['Leap day', 'Earlier issue'])
    await expect(page.locator('dialog')).not.toContainText('January case')
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.month-bars button')).toHaveCount(12)
  await expect(page.getByLabel('เลือกปี')).toHaveValue(prior)
  if (!process.env.ERRORTRACKER_URL)
    await expect(rows.first().locator('.day-value strong')).toHaveText('3')
  await page.setViewportSize({ width: 320, height: 815 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.locator('.month-bars button').first().click()
  await expect(page.getByLabel('เลือกเดือน')).toHaveValue(prior + '-01')
  await expect(rows.first()).toBeVisible()
  if (!process.env.ERRORTRACKER_URL)
    await expect(rows.first().locator('.latest-reason')).toContainText('January case')
  await page.getByLabel('เดือนก่อนหน้า').click()
  const dec = String(Number(prior) - 1) + '-12'
  await expect(page.getByLabel('เลือกเดือน')).toHaveValue(dec)
  await page.reload()
  await expect(page.getByLabel('เลือกเดือน')).toHaveValue(dec)
  await expect(rows.first()).toBeVisible()
  if (!process.env.ERRORTRACKER_URL)
    await expect(page.locator('.overview .stat-value strong')).toHaveText(['2', '0', '2'])
  await page.locator('.language').click()
  await page.getByLabel('Next month').click()
  await expect(page.getByLabel('Choose month')).toHaveValue(prior + '-01')
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(page.locator('.lifetime').first()).toBeVisible()
})

test('dashboard shows names, positions and totals without unlocking the editor', async ({ page }) => {
  const sample = {
    day: '2026-12-23',
    workers: Array.from({ length: 13 }, (_, i) => ({
      number: i + 1,
      name: i === 0 ? 'พนักงานตัวอย่าง ทดสอบระบบ' : 'Test Worker ' + (i + 1),
      role: i === 0 ? '' : i === 1 ? 'วิศวกร' : 'ธุรการ',
      daily: i,
      total: i + 2,
    })),
  }
  if (!process.env.ERRORTRACKER_URL)
    await page.route('**/api/totals', (route) =>
      route.fulfill({ json: sample, headers: { 'Access-Control-Allow-Origin': '*' } }),
    )
  const feed = page.waitForResponse((r) => r.url().endsWith('/api/totals'))
  await page.goto('./')
  const response = await feed
  expect(response.status()).toBe(200)
  const data = await response.json()
  expect(Object.keys(data).sort()).toEqual(['day', 'workers'])
  for (const row of data.workers) {
    expect(Object.keys(row).sort()).toEqual(['daily', 'name', 'number', 'role', 'total'])
    expect([row.daily, row.number, row.total].every(Number.isSafeInteger)).toBeTruthy()
    expect(typeof row.name).toBe('string')
    expect(typeof row.role).toBe('string')
  }
  await expect(page.locator('article.public-row')).toHaveCount(data.workers.length)
  await expect(page.locator('.mark,.more-mark,.export,.import,.add,textarea,[type=file]')).toHaveCount(0)
  await expect(page.locator('.signin,form,input[type=password]')).toHaveCount(0)
  await expect(page.locator('a.open-editor')).toHaveAttribute(
    'href',
    'https://errortracker-owner.emiliabluuu.chatgpt.site/?edit=th',
  )
  await expect(page.locator('body')).not.toContainText(/sign[ -]?in|log[ -]?in|เข้าสู่ระบบ/i)
  await expect(page.locator('a.open-editor')).toHaveText('แก้ไขข้อมูล')
  const rows = page.locator('article.public-row')
  for (const width of [320, 390, 740, 768, 960, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    for (const [i, w] of data.workers.entries()) {
      const row = rows.nth(i)
      const visibleRole = row.locator(width > 960 ? '.position' : '.identity small')
      await expect(row.locator('.full-name')).toHaveText(
        w.name || 'พนักงาน ' + String(w.number).padStart(2, '0'),
      )
      await expect(visibleRole).toBeVisible()
      await expect(visibleRole).toHaveText(w.role || 'ไม่ระบุ')
    }
    for (let i = 0; i < 2; ++i) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.locator('.language').click()
    }
  }
  const search = page.locator('.search input')
  const named = data.workers.find((w: { name: string }) => w.name)
  const positioned = data.workers.find((w: { role: string }) => w.role)
  if (named) {
    await search.fill(named.name)
    await expect(rows.first()).toContainText(named.name)
  }
  if (positioned) {
    await search.fill(positioned.role)
    await expect(rows.first().locator('.position')).toHaveText(positioned.role)
  }
  await search.fill('#01')
  await expect(page.locator('article.public-row')).toHaveCount(1)
  await expect(rows.locator('.row-edit')).toHaveAttribute(
    'href',
    'https://errortracker-owner.emiliabluuu.chatgpt.site/?edit=th&worker=1',
  )
  await page.locator('.filter-reset button').click()
  const filter = page.locator('.state-filter select')
  const errors = data.workers.filter((w: { daily: number }) => w.daily > 0).length
  await filter.selectOption('errors')
  await expect(rows).toHaveCount(errors)
  await filter.selectOption('clear')
  await expect(rows).toHaveCount(data.workers.length - errors)
  await filter.selectOption('')
  if (!process.env.ERRORTRACKER_URL) {
    await page.route('**/api/history?worker=2', (r) =>
      r.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: {
          number: 2,
          name: sample.workers[1].name,
          items: [{ day: sample.day, reason: 'Test reason' }],
        },
      }),
    )
  }
  await page.setViewportSize({ width: 320, height: 740 })
  const responseHistory = page.waitForResponse((r) => r.url().endsWith('/api/history?worker=2'))
  await rows.nth(1).locator('.numbered').click()
  const history = await (await responseHistory).json()
  expect(Object.keys(history).sort()).toEqual(['items', 'name', 'number'])
  for (const item of history.items) expect(Object.keys(item).sort()).toEqual(['day', 'reason'])
  await expect(page.locator('dialog .history-person')).toContainText(data.workers[1].name)
  if (history.items.length)
    await expect(page.locator('dialog .public-history li').first()).toContainText(
      history.items[0].reason,
    )
  else await expect(page.locator('dialog .no-history')).toBeVisible()
  await expect(page.locator('dialog textarea,dialog input')).toHaveCount(0)
  expect(await page.locator('dialog').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
})
