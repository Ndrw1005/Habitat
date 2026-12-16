import { test, expect } from '@playwright/test'
import { box } from '../../src/model/geometry'
import { blank, makeOpening, makeWall, makeItem } from '../../src/model/catalog'
test('inspect a chair in the door sweep and compare the route through a closed door', async ({
  page,
}) => {
  const p = blank('Workshop · swing study'),
    l = p.levels[0],
    ring = box([0, 0], 7, 5)
  const w = makeWall([0, -2.5], [0, 2.5])
  const o = makeOpening(w.id, 0.5, 'door', { w: 1.2 })
  const chair = makeItem('chair', [-0.64, -0.17], { w: 0.5, d: 0.49 })
  l.entities = [
    ...ring.map((v, i) => makeWall(v, ring[(i + 1) % 4])),
    w,
    o,
    chair,
    makeItem('desk', [1.84, -1.87]),
    makeItem('table', [-1.96, 1.55]),
    makeItem('plant', [2.68, 1.84]),
  ]
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await btn('My projects').click()
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({
      name: 'swing.habitat',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(p)),
    })
  await page
    .getByTestId('plan')
    .locator('g[data-id="' + o.id + '"] rect')
    .first()
    .click()
  await expect(page.getByTestId('straight-gap')).toHaveText('0.00 m')
  await page.getByLabel('Check panel travel').check()
  const view = page.getByTestId('travel-overlay')
  await expect(view.locator('[data-hit="' + chair.id + '"]').first()).toBeVisible()
  await expect(btn('Overlap with Chair')).toBeVisible()
  const open = page.getByLabel('Open fraction')
  await open.press('End')
  await expect(page.getByTestId('straight-gap')).toHaveText('1.06 m')
  if (process.env.RECORD === '1') {
    await page.mouse.move(20, 20)
    await page.screenshot({ path: 'docs/gallery/swing-study.png', animations: 'disabled' })
  }
  await page.getByLabel('Flip swing').check()
  await expect(view.locator('[data-hit]')).toHaveCount(0)
  await open.press('Home')
  await btn('Study').click()
  await page.getByLabel('Include furniture').uncheck()
  await page.getByLabel('Door positions').selectOption('As drawn')
  await btn('Test clear paths').click()
  const plan = page.getByTestId('plan')
  const point = async (x: number) => {
    const q = await plan.evaluate((el, x) => {
      const pt = new DOMPoint(x, 0).matrixTransform((el as SVGSVGElement).getScreenCTM()!)
      return { x: pt.x, y: pt.y }
    }, x)
    await page.mouse.click(q.x, q.y)
  }
  await point(-2)
  await point(2)
  await expect(page.locator('.routeInfo')).toContainText('No clear connection')
  await page.getByLabel('Door positions').selectOption('Fully open')
  await expect(page.locator('.routeInfo')).toContainText('minimum')
  await page.getByLabel('Door positions').selectOption('As drawn')
  await expect(page.locator('.routeInfo')).toContainText('No clear connection')
})
