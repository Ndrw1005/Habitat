import { planBoolean } from './planBoolean'
import { solveWallSolids } from './wallSolids'
import { nearWalls } from './spatial'
import { joints, type Joint } from './junctions'
import pc, { type Polygon, type MultiPolygon } from 'polygon-clipping'
import polylabel from 'polylabel'
import {
  walls,
  openings,
  wallHeight,
  type RoomTag,
  type P,
  type Level,
  type Wall,
  type Opening,
  type Entity,
  type Roof,
  round,
} from './schema'
export const rad = Math.PI / 180,
  eps = 1e-6
export const add = ([x, y]: P, [u, v]: P): P => [x + u, y + v]
export const sub = ([x, y]: P, [u, v]: P): P => [x - u, y - v]
export const mul = ([x, y]: P, t: number): P => [x * t, y * t]
export const dist = (a: P, b: P) => Math.hypot(...sub(b, a))
export const lerp = (a: P, b: P, t = 0.5) => add(a, mul(sub(b, a), t))
export const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1]
export const unit = (v: P): P => mul(v, 1 / (Math.hypot(...v) || 1))
export const rot = ([x, y]: P, a: number): P => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
]
export const perp = ([x, y]: P): P => [-y, x]
export const precise = (p: P): P => [round(p[0], 6), round(p[1], 6)]
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
export const angle = (a: P, b: P) => Math.atan2(b[1] - a[1], b[0] - a[0])
export const length = (w: Wall) => dist(w.a, w.b)
export const project = (p: P, w: Wall) =>
  clamp(dot(sub(p, w.a), sub(w.b, w.a)) / (length(w) ** 2 || 1), 0, 1)
export function nearest(p: P, ws: Wall[]) {
  let best: { w: Wall; p: P; u: number; d: number } | undefined
  for (const w of ws) {
    const u = project(p, w),
      q = lerp(w.a, w.b, u),
      d = dist(q, p)
    if (!best || d < best.d) best = { w, p: q, u, d }
  }
  return best
}
export function intersect(a: P, b: P, c: P, d: P) {
  const v = sub(b, a),
    s = sub(d, c),
    k = dot(v, perp(s))
  if (Math.abs(k) < eps) return
  const t = dot(sub(c, a), perp(s)) / k,
    u = dot(sub(c, a), perp(v)) / k
  if (t >= -eps && t <= 1 + eps && u >= -eps && u <= 1 + eps) return precise(lerp(a, b, t))
}
export function box(p: P, w: number, d: number, r = 0): P[] {
  return (
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ] as P[]
  ).map((q) => precise(add(p, rot(q, r * rad))))
}
function wallProfile(w: Wall, left: number, right: number, joint?: Joint): P[] {
  const d = w.t / 2
  const half = length(w) / 2
  const a = joint?.start,
    b = joint?.end
  const shape: P[] = [
    [a ? -half + a.inset - a.skew : left, -d],
    [b ? half - b.inset - b.skew : right, -d],
  ]
  if (b?.hub) shape.push([half, 0])
  shape.push([b ? half - b.inset + b.skew : right, d], [a ? -half + a.inset + a.skew : left, d])
  if (a?.hub) shape.push([-half, 0])
  return shape
}
function toPlan(w: Wall, profile: P[]) {
  const mid = lerp(w.a, w.b),
    a = angle(w.a, w.b)
  return profile.map((pt) => precise(add(mid, rot(pt, a))))
}
function endCap(l: Level, w: Wall, point: P) {
  return nearWalls(l, point, eps).some((host) => {
    if (host.id === w.id || wallHeight(l, host) < wallHeight(l, w)) return false
    const u = project(point, host)
    return u > eps && u < 1 - eps && dist(point, lerp(host.a, host.b, u)) < eps
  })
    ? 0
    : w.t / 2
}
export function wallRing(w: Wall, l?: Level) {
  const half = length(w) / 2
  const cap = (p: P) => (l?.resolveOverlaps ? endCap(l, w, p) : w.t / 2)
  return toPlan(
    w,
    wallProfile(w, -half - cap(w.a), half + cap(w.b), l?.miter ? joints(l).get(w.id) : undefined),
  )
}
export function footprint(e: Entity, l: Level): P[] {
  if (e.type === 'wall') return wallRing(e, l)
  if (e.type === 'item') return itemRing(e).map((v) => precise(add(e.p, rot(v, e.r * rad))))
  if (e.type === 'roof') return box(e.p, e.w, e.d, e.r)
  if (e.type === 'room') return [e.p]
  if ('a' in e) return [e.a, e.b]
  const w = walls(l).find((w) => w.id === e.host)
  return w ? box(lerp(w.a, w.b, e.u), e.w, w.t, angle(w.a, w.b) / rad) : []
}
export function bounds(ps: P[]) {
  if (!ps.length) return { x: -6, y: -5, w: 12, d: 10, c: [0, 0] as P }
  let x = Infinity,
    y = Infinity,
    a = -Infinity,
    b = -Infinity
  for (const [u, v] of ps) {
    x = Math.min(x, u)
    y = Math.min(y, v)
    a = Math.max(a, u)
    b = Math.max(b, v)
  }
  return { x, y, w: a - x, d: b - y, c: [(x + a) / 2, (y + b) / 2] as P }
}
export const area = (ring: P[]) =>
  Math.abs(ring.reduce((n, p, i) => n + dot(perp(p), ring[(i + 1) % ring.length]), 0) / 2)
export const perimeter = (ring: P[]) =>
  ring.reduce((n, p, i) => n + dist(p, ring[(i + 1) % ring.length]), 0)
export function inside(p: P, ring: P[]) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i],
      [a, b] = ring[j]
    if (y > p[1] !== b > p[1] && p[0] < ((a - x) * (p[1] - y)) / (b - y) + x) hit = !hit
  }
  return hit
}
export const contains = (p: P, poly: Polygon) =>
  inside(p, poly[0]) && !poly.slice(1).some((r) => inside(p, r))
export const polyArea = (poly: Polygon) => poly.reduce((v, r, i) => v + area(r) * (i ? -1 : 1), 0)
export const totalArea = (a: MultiPolygon) => a.reduce((v, p) => v + polyArea(p), 0)
export const union = (polys: Polygon[]): MultiPolygon =>
  polys.length ? planBoolean('union', polys[0], ...polys.slice(1)) : []
export type Room = {
  tag?: RoomTag
  p: P
  poly: Polygon
  area: number
  perimeter: number
  name: string
  mat: string
}
const cache = new WeakMap<Level, { rooms: Room[]; slab: MultiPolygon; solid: MultiPolygon }>()
export function geometry(l: Level) {
  const prior = cache.get(l)
  if (prior) return prior
  const tags = l.entities.filter((e): e is RoomTag => e.type === 'room' && !e.unplaced)
  const holes = l.entities
    .filter((e) => e.type === 'item' && e.kind === 'void')
    .map((e) => [footprint(e, l)])
  const solid = union(
    walls(l)
      .filter((w) => length(w) > 0.001)
      .map((w) => [wallRing(w, l)]),
  )
  const rooms: Room[] = []
  for (const group of solid)
    for (const ring of group.slice(1)) {
      // Subtract isolated columns, interior wall islands, nested enclosures and slab cuts.
      const islands = solid.filter((s) => s !== group && inside(s[0][0], ring)).map((s) => [s[0]])
      for (const poly of planBoolean('difference', [ring], ...islands, ...holes)) {
        const size = polyArea(poly)
        if (size < 0.02) continue
        const tag = tags.find((t) => contains(t.p, poly)),
          p = polylabel(poly, 0.02).slice(0, 2) as P
        rooms.push({
          tag,
          p,
          poly,
          area: size,
          perimeter: poly.reduce((n, r) => n + perimeter(r), 0),
          name: tag?.name || 'Room ' + (rooms.length + 1),
          mat: tag?.mat || 'oak',
        })
      }
    }
  const interior = rooms.filter((r) => !r.tag || r.tag.usage === 'Interior')
  const slab = pc.difference(union([...solid, ...interior.map((r) => r.poly)]), ...holes)
  const result = { rooms, slab, solid }
  cache.set(l, result)
  return result
}
export function openingIssue(l: Level, o: Opening) {
  const w = walls(l).find((w) => w.id === o.host)
  if (!w) return 'Choose a wall for the opening.'
  const len = length(w)
  if (Math.min(o.u, 1 - o.u) * len < o.w / 2 + 0.025 - eps)
    return 'Opening extends past wall. Reduce width or move toward the center.'
  if (o.z + o.h > wallHeight(l, w) + eps) return 'Opening extends above wall.'
  if (o.frame * 2 >= Math.min(o.w, o.h)) return 'Frame is too wide.'
  if (
    openings(l, w.id).some(
      (q) => q.id !== o.id && Math.abs(o.u - q.u) * len < (o.w + q.w) / 2 + 0.02 - eps,
    )
  )
    return 'Openings need separate wall space.'
}
export function wallPieces(l: Level, w: Wall) {
  const len = length(w),
    h = wallHeight(l, w),
    out: { x: number; z: number; w: number; h: number }[] = []
  // End intersecting T branches at the host centerline to avoid coplanar
  // end caps showing through a continuous exterior finish.
  let cursor = -endCap(l, w, w.a)
  function part(x: number, y: number, z: number, top: number) {
    if (y - x > eps && top - z > eps)
      out.push({ x: (x + y) / 2 - len / 2, z: (top + z) / 2, w: y - x, h: top - z })
  }
  for (const o of openings(l, w.id).sort((a, b) => a.u - b.u)) {
    const a = o.u * len - o.w / 2,
      b = a + o.w
    part(cursor, a, 0, h)
    part(a, b, 0, o.z)
    part(a, b, o.z + o.h, h)
    cursor = b
  }
  part(cursor, len + endCap(l, w, w.b), 0, h)
  return out
}
function rawPrisms(l: Level, w: Wall) {
  const len = length(w),
    joint = l.miter ? joints(l).get(w.id) : undefined
  return wallPieces(l, w).map((v) => {
    const left = v.x - v.w / 2,
      right = v.x + v.w / 2
    const start = left <= -len / 2 + eps ? joint?.start : undefined
    const end = right >= len / 2 - eps ? joint?.end : undefined
    const profile = wallProfile(w, left, right, { start, end })
    return { ...v, profile, ring: toPlan(w, profile), custom: start !== undefined || end !== undefined }
  })
}
const coordinated = new WeakMap<Level, ReturnType<typeof solveWallSolids>>()
export function wallSolids(l: Level) {
  const prior = coordinated.get(l)
  if (prior) return prior
  const result = solveWallSolids(
    walls(l).map((w) => ({
      w,
      h: wallHeight(l, w),
      ring: wallRing(w, l),
      pieces: rawPrisms(l, w),
      holes: openings(l, w.id).map((o) => ({ id: o.id, z: o.z, ring: footprint(o, l) })),
    })),
  )
  coordinated.set(l, result)
  return result
}
export function wallPrisms(l: Level, w: Wall) {
  return l.resolveOverlaps ? (wallSolids(l).pieces.get(w.id) ?? []) : rawPrisms(l, w)
}
export const dualPitch = (r: Roof) => r.shape === 'mansard' || r.shape === 'gambrel'
export const breakRun = (e: Roof) =>
  ((e.shape === 'mansard' ? Math.min(e.w, e.d) : e.d) / 2 + e.over) * (e.breakRatio ?? 0.35)
type RoofVertex = [number, number, number]
export function roofFaces(e: Roof): RoofVertex[][] {
  const w = e.w / 2 + e.over,
    d = e.d / 2 + e.over,
    k = Math.tan(e.pitch * rad),
    h = e.shape === 'flat' ? 0 : d * k
  type V = [number, number, number]
  const a: V = [-w, -d, 0],
    b: V = [w, -d, 0],
    c: V = [w, d, 0],
    f: V = [-w, d, 0]
  if (dualPitch(e)) {
    const s = breakRun(e),
      z = s * k
    const hip = e.shape === 'mansard',
      inset = hip ? s : 0
    const inner = roofFaces({
      ...e,
      shape: hip ? 'hip' : 'gable',
      over: 0,
      w: 2 * (w - inset),
      d: 2 * (d - s),
      pitch: e.upperPitch ?? 15,
    })
    const A: V = [-w + inset, -d + s, z],
      B: V = [w - inset, -d + s, z],
      C: V = [w - inset, d - s, z],
      D: V = [-w + inset, d - s, z]
    const skirts = [
      [a, b, B, A],
      [c, f, D, C],
    ]
    if (hip) skirts.push([b, c, C, B], [f, a, A, D])
    return [...skirts, ...inner.map((face) => face.map(([x, y, h]): V => [x, y, h + z]))]
  }
  if (e.shape === 'flat' || e.shape === 'shed') {
    a[2] = b[2] = 2 * h
    return [[a, b, c, f]]
  }
  if (e.shape === 'hip') {
    const z = Math.min(w, d) * k,
      i = Math.max(0, w - d),
      j = Math.max(0, d - w)
    const p: V = [-i, -j, z],
      q: V = [i, j, z]
    if (j)
      return [
        [a, b, p],
        [b, c, q, p],
        [c, f, q],
        [f, a, p, q],
      ]
    return i
      ? [
          [a, b, q, p],
          [b, c, q],
          [c, f, p, q],
          [f, a, p],
        ]
      : [
          [a, b, p],
          [b, c, p],
          [c, f, p],
          [f, a, p],
        ]
  }
  const m = e.shape === 'butterfly' ? 0 : h
  if (!m) a[2] = b[2] = c[2] = f[2] = h
  const p: V = [-w, 0, m],
    q: V = [w, 0, m]
  return [
    [a, b, q, p],
    [p, q, c, f],
  ]
}

export function itemRing(e: import('./schema').Item): P[] {
  if (e.kind === 'mass' && e.outline) return e.outline.map(([x, y]) => [x * e.w, y * e.d])
  return box([0, 0], e.w, e.d)
}
export function simple(ring: P[]) {
  if (area(ring) < 0.0001) return false
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    if (dist(a, b) < 0.001) return false
    for (let j = i + 2; j < ring.length; j++) {
      if (i === 0 && j === ring.length - 1) continue
      const c = ring[j],
        d = ring[(j + 1) % ring.length]
      if (intersect(a, b, c, d)) return false
      const t = clamp(dot(sub(c, a), sub(b, a)) / dist(a, b) ** 2, 0, 1)
      if (dist(lerp(a, b, t), c) < eps) return false
    }
  }
  return true
}
// Circular arc that interpolates start, through and end, sampled at 10° or finer.
export function arcPoints(a: P, b: P, c: P): P[] {
  const v = sub(b, a),
    w = sub(c, a),
    den = 2 * dot(perp(v), w)
  if (Math.abs(den) < eps || dist(a, c) < 0.05) return []
  const center = add(a, mul(sub(mul(perp(v), dot(w, w)), mul(perp(w), dot(v, v))), 1 / den))
  const tau = 2 * Math.PI,
    from = angle(center, a),
    sweep = (angle(center, c) - from + tau) % tau
  const delta = (angle(center, b) - from + tau) % tau > sweep ? sweep - tau : sweep
  const radius = dist(a, center),
    count = Math.min(
      96,
      Math.max(2, Math.ceil(Math.abs(delta) / 0.174533), Math.ceil((radius * Math.abs(delta)) / 0.8)),
    )
  return Array.from({ length: count + 1 }, (_, i) =>
    i === 0 ? a : i === count ? c : precise(add(center, rot([radius, 0], from + (delta * i) / count))),
  )
}
