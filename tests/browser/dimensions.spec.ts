import { test, expect } from '@playwright/test'
import { writeFile, readFile } from 'node:fs/promises'
test('issue projected exterior strings, check paper labels and retain dimension settings across reload', async ({
  page,
}) => {
  const record = process.env.RECORD === '1'
  await page.goto('./')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.locator('.gallery button').filter({ hasText: 'Pine Cabin' }).click()
  await button('Sheets').click()
  await page.locator('.sheettools .listButton').filter({ hasText: 'Floor plan' }).click()
  const sheet = page.getByTestId('sheet')
  const settings = page.getByRole('combobox', { name: 'Dimensions', exact: true })
  const total = sheet.locator('[data-overall]')
  await expect(total).toHaveCount(4)
  await expect(sheet.locator('[data-units]')).toContainText('mm')
  const labels = sheet.locator('[data-lane] text')
  expect(await labels.count()).toBeGreaterThan(5)
  const overlap = await labels.evaluateAll((nodes) =>
    nodes
      .map((n) => n.getBoundingClientRect())
      .some((r, i, a) =>
        a
          .slice(i + 1)
          .some(
            (b) =>
              Math.min(r.right, b.right) > Math.max(r.left, b.left) &&
              Math.min(r.bottom, b.bottom) > Math.max(r.top, b.top),
          ),
      ),
  )
  expect(overlap).toBe(false)
  if (record) await page.screenshot({ path: 'docs/gallery/dimensions.png' })
  const pending = page.waitForEvent('download')
  await button('Export sheet SVG').click()
  const svg = await readFile(await (await pending).path(), 'utf8')
  expect(svg).toContain('data-dimensions="exterior"')
  expect(svg).not.toMatch(/NaN|Infinity/)
  if (record) await writeFile('docs/examples/Cabin-dimensions.svg', svg)
  await settings.selectOption('Off')
  await expect(total).toHaveCount(0)
  await settings.selectOption('Wall axes')
  await expect(total).toHaveCount(0)
  await settings.selectOption('Overall extents')
  await expect(total).toHaveCount(4)
  await expect(labels).toHaveCount(0)
  await button('Save to drawing set').click()
  await page.reload()
  await button('Open studio').click()
  await button('Sheets').click()
  await page.getByRole('button', { name: /Saved sheets/ }).click()
  await expect(settings).toHaveValue('Overall extents')
  await expect(total).toHaveCount(4)
})
