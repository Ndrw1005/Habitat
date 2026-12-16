import { test, expect, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { decode } from '../../src/model/operations'
import { blank, makeOpening, makeWall } from '../../src/model/catalog'
import { defaultSheet } from '../../src/model/documentation'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function download(p: Page, name: string) {
  const waiting = p.waitForEvent('download')
  await button(p, name).click()
  return readFile(await (await waiting).path())
}
test('assemble a critique set, reorder, reopen and publish numbered A3 sheets as PDF, SVG ZIP and PNG', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const action = (s: string) => button(page, s).click()
  const title = page.getByLabel('Title', { exact: true })
  const sheet = page.getByTestId('sheet')
  const choose = (name: string, value: string) =>
    page.getByRole('combobox', { name, exact: true }).selectOption(value)
  const template = (name: string) =>
    page.locator('.sheettools .listButton').filter({ hasText: name }).click()
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Hillside Residence' }).click()
  await action('Sheets')
  await title.fill('Hillside Residence')
  await action('Save to drawing set')
  await expect(sheet.locator('image')).toBeVisible()
  await action('Add another sheet')
  await template('Floor plan')
  await choose('Level', '1')
  await choose('Print scale', '10')
  await expect(sheet).toContainText('Scale reduced to fit')
  await choose('Print scale', '100')
  await title.fill('Garden plan')
  await action('Save to drawing set')
  await action('Add another sheet')
  await template('Elevation')
  await choose('View', 'West')
  await title.fill('West façade')
  await action('Save to drawing set')
  await page.getByTitle('Duplicate sheet', { exact: true }).click()
  await title.fill('South façade')
  await choose('View', 'South')
  await page.getByTitle('Move sheet up', { exact: true }).click()
  await expect(sheet).toHaveAttribute('data-number', '03')
  await page.getByTitle('Delete sheet', { exact: true }).click()
  await expect(page.locator('.bookItem')).toHaveCount(3)
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(page.locator('.bookItem')).toHaveCount(4)
  await page.locator('.blockEditor summary').click()
  await page.getByLabel('Studio name').fill('Field Studio')
  await page.getByLabel('Project code').fill('HS-24')
  await page.getByLabel('Revision', { exact: true }).fill('B')
  await page.getByLabel('Drawn by').fill('林建築師')
  await action('Add another sheet')
  await template('Schedule')
  await choose('Schedule', 'Room program')
  await action('Save to drawing set')
  await page.locator('.bookItem').filter({ hasText: 'West façade' }).click()
  await expect(sheet).toContainText('West')
  await expect(sheet).toContainText('林建築師')
  await expect(sheet).toHaveAttribute('data-number', '04')
  const expected = await page.locator('.paper > svg').count()
  expect(expected).toBeGreaterThanOrEqual(5)
  await page.mouse.move(0, 0)
  if (process.env.RECORD === '1')
    await page.screenshot({ path: 'docs/gallery/drawing-set.png', animations: 'disabled' })
  const svg = (await download(page, 'Export sheet SVG')).toString()
  expect(svg).toContain('West façade')
  const png = await download(page, 'Export sheet PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([4200, 2970])
  const zip = unzipSync(await download(page, 'SVG set ZIP'))
  const files = Object.keys(zip)
  expect(files).toHaveLength(expected)
  expect(files[1]).toBe('A-02 Garden plan.svg')
  expect(files[2]).toBe('A-03 South façade.svg')
  expect(files[3]).toBe('A-04 West façade.svg')
  expect(Buffer.from(zip[files[0]]).toString()).toContain('data:image/png')
  for (const file of files) {
    const data = Buffer.from(zip[file]).toString()
    expect(data).toContain('Field Studio')
    expect(data.replace(/data:image\/png;base64,[^"]+/g, '')).not.toMatch(/NaN|Infinity/)
  }
  if (page.context().browser()?.browserType().name() === 'chromium') {
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length).toBe(expected)
    if (process.env.RECORD === '1') await writeFile('docs/examples/Hillside-critique.pdf', pdf)
  }
  await page.getByLabel('Print saved set').uncheck()
  await expect(page.locator('.paper > svg')).toHaveCount(1)
  await page.getByTitle('Export', { exact: true }).click()
  const data = await download(page, 'Habitat project')
  const p = decode(JSON.parse(data.toString()))
  expect(p.sheets?.map((v) => v.kind)).toEqual([
    'Portfolio',
    'Floor plan',
    'Elevation',
    'Elevation',
    'Schedule',
  ])
  expect(p.sheets?.[1].level).toBe(p.levels[1].id)
  if (process.env.RECORD === '1') await writeFile('docs/examples/Hillside-critique.habitat', data)
  await page.keyboard.press('Escape')
  await action('Plan')
  await page.getByTitle('Open projects').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'review.habitat', mimeType: 'application/json', buffer: data })
  await action('Sheets')
  await page.getByRole('button', { name: /Saved sheets/ }).click()
  await page.locator('.bookItem').nth(1).click()
  await expect(sheet).toContainText('Garden plan')
  await expect(sheet).toContainText('Garden floor')
  await expect(sheet).toContainText('HS-24')
  await expect(sheet).toContainText('100')
  expect(errors).toEqual([])
})
test('a missing level is reported and repairable in a narrow Traditional Chinese workspace', async ({
  page,
}) => {
  const p = blank('陽明山')
  p.sheets = [{ ...defaultSheet(p, 0), kind: 'Floor plan', level: 'removed' }]
  await page.goto('./')
  await page.getByRole('combobox', { name: 'Language' }).selectOption('zh-TW')
  await button(page, '我的專案').click()
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'book.habitat',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(p)),
    })
  await button(page, '圖紙').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: /已儲存圖紙/ }).click()
  await expect(page.getByTestId('sheet')).toContainText('找不到樓層')
  await expect(button(page, '匯出圖紙 SVG')).toBeDisabled()
  await page.locator('.sheettools select').first().selectOption('0')
  await expect(button(page, '匯出圖紙 SVG')).toBeEnabled()
  await expect(page.getByTestId('sheet')).toContainText('陽明山')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
test('a saved schedule expands in place and retains its page number for single-sheet export', async ({
  page,
}) => {
  const p = blank(),
    w = makeWall([0, 0], [40, 0])
  p.levels[0].entities = [
    w,
    ...Array.from({ length: 17 }, (_, i) => makeOpening(w.id, (i + 1) / 18, 'window')),
  ]
  p.sheets = [
    { ...defaultSheet(p, 0), kind: 'Schedule', group: 'Windows' },
    { ...defaultSheet(p, 0), kind: 'Floor plan' },
  ]
  await page.goto('./')
  await button(page, 'My projects').click()
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'long.habitat',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(p)),
  })
  await button(page, 'Sheets').click()
  await page.getByRole('button', { name: /Saved sheets/ }).click()
  await expect(page.locator('.paper > svg')).toHaveCount(3)
  await expect(page.getByTestId('sheet')).toContainText('W15')
  await page.getByTitle('Next page', { exact: true }).click()
  await expect(page.getByTestId('sheet')).toContainText('W17')
  await expect(page.getByTestId('sheet')).not.toContainText('W15')
  const svg = (await download(page, 'Export sheet SVG')).toString()
  expect(svg).toContain('data-number="02"')
  expect(svg).toContain('W16')
  await page.locator('.bookItem').nth(1).click()
  await expect(page.getByTestId('sheet')).toHaveAttribute('data-number', '03')
  await page.locator('.bookItem').first().click()
  await page.getByLabel('Illustrated schedule').check()
  await expect(page.locator('.paper > svg')).toHaveCount(4)
  await expect(page.getByTestId('sheet').locator('[data-register]')).toHaveCount(6)
  await page.getByTitle('Next page', { exact: true }).click()
  await page.getByTitle('Next page', { exact: true }).click()
  await expect(page.getByTestId('sheet').locator('[data-register]')).toHaveCount(5)
  const plate = (await download(page, 'Export sheet SVG')).toString()
  expect(plate).toContain('data-register="W17"')
  expect(plate).toContain('data-number="03"')
  await page.locator('.bookItem').nth(1).click()
  await expect(page.getByTestId('sheet')).toHaveAttribute('data-number', '04')
})
