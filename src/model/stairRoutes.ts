import pc from 'polygon-clipping'
import { type Project, type Item, type P, elevation, walls, openings } from './schema'
import { add, mul, rot, rad, box, wallPrisms, geometry, totalArea, bounds, dist } from './geometry'
import { stairLayout } from './stairs'
import { headroom, lowSteps } from './headroom'
import { type ClearanceField, routeFootprint } from './circulation'
import { type DoorMode } from './motion'
import { openingSolids } from './openings'
import type { Walker } from './walk'

export type RouteOptions = { width: number; furniture: boolean; doors: DoorMode; headroom: number }
type Check = { ring: P[]; z: number }
function clearFlight(p: Project, i: number, stair: Item, checks: Check[], opts: RouteOptions) {
  const window = bounds(checks.flatMap((q) => q.ring))
  function blocked(ring: P[], z: number, h: number) {
    const b = bounds(ring)
    if (
      b.x >= window.x + window.w ||
      b.x + b.w <= window.x ||
      b.y >= window.y + window.d ||
      b.y + b.d <= window.y
    )
      return false
    return checks.some(
      (t) =>
        z < t.z + opts.headroom - 1e-6 &&
        z + h > t.z + 0.01 &&
        totalArea(pc.intersection([ring], [t.ring])) > 1e-5,
    )
  }
  for (const floor of [i, i + 1]) {
    const l = p.levels[floor],
      base = elevation(p, floor) - elevation(p, i)
    for (const w of walls(l)) {
      for (const part of wallPrisms(l, w))
        if (blocked(part.ring, base + part.z - part.h / 2, part.h)) return false
      for (const o of openings(l, w.id)) {
        const shown = opts.doors === 'Fully open' ? { ...o, open: 1 } : o
        for (const part of openingSolids(shown, w)) {
          if (
            part.role === 'handle' ||
            (o.type === 'door' &&
              opts.doors === 'Clear frames' &&
              part.role !== 'frame' &&
              part.role !== 'shade')
          )
            continue
          if (blocked(part.ring, base + part.base, part.h)) return false
        }
      }
    }
    for (const e of l.entities) {
      if (
        e.type !== 'item' ||
        e.id === stair.id ||
        ['rug', 'path', 'deck', 'pergola', 'void', 'stair'].includes(e.kind)
      )
        continue
      if (!opts.furniture && !['mass', 'block', 'beam', 'column', 'rail', 'screen'].includes(e.kind))
        continue
      if (blocked(routeFootprint(e, l), base + e.z, e.h)) return false
    }
  }
  return true
}
export function walkDistance(nodes: Walker[]) {
  let sum = 0
  for (let k = 1; k < nodes.length; k++)
    sum += Math.hypot(dist(nodes[k - 1].p, nodes[k].p), nodes[k].z - nodes[k - 1].z)
  return sum
}
export function stairConnection(
  p: Project,
  i: number,
  e: Item,
  floors: ClearanceField[],
  opts: RouteOptions,
) {
  const { treads, width } = stairLayout(e)
  const height = p.levels[i].height
  const world = (point: P) => add(e.p, rot(point, e.r * rad))
  const base = elevation(p, i)
  const landing = Math.max(1, Math.floor((treads.length - 1) / 2))
  const turning = !!e.flight && ['U-shaped', 'L-shaped'].includes(e.flight) && treads.length >= 3
  const rising: P = [0, 1]
  const leaving: P = !turning ? [0, -1] : e.flight === 'U-shaped' ? [0, 1] : [1, 0]
  const lower: P = [treads[0].center[0], e.d / 2]
  const upper: P = leaving[0]
    ? [e.w / 2, treads.at(-1)!.center[1]]
    : [treads.at(-1)!.center[0], (leaving[1] * e.d) / 2]
  const nodes: Walker[] = []
  const checks: Check[] = []
  const ends = [lower, upper].map((edge, side) => {
    const floor = floors[i + side],
      out = side ? leaving : rising
    const length = opts.width / 2 + 0.08 + floor.step * 1.6
    const at = (along: number) => world(add(edge, mul(out, along)))
    const center = at(length),
      idx = floor.index(center)
    const size = length + opts.width / 2
    const landing = (a: number) =>
      box(at((size + a) / 2), out[0] ? size - a : opts.width, out[0] ? opts.width : size - a, e.r)
    checks.push({ ring: landing(0), z: side * height })
    const slab = geometry(p.levels[i + side]).slab
    // A small trim gap at the end of the shaft is tolerated. A landing
    // must have supporting slab under the rest of the approach strip.
    const supported = slab.length > 0 && totalArea(pc.difference([landing(0.08)], slab)) < 1e-5
    return {
      i: i + side,
      cell: idx,
      point: idx >= 0 ? floor.pos(idx) : center,
      valid: idx >= 0 && floor.enough(idx) && supported,
    }
  })
  const [bottom, top] = ends
  nodes.push({ i, p: bottom.point, z: base }, { i, p: world(lower), z: base })
  for (const [j, t] of treads.entries()) {
    const center = t.center
    checks.push({ ring: t.ring.map(world), z: t.z + e.z })
    const addPoint = (pt: P, z: number) =>
      nodes.push({ i: z > height * 0.5 ? i + 1 : i, p: world(pt), z: base + z })
    if (turning && j === landing) {
      addPoint([lower[0], center[1]], t.z)
      if (e.flight === 'U-shaped') addPoint([upper[0], center[1]], t.z)
    } else addPoint(center, t.z - e.h / treads.length / 2)
  }
  nodes.push(
    { i: i + 1, p: world(upper), z: base + height },
    { i: i + 1, p: top.point, z: base + height },
  )
  const issue = () => {
    if (e.flight === 'Spiral') return 'Spiral turn needs manual review'
    if (Math.abs(e.z) > 0.02 || Math.abs(e.h + e.z - height) > 0.02) return 'Flight misses floor height'
    if (width + 1e-6 < opts.width) return 'Flight too narrow'
    const low = lowSteps(headroom(p, i, e), opts.headroom)
    if (low.length) return 'Tread headroom too low'
    if (!bottom.valid) return 'Lower approach blocked or unsupported'
    if (!top.valid) return 'Upper approach blocked or unsupported'
    if (!clearFlight(p, i, e, checks, opts)) return 'Flight or landing obstructed'
  }
  return {
    id: e.id,
    level: i,
    name: e.name,
    center: e.p,
    bottom,
    top,
    nodes,
    width,
    distance: walkDistance(nodes),
    issue: issue(),
  }
}
export type StairConnection = ReturnType<typeof stairConnection>
