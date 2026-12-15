import * as T from 'three'
import type { Surface } from '../model/schema'
export function random(seed = 321) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function texture(s: Surface) {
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
      const value =
        (rand() - 0.5) * amplitude +
        (t === 'stone' ? Math.sin(x * 0.083 + Math.cos(y * 0.061)) * 5 : 0) +
        (t === 'water' ? Math.sin(y * 0.23 + Math.sin(x * 0.11)) * 11 : 0)
      for (let i = 0; i < 3; i++) im.data[(y * n + x) * 4 + i] += value
    }
  c.putImageData(im, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.rotation = (s.angle * Math.PI) / 180
  map.repeat.set(1 / s.scale, 1 / s.scale)
  return map
}
