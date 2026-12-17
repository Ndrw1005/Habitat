import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import DxfParser from 'dxf-parser'
// @ts-ignore No type declarations in the Khronos validator package.
import validator from 'gltf-validator'
import { blank, makeWall, makeOpening } from '../../src/model/catalog'
import { decode } from '../../src/model/operations'
import { wallSolids } from '../../src/model/geometry'
test('resolve crossing walls in the editor, catch an opening conflict and inspect the exported legs', async ({
  page,
}) => {
  const p = blank('Step in height')
  const main = { ...makeWall([-3, 0], [3, 0], 'brick', 0.4), h: 4, back: 'teak' }
  const returnWall = { ...makeWall([0, -2], [0, 2], 'lime', 0.2), h: 2, back: 'oak' }
  p.levels[0].entities = [main, returnWall]
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('./')
  await btn('New project').click()
  await btn('Create project').click()
  const open = async () => {
    await page.getByTitle('Open projects').click()
    await page.locator('input[type=file]').setInputFiles({
      name: 'Crossing.habitat',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(p)),
    })
    await expect(page.locator('dialog')).toHaveCount(0)
  }
  await open()
  const check = page.getByLabel('Resolve wall overlaps')
  await check.check()
  const info = page.getByTestId('resolved-walls')
  await expect(info).toContainText('0.160 m³')
  await page.keyboard.press('Control+z')
  await expect(check).not.toBeChecked()
  await page.keyboard.press('Control+Shift+z')
  await expect(check).toBeChecked()
  await btn('3D').click()
  await page.getByTitle('Frame building').click()
  await page.getByTitle('Export', { exact: true }).click()
  const file = async (name: string) => {
    const wait = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await wait).path())
  }
  const data = decode(JSON.parse((await file('Habitat project')).toString()))
  expect(data.levels[0].entities).toEqual(p.levels[0].entities)
  expect(wallSolids(data.levels[0]).saved).toBeCloseTo(0.16, 6)
  const parsed = new DxfParser().parseSync((await file('Level DXF · metres')).toString())!
  expect(parsed.entities.filter((e) => e.layer === 'WALL')).toHaveLength(12)
  const glb = await file('3D model · GLB')
  const audit = await validator.validateBytes(new Uint8Array(glb))
  expect(audit.issues.numErrors).toBe(0)
  expect(audit.issues.numWarnings).toBe(0)
  await page.keyboard.press('Escape')
  p.levels[0].entities.push(makeOpening(main.id, 0.5, 'window'))
  await open()
  await check.click()
  await expect(page.locator('.toast')).toContainText('block an opening')
  await expect(check).not.toBeChecked()
  await expect(page.getByTestId('plan').locator('polygon[data-id]')).toHaveCount(2)
})
