import { test, expect } from '@playwright/test'
import { blank, makeItem, makeWall } from '../../src/model/catalog'
import { box } from '../../src/model/geometry'
test('review tread headroom and repair the upper floor without losing a deeper beam obstruction', async ({
  page,
}) => {
  const p = blank('Workshop · stair section')
  const ground = p.levels[0]
  const perimeter = () => box([0, 0], 6, 6).map((v, i, a) => makeWall(v, a[(i + 1) % 4]))
  const stair = makeItem('stair', [0, 0], { w: 1.2, d: 4, flight: 'Straight', count: 15, z: 0, h: 3 })
  ground.height = 3
  ground.entities = [
    ...perimeter(),
    stair,
    makeItem('beam', [0, 1.1], { w: 5.8, d: 0.32, z: 2.55, h: 0.3 }),
  ]
  p.levels.push({ ...ground, id: 'upper', name: 'Studio', slab: 0.2, entities: perimeter() })
  await page.goto('./')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('My projects').click()
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'stairs.habitat',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(p)),
  })
  const tread = page
    .getByTestId('plan')
    .locator('g[data-id="' + stair.id + '"] polygon')
    .first()
  await tread.click()
  await page.getByLabel('Check headroom').check()
  const count = page.getByTestId('low-count')
  await expect(count).toContainText('13 of 15')
  await expect(page.locator('[data-low]')).toHaveCount(13)
  if (process.env.RECORD === '1')
    await page.screenshot({ path: 'docs/gallery/headroom.png', animations: 'disabled' })
  await btn('Cut slab above').click()
  await expect(count).toContainText('2 of 15')
  await expect(page.locator('.headroomProfile')).toContainText('Beam')
  const field = page.getByLabel('Headroom target')
  await field.fill('1.7')
  await field.press('Enter')
  await expect(count).toContainText('0 of 15')
  await page.keyboard.press('Control+z')
  await tread.click()
  await expect(page.locator('[data-low]')).toHaveCount(10)
})
