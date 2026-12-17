import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { blank, makeWall, makeOpening } from '../../src/model/catalog'
import { decode } from '../../src/model/operations'
import { openings } from '../../src/model/schema'
test('define a window, place it repeatedly, update siblings, override one and round-trip the library', async ({
  page,
}) => {
  const p = blank('Façade test')
  const w = makeWall([-7, 0], [7, 0])
  const o = makeOpening(w.id, 0.18, 'window')
  p.levels[0].entities = [w, o]
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await btn('New project').click()
  await btn('Create project').click()
  await page.getByTitle('Open projects').click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'Bay.habitat',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(p)),
  })
  const plan = page.getByTestId('plan')
  await plan.locator('[data-id="' + o.id + '"]').click()
  const library = page.getByRole('button', { name: /^Opening types/ })
  await library.click()
  const dialog = page.getByRole('dialog')
  await page.getByLabel('New type name').fill('East light')
  await btn('Create type from selection').click()
  await btn('Place on wall').click()
  const pos = await plan.locator('polygon[data-id]').first().boundingBox()
  await page.keyboard.down('Shift')
  await page.mouse.click(pos!.x + pos!.width * 0.5, pos!.y + pos!.height * 0.5)
  await page.keyboard.up('Shift')
  await page.mouse.click(pos!.x + pos!.width * 0.82, pos!.y + pos!.height * 0.5)
  const sill = page.getByLabel('Sill', { exact: true })
  await sill.fill('1000mm')
  await sill.press('Enter')
  await library.click()
  await expect(dialog).toContainText('Overrides · Sill')
  const input = (s: string) => dialog.getByLabel(s, { exact: true })
  const update = btn('Update type · 3 instances')
  await input('Height').fill('4')
  await update.click()
  await expect(dialog).toContainText('Opening extends above wall.')
  await input('Height').fill('1.35')
  await input('Sill').fill('750mm')
  await update.click()
  const file = async (name: string) => {
    const wait = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await wait).path())
  }
  const type = await file('Export type')
  expect(JSON.parse(type.toString()).definition).toMatchObject({ name: 'East light', h: 1.35, z: 0.75 })
  if (process.env.RECORD === '1') await page.screenshot({ path: 'docs/gallery/types.png' })
  await btn('Duplicate type').click()
  await expect(page.locator('.typeList button')).toHaveCount(2)
  await btn('Delete unused type').click()
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'East.habtype', mimeType: 'application/json', buffer: type })
  await expect(page.locator('.typeList button')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(sill).toHaveValue('1')
  await page.getByTitle('Export', { exact: true }).click()
  const saved = decode(JSON.parse((await file('Habitat project')).toString()))
  const rows = openings(saved.levels[0])
  expect(rows.map((q) => q.z)).toEqual([0.75, 0.75, 1])
  expect(rows.every((q) => q.h === 1.35 && q.typeId === saved.openingTypes![0].id)).toBe(true)
  expect(saved.openingTypes).toHaveLength(2)
  await page.keyboard.press('Escape')
  await page.locator('.languagePicker select').selectOption('zh-TW')
  await page.getByRole('button', { name: /^門窗類型庫/ }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(dialog.getByLabel('類型名稱', { exact: true })).toHaveValue('East light')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  if (process.env.RECORD === '1') await page.screenshot({ path: 'docs/gallery/types-zh.png' })
})
