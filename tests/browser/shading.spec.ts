import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { openings } from '../../src/model/schema'
// @ts-ignore Khronos provides an untyped JS validator
import validator from 'gltf-validator'
test('compare a canopy at different solar hours, export the half-hour samples and apply fins to a sliding window', async ({
  page,
}) => {
  const record = process.env.RECORD === '1'
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const shot = async (name: string) => {
    if (record) {
      await page.mouse.move(0, 0)
      await page.screenshot({ path: 'docs/gallery/' + name + '.png', animations: 'disabled' })
    }
  }
  const file = async (name: string) => {
    const result = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await result).path())
  }
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Lantern Studio' }).click()
  await btn('Study').click()
  await btn('Opening register').click()
  await page.locator('[data-opening-mark="W03"]').click()
  await btn('Locate in plan').click()
  await btn('Sunshade study').click()
  const grid = page.getByTestId('sun-grid')
  await expect(grid).toBeVisible()
  await page.locator('.shadeDays button').last().click()
  await btn('12:15').click()
  const metrics = page.getByTestId('shade-totals').locator('b')
  const before = await metrics.first().textContent()
  const factor = page.getByRole('slider', { name: /Gain factor/ })
  await factor.press('Home')
  await expect(metrics.nth(1)).toHaveText('0.00 kWh')
  await factor.press('End')
  expect(parseFloat((await metrics.first().textContent())!)).toBeGreaterThan(parseFloat(before!))
  await page.getByLabel('Vertical fins').check()
  await page.getByLabel('Shade finish').selectOption('cedar')
  await page.getByRole('slider', { name: /Projection/ }).press('ArrowRight')
  await shot('shade-study')
  const csv = (await file('Export study CSV')).toString().trim().split('\r\n')
  expect(csv.length).toBeGreaterThan(190)
  expect(csv[1].split(',')).toHaveLength(8)
  expect(
    csv.slice(1).some((line) => {
      const parts = line.split(',')
      return +parts[6] > +parts[7]
    }),
  ).toBe(true)
  await btn('Apply sunshade').click()
  const shades = page.getByTestId('plan').locator('[data-shade]')
  await expect(shades).toHaveCount(3)
  await page.keyboard.press('Control+z')
  await expect(shades).toHaveCount(0)
  await page.keyboard.press('Control+Shift+z')
  await expect(shades).toHaveCount(3)
  await btn('3D').click()
  await page.getByTitle('Frame building').click()
  await page.waitForTimeout(550)
  if (record) {
    const box = (await page.locator('canvas:visible').first().boundingBox())!
    const x = box.x + box.width * 0.35,
      y = box.y + box.height * 0.26
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + box.height * 0.166, y - box.height * 0.076, { steps: 14 })
    await page.mouse.up()
    await page.mouse.wheel(0, -920)
    await page.waitForTimeout(500)
    await shot('canopy')
  }
  await page.getByTitle('Export', { exact: true }).click()
  const data = await file('Habitat project')
  const p = decode(JSON.parse(data.toString()))
  expect(openings(p.levels[0]).find((o) => o.shade)?.shade).toMatchObject({
    fins: true,
    mat: 'cedar',
    depth: 0.9,
  })
  if (record) await writeFile('docs/examples/Shaded-Studio.habitat', data)
  const check = await validator.validateBytes(new Uint8Array(await file('3D model · GLB')), {
    maxIssues: 100,
  })
  expect(check.issues.numErrors).toBe(0)
  expect(check.issues.numWarnings).toBe(0)
  await page.keyboard.press('Escape')
  await page.reload()
  await btn('Open studio').click()
  await expect(shades).toHaveCount(3)
  await btn('Study').click()
  await btn('Opening register').click()
  await page.locator('[data-opening-mark="W03"]').click()
  await btn('Locate in plan').click()
  await page.getByRole('button', { name: /Sunshade study/ }).click()
  await btn('Remove shade').click()
  await expect(shades).toHaveCount(0)
  expect(errors).toEqual([])
})
