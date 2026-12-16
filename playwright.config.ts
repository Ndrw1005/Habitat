import { defineConfig } from '@playwright/test'
const browserName =
  process.env.ENGINE === 'webkit' ? 'webkit' : process.env.ENGINE === 'firefox' ? 'firefox' : 'chromium'
const release = process.env.SERVE_DIST === '1'
const baseURL =
  process.env.HABITAT_URL || (release ? 'http://127.0.0.1:4174/Habitat/' : 'http://127.0.0.1:5173/')
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  // Hosted Chromium renders Three.js on the CPU. Keep local feedback quick.
  retries: process.env.CI ? 1 : 0,
  timeout: process.env.CI ? 180000 : 90000,
  expect: { timeout: process.env.CI ? 35000 : 12000 },
  use: {
    baseURL,
    locale: 'en-US',
    actionTimeout: process.env.CI ? 60000 : 30000,
    viewport: { width: 1440, height: 900 },
    browserName,
    channel: browserName === 'chromium' ? (process.env.CI ? 'chromium' : 'chrome') : undefined,
    launchOptions: { args: browserName === 'chromium' ? ['--enable-unsafe-swiftshader'] : [] },
  },
  webServer: process.env.HABITAT_URL
    ? undefined
    : {
        command: release ? 'node scripts/serve.mjs' : 'npm run dev -- --host 127.0.0.1',
        url: baseURL,
        reuseExistingServer: !release,
      },
})
