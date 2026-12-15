import { test, expect } from '@playwright/test'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
test('compose saved perspectives, record a decodable path, print an exploded view', async ({ page }) => {
  page.setDefaultTimeout(14000)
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
    const dl = page.waitForEvent('download', { timeout: 18000 })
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
