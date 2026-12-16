import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
// @ts-ignore Khronos provides an untyped JS validator
import validator from 'gltf-validator'

test('design a broken pitch canopy, export new skylight geometry and recover the roof section', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const fill = async (name: string, v: string) => {
    const field = page.getByLabel(name, { exact: true })
    await field.fill(v)
    await field.press('Enter')
  }
  const file = async (name: string) => {
    const wait = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await wait).path())
  }
  const pick = async () => {
    await btn('Layers').click()
    await page.locator('.left .listButton').filter({ hasText: 'Roof' }).click()
  }
  await page.goto('./')
  await page.getByRole('button', { name: /Pine Cabin/ }).click()
  await pick()
  const shape = page.getByLabel('Profile', { exact: true })
  await shape.selectOption('mansard')
  await fill('Lower pitch', '54')
  await fill('Upper pitch', '12')
  await fill('Break position', '28')
  await expect(page.getByRole('img', { name: 'Roof section' })).toBeVisible()
  await btn('3D').click()
  await page.getByTitle('Frame building').click()
  await page.locator('.left .listButton').filter({ hasText: 'Roof' }).click()
  await page.locator('.roofProfile').scrollIntoViewIfNeeded({ timeout: 9000 })
  await page.waitForTimeout(550)
  if (process.env.RECORD === '1')
    await page.screenshot({ path: 'docs/gallery/mansard.png', animations: 'disabled' })
  await page.getByTitle('Export', { exact: true }).click()
  const data = await file('Habitat project')
  const p = decode(JSON.parse(data.toString()))
  expect(p.levels[0].entities.find((e) => e.type === 'roof')).toMatchObject({
    shape: 'mansard',
    pitch: 54,
    upperPitch: 12,
    breakRatio: 0.28,
  })
  if (process.env.RECORD === '1') await writeFile('docs/examples/Mansard.habitat', data)
  const validation = await validator.validateBytes(new Uint8Array(await file('3D model · GLB')), {
    maxIssues: 250,
  })
  expect(validation.issues.numErrors).toBe(0)
  expect(validation.issues.numWarnings).toBe(0)
  await page.keyboard.press('Escape')
  await page.reload()
  await btn('Open studio').click()
  await page.getByTestId('plan').waitFor()
  await pick()
  await expect(shape).toHaveValue('mansard')
  await shape.selectOption('gambrel')
  await expect(page.getByLabel('Upper pitch', { exact: true })).toHaveValue('12')
  await btn('Sheets').click()
  await page.locator('.sheettools .listButton').filter({ hasText: 'Roof plan' }).click()
  await expect(page.getByTestId('sheet').locator('rect[fill="#d4e6e5"]')).toHaveCount(1)
  expect(errors).toEqual([])
})
test('create a linked roof, change a bearing wall, undo and detach', async ({ page }) => {
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const fill = async (name: string, v: string) => {
    const field = page.getByLabel(name, { exact: true })
    await field.fill(v)
    await field.press('Enter')
  }
  await page.goto('./')
  await btn('New project').click()
  await btn('Create project').click()
  const plan = page.getByTestId('plan')
  await plan.waitFor()
  await page.keyboard.press('b')
  await plan.click({ position: { x: 210, y: 205 } })
  await page.keyboard.type('8,6')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await btn('Roof over walls').click()
  await expect(page.getByText(/Following 4 wall axes/)).toContainText('8.00 m')
  await btn('Select linked walls').click()
  await expect(btn('Roof over selection')).toBeVisible()
  await btn('Layers').click()
  const layers = page.locator('.left .listButton')
  await layers.filter({ hasText: 'Wall' }).first().click()
  await fill('Length', '9')
  await layers.filter({ hasText: 'Roof' }).first().click()
  await expect(page.getByText(/Following 4 wall axes/)).toContainText('9.00 m')
  await page.getByTitle('Undo', { exact: true }).click()
  await layers.filter({ hasText: 'Roof' }).first().click()
  await expect(page.getByText(/Following 4 wall axes/)).toContainText('8.00 m')
  await btn('Detach roof').click()
  await fill('Width', '10')
  await expect(page.getByLabel('Width', { exact: true })).toHaveValue('10')
  await btn('Link to current walls').click()
  await expect(page.getByText(/Following 4 wall axes/)).toContainText('8.00 m')
})
