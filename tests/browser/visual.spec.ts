const artifacts = process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts'
import { test, expect } from '@playwright/test'
test('render the design studio and collection', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 900))
  })
  await page.goto('./')
  await page.waitForSelector('canvas')
  const shot = async (name: string) => {
    await page.waitForTimeout(550)
    await page.screenshot({ path: artifacts + '/gallery/' + name + '.png' })
  }
  await shot('home')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Open studio' }).click()
  await page.getByTestId('plan').waitFor()
  await shot('plan')
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await shot('scene')
  await page.getByTitle('Show roofs').click()
  await shot('dollhouse')
  expect(errors).toEqual([])
})
