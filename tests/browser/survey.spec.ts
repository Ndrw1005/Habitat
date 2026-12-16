import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { grading } from '../../src/model/site'
import { readSurvey } from '../../src/io/survey'
// @ts-ignore Khronos provides an untyped JS validator
import validator from 'gltf-validator'

test('survey a valley, balance earthworks and carry contours through undo, reload, sheets, GLB and CSV', async ({
  page,
}) => {
  const capture = process.env.RECORD === '1'
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const shot = async (name: string) => {
    if (capture) {
      await page.mouse.move(1, 1)
      await page.screenshot({ path: 'docs/gallery/' + name + '.png', animations: 'disabled' })
    }
  }
  const download = async (name: string) => {
    const wait = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await wait).path())
  }
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.getByRole('button', { name: /Hillside Residence/ }).click()
  await btn('Terrain study').click()
  const input = page.locator('dialog.terrain input[type=file]')
  await input.setInputFiles('docs/examples/Valley-survey.csv')
  const map = page.locator('.terrainMap')
  await expect(map.locator('[data-point]')).toHaveCount(17)
  await shot('valley')
  await input.setInputFiles({
    name: 'bad.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('1,0,0\n1,0,2'),
  })
  await expect(page.getByRole('alert')).toContainText('1 cm')
  await expect(map.locator('[data-point]')).toHaveCount(17)
  const dot = map.locator('[data-point="5"] circle').last()
  const bounds = (await dot.boundingBox())!
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 28, y + 8, { steps: 5 })
  await page.mouse.up()
  const height = page.getByLabel('Spot height', { exact: true })
  await height.fill('2.35')
  await height.press('Enter')
  await page.getByTitle('Undo terrain edit').click()
  await expect(page.getByLabel('Selected point').locator('option')).toHaveCount(17)
  await page.getByTitle('Redo terrain edit').click()
  const saved = readSurvey((await download('Export CSV')).toString())
  expect(saved[5][0]).toBeGreaterThan(4)
  expect(saved[5][2]).toBe(2.35)
  await page.getByRole('button', { name: /Balance cut and fill/ }).click()
  await expect(page.locator('[data-metric="Cut"]')).toHaveText(
    await page.locator('[data-metric="Fill"]').innerText(),
  )
  await page.getByLabel(/Link outdoor trees/).check()
  await shot('earthworks')
  await btn('Apply terrain').click()
  const points = page.getByTestId('plan').locator('[data-survey]')
  await expect(points).toHaveCount(17)
  await page.keyboard.press('Control+z')
  await expect(points).toHaveCount(0)
  await page.getByTitle('Redo', { exact: true }).click()
  await expect(points).toHaveCount(17)
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await btn('Open studio').click()
  await expect(points).toHaveCount(17)
  await btn('3D').click()
  await page.locator('canvas.webgl').waitFor()
  await page.waitForTimeout(460)
  await shot('valley-model')
  await page.getByTitle('Export', { exact: true }).click()
  const backup = await download('Habitat project')
  if (capture) await writeFile('docs/examples/Valley.habitat', backup)
  const p = decode(JSON.parse(backup.toString()))
  expect(p.site.spots).toEqual(saved)
  expect(
    p.levels.flatMap((l) => l.entities).filter((e) => e.type === 'item' && e.gradeOffset === 0),
  ).toHaveLength(20)
  const { cut, fill } = grading(p.site)
  expect(cut).toBeCloseTo(fill, 6)
  const glb = await validator.validateBytes(new Uint8Array(await download('3D model · GLB')), {
    maxIssues: 200,
  })
  expect(glb.issues.numErrors).toBe(0)
  expect(glb.issues.numWarnings).toBe(0)
  await page.keyboard.press('Escape')
  await btn('Sheets').click()
  await page.locator('.sheettools .listButton').filter({ hasText: 'Site plan' }).click()
  await expect(page.getByTestId('sheet').locator('[data-survey]')).toHaveCount(17)
  expect((await download('Export sheet SVG')).toString()).not.toMatch(/NaN|Infinity/)
  expect(errors).toEqual([])
})
test.describe('narrow survey', () => {
  test.use({ locale: 'zh-TW', viewport: { width: 390, height: 844 } })
  test('place a spot in Traditional Chinese and cancel without overwriting the site', async ({
    page,
  }) => {
    const btn = (name: string) => page.getByRole('button', { name, exact: true })
    await page.goto('./')
    await btn('新增專案').click()
    await btn('建立專案').click()
    await page.getByTestId('plan').waitFor()
    await page.keyboard.press('Control+k')
    await page.locator('dialog.command input').fill('地形分析')
    await page.keyboard.press('Enter')
    const dialog = page.locator('dialog.terrain')
    await dialog.waitFor()
    await dialog.locator('.terrainMap').click()
    await expect(dialog.locator('[data-point]')).toHaveCount(1)
    await expect(dialog.getByLabel('點高程')).toHaveValue('-0.055')
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    if (process.env.RECORD === '1') await page.screenshot({ path: 'docs/gallery/terrain-mobile.png' })
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('plan').locator('[data-survey]')).toHaveCount(0)
  })
})
