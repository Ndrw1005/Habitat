import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { gridLines } from '../../src/model/guides'
test('rotate a shared grid and snap wall ends, place columns once, reload and publish labels', async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const grid = () => page.getByTitle('Layout grid', { exact: true }).click()
  const apply = () => btn('Apply grid')
  const plan = page.getByTestId('plan')
  const axes = plan.locator('[data-axis]')
  const shot = async (name: string) => {
    if (process.env.RECORD === '1') await page.screenshot({ path: 'docs/gallery/' + name + '.png' })
  }
  await page.goto('./')
  await btn('New project').click()
  await btn('Create project').click()
  await grid()
  const x = page.getByLabel('Numbered bays', { exact: true })
  await x.fill('90x4')
  await expect(apply()).toBeDisabled()
  await x.fill('2x4,2.5')
  await page.getByLabel('Lettered bays', { exact: true }).fill('2x3')
  const rotation = page.getByLabel('Rotation', { exact: true })
  await rotation.fill('17')
  await rotation.press('Enter')
  await apply().click()
  await expect(axes).toHaveCount(7)
  const wall = plan.locator('polygon[data-id]')
  await page.keyboard.press('w')
  for (const id of ['1', '4']) {
    const q = await plan.locator('[data-axis="' + id + '"] path').evaluate((node) => {
      const line = node as SVGPathElement
      const point = line
        .getPointAtLength(line.getTotalLength() / 2)
        .matrixTransform(line.getScreenCTM()!)
      return { x: point.x, y: point.y }
    })
    await page.mouse.click(q.x + 3, q.y + 2)
  }
  await page.keyboard.press('Escape')
  await expect(wall).toHaveCount(1)
  await grid()
  await page.getByLabel('Add columns on this level').check()
  await expect(page.getByText(/12 independent columns/)).toBeVisible()
  await shot('layout-grid')
  await apply().click()
  await page.keyboard.press('Control+z')
  await expect(axes).toHaveCount(7)
  await page.keyboard.press('Control+Shift+z')
  await grid()
  await page.getByLabel('Add columns on this level').check()
  await expect(page.getByText(/0 independent columns/)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByTitle('Export', { exact: true }).click()
  const pending = page.waitForEvent('download')
  await btn('Habitat project').click()
  const p = decode(JSON.parse(await readFile(await (await pending).path(), 'utf8')))
  expect(p.levels[0].entities).toHaveLength(13)
  const nodes = gridLines(p.guides!).nodes
  expect(p.levels[0].entities[0]).toMatchObject({ type: 'wall', a: nodes[4].p, b: nodes[7].p })
  await page.reload()
  await btn('Open studio').click()
  await expect(axes).toHaveCount(7)
  await btn('Sheets').click()
  await page.locator('.sheettools .listButton').filter({ hasText: 'Floor plan' }).click()
  await page.getByLabel('Grid axes').check()
  await expect(page.getByTestId('sheet').locator('[data-axis]')).toHaveCount(7)
  await btn('Plan').click()
  await grid()
  await btn('Remove grid').click()
  await expect(axes).toHaveCount(0)
  await expect(wall).toHaveCount(1)
})
test('Traditional Chinese grid controls fit on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.locator('.languagePicker select').selectOption('zh-TW')
  await page.locator('.gallery button').first().click()
  await page.getByTitle('定位軸網', { exact: true }).click()
  await page.getByLabel('數字軸間距').fill('2×3，4')
  const el = page.locator('dialog.guides')
  expect(await el.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(3)
  await page.getByRole('button', { name: '套用軸網' }).click()
  await expect(page.locator('[data-axis="4"]').first()).toBeVisible()
})
