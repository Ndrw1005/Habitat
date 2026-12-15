import * as T from 'three'
// Local equirectangular sky with a broken horizon for broad architectural reflections.
export function studioSky() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!,
    gradient = ctx.createLinearGradient(0, 0, 0, 256)
  for (const [y, color] of [
    [0, '#749dce'],
    [0.36, '#bad5ed'],
    [0.49, '#fffaee'],
    [0.5, '#eef0e7'],
    [0.52, '#b5b8a3'],
    [1, '#6f705f'],
  ] as const)
    gradient.addColorStop(y, color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 512, 256)
  for (let x = 0; x < 512; x++) {
    const h = 7 + Math.sin(x * 0.04) * 4 + Math.cos(x * 0.19) * 2 + Math.sin(x * 0.657) * 1.2
    ctx.fillStyle = 'rgba(65,78,58,0.55)'
    ctx.fillRect(x, 132 - h, 1, h)
  }
  const texture = new T.CanvasTexture(c)
  texture.mapping = T.EquirectangularReflectionMapping
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
