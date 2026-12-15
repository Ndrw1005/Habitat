import { ceiling } from './ceilings'
import pc, { type MultiPolygon } from 'polygon-clipping'
import { walls, openings, wallHeight, type Level, type Project, type P } from './schema'
import {
  add,
  contains,
  footprint,
  geometry,
  intersect,
  length,
  lerp,
  mul,
  perp,
  project,
  rad,
  sub,
  totalArea,
  union,
  unit,
  type Room,
} from './geometry'
const cache = new WeakMap<Level, { shell: Room[]; apertures: MultiPolygon }>()
function shell(l: Level) {
  const prior = cache.get(l)
  if (prior) return prior
  const holes = l.entities.filter((e) => e.type === 'item' && e.kind === 'void')
  const closed = holes.length ? { ...l, entities: l.entities.filter((e) => !holes.includes(e)) } : l
  const shell = geometry(closed).rooms.filter((r) => !r.tag || r.tag.usage === 'Interior')
  const apertures = holes.length
    ? pc.intersection(union(shell.map((r) => r.poly)), union(holes.map((e) => [footprint(e, l)])))
    : []
  const result = { shell, apertures }
  cache.set(l, result)
  return result
}
export function volumeOf(p: Project, l: Level, r: Room) {
  const c = ceiling(p, l, r)
  let volume = r.area * l.height - (c ? c.area * (l.height - c.height) : 0)
  let open: MultiPolygon = [r.poly]
  for (let j = p.levels.indexOf(l) + 1; j < p.levels.length; j++) {
    const next = p.levels[j],
      through = shell(next).apertures
    if (!through.length) break
    open = pc.intersection(open, through)
    if (!open.length) break
    volume += totalArea(open) * next.height
  }
  return volume
}
export type Facade = { area: number; glazed: number; door: number }
export function envelope(p: Project) {
  const sides: Facade[] = Array.from({ length: 4 }, () => ({ area: 0, glazed: 0, door: 0 }))
  for (const l of p.levels) {
    const rooms = shell(l).shell,
      ws = walls(l)
    const enclosed = (q: P) => rooms.some((r) => contains(q, r.poly))
    for (const w of ws) {
      const n = perp(unit(sub(w.b, w.a))),
        len = length(w)
      const stops = [0, 1]
      for (const other of ws) {
        if (w.id === other.id) continue
        const pt = intersect(w.a, w.b, other.a, other.b)
        if (pt) stops.push(project(pt, w))
      }
      stops.sort((a, b) => a - b)
      for (let j = 1; j < stops.length; j++) {
        const a = stops[j - 1],
          b = stops[j]
        if ((b - a) * len < 0.01) continue
        const mid = lerp(w.a, w.b, (a + b) / 2)
        const left = enclosed(add(mid, mul(n, -w.t / 2 - 0.006)))
        const right = enclosed(add(mid, mul(n, w.t / 2 + 0.006)))
        if (left === right) continue
        const [x, y] = mul(n, left ? 1 : -1)
        const heading = (Math.atan2(x, -y) / rad - p.site.north + 360) % 360
        const side = sides[((Math.round(heading / 90) % 4) + 4) % 4]
        side.area += (b - a) * len * wallHeight(l, w)
        for (const o of openings(l, w.id)) {
          const overlap = Math.min(b * len, o.u * len + o.w / 2) - Math.max(a * len, o.u * len - o.w / 2)
          if (overlap <= 0) continue
          if (o.type === 'window' || o.style === 'sliding' || o.style === 'glass')
            side.glazed += o.h * overlap
          else side.door += o.h * overlap
        }
      }
    }
  }
  return sides
}
export function conduction(sides: Facade[], uWall: number, uGlass: number, deltaT: number) {
  const total = sides.reduce((a, s) => a + s.area, 0)
  const glazed = sides.reduce((a, s) => a + s.glazed, 0)
  const opaque = total - glazed
  return {
    total,
    glazed,
    ratio: total ? glazed / total : 0,
    opaquePower: opaque * uWall * deltaT,
    glazingPower: glazed * uGlass * deltaT,
  }
}
