import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { Viewport } from './viewport'
import { accumulate, develop, neutral, type Treatment } from './composition'
import { rad } from '../model/geometry'

export type Quality = { size: number; passes: number; softness: number; treatment?: Treatment }
export function radicalInverse(n: number, base: number) {
  let fraction = 1,
    value = 0
  while (n > 0) {
    fraction /= base
    value += (n % base) * fraction
    n = Math.floor(n / base)
  }
  return value
}

export function renderTiles(width: number, height: number, edge = 1100) {
  const tiles = []
  for (let y = 0; y < height; y += edge)
    for (let x = 0; x < width; x += edge)
      tiles.push({ x, y, w: Math.min(width - x, edge), h: Math.min(height - y, edge) })
  return tiles
}

// Expand the render region without changing the pixels copied to the PNG.
export function paddedTile(
  tile: ReturnType<typeof renderTiles>[number],
  width: number,
  height: number,
  pad: number,
) {
  const x = Math.max(0, tile.x - pad),
    y = Math.max(0, tile.y - pad)
  return {
    x,
    y,
    w: Math.min(width, tile.x + tile.w + pad) - x,
    h: Math.min(height, tile.y + tile.h + pad) - y,
  }
}

// Render a snapshot into independent HDR targets. A low discrepancy subpixel
// sequence reduces edge aliasing. Integrate multiple solar disk directions before
// applying exposure, the tone curve and output color space exactly once.
export async function presentation(
  source: Viewport,
  options: Quality,
  signal: AbortSignal,
  progress: (fraction: number) => void,
) {
  const { size, passes, softness, treatment = neutral } = options
  const radiusPx = treatment.contact > 0 ? Math.min(54, Math.ceil(size * 0.034)) : 0
  const snapshot = { ...source.settings, sel: [], view: undefined, walking: false }
  const camera = source.camera.clone()
  const factor = size / Math.max(source.w, source.h)
  const width = Math.max(1, Math.round(source.w * factor)),
    height = Math.max(1, Math.round(source.h * factor))
  const tiles = renderTiles(width, height)
  const output = document.createElement('canvas')
  output.width = width
  output.height = height
  const ctx = output.getContext('2d', { alpha: false })!
  const canvas = document.createElement('canvas')
  const view = new Viewport(canvas, snapshot, true)
  cancelAnimationFrame(view.next)
  view.observer.disconnect()
  const { renderer, scene, sun } = view
  const sample = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType })
  sample.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const total = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const { material: add, update } = accumulate(sample, passes, treatment, radiusPx)
  const finish = develop(total, treatment)
  const screen = new FullScreenQuad(add)
  try {
    if (!renderer.extensions.has('EXT_color_buffer_float'))
      throw Error('The GPU cannot blend HDR frames. Use the regular PNG option.')
    renderer.setPixelRatio(1)
    renderer.setClearColor(0, 1)
    if (source.scene.background instanceof T.Texture) scene.background = view.skyMap
    else scene.background = new T.Color(snapshot.dark ? '#252825' : '#eaeae5')
    const position = sun.position.clone()
    const normal = position.clone().normalize()
    const u = new T.Vector3()
      .crossVectors(normal, Math.abs(normal.y) > 0.97 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize()
    const v = new T.Vector3().crossVectors(normal, u)
    let done = 0
    for (const tile of tiles) {
      const { x, y, w, h } = paddedTile(tile, width, height, radiusPx ? radiusPx + 3 : 0)
      renderer.setSize(w, h, false)
      sample.setSize(w, h)
      total.setSize(w, h)
      renderer.setRenderTarget(total)
      renderer.clear()
      for (let j = 0; j < passes; j++) {
        signal.throwIfAborted()
        camera.setViewOffset(
          width,
          height,
          x + radicalInverse(j + 1, 2) - 0.5,
          y + radicalInverse(j + 1, 3) - 0.5,
          w,
          h,
        )
        const angle = j * 2.39996323,
          r = Math.sqrt((j + 0.5) / passes) * position.length() * Math.tan(softness * rad)
        sun.position
          .copy(position)
          .addScaledVector(u, r * Math.cos(angle))
          .addScaledVector(v, r * Math.sin(angle))
        renderer.shadowMap.needsUpdate = true
        renderer.autoClear = true
        renderer.setRenderTarget(sample)
        renderer.render(scene, camera)
        renderer.autoClear = false
        renderer.setRenderTarget(total)
        update(camera, x, height - y - h, j)
        screen.material = add
        screen.render(renderer)
        ++done
        if (done % 2 === 0) {
          progress(done / (tiles.length * passes))
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        }
      }
      renderer.autoClear = true
      renderer.setRenderTarget(null)
      screen.material = finish
      screen.render(renderer)
      ctx.drawImage(canvas, tile.x - x, tile.y - y, tile.w, tile.h, tile.x, tile.y, tile.w, tile.h)
      if (renderer.getContext().isContextLost())
        throw Error('Graphics memory exhausted. Try a smaller size.')
    }
    signal.throwIfAborted()
    return await new Promise<Blob>((resolve, reject) =>
      output.toBlob((blob) => (blob ? resolve(blob) : reject(Error('PNG encoding failed.')))),
    )
  } finally {
    sample.dispose()
    total.dispose()
    add.dispose()
    finish.dispose()
    screen.dispose()
    view.destroy()
    renderer.forceContextLoss()
    output.width = output.height = 1
  }
}
