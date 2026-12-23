import { test, expect } from '@playwright/test'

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
})
