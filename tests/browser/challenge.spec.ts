const artifacts = process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts'
import { test, expect, type Page, type Locator } from '@playwright/test'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import DxfParser from 'dxf-parser'
import { decode } from '../../src/model/operations'
import { metrics } from '../../src/model/analysis'
import { projection } from '../../src/model/drawings'
import { openings, walls } from '../../src/model/schema'
// @ts-ignore No type declarations in the Khronos validator package.
import validator from 'gltf-validator'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function file(p: Page, locator: Locator) {
  const wait = p.waitForEvent('download', { timeout: 24000 })
  await locator.click()
  return await readFile(await (await wait).path())
}
test('three-story challenge · drawings, lighting, walk, GLB, DXF, backup and major edit', async ({
  page,
}) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 400))
  })
  await page.goto('./')
  await page.getByRole('button', { name: /Hillside Residence/ }).click()
  await page.getByTestId('plan').waitFor()
  const shot = async (n: string) => {
    await page.waitForTimeout(400)
    await page.screenshot({ path: artifacts + '/gallery/' + n + '.png' })
  }
  await page.getByTitle('Export', { exact: true }).click()
  const data = await file(page, button(page, 'Habitat project')),
    p = decode(JSON.parse(data.toString()))
  expect(p.levels).toHaveLength(3)
  expect(p.base).toBeLessThan(0)
  expect(metrics(p).net).toBeGreaterThan(350)
  await mkdir(artifacts + '/examples', { recursive: true })
  await writeFile(artifacts + '/examples/Hillside.habitat', data)
  const dxf = await file(page, button(page, 'Level DXF · metres'))
  const doc = new DxfParser().parseSync(dxf.toString())
  expect(doc!.entities.length).toBeGreaterThan(35)
  expect((await file(page, button(page, 'Schedules CSV'))).toString()).toContain('Living hall')
  const glb = await file(page, button(page, '3D model · GLB'))
  expect(glb.subarray(0, 4).toString()).toBe('glTF')
  const report = await validator.validateBytes(new Uint8Array(glb), { maxIssues: 500 })
  console.log(
    'Khronos GLB report',
    glb.length,
    report.issues.numErrors,
    report.issues.numWarnings,
    report.issues.messages.slice(0, 4),
  )
  expect.soft(report.issues.numErrors).toBe(0)
  await page.keyboard.press('Escape')
  await button(page, 'Sheets').click()
  await page.locator('[data-testid=sheet] image').waitFor()
  await shot('portfolio')
  await writeFile(
    artifacts + '/examples/Hillside.svg',
    await file(page, button(page, 'Export sheet SVG')),
  )
  for (const kind of ['Floor plan', 'Elevation', 'Section', 'Schedule']) {
    await page.locator('.sheettools .listButton').filter({ hasText: kind }).click()
    if (kind === 'Floor plan') await page.locator('.sheettools select').first().selectOption('1')
    if (kind === 'Section') await page.getByLabel('Cut offset', { exact: false }).press('PageUp')
    await shot(kind.replace(' ', '-'))
    const svg = await file(page, button(page, 'Export sheet SVG'))
    expect(svg.toString()).not.toMatch(/NaN|Infinity/)
    await writeFile(artifacts + '/examples/' + kind.replace(' ', '-') + '.svg', svg)
  }
  await button(page, '3D').click()
  await button(page, 'Jun').click()
  await shot('summer')
  const light = await page.locator('canvas').screenshot()
  await button(page, 'Dec').click()
  await shot('winter')
  expect(await page.locator('canvas').screenshot()).not.toEqual(light)
  const png = await file(page, page.getByTitle('Save image'))
  expect(png.readUInt32BE(16)).toBe(3000)
  await button(page, 'Walk').click()
  await page.keyboard.down('w')
  await page.waitForTimeout(1450)
  await page.keyboard.up('w')
  await shot('walk')
  await button(page, 'Exit walk').click()
  await button(page, 'Plan').click()
  await page.getByTitle('Open projects').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'Hillside.habitat', mimeType: 'application/json', buffer: data })
  await expect(page.locator('dialog')).toHaveCount(0)
  const backup = async () => {
    await page.getByTitle('Export', { exact: true }).click()
    const result = decode(JSON.parse((await file(page, button(page, 'Habitat project'))).toString()))
    await page.keyboard.press('Escape')
    return result
  }
  const copy = await backup()
  expect(copy.id).not.toBe(p.id)
  expect(copy.levels).toEqual(p.levels)
  const w = page.getByTestId('plan').locator('polygon[data-id]').first()
  await w.click({ position: { x: 35, y: 3 } })
  const field = page.getByLabel('Thickness', { exact: true })
  await field.fill('0.42')
  await field.press('Enter')
  const edited = await backup()
  expect(walls(edited.levels[0])[0].t).toBe(0.42)
  expect(metrics(edited).net).toBeLessThan(metrics(p).net)
  expect(projection(edited, 0, 0)).not.toEqual(projection(p, 0, 0))
  expect(openings(edited.levels[0])).toEqual(openings(p.levels[0]))
  expect(errors).toEqual([])
})
