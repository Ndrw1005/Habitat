import { test, expect } from '@playwright/test'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
test('compose saved perspectives, record a decodable path, print an exploded view', async ({ page }) => {
  if (!process.env.CI) page.setDefaultTimeout(14000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const folder = process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts'
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore model' }).click()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.getByLabel('Orthographic', { exact: true }).uncheck()
  await button('Angle').click()
  await button('Save perspective').click()
  await button('Front').click()
  await button('Save perspective').click()
  await page.getByLabel('Duration').selectOption('4')
  await page.waitForTimeout(250)
  await page.screenshot({ path: folder + '/gallery/camera.png' })
  await mkdir(folder + '/examples', { recursive: true })
  if (await button('Video').count()) {
    const dl = page.waitForEvent('download', { timeout: process.env.CI ? 45000 : 18000 })
    await button('Video').click()
    const video = await dl
    const data = await readFile(await video.path())
    expect(data.length).toBeGreaterThan(10000)
    await writeFile(folder + '/examples/' + video.suggestedFilename(), data)
    const dimensions = await page.evaluate(
      async ({ base64, mime }) => {
        const player = document.createElement('video')
        player.muted = true
        player.src = 'data:' + mime + ';base64,' + base64
        await player.play()
        return [player.videoWidth, player.videoHeight]
      },
      {
        base64: data.toString('base64'),
        mime: video.suggestedFilename().endsWith('webm') ? 'video/webm' : 'video/mp4',
      },
    )
    expect(dimensions[0]).toBeGreaterThan(500)
  }
  await button('Sheets').click()
  await page.getByRole('combobox', { name: 'Camera', exact: true }).selectOption('1')
  await page.locator('.sheettools .listButton').filter({ hasText: 'Axonometric' }).click()
  await button('Explode levels').click()
  await page.locator('[data-testid=sheet] image').waitFor()
  await page.screenshot({ path: folder + '/gallery/axon.png' })
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
  expect(pdf.length).toBeGreaterThan(5000)
  await writeFile(folder + '/examples/Axonometric.pdf', pdf)
  expect(errors).toEqual([])
})
test('cancel a progressive render then export a tiled presentation PNG', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 300))
  })
  const folder = process.env.RECORD === '1' ? 'docs' : 'test-results/artifacts'
  await page.goto('./')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Explore model').click()
  await page.locator('canvas.webgl').waitFor()
  await page.getByTitle('Export', { exact: true }).click()
  await button('Presentation image').click()
  await button('Render PNG').click()
  await page.getByRole('button', { name: /Cancel render/ }).click()
  await page.getByLabel('Long edge (px)').selectOption('1600')
  await page.getByLabel('Samples').selectOption('4')
  const wait = page.waitForEvent('download', { timeout: process.env.CI ? 110000 : 50000 })
  await button('Render PNG').click()
  const download = await wait
  const png = await readFile(await download.path())
  expect(png.readUInt32BE(16)).toBe(1600)
  expect(png.length).toBeGreaterThan(120000)
  await mkdir(folder + '/examples', { recursive: true })
  await writeFile(folder + '/examples/Courtyard-presentation.png', png)
  await page.keyboard.press('Escape')
  await button('Plan').click()
  await expect(page.getByTestId('plan')).toBeVisible()
  expect(errors).toEqual([])
})
