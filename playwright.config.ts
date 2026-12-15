import { defineConfig } from '@playwright/test'
const browserName=process.env.ENGINE==='webkit'?'webkit':process.env.ENGINE==='firefox'?'firefox':'chromium'
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  use: {
    baseURL: process.env.HABITAT_URL || 'http://127.0.0.1:5173/',
    viewport: { width: 1440, height: 900 },
    browserName,channel: browserName==='chromium'?(process.env.CI ? 'chromium' : 'chrome'):undefined,
    launchOptions: { args: browserName==='chromium'?['--enable-unsafe-swiftshader']:[] },
  },
  webServer: process.env.HABITAT_URL
    ? undefined
    : {
        command: 'npm run dev -- --host 127.0.0.1',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: true,
      },
})
