import { writeFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

test('contact shading affects pixels, monochrome preserves detail and comparison tracks changes', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && /shader|webgl|glsl/i.test(e.text())) errors.push(e.text())
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Explore model' }).click()
  await page.getByLabel('Orthographic', { exact: true }).uncheck()
  await page.getByTitle('Export', { exact: true }).click()
  await page.getByRole('button', { name: 'Presentation image' }).click()
  const dialog = page.getByRole('dialog')
  const styles = dialog.getByLabel('Rendering style')
  const img = dialog.getByAltText('Lighting preview')
  let previous = ''
  async function preview() {
    await dialog.getByRole('button', { name: 'Preview lighting' }).click()
    await expect(img).toBeVisible()
    await expect(img).not.toHaveAttribute('src', previous)
    previous = (await img.getAttribute('src'))!
    return await img.evaluate(async (el) => {
      const im = el as HTMLImageElement
      await im.decode()
      const c = document.createElement('canvas')
      c.width = im.naturalWidth
      c.height = im.naturalHeight
      const ctx = c.getContext('2d')!
      ctx.drawImage(im, 0, 0)
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      let intensity = 0,
        color = 0,
        low = 255,
        high = 0
      for (let i = 0; i < data.length; i += 4) {
        intensity += data[i + 1]
        color += Math.abs(data[i] - data[i + 2])
        low = Math.min(low, data[i + 1])
        high = Math.max(high, data[i + 1])
      }
      return { width: c.width, intensity, color, range: high - low }
    })
  }
  await styles.selectOption('Neutral')
  const neutral = await preview()
  expect(neutral.width).toBe(800)
  expect(neutral.color).toBeGreaterThan(250000)
  await dialog.getByRole('slider', { name: /Contact shadows/ }).press('End')
  await expect(dialog.getByText('Settings changed. Refresh the preview.')).toBeVisible()
  const shaded = await preview()
  expect(shaded.intensity).toBeLessThan(neutral.intensity - 1000)
  await styles.selectOption('Silver print')
  const silver = await preview()
  expect(silver.range).toBeGreaterThan(110)
  expect(silver.color).toBeLessThan(silver.width * 100)
  const split = dialog.getByLabel('Compare preview')
  await split.press('ArrowLeft')
  await expect(split).toHaveValue('39')
  await expect(img).toHaveCSS('clip-path', /39%/)
  await split.blur()
  if (process.env.RECORD === '1') await dialog.screenshot({ path: 'docs/gallery/proof.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(errors).toEqual([])
})

test('seasonal sunset and evening presets adjust a saved perspective and remain editable', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && /shader|webgl|glsl/i.test(e.text())) errors.push(e.text())
  })
  await page.goto('./')
  await page.locator('.gallery button').filter({ hasText: 'Lantern Studio' }).click()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('3D')
  await click('From the garden')
  const clock = page.getByLabel('Solar time', { exact: true })
  const presets = page.getByRole('combobox', { name: 'Lighting', exact: true })
  const view = page.locator('canvas.webgl')
  async function shot(name: string) {
    await page.mouse.move(0, 0)
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    )
    if (process.env.RECORD === '1') {
      const url = await view.evaluate((el) => (el as HTMLCanvasElement).toDataURL())
      await writeFile('docs/gallery/lantern-' + name + '.png', Buffer.from(url.split(',')[1], 'base64'))
    }
    return view.evaluate((el) => {
      const c = document.createElement('canvas')
      c.width = 40
      c.height = 30
      const ctx = c.getContext('2d')!
      ctx.drawImage(el as HTMLCanvasElement, 0, 0, 40, 30)
      return ctx.getImageData(0, 0, 40, 30).data.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0)
    })
  }
  await presets.selectOption('Noon')
  const day = await shot('noon')
  await presets.selectOption('Golden hour')
  const gold = Number(await clock.inputValue())
  await shot('gold')
  await presets.selectOption('Sunset')
  const evening = Number(await clock.inputValue())
  expect(evening).toBeGreaterThan(gold)
  expect(evening).toBeLessThan(1080)
  await shot('sunset')
  await presets.selectOption('Dusk')
  const night = await shot('dusk')
  expect(day).toBeGreaterThan(night * 1.1)
  await click('Jun')
  await presets.selectOption('Sunset')
  expect(Number(await clock.inputValue())).toBeGreaterThan(1080)
  await clock.press('ArrowRight')
  await expect(clock).toHaveAttribute('aria-valuetext', /18:\d\d/)
  await page.getByRole('combobox', { name: 'Sky', exact: true }).selectOption('Overcast')
  await expect(page.getByRole('combobox', { name: 'Sky', exact: true })).toHaveValue('Overcast')
  expect(errors).toEqual([])
})
