import { spatialIndex, rectangle, nearWalls } from './spatial'
import { unplacedRooms } from './roomLinks'
import { tr } from '../locale'
import { joints } from './junctions'
import { ceiling } from './ceilings'
import { volumeOf } from './envelope'
import { headroom, lowSteps } from './headroom'
import { stairLayout } from './stairs'
import { boundary } from './site'
import { area } from './geometry'
import { walls, wallHeight, openings, type Project, type Level, type P, type Item } from './schema'
import {
  wallSolids,
  length,
  geometry,
  totalArea,
  union,
  rad,
  dot,
  sub,
  unit,
  perp,
  footprint,
  intersect,
  dist,
  project,
  lerp,
} from './geometry'
import pc from 'polygon-clipping'
// Approximate solar declination; hour angle measured from apparent solar noon.
export function solar(p: Project, time = p.sun.time, day = p.sun.day) {
  const phi = p.site.latitude * rad,
    delta = 23.45 * rad * Math.sin((2 * Math.PI * (284 + day)) / 365),
    a = (time - 12) * 15 * rad
  const up = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(a)
  const east = -Math.cos(delta) * Math.sin(a),
    north = Math.cos(phi) * Math.sin(delta) - Math.sin(phi) * Math.cos(delta) * Math.cos(a)
  const azimuth = (Math.atan2(east, north) / rad + 360) % 360,
    altitude = Math.asin(Math.max(-1, Math.min(up, 1))) / rad
  const theta = (azimuth + p.site.north) * rad
  const vector = [
    Math.sin(theta) * Math.cos(altitude * rad),
    up,
    -Math.cos(theta) * Math.cos(altitude * rad),
  ] as [number, number, number]
  return { altitude, azimuth, vector }
}
export function interior(l: Level) {
  return geometry(l).rooms.filter((r) => !r.tag || r.tag.usage === 'Interior')
}
export function metrics(p: Project) {
  let net = 0,
    volume = 0,
    gross = 0,
    glazing = 0,
    wall = 0
  const quantities = new Map<string, number>()
  function count(mat: string, n: number) {
    quantities.set(mat, (quantities.get(mat) || 0) + n)
  }
  for (const l of p.levels) {
    const geo = geometry(l)
    gross += totalArea(geo.slab)
    for (const room of interior(l)) {
      net += room.area
      volume += volumeOf(p, l, room)
      count(room.mat, room.area)
      const panel = ceiling(p, l, room)
      if (panel) count(panel.mat, panel.area)
    }
    for (const w of walls(l)) {
      const a = length(w) * wallHeight(l, w)
      wall += a
      let holes = 0
      for (const o of openings(l, w.id)) {
        holes += o.h * o.w
        if (o.type === 'window') glazing += o.h * o.w
      }
      if (l.resolveOverlaps) {
        const [front, back] = wallSolids(l).faces.get(w.id)!
        count(w.mat, front)
        count(w.back || w.mat, back)
        continue
      }
      const cut = l.miter ? joints(l).get(w.id) : undefined
      const skew = (cut?.start?.skew ?? 0) - (cut?.end?.skew ?? 0)
      const trim = (cut?.start?.inset ?? 0) + (cut?.end?.inset ?? 0)
      const face = (i: number) =>
        Math.max(
          0,
          a + ((i ? -skew : skew) - trim - (cut?.covered?.[i] ?? 0)) * wallHeight(l, w) - holes,
        )
      count(w.mat, face(0))
      count(w.back || w.mat, face(1))
    }
  }
  const footprint = totalArea(union(p.levels.flatMap((l) => geometry(l).slab)))
  const site = area(boundary(p.site))
  return {
    net,
    volume,
    gross,
    footprint,
    site,
    coverage: footprint / site,
    far: gross / site,
    wall,
    glazing,
    wwr: wall ? glazing / wall : 0,
    quantities,
  }
}
export function issues(p: Project) {
  const list: { id: string; index: number; text: string }[] = []
  p.levels.forEach((l, index) => {
    function warn(id: string, text: string) {
      list.push({ id, index, text })
    }
    for (const tag of unplacedRooms(l)) warn(tag.id, tr('Place room label · {name}', { name: tag.name }))
    const ws = walls(l)
    if (l.resolveOverlaps)
      for (const id of wallSolids(l).buried) warn(id, 'Wall fully covered by another wall')
    for (const w of ws) {
      if (
        [w.a, w.b].some(
          (pt) =>
            !nearWalls(l, pt, 0.005).some(
              (o) => o !== w && dist(pt, lerp(o.a, o.b, project(pt, o))) < 0.005,
            ),
        )
      )
        warn(w.id, 'Free wall end')
      for (const o of openings(l, w.id)) {
        if (
          nearWalls(l, lerp(w.a, w.b, o.u), o.w / 2 + 2.5).some((b) => {
            const hit = b !== w && wallHeight(l, b) > o.z + 1e-6 && intersect(w.a, w.b, b.a, b.b)
            return hit && dist(hit, lerp(w.a, w.b, o.u)) < o.w / 2 + b.t / 2 - 0.001
          })
        )
          warn(o.id, 'Opening meets another wall')
      }
    }
    const items = l.entities.filter((e): e is Item => e.type === 'item')
    for (const e of items)
      if (e.kind === 'stair') {
        if (e.h / e.count > 0.21 || stairLayout(e).run < 0.22) warn(e.id, 'Steep or shallow steps')
        if (Math.abs(e.h + e.z - l.height) > 0.02) warn(e.id, 'Stair does not meet next level')
        if (lowSteps(headroom(p, index, e), 2).length) warn(e.id, 'Review stair headroom below 2 m')
      }
    const furniture = items.filter((e) =>
      ['sofa', 'bed', 'chair', 'desk', 'table', 'island', 'fridge', 'shelf', 'bath', 'wc'].includes(
        e.kind,
      ),
    )
    const entries = furniture.map((item) => {
      const ring = footprint(item, l)
      return { item, ring, rect: rectangle(ring) }
    })
    const nearby = spatialIndex(entries, (v) => v.rect)
    for (const [i, a] of entries.entries()) {
      const e = a.item
      for (const { item: q, ring } of nearby(a.rect, i)) {
        if (
          Math.min(e.z + e.h, q.z + q.h) > Math.max(e.z, q.z) &&
          totalArea(pc.intersection([a.ring], [ring])) > 0.025
        )
          warn(e.id, tr('{first} overlaps {second}', { first: e.name, second: q.name }))
      }
    }
  })
  return list
}
export function sunHours(p: Project, l: Level, day: number) {
  const hours = new Map<string, number>()
  for (const w of walls(l)) {
    const n = perp(unit(sub(w.b, w.a)))
    for (const o of openings(l, w.id).filter((o) => o.type === 'window')) {
      let nHours = 0
      const from = lerp(w.a, w.b, o.u)
      for (let t = 0.25; t < 24; t += 0.5) {
        const {
          vector: [x, h, z],
        } = solar(p, t, day)
        const v: P = [x, z]
        if (h <= 0 || Math.abs(dot(v, n)) < 0.01) continue
        const end: P = [from[0] + x * 10000, from[1] + z * 10000]
        if (
          !walls(l).some((other) => {
            if (other === w) return false
            const hit = intersect(from, end, other.a, other.b)
            return (
              !!hit && wallHeight(l, other) > o.z + o.h / 2 + (dist(hit, from) * h) / Math.hypot(x, z)
            )
          })
        )
          nHours += 0.5
      }
      hours.set(o.id, nHours)
    }
  }
  return hours
}
