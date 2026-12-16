import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { decode } from '../../src/model/operations'
import { branchCount } from '../../src/model/junctions'
import { issues, metrics } from '../../src/model/analysis'
import { connections } from '../../src/model/program'
// @ts-ignore Khronos distributes a JavaScript validator.
import validator from 'gltf-validator'
test('Cedar Reading House fits mixed Y and oblique T nodes across Plan, WebGL, backup and GLB', async ({
  page,
}) => {
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const folder = process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts'
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Cedar Reading House' }).click()
  const opt = page.getByLabel('Fit branch walls')
  await expect(opt).toBeChecked()
  await expect(page.locator('.right')).toContainText('Branch junctions fitted · 4')
  const plan = page.getByTestId('plan')
  const shape = plan.locator('polygon[data-id]').nth(4)
  const joined = await shape.getAttribute('points')
  await opt.uncheck()
  await expect(shape).not.toHaveAttribute('points', joined!)
  await page.getByTitle('Undo', { exact: true }).click()
  await expect(opt).toBeChecked()
  await expect(shape).toHaveAttribute('points', joined!)
  await page.mouse.move(12, 12)
  await page.screenshot({ path: folder + '/gallery/reading-plan.png' })
  await btn('3D').click()
  await page.getByTitle('Frame building').click()
  await page.waitForTimeout(350)
  await page.screenshot({ path: folder + '/gallery/reading-house.png' })
  await page.getByTitle('Show roofs').click()
  await btn('Above').click()
  await page.waitForTimeout(350)
  await page.screenshot({ path: folder + '/gallery/reading-open.png' })
  await page.getByTitle('Show roofs').click()
  await page.getByTitle('Export', { exact: true }).click()
  const file = async (name: string) => {
    const pending = page.waitForEvent('download')
    await btn(name).click()
    return readFile(await (await pending).path())
  }
  const json = await file('Habitat project')
  const p = decode(JSON.parse(json.toString()))
  console.log(
    'Reading house',
    metrics(p).net,
    issues(p).map((v) => v.text),
  )
  expect(issues(p)).toEqual([])
  expect(branchCount(p.levels[0])).toBe(4)
  expect(connections(p.levels[0]).depth.size).toBe(3)
  if (process.env.RECORD === '1') await writeFile('docs/examples/Cedar-Reading-House.habitat', json)
  const glb = await file('3D model · GLB')
  const audit = await validator.validateBytes(new Uint8Array(glb), { maxIssues: 300 })
  expect(audit.issues.numErrors).toBe(0)
  expect(audit.issues.numWarnings).toBe(0)
  expect(errors).toEqual([])
})
