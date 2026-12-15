import * as T from 'three'
import type { Surface } from '../model/schema'
export function random(seed = 321) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
// Cache only immutable source pixels. Each renderer owns its GPU texture and UV transform.
const samples = new Map<string, HTMLCanvasElement>()
export function sample(s: Surface) {
  const key = s.texture + s.color
  const previous = samples.get(key)
  if (previous) {
    samples.delete(key)
    samples.set(key, previous)
    return previous
  }
  const canvas = document.createElement('canvas'),
    n = 512
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')!,
    t = s.texture,
    rand = random()
  c.fillStyle = s.color
  c.fillRect(0, 0, n, n)
  function line(x: number, y: number, w: number, h: number, v: number) {
    c.fillStyle = v < 0 ? 'rgba(24,17,12,' + -v + ')' : 'rgba(255,255,255,' + v + ')'
    c.fillRect(x, y, w, h)
  }
  if (t === 'wood') {
    for (let i = 0; i < 16; i++) {
      const y = i * 32
      line(0, y, 512, 32, (rand() - 0.5) * 0.21)
      line(0, y, 512, 1, -0.37)
      line(rand() * 512, y, 1, 32, -0.25)
      for (let j = 0; j < 84; j++) {
        const a = rand() * n,
          b = y + rand() * 32
        line(a, b, rand() * 210, rand() * 1.3, (rand() - 0.5) * 0.22)
      }
    }
  }
  if (t === 'slate') {
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        const x = 64 * i + (j % 2) * 32,
          y = 32 * j
        line(x, y, 64, 32, (rand() - 0.5) * 0.19)
        line(x, y, 64, 3, -0.38)
        line(x, y, 1.5, 32, -0.34)
        line(x, y + 31, 64, 1, 0.16)
      }
  }
  if (t === 'terrazzo' || t === 'gravel' || t === 'granite') {
    const grit = t === 'granite',
      fine = t === 'gravel'
    const shades = ['#87746b', '#f6efe1', '#bb7856', '#2f3834', '#ad9875', '#55605e', '#eeeeea']
    for (let i = 0; i < (grit ? 14500 : fine ? 7900 : 1900); i++) {
      const x = rand() * n,
        y = rand() * n,
        v = rand() ** 2
      const size = grit ? 0.5 + v * 2 : fine ? 1 + v * 3 : 1.6 + v * 6.8
      c.fillStyle = shades[Math.floor(rand() * shades.length)]
      c.globalAlpha = (grit || fine ? 0.2 : 0.42) + rand() * 0.4
      c.beginPath()
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3,
          r = size * (0.6 + 0.4 * rand())
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      c.closePath()
      c.fill()
    }
    c.globalAlpha = 1
  }
  if (t === 'fabric') {
    for (let j = 0; j < n; j += 4) {
      line(0, j, n, 1, -0.19)
      line(j, 0, 1, n, 0.17)
    }
  }
  if (t === 'tile' || t === 'brick') {
    const w = t === 'tile' ? 128 : 64,
      h = t === 'tile' ? 128 : 24
    for (let i = 0; i < n / h; i++)
      for (let j = -1; j < n / w; j++) {
        const x = w * j + (i % 2 && t === 'brick' ? w / 2 : 0)
        line(x, i * h, w, h, (rand() - 0.52) * 0.17)
        line(x, i * h, w, 2, t === 'brick' ? 0.54 : -0.29)
        line(x, i * h, 2, h, t === 'brick' ? 0.54 : -0.29)
      }
  }
  if (t === 'metal')
    for (let i = 0; i < 8; i++) {
      line(i * 64, 0, 2, n, -0.27)
      line(i * 64 + 2, 0, 2, n, 0.12)
    }
  const im = c.getImageData(0, 0, n, n)
  const amplitude = t === 'grass' ? 54 : t === 'metal' ? 4 : t === 'stone' ? 20 : 26
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let value =
        (rand() - 0.5) * amplitude +
        (t === 'stone' ? Math.sin(x * 0.083 + Math.cos(y * 0.061)) * 5 : 0) +
        (t === 'water' ? Math.sin(y * 0.23 + Math.sin(x * 0.11)) * 11 : 0)
      if (t === 'marble') {
        const a = (x * 2 * Math.PI) / n,
          b = (y * 2 * Math.PI) / n
        const turbulence =
          0.5 * Math.sin(a * 2 + b * 3) +
          0.22 * Math.cos(a * 4 - b * 3) +
          0.1 * Math.sin(a * 7 + b * 11) +
          0.06 * Math.cos(a * 14 - b * 23) +
          0.026 * Math.cos(a * 33 + b * 14)
        const vein = Math.abs(Math.sin(a - b * 2 + turbulence))
        const filament = Math.abs(Math.cos(2 * a - b * 3 - 1.8 * turbulence))
        const dark = parseInt(s.color.slice(1, 3), 16) < 135
        value =
          value * 0.55 +
          (dark ? 1.1 : -1) *
            (Math.exp(-vein * 22) * 64 + Math.exp(-filament * 40) * 35 + Math.exp(-vein * 3) * 21)
      }
      for (let i = 0; i < 3; i++) im.data[(y * n + x) * 4 + i] += value
    }
  c.putImageData(im, 0, 0)
  samples.set(key, canvas)
  if (samples.size > 48) samples.delete(samples.keys().next().value!)
  return canvas
}
export function texture(s: Surface) {
  const map = new T.CanvasTexture(sample(s))
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.rotation = (s.angle * Math.PI) / 180
  map.repeat.set(1 / s.scale, 1 / s.scale)
  return map
}
