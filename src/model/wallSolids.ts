// Wall ownership is derived, never baked into the editable axes. A taller wall
// owns the shared volume for its whole height. Equal heights use thickness,
// then source order. This works because all wall bases share a level datum.
import { planBoolean } from './planBoolean'
import earcut from 'earcut'
import { rectangle, spatialIndex } from './spatial'
import type { P, Wall } from './schema'

export type Prism = {
  x: number
  w: number
  h: number
  z: number
  custom: boolean
  ring: P[]
  profile: P[]
}
export type WallSource = {
  w: Wall
  h: number
  ring: P[]
  pieces: Prism[]
  holes: { ring: P[]; z: number; id: string }[]
}
type Span = { a: number; b: number; h: number }
type Solids = {
  pieces: Map<string, Prism[]>
  faces: Map<string, P>
  conflicts: Set<string>
  buried: Set<string>
  trimmed: number
  volume: number
  saved: number
  failed: boolean
}
const tolerance = 2e-6
function frame(w: Wall) {
  const dx = w.b[0] - w.a[0],
    dy = w.b[1] - w.a[1],
    len = Math.hypot(dx, dy) || 1
  const x = (w.a[0] + w.b[0]) / 2,
    y = (w.a[1] + w.b[1]) / 2
  return ([u, v]: P): P => [((u - x) * dx + (v - y) * dy) / len, ((v - y) * dx - (u - x) * dy) / len]
}
function area(ring: P[]) {
  const [x, y] = ring[0]
  let sum = 0
  for (let i = 2; i < ring.length; i++) {
    const [a, b] = ring[i - 1],
      [c, d] = ring[i]
    sum += (a - x) * (d - y) - (b - y) * (c - x)
  }
  return Math.abs(sum) / 2
}
// A cut region is the disjoint union of the pieces outside successive
// half-planes of the mask. Concave hub profiles are triangulated only
// when necessary. Every clipped region stays convex and hole-free.
const cross = ([x, y]: P, [u, v]: P, [a, b]: P) => (u - x) * (b - y) - (v - y) * (a - x)
function convex(r: P[]): P[][] {
  if (r.every((v, i) => cross(v, r[(i + 1) % r.length], r[(i + 2) % r.length]) >= -1e-12)) return [r]
  const ids = earcut(r.flat())
  const result: P[][] = []
  for (let i = 0; i < ids.length; i += 3) result.push([r[ids[i]], r[ids[i + 1]], r[ids[i + 2]]])
  return result
}
function subtractRegion(region: P[], mask: P[]) {
  let inside = region
  const parts: P[][] = []
  for (let j = 0; j < mask.length; j++) {
    const a = mask[j],
      b = mask[(j + 1) % mask.length]
    const distances = inside.map((v) => {
      const d = cross(a, b, v)
      return Math.abs(d) < 1e-12 ? 0 : d
    })
    if (distances.every((d) => d <= 0)) return [region]
    if (distances.every((d) => d >= 0)) continue
    const next: P[] = [],
      outside: P[] = []
    for (let i = 0; i < inside.length; i++) {
      const k = (i + 1) % inside.length,
        p = inside[i],
        q = inside[k]
      const v = distances[i],
        w = distances[k]
      if (v <= 0) outside.push(p)
      if (v >= 0) next.push(p)
      if (v * w < 0) {
        const f = v / (v - w)
        const pt: P = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
        next.push(pt)
        outside.push(pt)
      }
    }
    if (outside.length >= 3 && area(outside) > 1e-11) parts.push(outside)
    inside = next
  }
  return parts
}
// Intersect a line just outside each longitudinal finish with neighboring
// footprints. Tangential contacts count even when the two solids don't overlap.
function cover(ring: P[], y: number, h: number): Span[] {
  const xs: number[] = []
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = ring[i],
      [c, d] = ring[(i + 1) % ring.length]
    if (b > y !== d > y) xs.push(a + ((y - b) * (c - a)) / (d - b))
  }
  xs.sort((a, b) => a - b)
  const spans: Span[] = []
  for (let i = 1; i < xs.length; i += 2) spans.push({ a: xs[i - 1], b: xs[i], h })
  return spans
}
function visible(a: number, b: number, low: number, h: number, spans: Span[]) {
  const relevant = spans.filter((s) => s.a < b && s.b > a && s.h > low)
  if (!relevant.length) return (b - a) * h
  const points = [a, b, ...relevant.flatMap((s) => [Math.max(a, s.a), Math.min(b, s.b)])].sort(
    (x, y) => x - y,
  )
  let sum = 0
  for (let i = 1; i < points.length; i++) {
    const x = points[i - 1],
      y = points[i],
      mid = (x + y) / 2
    let hidden = 0
    for (const span of relevant)
      if (span.a <= mid && mid <= span.b) hidden = Math.max(hidden, span.h - low)
    sum += (y - x) * Math.max(0, h - hidden)
  }
  return sum
}
function finishes(s: WallSource, pieces: Prism[], neighbors: WallSource[], local: (p: P) => P) {
  const totals: P = [0, 0]
  for (const side of [0, 1]) {
    const sign = side ? 1 : -1,
      y = (sign * s.w.t) / 2
    const spans = neighbors.flatMap((v) => cover(v.ring.map(local), y + sign * 0.000005, v.h))
    for (const p of pieces) {
      const r = p.profile
      for (let i = 0; i < r.length; i++) {
        const [a, b] = r[i],
          [c, d] = r[(i + 1) % r.length]
        if (Math.abs(b - y) > tolerance || Math.abs(d - y) > tolerance) continue
        totals[side] += visible(Math.min(a, c), Math.max(a, c), p.z - p.h / 2, p.h, spans)
      }
    }
  }
  return totals
}

export function solveWallSolids(sources: WallSource[]): Solids {
  const result: Solids = {
    pieces: new Map(),
    faces: new Map(),
    conflicts: new Set(),
    buried: new Set(),
    volume: 0,
    saved: 0,
    trimmed: 0,
    failed: false,
  }
  const sorted = [...sources].sort((a, b) => b.h - a.h || b.w.t - a.w.t)
  const query = spatialIndex(sorted, (s) => rectangle(s.ring))
  const prior = new Set<WallSource>()
  for (const current of sorted) {
    const { w, ring } = current
    const local = frame(w)
    const nearby = query(rectangle(ring)).filter((s) => s !== current)
    let pieces = current.pieces
    try {
      for (const hole of current.holes) {
        if (
          nearby.some(
            (s) =>
              s.h > hole.z + tolerance &&
              planBoolean('intersection', [s.ring], [hole.ring]).some((poly) => area(poly[0]) > 1e-8),
          )
        )
          result.conflicts.add(hole.id)
      }
      const masks = nearby.filter((s) => prior.has(s)).flatMap((s) => convex(s.ring))
      if (masks.length) {
        pieces = current.pieces.flatMap((p) => {
          const parts = masks.reduce(
            (regions, mask) => regions.flatMap((poly) => subtractRegion(poly, mask)),
            convex(p.ring),
          )
          const removed = area(p.ring) - parts.reduce((a, r) => a + area(r), 0)
          if (removed < -1e-7) throw Error('Invalid clipping result')
          if (removed <= 1e-9) return [p]
          return parts.map((r) => {
            const profile = r.map(local)
            for (const pt of profile)
              if (Math.abs(Math.abs(pt[1]) - w.t / 2) < tolerance) pt[1] = (Math.sign(pt[1]) * w.t) / 2
            const xs = profile.map((v) => v[0]),
              min = Math.min(...xs),
              max = Math.max(...xs)
            return { ...p, custom: true, ring: r, profile, x: (min + max) / 2, w: max - min }
          })
        })
      }
    } catch {
      // Invalid transient edits must still display. Validation refuses the commit.
      result.failed = true
      pieces = current.pieces
    }
    const volume = pieces.reduce((sum, p) => sum + area(p.ring) * p.h, 0)
    const saved = current.pieces.reduce((sum, p) => sum + area(p.ring) * p.h, 0) - volume
    if (saved > 1e-8) result.trimmed++
    if (pieces.length === 0) result.buried.add(w.id)
    result.volume += volume
    result.saved += Math.max(0, saved)
    result.pieces.set(w.id, pieces)
    result.faces.set(w.id, finishes(current, pieces, nearby, local))
    prior.add(current)
  }
  return result
}
