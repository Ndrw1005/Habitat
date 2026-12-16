import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test('draft display persists across sessions and keeps the full still export width', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  const open = page.getByRole('button', { name: 'Explore model' })
  await open.click()
  const canvas = page.locator('canvas.webgl')
  const quality = page.getByLabel('Display quality', { exact: true })
  await quality.selectOption('Full')
  const size = () => canvas.evaluate((c) => (c as HTMLCanvasElement).width)
  const full = await size()
  await quality.selectOption('Draft')
  await expect.poll(size).toBeLessThan(full)
  const draft = await size()
  await page.reload()
  await open.click()
  await expect(quality).toHaveValue('Draft')
  expect(await size()).toBe(draft)
  const dl = page.waitForEvent('download')
  await page.getByTitle('Save image', { exact: true }).click()
  const data = await readFile(await (await dl).path())
  expect(data.readUInt32BE(16)).toBe(3000)
  await expect.poll(size).toBe(draft)
  await quality.selectOption('Full')
  await expect.poll(size).toBe(full)
  expect(errors).toEqual([])
})
