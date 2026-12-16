import { test, expect } from '@playwright/test'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { hall, largeHall, seatCount } from '../../src/model/hall'
import { decode } from '../../src/model/operations'
import { issues } from '../../src/model/analysis'

// An opt-in benchmark with the production server, kept separate from the
// routine suite so CI software rasterization does not contaminate the data.
test('measure large drawings, pointer updates and instanced orbit', async ({ page, browser }) => {
  test.skip(!process.env.HABITAT_BENCH, 'Run npm run benchmark locally')
  test.setTimeout(360000)
  const summary = []
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const frames = async (kind: 'draw' | 'zoom' | 'orbit') =>
    page.evaluate(async (kind) => {
      const surface = document.querySelector(kind === 'orbit' ? 'canvas' : '[data-testid=plan]') as
        SVGSVGElement | HTMLCanvasElement
      const rect = surface.getBoundingClientRect()
      const once = () => new Promise<void>((res) => requestAnimationFrame(() => res()))
      const gl = surface instanceof HTMLCanvasElement ? surface.getContext('webgl2') : null
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      const renderer = info ? gl!.getParameter(info.UNMASKED_RENDERER_WEBGL) : undefined
      const delta: number[] = []
      const stimulus = async (j: number) => {
        const at = {
          bubbles: true,
          cancelable: true,
          clientX: rect.x + rect.width * 0.39 + j * 4,
          clientY: rect.y + rect.height * 0.42 + Math.sin(j) * 18,
        }
        surface.dispatchEvent(
          kind === 'draw'
            ? new PointerEvent('pointermove', { ...at, pointerType: 'mouse', pointerId: 1 })
            : new WheelEvent('wheel', { ...at, deltaY: j % 2 ? -24 : 24 }),
        )
        await once()
        gl?.finish()
      }
      for (let i = 0; i < 5; i++) await stimulus(i)
      let start = performance.now()
      for (let i = 0; i < 30; i++) {
        await stimulus(i)
        const now = performance.now()
        delta.push(now - start)
        start = now
      }
      const ms = (v: number) => Number(v.toFixed(1))
      delta.sort((a, b) => a - b)
      return {
        meanMs: ms(delta.reduce((s, t) => s + t, 0) / delta.length),
        p95ms: ms(delta[28]),
        renderer,
      }
    }, kind)
  for (const size of [
    largeHall,
    { ...largeHall, seats: 19, banks: 6, rows: 40, pitch: 1.25, rise: 0.12, aisle: 2.4 },
  ]) {
    const model = hall(size),
      l = model.levels[0]
    const diagnostics = []
    for (let j = 0; j < 4; j++) {
      const t = performance.now()
      expect(issues(model)).toHaveLength(0)
      if (j) diagnostics.push(Math.round(performance.now() - t))
    }
    const data = Buffer.from(JSON.stringify(model))
    await page.goto('./')
    await btn('Open studio').click()
    await page.getByTitle('Open projects').click()
    const t = Date.now()
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'Alder.habitat', mimeType: 'application/json', buffer: data })
    await expect(page.locator('dialog')).toHaveCount(0)
    await expect(page.getByTitle('Open projects')).toContainText(model.name)
    const plan = page.getByTestId('plan')
    const importedMs = Date.now() - t
    await page.keyboard.press('w')
    const draw = await frames('draw')
    await page.keyboard.press('Escape')
    const zoom = await frames('zoom')
    const dom = await plan.locator('*').count()
    const before = Date.now()
    await btn('3D').click()
    await page.locator('canvas').waitFor()
    const switchMs = Date.now() - before
    const orbit = await frames('orbit')
    await page.getByTitle('Export', { exact: true }).click()
    const pending = page.waitForEvent('download')
    await btn('Habitat project').click()
    const copy = decode(JSON.parse(await readFile(await (await pending).path(), 'utf8')))
    expect(copy.levels[0].entities).toHaveLength(l.entities.length)
    const result = {
      chairs: seatCount(size),
      entities: l.entities.length,
      sourceBytes: data.length,
      diagnosticsMs: diagnostics,
      importedMs,
      dom,
      draw,
      zoom,
      switchMs,
      orbit,
    }
    summary.push(result)
    console.log(result)
  }
  expect(errors).toEqual([])
  await mkdir('test-results/scale', { recursive: true })
  await writeFile(
    'test-results/scale/timing.json',
    JSON.stringify({ browser: browser.version(), samples: 30, summary }, null, 2) + '\n',
  )
})
