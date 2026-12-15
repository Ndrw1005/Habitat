import { test, expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
test('Hillside section follows the sloped ground through a change of direction and SVG export', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: /Hillside Residence/ }).click()
  await page.getByRole('button', { name: 'Sheets', exact: true }).click()
  await page.locator('.sheettools .listButton').filter({ hasText: 'Section' }).click()
  const grades = page.locator('[data-testid=sheet] [data-grade] polyline')
  await expect(page.locator('[data-testid=sheet] [data-grade]').first()).toBeVisible()
  const sample = () =>
    grades.evaluateAll((nodes) =>
      nodes.map((el) => {
        const line = el as SVGPolylineElement
        return line.points[0].y - line.points[1].y
      }),
    )
  expect((await sample()).every((d) => Math.abs(d) < 1e-5)).toBeTruthy()
  await page.getByRole('combobox', { name: 'View', exact: true }).selectOption({ label: 'West' })
  expect((await sample()).some((d) => Math.abs(d) > 0.1)).toBeTruthy()
  await page.getByLabel('Cut offset', { exact: false }).press('PageDown')
  const capture = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export sheet SVG' }).click()
  const data = await readFile(await (await capture).path(), 'utf8')
  expect(data).toContain('data-grade="section"')
  expect(data).not.toMatch(/NaN|Infinity/)
  const dir = process.env.RECORD === '1' ? 'docs/gallery' : 'test-results'
  await page.screenshot({ path: dir + '/hillside-cut.png' })
  if (process.env.RECORD === '1') await writeFile('docs/examples/Hillside-section.svg', data)
})
