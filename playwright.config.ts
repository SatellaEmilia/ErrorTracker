import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 20000,
  use: {
    baseURL: process.env.ERRORTRACKER_URL || 'http://127.0.0.1:4182/',
    timezoneId: 'Asia/Bangkok',
    channel: process.env.CHROME_CHANNEL || 'chrome',
  },
  webServer: process.env.ERRORTRACKER_URL
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4182 --strictPort',
        url: 'http://127.0.0.1:4182/',
        reuseExistingServer: false,
      },
})
