import { tr } from '../locale'
import pc from 'polygon-clipping'
import { type Level, type P, type Item, type Wall, openings, walls } from './schema'
import {
  add,
  angle,
  bounds,
  box,
  clamp,
  dist,
  dot,
  footprint,
  length,
  lerp,
  mul,
  perp,
  precise,
  rad,
  rot,
  sub,
  totalArea,
  unit,
  type Room,
} from './geometry'
import { makeItem } from './catalog'
import { cloneSet } from './operations'

export function turn<T extends Pick<Item, 'p' | 'r'>>(
  items: T[],
  degrees: number,
  center = bounds(items.map((e) => e.p)).c,
): T[] {
  return items.map((e) => ({
    ...e,
    p: precise(add(center, rot(sub(e.p, center), degrees * rad))),
    r: (e.r + degrees) % 360,
  }))
}

export type Pattern = {
  type: 'Grid' | 'Radial'
  columns: number
  rows: number
  dx: number
  dy: number
  rotation: number
}
export function repeatItems(source: Item[], pattern: Pattern) {
  const { type, columns, rows, dx, dy, rotation } = pattern
  const copies: Item[] = []
  if (!source.length || source.length * (columns * (type === 'Grid' ? rows : 1) - 1) > 500) return copies
  const pivot = sub(bounds(source.map((e) => e.p)).c, rot([dx, 0], rotation * rad))
  for (let y = 0; y < (type === 'Grid' ? rows : 1); y++)
    for (let x = 0; x < columns; x++) {
      if (!x && !y) continue
      const fresh = cloneSet(
        source,
        type === 'Grid' ? rot([x * dx, y * dy], rotation * rad) : [0, 0],
      ) as Item[]
      copies.push(...(type === 'Grid' ? fresh : turn(fresh, (360 * x) / columns, pivot)))
    }
  return copies
}
export const dockable = new Set([
  'sofa',
  'bed',
  'desk',
  'shelf',
  'island',
  'fridge',
  'sink',
  'wc',
  'bath',
  'bench',
  'screen',
])
// Place the back against a face. Orient the front toward the side the user pointed to.
export function dock(item: Item, ws: Wall[], threshold = Infinity) {
  if (!dockable.has(item.kind)) return
  let best: Item | undefined,
    gap = threshold
  for (const w of ws) {
    if (length(w) < item.w) continue
    const dir = unit(sub(w.b, w.a)),
      normal = perp(dir),
      v = sub(item.p, w.a)
    const s = dot(v, normal) >= 0 ? 1 : -1
    const along = clamp(dot(v, dir), item.w / 2, length(w) - item.w / 2)
    const p = add(add(w.a, mul(dir, along)), mul(normal, (s * (w.t + item.d)) / 2))
    const delta = dist(item.p, p)
    if (delta < gap) {
      gap = delta
      best = { ...item, p: precise(p), r: angle(w.a, w.b) / rad + (s === 1 ? 0 : 180) }
    }
  }
  return best
}

export const settings = ['Living', 'Bedroom', 'Dining', 'Kitchen', 'Study', 'Bathroom'] as const
export type Setting = (typeof settings)[number]
function ensemble(setting: Setting) {
  const item = makeItem
  switch (setting) {
    case 'Living':
      return [
        item('sofa', [0, 0.47]),
        item('rug', [0, 1.46], { w: 2.8, d: 1.9 }),
        item('table', [0, 1.62], { name: tr('Coffee table'), w: 1.27, d: 0.64, h: 0.39, mat: 'walnut' }),
        item('lamp', [-1.49, 0.36]),
        item('chair', [1.15, 2.14], { r: 145, mat: 'olive' }),
      ]
    case 'Bedroom':
      return [
        item('bed', [0, 1.05]),
        ...[-1.19, 1.19].map((x) =>
          item('island', [x, 0.25], {
            name: tr('Nightstand'),
            w: 0.47,
            d: 0.48,
            h: 0.51,
            count: 1,
            mat: 'oak',
          }),
        ),
        item('lamp', [1.19, 0.25], { z: 0.51, w: 0.26, d: 0.26, h: 0.39 }),
      ]
    case 'Dining':
      return [
        item('table', [0, 1.18], { w: 1.7 }),
        ...[-0.53, 0.53].flatMap((x) => [
          item('chair', [x, 0.37]),
          item('chair', [x, 1.99], { r: 180 }),
        ]),
      ]
    case 'Kitchen':
      return [
        item('fridge', [-1.16, 0.36], { w: 0.78 }),
        item('island', [0.01, 0.33], { w: 1.48, d: 0.66, count: 3, mat: 'oak' }),
        item('range', [0.01, 0.33]),
        item('sink', [1.19, 0.33], { d: 0.66, h: 0.91, w: 0.8 }),
      ]
    case 'Study':
      return [
        item('desk', [0, 0.34]),
        item('chair', [0, 1.09], { r: 180 }),
        item('plant', [-1.17, 0.36]),
        item('lamp', [0.47, 0.32], { w: 0.25, d: 0.25, h: 0.44, z: 0.75 }),
      ]
    case 'Bathroom':
      return [item('wc', [-0.57, 0.345]), item('sink', [0.42, 0.24])]
  }
}

// Search actual inside edges, then test the complete proposed floor envelope against the
// room (including all holes), nearby objects and a reserved rectangle on both sides of doors.
export function arrangements(l: Level, room: Room, setting: Setting): Item[][] {
  const items = ensemble(setting)
  const ring = room.poly[0]
  const blockers = l.entities.flatMap((e) =>
    e.type === 'item' && e.z < 2 && e.z + e.h > 0.04 && !['deck', 'rug', 'path'].includes(e.kind)
      ? [[footprint(e, l)]]
      : [],
  )
  for (const w of walls(l))
    for (const o of openings(l, w.id)) {
      if (o.type === 'door' || (o.z < 0.8 && setting === 'Kitchen')) {
        blockers.push([
          box(
            lerp(w.a, w.b, o.u),
            o.w + 0.3,
            w.t + (o.type === 'door' ? 2 * Math.max(0.85, o.w) : 0.35),
            angle(w.a, w.b) / rad,
          ),
        ])
      }
    }
  const b = bounds(items.flatMap((e) => footprint(e, l)))
  const clearance = setting === 'Dining' ? 0.5 : 0.68
  const result: Item[][] = []
  const edges = ring
    .slice(1)
    .map((v, i) => ({ a: ring[i], b: v, len: dist(ring[i], v) }))
    .filter((e) => e.len >= b.w + 0.1)
    .sort((a, b) => b.len - a.len)
  for (const { a, b: end, len } of edges) {
    for (const f of [0.5, 0.25, 0.75]) {
      const t = clamp(f, (b.w / 2 + 0.05) / len, 1 - (b.w / 2 + 0.05) / len)
      for (const dir of [1, -1]) {
        const theta = angle(a, end) + (dir === 1 ? 0 : Math.PI)
        const pos = lerp(a, end, t),
          offset = setting === 'Dining' ? 0.54 : 0.04
        const point = (p: P) => precise(add(pos, rot([p[0] - b.c[0], p[1] - b.y + offset], theta)))
        const zone = [
          box(point([b.c[0], b.c[1] + clearance / 2]), b.w + 0.06, b.d + clearance, theta / rad),
        ]
        if (totalArea(pc.difference(zone, room.poly)) > 1e-6) continue
        if (blockers.some((q) => pc.intersection(zone, q).length)) continue
        const set = items.map((e) => ({ ...e, p: point(e.p), r: (e.r + theta / rad) % 360 }))
        if (!result.some((x) => dist(x[0].p, set[0].p) < 0.16)) result.push(set)
        if (result.length === 12) return result
      }
    }
  }
  return result
}
