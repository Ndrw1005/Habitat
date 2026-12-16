import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { blank, makeWall, makeOpening, makeRoof } from '../../src/model/catalog'
import { uid, openings } from '../../src/model/schema'
import { decode } from '../../src/model/operations'
import { lerp } from '../../src/model/geometry'

test('preview a three-level window pattern, omit bays, undo the batch and reopen the project', async ({
  page,
}) => {
  const record = process.env.RECORD === '1'
  const p = blank('Courtyard offices')
  const lower = p.levels[0]
  p.levels = ['Entrance', 'Offices', 'Atelier'].map((name, i) => {
    const front = makeWall([-7, 4], [7, 4], 'brick')
    if (i === 1) [front.a, front.b] = [front.b, front.a]
    const entities = [
      front,
      makeWall([7, 4], [7, -4], 'brick'),
      makeWall([7, -4], [-7, -4], 'brick'),
      makeWall([-7, -4], [-7, 4], 'brick'),
    ]
    return { ...lower, id: uid(), name, entities }
  })
  const w = p.levels[0].entities[0]
  p.levels[0].entities.push(makeOpening(w.id, 0.5, 'door', { w: 1.7, style: 'double' }))
  p.levels[2].entities.push(makeRoof([0, 0], 14, 8), makeWall([-5.6, 4], [-5.6, 0]))
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await btn('My projects').click()
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'Offices.habitat',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(p)),
  })
  const front = page.getByTestId('plan').locator('polygon[data-id]').first()
  await expect(front).toBeVisible()
  await page.waitForTimeout(320)
  const box = (await front.boundingBox())!
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height / 2)
  await btn('Window array').click()
  const d = page.locator('dialog.facade')
  const total = page.getByTestId('array-total')
  await expect(total).toHaveText('2')
  await d.getByLabel('Align matching levels').check()
  const count = d.getByRole('slider', { name: /Windows/ })
  await count.press('ArrowRight')
  await count.press('ArrowRight')
  await d.getByLabel('Window style').selectOption('casement')
  await expect(total).toHaveText('13')
  await expect(btn('Entrance · Bay 3')).toBeDisabled()
  await expect(btn('Atelier · Bay 1')).toBeDisabled()
  await btn('Offices · Bay 4').click()
  await expect(total).toHaveText('12')
  await d.getByLabel('Bay pattern').selectOption('Alternate widths')
  await expect(total).toHaveText('12')
  if (record) await d.screenshot({ path: 'docs/gallery/facade.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await d.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await page.setViewportSize({ width: 1440, height: 900 })
  await btn('Insert windows').click()
  await expect(d).toHaveCount(0)
  const download = async () => {
    await page.getByTitle('Export', { exact: true }).click()
    const wait = page.waitForEvent('download')
    await btn('Habitat project').click()
    const data = await readFile(await (await wait).path())
    await page.keyboard.press('Escape')
    return decode(JSON.parse(data.toString()))
  }
  const after = await download()
  const windows = after.levels.map((l) => openings(l).filter((o) => o.type === 'window'))
  expect(windows.map((r) => r.length)).toEqual([4, 4, 4])
  expect(windows.flat().every((o) => o.style === 'casement')).toBe(true)
  expect(lerp([-7, 4], [7, 4], windows[0][0].u)[0]).toBeCloseTo(
    lerp([7, 4], [-7, 4], windows[1][0].u)[0],
  )
  await page.keyboard.press('Control+z')
  expect((await download()).levels.flatMap((l) => openings(l))).toHaveLength(1)
  await page.keyboard.press('Control+Shift+z')
  expect((await download()).levels.flatMap((l) => openings(l))).toHaveLength(13)
  await page.reload()
  await btn('Open studio').click()
  await expect(page.getByTestId('plan')).toBeVisible()
  expect((await download()).levels.flatMap((l) => openings(l))).toHaveLength(13)
  expect(errors).toEqual([])
})
