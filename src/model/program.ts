import { add, contains, geometry, inside, lerp, mul, perp, sub, unit, type Room } from './geometry'
import {
  type Level,
  type Project,
  type P,
  type RoomFunction,
  type Opening,
  walls,
  openings,
} from './schema'

export const paletteByUse: Record<RoomFunction, string> = {
  Unassigned: '#dbded8',
  Living: '#efb48e',
  Sleeping: '#adc8d7',
  Work: '#d0bedb',
  Service: '#e5d494',
  Circulation: '#bdcc9b',
  Shared: '#8cbdb1',
  Storage: '#bcb3a3',
}
export const roomUse = (r: Room) => r.tag?.function ?? 'Unassigned'
export const interiorSpace = (r: Room) => !r.tag || r.tag.usage === 'Interior'
export function areaSummary(rooms: Room[]) {
  const groups = new Map<RoomFunction, number>()
  let area = 0,
    target = 0,
    allocated = 0,
    shortfall = 0,
    withTargets = 0
  for (const r of rooms) {
    if (!interiorSpace(r)) continue
    const kind = roomUse(r)
    groups.set(kind, (groups.get(kind) ?? 0) + r.area)
    area += r.area
    if (r.tag?.target) {
      target += r.tag.target
      allocated += r.area
      shortfall += Math.max(0, r.tag.target - r.area)
      withTargets++
    }
  }
  return { area, target, allocated, shortfall, withTargets, groups }
}
export const toSquareMetres = (value: number, units: Project['units']) =>
  value * (units === 'ft' ? 0.3048 ** 2 : 1)
export type Link = { door: Opening; point: P; from: Room; to?: Room }
const cache = new WeakMap<
  Level,
  { links: Link[]; depth: Map<Room, number>; neighbors: Map<Room, Link[]> }
>()

// Same-story topology only. Sample both jambs and the center just beyond
// the host faces. Slab cuts and voids are never treated as open air.
export function connections(l: Level) {
  const found = cache.get(l)
  if (found) return found
  const { rooms, solid } = geometry(l)
  const neighbors = new Map<Room, Link[]>(rooms.filter(interiorSpace).map((r) => [r, []]))
  const links: Link[] = [],
    depth = new Map<Room, number>()
  const hosts = new Map(walls(l).map((w) => [w.id, w]))
  const side = (p: P) => {
    const room = rooms.find((r) => contains(p, r.poly))
    if (room) return room.tag?.usage === 'Outside' ? 'outside' : interiorSpace(room) ? room : null
    return solid.some((group) => inside(p, group[0])) ? null : 'outside'
  }
  for (const door of openings(l)) {
    if (door.type !== 'door') continue
    const w = hosts.get(door.host)
    if (!w) continue
    const point = lerp(w.a, w.b, door.u),
      dir = unit(sub(w.b, w.a))
    function sample(sign: number) {
      const q = add(point, mul(perp(dir), sign * (w!.t / 2 + 0.01)))
      const center = side(q)
      return [-0.4, 0.4].every((t) => side(add(q, mul(dir, t * door.w))) === center) ? center : null
    }
    const a = sample(-1),
      b = sample(1)
    if (!a || !b || a === b) continue
    const from = a === 'outside' ? b : a,
      to = b === 'outside' || a === 'outside' ? undefined : b
    if (from === 'outside') continue
    const link = { door, point, from, to }
    links.push(link)
    neighbors.get(from)!.push(link)
    if (to) neighbors.get(to)!.push(link)
    else depth.set(from, 1)
  }
  const queue = [...depth.keys()]
  for (const room of queue) {
    for (const link of neighbors.get(room)!) {
      const other = link.from === room ? link.to : link.from
      if (other && !depth.has(other)) {
        depth.set(other, depth.get(room)! + 1)
        queue.push(other)
      }
    }
  }
  const result = { links, neighbors, depth }
  cache.set(l, result)
  return result
}
