import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'

test('compare full and empty seats, inspect a ray, save a study and export the seat camera', async ({
  page,
}) => {
  const record = process.env.RECORD === '1'
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const file = async (name: string) => {
    const done = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await done).path())
  }
  await page.goto('./')
  for (const key of [
    'New project',
    'Assembly hall',
    '1,000-seat hall',
    'Create project',
    'Study',
    'Seat sightlines',
  ])
    await btn(key).click()
  const dialog = page.locator('dialog.sight')
  const visible = page.getByTestId('visible-seats')
  await expect(visible).toHaveText('746 / 1000')
  const name = dialog.getByLabel('Seat name')
  await name.fill('25-C01')
  await name.press('Enter')
  await expect(name).toHaveValue('25–C01')
  await expect(btn('Sightlines CSV')).toBeEnabled()
  if (record) await dialog.screenshot({ path: 'docs/gallery/sightlines.png' })
  const csv = await file('Sightlines CSV')
  const lines = csv.toString().trim().split(/\r?\n/)
  expect(lines.length).toBe(1001)
  expect(lines.filter((line) => line.includes('"audience"')).length).toBe(254)
  if (record) await writeFile('docs/examples/Alder-sightlines.csv', csv)
  const report = await file('Report SVG')
  expect(report.toString()).toContain('25–C01')
  expect(report.toString()).toContain('420mm')
  expect(report.toString()).not.toMatch(/NaN|Infinity|data-figure|<script/)
  const png = await file('Report PNG')
  expect(png.readUInt32BE(16)).toBe(4200)
  expect(png.readUInt32BE(20)).toBe(2970)
  expect(png.length).toBeGreaterThan(80000)
  if (record) {
    await writeFile('docs/examples/Alder-sightlines.svg', report)
    await writeFile('test-results/Alder-proof.png', png)
  }
  await btn('Next blocked seat').click()
  await expect(name).not.toHaveValue('25–C01')
  await dialog.getByRole('button', { name: /Lowest height with most views/ }).click()
  await expect(visible).toHaveText('1000 / 1000')
  await dialog.getByTitle('Reset study').click()
  await expect(visible).toHaveText('746 / 1000')
  const audience = dialog.getByLabel('Include audience')
  await audience.uncheck()
  await expect(visible).toHaveText('1000 / 1000')
  await btn('Set target on plan').click()
  await page.getByTestId('seat-map').click()
  await expect(btn('Set target on plan')).toHaveAttribute('aria-pressed', 'false')
  await dialog.getByTitle('Reset study').click()
  await expect(visible).toHaveText('746 / 1000')
  const height = dialog.getByLabel('Target height', { exact: true })
  await height.fill('2.4')
  await height.press('Enter')
  await btn('Save study').click()
  await expect(dialog.getByRole('button', { name: 'Saved', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await btn('Seat sightlines').click()
  await expect(height).toHaveValue('2.4')
  await name.fill('12-B03')
  await name.press('Enter')
  await expect(name).toHaveValue('12–B03')
  await btn('Save seat camera').click()
  await expect(dialog).toHaveCount(0)
  await expect(btn('Seat · 12–B03')).toBeAttached()
  if (record) {
    await page.mouse.move(0, 0)
    await page.waitForTimeout(450)
    await page.screenshot({ path: 'docs/gallery/seat-camera.png' })
  }
  await page.getByTitle('Export', { exact: true }).click()
  const p = decode(JSON.parse((await file('Habitat project')).toString()))
  expect(p.views.at(-1)?.target[1]).toBeCloseTo(2.4)
  expect(p.levels[0].sightline?.height).toBe(2.4)
  expect(p.views.at(-1)?.eye[1]).toBeCloseTo(1.15 + 11 * 0.08 + 0.006)
  expect(errors).toEqual([])
})

test('inspect a flat hall on a narrow Traditional Chinese screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.locator('.languagePicker select').selectOption('zh-TW')
  for (const name of ['新增專案', '集會堂', '建立專案'])
    await page.getByRole('button', { name, exact: true }).click()
  await page.keyboard.press('Control+k')
  await page.locator('dialog.command input').fill('座位視線分析')
  await page.keyboard.press('Enter')
  const dialog = page.locator('dialog.sight')
  await expect(page.getByTestId('visible-seats')).toHaveText('186 / 288')
  await dialog.getByLabel('計入觀眾').uncheck()
  await expect(page.getByTestId('visible-seats')).toHaveText('288 / 288')
  expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(2)
})
