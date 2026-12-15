import { test, expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
test('production asset cache, cold timing, orbit responsiveness and offline recovery', async ({
  page,
  context,
  browser,
}) => {
  test.skip(
    !process.env.HABITAT_URL && process.env.SERVE_DIST !== '1',
    'Test the static production server only',
  )
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.on('requestfailed', (r) => console.log(r.url(), r.failure()))
  if (!process.env.CI) page.setDefaultTimeout(12000)
  const time = Date.now()
  await page.goto('./')
  await page.locator('canvas').waitFor()
  console.log('WebGL canvas visible')
  const result = await page.evaluate(async () => {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) =>
        setTimeout(
          () => reject(Error('Offline service worker failed to activate')),
          process.env.CI ? 35000 : 15000,
        ),
      ),
    ])
    const canvas = document.querySelector('canvas')!,
      ctx = canvas.getContext('webgl2')!
    const extension = ctx.getExtension('WEBGL_debug_renderer_info')
    const renderer = extension ? ctx.getParameter(extension.UNMASKED_RENDERER_WEBGL) : 'Unavailable'
    await new Promise<void>((res) =>
      requestAnimationFrame(() => {
        ctx.finish()
        res()
      }),
    )
    return { msToFirstWebGL: Math.round(performance.now()), renderer }
  })
  await page.getByRole('button', { name: 'Open studio' }).click()
  await page.getByTestId('plan').waitFor()
  const plan = Date.now()
  console.log(result)
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await page.locator('canvas').waitFor()
  const info = await page.evaluate(async () => {
    const c = document.querySelector('canvas')!,
      gl = c.getContext('webgl2')!,
      rect = c.getBoundingClientRect()
    const once = () => new Promise<number>((resolve) => requestAnimationFrame(resolve))
    await once()
    await once()
    gl.finish()
    const stats: number[] = []
    const start = performance.now()
    // Drive real wheel events through OrbitControls without fake pointer capture.
    for (let i = 0; i < 36; i++) {
      c.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY: i % 2 ? 1 : -1,
          clientX: rect.left + 150,
          clientY: rect.top + 120,
          cancelable: true,
        }),
      )
      await once()
      gl.finish()
      stats.push(performance.now())
    }
    const elapsed = stats[stats.length - 1] - start
    return {
      frames: stats.length,
      durationMs: Math.round(elapsed),
      meanMs: Math.round((elapsed / stats.length) * 10) / 10,
      canvas: [c.width, c.height],
    }
  })
  console.log(info)
  await context.setOffline(true)
  await page.reload()
  console.log('reloaded')
  await page.getByRole('button', { name: 'Open studio' }).click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Courtyard House')
  await page.getByTitle('Export', { exact: true }).click()
  const wait = page.waitForEvent('download')
  await page.getByRole('button', { name: '3D model · GLB' }).click()
  expect((await wait).suggestedFilename()).toMatch(/glb$/)
  const record = {
    browser: browser.version(),
    pathname: new URL(page.url()).pathname,
    ...result,
    elapsedToPlanMs: plan - time,
    zoom: info,
    offlineReload: true,
    offlineGLB: true,
  }
  console.log(record)
  if (process.env.BENCHMARK)
    await writeFile('docs/benchmark.json', JSON.stringify(record, null, 2) + '\n')
  expect(errors).toEqual([])
})
