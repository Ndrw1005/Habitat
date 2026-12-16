import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
test('plan a furnished three-level walk, diagnose narrow stairs, reverse and follow a change of level', async ({
  page,
}) => {
  test.setTimeout(process.env.CI ? 180000 : 80000)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const capture = async (name: string) => {
    if (process.env.RECORD === '1') {
      await page.mouse.move(0, 0)
      await page.screenshot({ path: 'docs/gallery/' + name + '.png' })
    }
  }
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Hillside Residence' }).click()
  await btn('Study').click()
  await btn('Building routes').click()
  const dialog = page.locator('dialog.routes')
  const legs = dialog.locator('.routeSteps button')
  await expect(legs).toHaveCount(5)
  await dialog.getByRole('button', { name: 'Garden floor', exact: true }).click()
  await expect(dialog.locator('[data-route-leg]')).toHaveCount(3)
  await capture('building-routes')
  const pending = page.waitForEvent('download')
  await btn('Export route CSV').click()
  const csv = await readFile(await (await pending).path(), 'utf8')
  const samples = csv
    .trim()
    .split('\r\n')
    .slice(1)
    .map((row) => row.split(','))
  expect(samples.length).toBeGreaterThan(200)
  expect(samples[0][2]).toBe('1')
  expect(samples.at(-1)![2]).toBe('3')
  expect(Number(samples.at(-1)![6])).toBeGreaterThan(20)
  const width = dialog.getByRole('slider', { name: /Clear width/ })
  await width.press('End')
  await expect(dialog.locator('.linkStatus[data-blocked=true]')).toHaveCount(2)
  await expect(btn('Walk route')).toBeDisabled()
  await width.press('Home')
  await expect(legs).toHaveCount(5)
  await page.getByTitle('Reverse route').click()
  await expect(legs.first()).toContainText('Bedroom floor')
  await btn('Walk route').click()
  const map = page.locator('.walkMap')
  await expect(map).toHaveAttribute('data-walk-level', '2')
  await expect(map).toHaveAttribute('data-walk-level', '1', { timeout: process.env.CI ? 95000 : 38000 })
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  await expect(map).toHaveCount(0)
  expect(errors).toEqual([])
})
test('mobile room choices and stair inspection in Traditional Chinese', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.locator('.languagePicker select').selectOption('zh-TW')
  await page.locator('.gallery button').first().click()
  await page.keyboard.press('Control+k')
  await page.locator('dialog.command input').fill('跨樓層動線')
  await page.keyboard.press('Enter')
  const dialog = page.locator('dialog.routes')
  await expect(dialog.locator('.routeSteps button')).toHaveCount(3)
  const b = dialog.getByLabel('終點 B')
  await b.selectOption('1-1')
  await expect(b).toHaveValue('1-1')
  expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThan(3)
  await dialog.locator('.linkStatus').first().click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId('plan')).toBeVisible()
})

test('revised furnished examples export with supported landings', async ({ page }) => {
  const { decode } = await import('../../src/model/operations')
  const { metrics } = await import('../../src/model/analysis')
  const { prepareRoutes } = await import('../../src/model/routes')
  for (const [title, file] of [
    ['Hillside Residence', 'Hillside'],
    ['Foundry Loft', 'Foundry-Loft'],
  ]) {
    await page.goto('./')
    await page.locator('.gallery button').filter({ hasText: title }).first().click()
    await page.getByTitle('Export', { exact: true }).click()
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Habitat project', exact: true }).click()
    const data = await readFile(await (await pending).path())
    const model = decode(JSON.parse(data.toString()))
    expect(
      prepareRoutes(model, {
        doors: 'Clear frames',
        width: 0.75,
        headroom: 2,
        furniture: true,
      })().links.every((v) => !v.issue),
    ).toBe(true)
    if (process.env.RECORD === '1') {
      console.log(file, metrics(model).net)
      await writeFile('docs/examples/' + file + '.habitat', data)
    }
  }
})
