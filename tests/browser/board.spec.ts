import { test, expect, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
const capture = process.env.RECORD === '1'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function data(page: Page, name: string) {
  const pending = page.waitForEvent('download')
  await button(page, name).click()
  return readFile(await (await pending).path())
}
test('compose a live presentation board, drag and resize figures, print without editing guides', async ({
  page,
}) => {
  const issues: string[] = []
  page.on('pageerror', (e) => issues.push(e.message))
  const click = (name: string) => button(page, name).click()
  const pick = (name: string, value: string) =>
    page.getByRole('combobox', { name, exact: true }).selectOption(value)
  const sheet = page.getByTestId('sheet')
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Cedar Reading House' }).click()
  await click('Sheets')
  await page.locator('.sheettools .listButton').filter({ hasText: 'Presentation board' }).click()
  await expect(sheet.locator('[data-figure="Model view"] image')).toBeVisible()
  await expect(sheet.locator('[data-figure]')).toHaveCount(7)
  await click('Save to drawing set')
  if (capture) await page.screenshot({ path: 'docs/gallery/board-editor.png', animations: 'disabled' })
  await pick('Layout', 'Blank board')
  await click('Replace layout')
  await pick('New figure', 'Text block')
  await page.getByTitle('Add figure', { exact: true }).click()
  await page.getByLabel('Board text').fill('A quiet place to read.')
  const figure = sheet.locator('rect[data-frame]:not([data-resize])')
  const drag = async (selector: typeof figure, x: number, y: number) => {
    const box = (await selector.boundingBox())!
    const u = box.x + box.width / 2,
      v = box.y + box.height / 2
    await page.mouse.move(u, v)
    await page.mouse.down()
    await page.mouse.move(u + x, v + y, { steps: 6 })
    await page.mouse.up()
  }
  const origin = Number(await figure.getAttribute('x'))
  await drag(figure, 110, 50)
  const moved = Number(await figure.getAttribute('x'))
  expect(moved).toBeGreaterThan(origin + 70)
  await page.keyboard.press('ArrowRight')
  await expect(figure).toHaveAttribute('x', String(moved + 3))
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(figure).toHaveAttribute('x', String(moved))
  const width = Number(await figure.getAttribute('width'))
  await drag(sheet.locator('[data-resize]'), 50, 40)
  expect(Number(await figure.getAttribute('width'))).toBeGreaterThan(width)
  const draft = (await data(page, 'Export sheet SVG')).toString()
  expect(draft.includes('data-paper-controls')).toBe(false)
  expect(draft.includes('A quiet place to read.')).toBe(true)
  await pick('Layout', 'Finish study')
  await click('Replace layout')
  await expect(sheet.locator('[data-figure="Material sample"]')).toHaveCount(6)
  await sheet.locator('rect[data-frame]:not([data-resize])').nth(3).click()
  await pick('Finish', 'roofslate')
  await expect(sheet.locator('[data-figure="Material sample"]').first().locator('image')).toBeVisible()
  await page.getByLabel('Title', { exact: true }).fill('Reading House · Material study')
  await click('Preview')
  await expect(sheet.locator('[data-paper-controls]')).toHaveCount(0)
  if (capture) {
    await page.mouse.move(0, 0)
    await sheet.screenshot({ path: 'docs/gallery/finish-board.png', animations: 'disabled' })
    if (page.context().browser()?.browserType().name() === 'chromium')
      await page.pdf({
        path: 'docs/examples/Reading-House-board.pdf',
        preferCSSPageSize: true,
        printBackground: true,
      })
  }
  const svg = (await data(page, 'Export sheet SVG')).toString()
  expect(svg.includes('data:image/jpeg')).toBe(true)
  expect(svg.includes('data:image/png')).toBe(true)
  await page.getByTitle('Export', { exact: true }).click()
  const file = await data(page, 'Habitat project')
  const p = decode(JSON.parse(file.toString()))
  expect(p.sheets?.[0].frames?.[3].mat).toBe('roofslate')
  expect(file.toString()).not.toContain('data:image')
  if (capture) await writeFile('docs/examples/Reading-House-board.habitat', file)
  expect(issues).toEqual([])
})
test('a Traditional Chinese board supports independent levels, sections and overflow recovery at phone width', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('combobox', { name: 'Language' }).selectOption('zh-TW')
  await page.locator('.gallery button').filter({ hasText: '山坡住宅' }).click()
  await button(page, '圖紙').click()
  await page.locator('.sheettools .listButton').filter({ hasText: '設計展板' }).click()
  await button(page, '加入圖紙集').click()
  await page.setViewportSize({ width: 390, height: 844 })
  const tools = page.locator('.boardTools')
  const sheet = page.getByTestId('sheet')
  await tools.getByLabel('配置', { exact: true }).selectOption('Plans and sections')
  await button(page, '套用配置並取代目前圖件').click()
  await tools.getByLabel('圖件樓層').selectOption({ index: 2 })
  await expect(sheet.locator('[data-figure="Floor plan"]')).toContainText('起居大廳')
  await tools.getByLabel('選取的圖件').selectOption({ index: 2 })
  await tools.getByLabel('視向', { exact: true }).selectOption('East')
  await expect(sheet.locator('[data-figure="Section"]')).toContainText('東')
  const cut = tools.getByLabel('剖切偏移 (m)')
  await cut.fill('-1.5')
  await cut.press('Enter')
  await expect(cut).toHaveValue('-1.5')
  if (capture) await page.screenshot({ path: 'docs/gallery/board-mobile.png', animations: 'disabled' })
  await tools.getByLabel('新圖件類型').selectOption('Text block')
  await page.getByTitle('新增圖件', { exact: true }).click()
  await tools.getByLabel('展板內文').fill('東側山坡入口與一樓露臺。'.repeat(40))
  await expect(tools.locator('.boardWarning')).toBeVisible()
  await tools.getByLabel('展板內文').fill('東側山坡入口與一樓露臺。')
  await expect(tools.locator('.boardWarning')).toHaveCount(0)
  await expect(sheet).toContainText('東側山坡入口')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
