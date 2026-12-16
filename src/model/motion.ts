import pc, { type MultiPolygon } from 'polygon-clipping'
import { type Level, type P, type Opening, type Wall, openings, walls } from './schema'
import {
  bounds,
  footprint,
  precise,
  totalArea,
  wallPrisms,
  union,
  dist,
  angle,
  rad,
  box,
  lerp,
} from './geometry'
import { visibleLeaves, operable, openingSolids, toHost, leafThickness } from './openings'

export const doorModes = ['Clear frames', 'As drawn', 'Fully open'] as const
export type DoorMode = (typeof doorModes)[number]

// Distance parallel to the wall for an unobstructed straight approach
// perpendicular to the opening, subtracting every leaf's projected stock.
export function straightGap(o: Opening, t: number, open = o.open ?? 0) {
  const half = o.w / 2 - o.frame
  let left = -half,
    best: P = [-half, -half]
  const blocks = leafRings({ ...o, open }, t)
    .map((r) => bounds(r))
    .sort((a, b) => a.x - b.x)
  for (const b of blocks) {
    const end = Math.min(half, b.x)
    if (end - left > best[1] - best[0]) best = [left, end]
    left = Math.max(left, b.x + b.w)
  }
  if (half - left > best[1] - best[0]) best = [left, half]
  return { span: best, width: best[1] - best[0] }
}

export function leafRings(o: Opening, t: number) {
  return visibleLeaves(o, t).map(({ a, b }) => {
    const width = dist(a, b)
    return box(lerp(a, b), width, leafThickness(o, t, width), angle(a, b) / rad)
  })
}
function hull(points: P[]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function chain(pts: P[]) {
    const out: P[] = []
    for (const c of pts) {
      while (out.length >= 2) {
        const a = out.at(-2)!,
          b = out.at(-1)!
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-10) break
        out.pop()
      }
      out.push(c)
    }
    return out.slice(0, -1)
  }
  return [...chain(sorted), ...chain(sorted.reverse())]
}
// Convex envelopes bridge adjacent samples of the same moving leaf.
// Keep a sliding track straight and never extrude a pocket into its host.
export function sweep(o: Opening, w: Wall): MultiPolygon {
  if (!operable(o)) return []
  const world = toHost(w, o)
  const steps = ['pocket', 'sliding'].includes(o.style) ? 1 : 24
  let last = leafRings({ ...o, open: 0 }, w.t)
  const cells: P[][][] = []
  for (let j = 1; j <= steps; j++) {
    const next = leafRings({ ...o, open: j / steps }, w.t)
    last.forEach((ring, k) => {
      const polygon = hull([...ring, ...(next[k] ?? [])])
      if (polygon.length >= 3) cells.push([polygon.map((v) => precise(world(v)))])
    })
    last = next
  }
  return union(cells)
}

export type Interference = { id: string; area: MultiPolygon }
const cache = new WeakMap<Level, Map<Opening, ReturnType<typeof measureTravel>>>()
function measureTravel(l: Level, o: Opening, w: Wall) {
  const conflicts: Interference[] = []
  try {
    const travel = sweep(o, w)
    const b = bounds(travel.flat(2))
    const bottom = o.z + (o.type === 'window' ? o.frame : 0)
    const top = o.z + o.h - o.frame
    function test(id: string, ring: P[], z: number, h: number) {
      if (z >= top || z + h <= bottom + 0.005) return
      const r = bounds(ring)
      if (r.x >= b.x + b.w || b.x >= r.x + r.w || r.y >= b.y + b.d || b.y >= r.y + r.d) return
      const area = pc.intersection(travel, [ring])
      if (totalArea(area) < 1e-5) return
      const prior = conflicts.find((v) => v.id === id)
      if (prior) prior.area.push(...area)
      else conflicts.push({ id, area })
    }
    for (const v of walls(l)) {
      if (v.id !== w.id)
        for (const piece of wallPrisms(l, v)) test(v.id, piece.ring, piece.z - piece.h / 2, piece.h)
      for (const other of openings(l, v.id)) {
        if (other.id === o.id && !other.shade) continue
        for (const part of openingSolids(other, v))
          if (part.role !== 'handle' && (other.id !== o.id || part.role === 'shade'))
            test(other.id, part.ring, part.base, part.h)
      }
    }
    for (const e of l.entities)
      if (e.type === 'item' && !['rug', 'deck', 'path', 'pool', 'void', 'pergola'].includes(e.kind)) {
        test(e.id, footprint(e, l), e.z, e.h)
      }
    return { travel, conflicts, failed: false }
  } catch {
    return { travel: [], conflicts: [], failed: true }
  }
}
export function travelStudy(l: Level, o: Opening) {
  let studies = cache.get(l)
  if (!studies) cache.set(l, (studies = new Map()))
  const prior = studies.get(o)
  if (prior) return prior
  const host = walls(l).find((w) => w.id === o.host)
  if (!host || !operable(o)) return
  const result = measureTravel(l, o, host)
  studies.set(o, result)
  return result
}
