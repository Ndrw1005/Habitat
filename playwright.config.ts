import { defineConfig } from '@playwright/test'
const browserName =
  process.env.ENGINE === 'webkit' ? 'webkit' : process.env.ENGINE === 'firefox' ? 'firefox' : 'chromium'
const release = process.env.SERVE_DIST === '1'
const baseURL =
  process.env.HABITAT_URL || (release ? 'http://127.0.0.1:4174/Habitat/' : 'http://127.0.0.1:5173/')
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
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
