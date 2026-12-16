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

type SunDirection = [number, number, number]
type Weather = 'Studio' | 'Clear' | 'Overcast'
const width = 512,
  height = 256
const smooth = (t: number) => t * t * (3 - 2 * t)
const ease = (low: number, high: number, v: number) =>
  smooth(Math.max(0, Math.min(1, (v - low) / (high - low))))
const mix = (a: number, b: number, t: number) => a + (b - a) * t

function hash(x: number, y: number) {
  let h = Math.imul(x, 1376312589) ^ Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    a = smooth(x - i),
    b = smooth(y - j)
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b)
}

// The unit sphere and projected cloud field are shared across cameras and
// dates. Projecting onto a curved layer keeps clouds continuous across ±π.
let basis: Float32Array | undefined
function skyBasis() {
  if (basis) return basis
  const data = new Float32Array(width * height * 4)
  for (let j = 0; j < height; j++) {
    const a = ((j + 0.5) / height - 0.5) * Math.PI
    const y = Math.sin(a)
    for (let i = 0; i < width; i++) {
      const b = ((i + 0.5) / width - 0.5) * Math.PI * 2
      const x = Math.cos(a) * Math.cos(b),
        z = Math.cos(a) * Math.sin(b)
      const k = 4 * (i + j * width)
      data[k] = x
      data[k + 1] = y
      data[k + 2] = z
      if (y < 0) continue
      let u = (2.7 * x) / (y + 0.28),
        v = (4.1 * z) / (y + 0.28),
        cloud = 0
      for (let o = 0, s = 0.5; o < 5; o++, s *= 0.5) {
        cloud += s * noise(u, v)
        const next = 1.71 * u + 1.13 * v
        v = 1.71 * v - 1.13 * u
        u = next
      }
      data[k + 3] = ease(0.44, 0.74, cloud) * ease(0, 0.17, y)
    }
  }
  basis = data
  return data
}

// Generated scene-linear radiance in Three's equirectangular coordinates.
// This is an artistic environment map, independent of sun exposure analysis.
export function panorama(weather: Exclude<Weather, 'Studio'>, sun: SunDirection, altitude: number) {
  const dirs = skyBasis(),
    data = new Uint16Array(dirs.length)
  const overcast = weather === 'Overcast'
  const day = ease(-2, 23, altitude),
    twilight = ease(-11, 1, altitude)
  const low = twilight * (1 - ease(3, 21, altitude))
  const glow = overcast ? 0 : ease(-7, 1, altitude)
  const half = T.DataUtils.toHalfFloat
  const diffuse = 0.035 + 0.43 * twilight + 0.535 * day
  for (let j = 0; j < height; j++) {
    const y = dirs[j * width * 4 + 1],
      up = Math.max(0, y)
    const horizon = Math.exp(-up * 5.6),
      band = Math.exp(-up * 13)
    const ground = ease(-0.043, 0.008, y)
    const field = (0.46 + 0.54 * Math.exp(y * 5)) * diffuse
    const red = 0.009 + 0.069 * twilight + 0.094 * day + horizon * (0.028 + 0.32 * twilight + 0.52 * day)
    const green = 0.018 + 0.13 * twilight + 0.25 * day + horizon * (0.028 + 0.23 * twilight + 0.39 * day)
    const blue =
      0.049 + 0.274 * twilight + 0.472 * day + horizon * (0.027 + 0.18 * twilight + 0.19 * day)
    for (let i = 0; i < width; i++) {
      const k = 4 * (i + j * width),
        x = dirs[k],
        z = dirs[k + 2],
        cloud = dirs[k + 3]
      let r, g, b
      if (overcast) {
        const l = diffuse * (0.73 + 0.19 * up + 0.19 * horizon - 0.26 * cloud)
        r = l * 0.88
        g = l * 0.96
        b = l * 1.06
      } else {
        const d = Math.max(0, 1 - x * sun[0] - y * sun[1] - z * sun[2])
        const wide = 1 / (1 + d * 7)
        const aureole = glow * (0.44 * wide + 2 / (1 + d * 155) + 6 / (1 + d * 13000))
        const warm = low * (0.36 * band + wide * (1.1 * horizon + 0.72 * band))
        const lit = diffuse * (0.94 + 0.44 * wide)
        r = mix(red + warm, lit + low * (0.18 + 0.85 * wide), cloud * 0.87) + aureole
        g = mix(green + warm * 0.34, lit + low * 0.08, cloud * 0.87) + aureole * (1 - 0.45 * low)
        b = mix(blue, lit * 1.07 - low * 0.12, cloud * 0.87) + aureole * (1 - 0.78 * low)
      }
      data[k] = half(mix(field * 0.41, r, ground))
      data[k + 1] = half(mix(field * 0.43, g, ground))
      data[k + 2] = half(mix(field * 0.35, b, ground))
      data[k + 3] = 0x3c00
    }
  }
  const map = new T.DataTexture(data, width, height, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.wrapS = T.RepeatWrapping
  map.minFilter = map.magFilter = T.LinearFilter
  map.colorSpace = T.LinearSRGBColorSpace
  map.needsUpdate = true
  return map
}

export function skyTexture(weather: Weather, sun: SunDirection, altitude: number) {
  return weather === 'Studio' ? studioSky() : panorama(weather, sun, altitude)
}
