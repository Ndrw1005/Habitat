import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { metrics } from '../../src/model/analysis'
// @ts-ignore JavaScript validator
import validator from 'gltf-validator'
test('configure a thousand seats, inspect the stage and issue the hall model, plan and saved section', async ({
  page,
}) => {
  test.setTimeout(process.env.CI ? 240000 : 135000)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const record = process.env.RECORD === '1'
  const capture = async (name: string) => {
    if (!record) return
    await page.mouse.move(0, 0)
    await page.waitForTimeout(480)
    await page.screenshot({ path: 'docs/gallery/' + name + '.png' })
  }
  const file = async (name: string) => {
    const result = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await result).path())
  }
  await page.goto('./')
  await btn('New project').click()
  await btn('Assembly hall').click()
  const count = page.getByTestId('seat-count')
  await expect(count).toHaveText('288 seats')
  await page.getByRole('slider', { name: /Seat blocks/ }).press('ArrowLeft')
  await expect(count).toHaveText('192 seats')
  await btn('1,000-seat hall').click()
  await expect(count).toHaveText('1000 seats')
  await capture('assembly-hall')
  await btn('Create project').click()
  await expect(page.locator('canvas')).toBeVisible()
  await page.getByTitle('Frame building').click()
  await capture('alder-hall')
  await btn('From the stalls').click()
  await capture('hall-seats')
  await btn('From the stage').click()
  await capture('hall-stage')
  await btn('Entrance court').click()
  await capture('hall-court')
  await page.getByTitle('Export', { exact: true }).click()
  const data = await file('Habitat project')
  const p = decode(JSON.parse(data.toString()))
  expect(p.levels[0].entities.filter((e) => e.type === 'item' && e.kind === 'chair')).toHaveLength(1000)
  expect(p.sheets).toHaveLength(4)
  if (record) {
    console.log(metrics(p).net)
    await writeFile('docs/examples/Alder-Hall.habitat', data)
  }
  const glb = await file('3D model · GLB')
  const check = await validator.validateBytes(new Uint8Array(glb), { maxIssues: 100 })
  expect(check.issues.numErrors).toBe(0)
  expect(check.issues.numWarnings).toBe(0)
  await page.keyboard.press('Escape')
  await btn('Sheets').click()
  await page.getByRole('button', { name: /Saved sheets/ }).click()
  await page.locator('.bookItem').nth(1).click()
  await capture('hall-seating')
  await page.locator('.bookItem').nth(2).click()
  await capture('hall-section')
  const section = await file('Export sheet SVG')
  expect(section.toString()).not.toMatch(/NaN|Infinity/)
  if (record) await writeFile('docs/examples/Alder-section.svg', section)
  await page.reload()
  await btn('Open studio').click()
  await expect(page.getByTestId('plan').locator('[data-id]')).not.toHaveCount(0)
  expect(errors).toEqual([])
})
test('Alder Hall controls in Traditional Chinese at 390 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.locator('.languagePicker select').selectOption('zh-TW')
  await page.getByRole('button', { name: '新增專案', exact: true }).click()
  await page.getByRole('button', { name: '集會堂', exact: true }).click()
  await page.getByRole('button', { name: '千人會堂', exact: true }).click()
  await expect(page.getByTestId('seat-count')).toHaveText('1000 席')
  expect(await page.locator('dialog').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(3)
})
