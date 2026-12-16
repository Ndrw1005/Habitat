import { type Item, type Level, type P, type View, walls, openings, round } from './schema'
import {
  add,
  sub,
  dist,
  rot,
  rad,
  box,
  footprint,
  wallPrisms,
  lerp,
  dot,
  inside,
  clamp,
} from './geometry'
import { rectangle, segmentIndex } from './spatial'
import { openingSolids } from './openings'
import { furnitureParts } from './furniture'
import { stairLayout } from './stairs'

export type SightOptions = NonNullable<Level['sightline']>
type Solid = { id: string; ring: P[]; bottom: number; top: number }
export type Cut = { id: string; from: number; to: number; bottom: number; top: number; person: boolean }
type Hit = { id: string; t: number; person: boolean }
export type Result = { distance: number; pitch: number; hit?: Hit; empty?: Hit }
export type Study = { seats: Result[]; profile: Cut[]; heights: { height: number; count: number }[] }
// Each cut casts a continuous interval onto the vertical line through
// the target. Mark the covered samples with two increments per interval.
// A prefix sum counts each seat once even if several solids overlap.
function cover(
  delta: Int32Array,
  step: number,
  z: number,
  from: number,
  to: number,
  bottom: number,
  top: number,
) {
  const a = Math.max(1e-7, from),
    b = Math.min(1 - 1e-7, to)
  if (a > b) return
  const low = z + (bottom - z) / (bottom < z ? a : b)
  const high = z + (top - z) / (top > z ? a : b)
  const i = Math.max(0, Math.ceil(low / step - 1e-9))
  const j = Math.min(delta.length - 2, Math.floor(high / step + 1e-9))
  if (j < i) return
  delta[i]++
  delta[j + 1]--
}
export const chairs = (l: Level) =>
  l.entities.filter((e): e is Item => e.type === 'item' && e.kind === 'chair')

export function defaultSight(l: Level): SightOptions {
  const seats = chairs(l)
  let stage: Item | undefined
  for (const e of l.entities) {
    if (
      e.type === 'item' &&
      e.kind === 'deck' &&
      e.z + e.h > 0 &&
      (!stage || e.w * e.d > stage.w * stage.d)
    )
      stage = e
  }
  const a = seats[0]
  const point = stage?.p ?? (a ? add(a.p, rot([0, 3], a.r * rad)) : ([0, 0] as P))
  return {
    target: [clamp(point[0], -10000, 10000), clamp(point[1], -10000, 10000)],
    height: clamp(stage ? stage.z + stage.h + 1.25 : 1.5, 0, 100),
    eye: 1.15,
    crown: 0.12,
    radius: 0.105,
    occupied: true,
  }
}

function solids(l: Level) {
  const parts: Solid[] = []
  function addPart(id: string, ring: P[], bottom: number, h: number) {
    parts.push({ id, ring, bottom, top: bottom + h })
  }
  for (const w of walls(l)) {
    for (const p of wallPrisms(l, w)) addPart(w.id, p.ring, p.z - p.h / 2, p.h)
    for (const o of openings(l, w.id))
      for (const p of openingSolids(o, w)) {
        if (p.role !== 'glass' && p.role !== 'handle') addPart(o.id, p.ring, p.base, p.h)
      }
  }
  for (const e of l.entities) {
    if (
      e.type !== 'item' ||
      ['void', 'lamp', 'plant', 'tree', 'pine', 'pool', 'rug', 'stone', 'path', 'pergola'].includes(
        e.kind,
      )
    )
      continue
    const center = (p: P) => add(e.p, rot(p, e.r * rad))
    const cube = (x: number, y: number, z: number, w: number, d: number, h: number) =>
      addPart(e.id, box(center([x, y]), w, d, e.r), e.z + z - h / 2, h)
    if (furnitureParts(e, cube)) continue
    if (e.kind === 'screen') {
      for (let i = 0; i < e.count; i++)
        cube(((i + 0.5) / e.count - 0.5) * e.w, 0, e.h * 0.5, (0.56 * e.w) / e.count, e.d, e.h)
    } else if (e.kind === 'rail') {
      cube(0, 0, e.h * 0.97, e.w, e.d, e.h * 0.06)
      cube(0, 0, e.h * 0.07, e.w, e.d, e.h * 0.05)
      for (let i = 0; i <= e.count; i++)
        cube((i / e.count - 0.5) * e.w, 0, e.h * 0.5, 0.035, e.d, e.h * 0.97)
    } else if (e.kind === 'stair') {
      for (const t of stairLayout(e).treads)
        addPart(e.id, t.ring.map(center), e.z + t.z - t.thickness, t.thickness)
    } else addPart(e.id, footprint(e, l), e.z, e.h)
  }
  return parts
}

// Clip a plan segment to a possibly concave footprint. Span midpoints
// distinguish inside from outside even at reflex corners and shared vertices.
export function sections(a: P, b: P, ring: P[]) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    times = [0, 1]
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i],
      q = ring[(i + 1) % ring.length]
    const ex = q[0] - p[0],
      ey = q[1] - p[1],
      x = p[0] - a[0],
      y = p[1] - a[1]
    const area = dx * ey - dy * ex
    if (Math.abs(area) < 1e-10) continue
    const t = (x * ey - y * ex) / area,
      u = (x * dy - y * dx) / area
    if (t > 0 && t < 1 && u >= -1e-8 && u <= 1 + 1e-8) times.push(t)
  }
  times.sort((a, b) => a - b)
  const spans: P[] = []
  for (let i = 1; i < times.length; i++) {
    const start = times[i - 1],
      end = times[i]
    if (end - start > 1e-8 && inside(lerp(a, b, (start + end) / 2), ring)) spans.push([start, end])
  }
  return spans
}

function trace(
  seat: Item,
  opts: SightOptions,
  solids: ReturnType<typeof segmentIndex<Solid>>,
  people: ReturnType<typeof segmentIndex<Item>>,
  cuts?: Cut[],
  sweep?: { step: number; delta: Int32Array },
): Result {
  const a = seat.p,
    b = opts.target,
    dir = sub(b, a),
    plan = dist(a, b),
    z = seat.z + opts.eye,
    dz = opts.height - z
  const distance = Math.hypot(plan, dz)
  let empty: Hit | undefined, hit: Hit | undefined
  const low = Math.min(z, opts.height),
    high = Math.max(z, opts.height)
  function test(id: string, person: boolean, from: number, to: number, bottom: number, top: number) {
    cuts?.push({ id, person, from, to, bottom, top })
    if (sweep) cover(sweep.delta, sweep.step, z, from, to, bottom, top)
    if (low > top || high < bottom) return
    let start = from,
      end = to
    if (Math.abs(dz) > 1e-10) {
      start = Math.max(start, ((dz > 0 ? bottom : top) - z) / dz)
      end = Math.min(end, ((dz > 0 ? top : bottom) - z) / dz)
    }
    if (start > end || start >= 1 - 1e-7 || end <= 1e-7) return
    const h = { id, t: start, person }
    if (!person && (!empty || start < empty.t)) empty = h
    if (!hit || start < hit.t) hit = h
  }
  solids(a, b, (v) => {
    if (v.id === seat.id || (!cuts && !sweep && (low > v.top || high < v.bottom))) return
    for (const [s, t] of sections(a, b, v.ring)) test(v.id, false, s, t, v.bottom, v.top)
  })
  if (opts.occupied && plan > 1e-7)
    people(a, b, (other) => {
      if (other.id === seat.id) return
      const delta = sub(other.p, a),
        perpendicular = (dir[0] * delta[1] - dir[1] * delta[0]) / plan
      const chord = opts.radius ** 2 - perpendicular ** 2
      if (chord <= 0) return
      const center = dot(delta, dir) / (plan * plan),
        half = Math.sqrt(chord) / plan
      const start = Math.max(0, center - half),
        end = Math.min(1, center + half)
      if (start >= end) return
      test(other.id, true, start, end, other.z + 0.46, other.z + opts.eye + opts.crown)
    })
  return { distance, pitch: Math.atan2(dz, plan) / rad, empty, hit }
}

export function prepareSight(l: Level) {
  const seats = chairs(l)
  const objects = segmentIndex(solids(l), (s) => rectangle(s.ring))
  const people = segmentIndex(seats, ({ p: [x, y] }) => ({
    left: x - 0.18,
    right: x + 0.18,
    top: y - 0.18,
    bottom: y + 0.18,
  }))
  const step = round(Math.ceil(l.height / 8) * 0.1, 2)
  const n = Math.floor((l.height + 1e-7) / step) + 1
  const delta = new Int32Array(n + 1)
  let heights: Study['heights'] = []
  let key = '',
    rows: Result[] = []
  return (opts: SightOptions, selected: number): Study => {
    const signature = JSON.stringify(opts)
    if (key !== signature) {
      heights = Array.from({ length: n }, (_, i) => ({ height: round(i * step, 2), count: 0 }))
      rows = seats.map((s) => {
        delta.fill(0)
        const result = trace(s, opts, objects, people, undefined, { step, delta })
        let count = 0
        for (let i = 0; i < n; i++) {
          count += delta[i]
          if (!count) heights[i].count++
        }
        return result
      })
      key = signature
    }
    const profile: Cut[] = []
    if (seats[selected]) trace(seats[selected], opts, objects, people, profile)
    return { seats: rows, profile, heights }
  }
}

export function seatView(seat: Item, opts: SightOptions, datum: number, name: string): View {
  return {
    name: name.slice(0, 100),
    eye: [seat.p[0], seat.z + opts.eye + datum, seat.p[1]],
    target: [opts.target[0], opts.height + datum, opts.target[1]],
    fov: 54,
  }
}

function cell(value: string | number) {
  if (typeof value === 'number') return String(round(value, 5))
  const escaped = value.replaceAll('"', '""')
  return '"' + (/^\s*[=+@-]/.test(escaped) ? "'" : '') + escaped + '"'
}
export function sightCSV(l: Level, opts: SightOptions, rows: Result[]) {
  const labels = new Map(l.entities.map((e) => [e.id, e.name]))
  const seats = chairs(l)
  const lines = [
    'chair_id,seat,x_m,y_m,eye_z_m,target_x_m,target_y_m,target_z_m,distance_m,vertical_angle_deg,clear,clear_empty,first_kind,first_id,first_name,first_distance_m,occupied,eye_height_m,above_eye_m,radius_m',
  ]
  for (const [i, row] of rows.entries()) {
    const e = seats[i],
      h = row.hit
    lines.push(
      [
        e.id,
        e.name,
        ...e.p,
        e.z + opts.eye,
        ...opts.target,
        opts.height,
        row.distance,
        row.pitch,
        Number(!h),
        Number(!row.empty),
        h ? (h.person ? 'audience' : 'model') : '',
        h?.id ?? '',
        h ? (labels.get(h.id) ?? '') : '',
        h ? h.t * row.distance : '',
        Number(opts.occupied),
        opts.eye,
        opts.crown,
        opts.radius,
      ]
        .map(cell)
        .join(','),
    )
  }
  return lines.join('\r\n') + '\r\n'
}
