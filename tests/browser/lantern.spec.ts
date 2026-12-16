import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { metrics, issues } from '../../src/model/analysis'
import { openings, round } from '../../src/model/schema'
// @ts-ignore Khronos provides an untyped JS validator
import validator from 'gltf-validator'

test('edit a folding wall, canted bay and clerestory, reopen the set and validate the articulated GLB', async ({
  page,
}) => {
  const capture = process.env.RECORD === '1'
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const pick = (name: string, option: string) =>
    page.getByRole('combobox', { name, exact: true }).selectOption(option)
  const file = async (name: string) => {
    const pending = page.waitForEvent('download')
    await click(name)
    return readFile(await (await pending).path())
  }
  const shot = async (name: string) => {
    await page.mouse.move(0, 0)
    if (capture) await page.screenshot({ path: 'docs/gallery/' + name + '.png', animations: 'disabled' })
  }
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Lantern Studio' }).click()
  await page.getByTitle('Export', { exact: true }).click()
  const json = await file('Habitat project')
  const p = decode(JSON.parse(json.toString()))
  expect(issues(p)).toEqual([])
  console.log('Lantern Studio', round(metrics(p).net, 2), p.levels[0].entities.length)
  if (capture) await writeFile('docs/examples/Lantern-Studio.habitat', json)
  await page.keyboard.press('Escape')
  await click('3D')
  await page.getByTitle('Frame building').click()
  await page.waitForTimeout(320)
  await shot('lantern-studio')
  await click('Plan')
  const plan = page.getByTestId('plan')
  const select = async (style: string) => {
    const node = plan.locator('[data-opening-style=' + style + '] polyline').first()
    await node.waitFor({ state: 'attached' })
    const box = await node.boundingBox()
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
  }
  await page.waitForTimeout(240)
  await select('folding')
  await expect(page.getByLabel('Opening detail')).toBeVisible()
  await shot('folding-door')
  await pick('Folding panels', '4')
  const fraction = page.getByLabel('Open fraction', { exact: false })
  await fraction.press('End')
  await expect(fraction).toHaveValue('100')
  await page.getByLabel('Reverse hinge').check()
  await expect(plan.locator('[data-opening-style=folding] polyline')).toHaveCount(8)
  await select('bay')
  await pick('Glass finish', 'glass')
  const depth = page.getByLabel('Bay projection', { exact: true })
  await depth.fill('1.15')
  await depth.press('Enter')
  await page.getByLabel('Flip projection').uncheck()
  await page.getByTitle('Undo', { exact: true }).click()
  await select('bay')
  await expect(page.getByLabel('Flip projection')).toBeChecked()
  await select('clerestory')
  await pick('Style', 'sliding')
  await fraction.press('End')
  await click('Sheets')
  await page.getByRole('button', { name: /Saved sheets/ }).click()
  await expect(page.getByTestId('sheet').locator('image').first()).toBeVisible()
  await expect(page.locator('.paper > svg')).toHaveCount(4)
  await click('Preview')
  await shot('lantern-board')
  await page.locator('.bookItem').nth(2).click()
  const svg = await file('Export sheet SVG')
  expect(svg.toString()).toContain('data-surface="glass"')
  expect(svg.toString()).not.toMatch(/NaN|Infinity/)
  await page.getByTitle('Export', { exact: true }).click()
  const backup = decode(JSON.parse((await file('Habitat project')).toString()))
  const parts = openings(backup.levels[0])
  expect(parts[0]).toMatchObject({ open: 1, panels: 4, reverse: true })
  expect(parts[1]).toMatchObject({ bayDepth: 1.15, glazing: 'glass', flip: true })
  expect(parts[2]).toMatchObject({ open: 1, style: 'sliding' })
  const result = await validator.validateBytes(new Uint8Array(await file('3D model · GLB')), {
    maxIssues: 300,
  })
  expect(result.issues.numErrors).toBe(0)
  expect(result.issues.numWarnings).toBe(0)
  expect(errors).toEqual([])
})
