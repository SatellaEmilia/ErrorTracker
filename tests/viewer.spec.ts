import { test, expect } from '@playwright/test'

test('public screen uses only numbered totals without private editing controls', async ({ page }) => {
  const sample = {
    day: '2026-12-23',
    workers: Array.from({ length: 13 }, (_, i) => ({ number: i + 1, daily: i, total: i + 2 })),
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
    expect(Object.keys(row).sort()).toEqual(['daily', 'number', 'total'])
    expect(Object.values(row).every(Number.isSafeInteger)).toBeTruthy()
  }
  await expect(page.locator('article.public-row')).toHaveCount(data.workers.length)
  await expect(page.locator('.mark,.more-mark,.export,.import,.add,textarea,[type=file]')).toHaveCount(0)
  await expect(page.locator('.signin,form,input[type=password]')).toHaveCount(0)
  await expect(page.locator('a.open-editor')).toHaveAttribute(
    'href',
    'https://errortracker-owner.emiliabluuu.chatgpt.site/?edit=th',
  )
  await expect(page.locator('body')).not.toContainText(/sign[ -]?in|log[ -]?in|เข้าสู่ระบบ/i)
  for (const width of [320, 390, 768, 1024, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    for (let i = 0; i < 2; ++i) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.locator('.language').click()
    }
  }
  await page.locator('.search input').fill('01')
  await expect(page.locator('article.public-row')).toHaveCount(1)
})
