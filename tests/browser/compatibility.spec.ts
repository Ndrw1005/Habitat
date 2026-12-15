import { test, expect } from '@playwright/test'
test('desktop and narrow screens keep the project and controls available', async ({
  page,
  browserName,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.getByRole('button', { name: 'Open studio' }).click()
  await expect(page.getByTestId('plan')).toBeVisible()
  await page.keyboard.press('n')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await page.locator('canvas,.fallback').first().waitFor()
  console.log(browserName, (await page.locator('canvas').count()) ? 'WebGL' : 'SVG fallback')
  await page.getByRole('button', { name: 'Plan', exact: true }).click()
  await page.getByLabel('Name', { exact: true }).fill('Browser draft')
  await page.getByLabel('Name', { exact: true }).press('Enter')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.reload()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open studio' }).click()
  await expect(page.getByTestId('plan')).toBeVisible()
  await page.getByTitle('Toggle properties').click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Browser draft')
  await page.getByTitle('Toggle tools').click()
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByPlaceholder('Search objects…').fill('Sofa')
  await page.getByRole('button', { name: 'Sofa', exact: true }).click()
  await page.getByTestId('plan').click({ position: { x: 132, y: 230 } })
  await expect(page.locator('.left')).toHaveCount(0)
  expect(errors).toEqual([])
})
