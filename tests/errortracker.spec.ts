import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.worker-row')).toHaveCount(13)
  await expect(page.locator('.brand')).toHaveText('ErrorTracker')
  await expect(page).toHaveTitle(/^ErrorTracker · /)
})

test('Thai quick checks, overflow, undo, daily navigation, calendar, notes and history', async ({
  page,
}) => {
  const row = page.locator('.worker-row').first()
  const stats = page.locator('.stat-value strong')
  await expect(stats).toHaveText(['13', '0', '13'])
  await row.locator('.mark').first().click()
  await expect(stats).toHaveText(['13', '1', '12'])
  await expect(row.locator('.checked')).toHaveCount(1)
  await row.locator('.checked').click()
  await expect(stats).toHaveText(['13', '0', '13'])
  await page.getByText('เลิกทำ').click()
  for (let i = 1; i <= 6; i++) await row.locator('.more-mark').click()
  await expect(row.locator('.checked')).toHaveCount(5)
  await expect(row.locator('.marks small')).toHaveText('+2')
  await page.getByText('หมายเหตุ', { exact: true }).click()
  await page.locator('textarea').fill('Test QA')
  await page.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await page.reload()
  await expect(stats).toHaveText(['13', '7', '12'])
  await page.getByLabel('วันก่อนหน้า').click()
  await expect(stats).toHaveText(['13', '0', '13'])
  await row.locator('.more-mark').click()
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
  await page.getByLabel('Search workers').fill('Test person')
  await expect(page.locator('.worker-row')).toHaveCount(1)
  await page.locator('.more').click()
  await page.getByLabel('Name', { exact: true }).fill('QA Tester')
  await page.getByText('Save', { exact: true }).click()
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
  await expect(page.locator('.checked')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.checked')).toHaveCount(1)
  await page.locator('nav button').last().click()
  await expect(page.locator('.log-entry')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('records and language saved under the previous name still load', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('worker-tally.lang', 'en')
    localStorage.setItem('worker-tally.book.v1', JSON.stringify({
      type: 'tally-backup-v1',
      workers: [{ id: '01', name: 'Test worker', role: 'QA' }],
      entries: [{ id: 'test-entry', worker: '01', created: Date.now(), day: '2026-01-01', note: 'Test note' }],
    }))
  })
  await page.reload()
  await expect(page.locator('.worker-name')).toContainText('Test worker')
  await expect(page.locator('.all-count')).toContainText('1')
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await expect(page.locator('.log-entry')).toContainText('Test note')
  await expect(page).toHaveTitle('ErrorTracker · Error history')
})

test('storage failure does not show a successful save', async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('Simulated storage problem')
    }
  })
  await page.locator('.more-mark').first().click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('.stat-value strong')).toHaveText(['13', '0', '13'])
})
