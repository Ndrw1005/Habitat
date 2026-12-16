import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { blank, makeWall, makeOpening } from '../../src/model/catalog'
import type { P } from '../../src/model/schema'
// @ts-ignore Khronos distributes a JavaScript validator.
import validator from 'gltf-validator'
test('fit oblique corners, undo, reload and export actual cut solids and hosted openings', async ({
  page,
}) => {
  const project = blank('Oblique workshop')
  const pts: P[] = [
    [-4, -2],
    [3, -2],
    [5, 2],
    [-2, 4],
  ]
  const walls = pts.map((pt, i) => ({
    ...makeWall(pt, pts[(i + 1) % 4], 'lime', 0.15 + i * 0.05),
    back: 'teak',
  }))
  project.levels[0].entities = [
    ...walls,
    makeOpening(walls[0].id, 0.5, 'door'),
    makeOpening(walls[2].id, 0.5, 'window'),
  ]
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await button('My projects').click()
  await page.locator('dialog input[type=file]').setInputFiles({
    name: 'Workshop.habitat',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  })
  const outline = page.getByTestId('plan').locator('polygon[data-id]').first()
  await expect(outline).toBeVisible()
  const before = await outline.getAttribute('points')
  const option = page.getByLabel('Miter wall corners')
  await option.check()
  await expect(page.getByText(/4 fitted wall joints/)).toBeVisible()
  await expect(outline).not.toHaveAttribute('points', before!)
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(outline).toHaveAttribute('points', before!)
  await page.getByTitle('Redo', { exact: true }).click()
  await expect(option).toBeChecked()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await button('Open studio').click()
  await expect(option).toBeChecked()
  await button('3D').click()
  await page.locator('canvas.webgl').waitFor()
  await page.getByTitle('Frame building').click()
  const dir = process.env.RECORD === '1' ? 'docs/gallery' : 'test-results'
  await page.screenshot({ path: dir + '/oblique.png' })
  await page.getByTitle('Export', { exact: true }).click()
  const save = page.waitForEvent('download')
  await button('Habitat project').click()
  const data = await readFile(await (await save).path(), 'utf8')
  expect(JSON.parse(data).levels[0].miter).toBe(true)
  if (process.env.RECORD === '1') await writeFile('docs/examples/Oblique-workshop.habitat', data)
  const dl = page.waitForEvent('download')
  await button('3D model · GLB').click()
  const bytes = await readFile(await (await dl).path())
  const report = await validator.validateBytes(new Uint8Array(bytes))
  expect(report.issues.numErrors).toBe(0)
  expect(report.issues.numWarnings).toBe(0)
  await page.keyboard.press('Escape')
  await button('Layers').click()
  await page.locator('.left .listButton').filter({ hasText: 'Window' }).first().click()
  const frame = page.getByTitle('Frame selection (F)')
  await expect(frame).toBeVisible()
  const canvas = page.locator('canvas.webgl')
  const all = await canvas.screenshot()
  await frame.click()
  expect((await canvas.screenshot()).equals(all)).toBe(false)
  await page.getByTitle('Fit whole site').click()
  await page.keyboard.press('f')
  await expect(page.getByTitle('Move Slide')).toBeVisible()
})
