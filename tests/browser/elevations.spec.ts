import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
test('exterior grade, plan trace, tones and level annotations survive vector export', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Hillside Residence/ }).click()
  await page.getByRole('button', { name: 'Sheets', exact: true }).click()
  await page.locator('.sheettools .listButton').filter({ hasText: 'Elevation' }).click()
  const sheet = page.getByTestId('sheet'),
    grade = sheet.locator('[data-grade=elevation] polyline')
  const pick = (name: string, label: string) =>
    page.getByRole('combobox', { name, exact: true }).selectOption({ label })
  await expect(sheet.locator('[data-grade=elevation]').first()).toBeVisible()
  const front = await grade.first().getAttribute('points')
  await pick('View', 'West')
  await expect(grade.first()).not.toHaveAttribute('points', front!)
  await expect(page.getByLabel('Grade position on plan')).toBeVisible()
  const dir = process.env.RECORD === '1' ? 'docs/gallery' : 'test-results'
  await page.screenshot({ path: dir + '/hillside-elevation.png' })
  await pick('Drawing style', 'Linework')
  await expect(sheet.locator('[data-tone=Linework] > [data-surface]').first()).toHaveAttribute(
    'fill',
    '#fff',
  )
  await pick('Drawing style', 'Monochrome')
  await pick('Exterior grade', 'Site profile')
  const slider = page.getByLabel('Profile offset', { exact: false })
  await slider.press('PageUp')
  await expect(sheet).toContainText('Site profile at')
  const capture = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export sheet SVG' }).click()
  const data = await readFile(await (await capture).path(), 'utf8')
  expect(data).toContain('data-grade="elevation"')
  expect(data).toContain('data-tone="Monochrome"')
  expect(data).not.toMatch(/NaN|Infinity/)
  if (process.env.RECORD === '1') await writeFile('docs/examples/Hillside-elevation.svg', data)
  await pick('Exterior grade', 'Off')
  await expect(grade).toHaveCount(0)
})
