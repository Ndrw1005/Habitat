import { type Item, type P } from './schema'
import { box, lerp, add, rot, rad } from './geometry'
export const flights = ['Straight', 'L-shaped', 'U-shaped', 'Spiral'] as const
type Tread = { ring: P[]; center: P; rail: P; z: number; thickness: number }
const cache = new WeakMap<Item, { treads: Tread[]; run: number; width: number }>()
export function stairLayout(e: Item) {
  const prior = cache.get(e)
  if (prior) return prior
  const { w, d, h, count: n } = e,
    layout = e.flight || 'Straight',
    step = h / n
  const x = -w / 2,
    y = -d / 2
  const treads: Tread[] = []
  let width = w,
    run = d / n
  function tread(ring: P[], center: P, rail: P) {
    const z = step * (treads.length + 1)
    treads.push({ ring, center, rail, z, thickness: Math.min(z, 0.11) })
  }
  if (layout === 'Spiral') {
    const point = (t: number, f: number): P => [Math.sin(t) * w * 0.5 * f, Math.cos(t) * d * 0.5 * f]
    const sweep = 1.79 * Math.PI
    width = Math.min(w, d) * 0.43
    run = (Math.min(w, d) * 0.32 * sweep) / n
    for (let j = 0; j < n; j++) {
      const a = (j * sweep) / n,
        b = ((j + 1) * sweep) / n,
        m = (a + b) / 2
      tread(
        [point(a, 0.14), point(a, 1), point(m, 1), point(b, 1), point(b, 0.14), point(m, 0.14)],
        point(m, 0.64),
        point(m, 0.96),
      )
    }
  } else if (layout === 'Straight' || n < 3) {
    for (let j = 0; j < n; j++) {
      const center: P = [0, -y - (j + 0.5) * run]
      tread(box(center, w, run), center, [-w * 0.48, center[1]])
    }
  } else {
    const u = layout === 'U-shaped'
    width = Math.min(e.flightWidth || 1.1, w * (u ? 0.48 : 0.78), d * 0.75)
    const a = Math.max(1, Math.floor((n - 1) / 2)),
      b = n - 1 - a,
      first = (d - width) / a,
      second = ((u ? d : w) - width) / b
    run = Math.min(first, second)
    for (let j = 0; j < a; j++) {
      const center: P = [x + width / 2, -y - (j + 0.5) * first]
      tread(box(center, width, first), center, [x + 0.04, center[1]])
    }
    const landing: P = [u ? 0 : x + width / 2, y + width / 2]
    tread(box(landing, u ? w : width, width), landing, [x + 0.04, y + 0.04])
    for (let j = 0; j < b; j++) {
      const center: P = u
        ? [-x - width / 2, y + width + (j + 0.5) * second]
        : [x + width + (j + 0.5) * second, y + width / 2]
      tread(
        box(center, u ? width : second, u ? second : width),
        center,
        u ? [-x - 0.04, center[1]] : [center[0], y + 0.04],
      )
    }
  }
  const result = { treads, width, run }
  cache.set(e, result)
  return result
}
export function worldStairs(e: Item) {
  return stairLayout(e).treads.map((t) => ({
    ...t,
    ring: t.ring.map((v) => add(e.p, rot(v, e.r * rad))),
  }))
}
export function nosingGuide(e: Item) {
  const treads = stairLayout(e).treads
  if (treads.length < 2) return []
  return treads.map((t) => lerp(t.center, t.rail, 0.12))
}
