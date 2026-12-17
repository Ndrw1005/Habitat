import pc from 'polygon-clipping'
import {
  bounds,
  contains,
  dist,
  dot,
  geometry,
  length,
  perp,
  sub,
  totalArea,
  unit,
  type Room,
} from './geometry'
import { walls, type Level, type RoomTag, type Entity } from './schema'

const tags = (l: Level) => l.entities.filter((e): e is RoomTag => e.type === 'room')
export function unplacedRooms(l: Level) {
  const assigned = new Set(geometry(l).rooms.map((r) => r.tag?.id))
  return tags(l).filter((e) => !assigned.has(e.id))
}

export function placeRoom(l: Level, label: RoomTag, target: Room): Level {
  if (!geometry(l).rooms.includes(target) || target.tag || !l.entities.includes(label))
    throw Error('Pick an unlabeled space on this level.')
  const placed = { ...label, unplaced: undefined, p: target.p }
  return { ...l, entities: l.entities.map((e) => (e === label ? placed : e)) }
}

function structureChanged(a: Level, b: Level) {
  if (a === b) return false
  if (a.miter !== b.miter || a.fitBranches !== b.fitBranches || a.resolveOverlaps !== b.resolveOverlaps)
    return true
  const structural = (e: Entity) => e.type === 'wall' || (e.type === 'item' && e.kind === 'void')
  const prior = a.entities.filter(structural)
  const next = b.entities.filter(structural)
  return prior.length !== next.length || prior.some((e, j) => e !== next[j])
}

// Identify the actual sides of walls along each enclosure. Two adjacent rooms
// can share most wall IDs, but they face opposite sides of the partition.
const signatures = new WeakMap<Level, Map<Room, Set<string>>>()
function boundaries(l: Level) {
  const cached = signatures.get(l)
  if (cached) return cached
  const candidates = walls(l).map((w) => {
    const dir = unit(sub(w.b, w.a))
    return { w, dir, normal: perp(dir), len: length(w) }
  })
  const map = new Map<Room, Set<string>>()
  for (const room of geometry(l).rooms) {
    const sides = new Set<string>()
    // Interior holes (columns, stair cuts) do not establish room identity.
    const ring = room.poly[0]
    for (let j = 1; j < ring.length; j++) {
      const a = ring[j - 1],
        b = ring[j]
      for (const { w, dir, normal, len } of candidates) {
        const x = sub(a, w.a),
          offset = dot(x, normal)
        if (Math.abs(Math.abs(offset) - w.t / 2) > 0.00001) continue
        const y = sub(b, w.a)
        if (Math.abs(dot(y, normal) - offset) > 0.00001) continue
        const u = dot(x, dir),
          v = dot(y, dir)
        if (Math.min(len, Math.max(u, v)) - Math.max(0, Math.min(u, v)) > 0.0001)
          sides.add((offset < 0 ? '-' : '+') + w.id)
      }
    }
    map.set(room, sides)
  }
  signatures.set(l, map)
  return map
}
function overlap(a: Room, b: Room) {
  const x = bounds(a.poly[0]),
    y = bounds(b.poly[0])
  if (x.x + x.w <= y.x || x.y + x.d <= y.y || y.x + y.w <= x.x || y.y + y.d <= x.y) return 0
  return totalArea(pc.intersection(a.poly, b.poly))
}

// Reconcile only during structural edits. Loading a file, moving an explicit
// marker or editing a finish must never silently relabel another room.
export function followRooms(before: Level, next: Level): Level {
  const markers = tags(next)
  if (!markers.length || !structureChanged(before, next)) return next
  const prev = new Map(
    geometry(before)
      .rooms.filter((r) => r.tag)
      .map((r) => [r.tag!.id, r]),
  )
  const following = markers.filter((e) => {
    const was = prev.get(e.id)?.tag
    return was && !e.unplaced && e.follow !== false && dist(was.p, e.p) < 1e-6
  })
  if (!following.length) return next
  const held = markers.filter((t) => !t.unplaced && !following.includes(t))
  const available = geometry(next).rooms.filter((r) => !held.some((t) => contains(t.p, r.poly)))
  const old = boundaries(before),
    current = boundaries(next)
  const edits = new Map<string, RoomTag>()
  const claims = new Map<Room, { tag: RoomTag; score: number }>()
  for (const tag of following) {
    const from = prev.get(tag.id)!
    const sides = old.get(from)!
    const options: { room: Room; score: number }[] = []
    for (const room of available) {
      const faces = current.get(room)!
      let same = 0,
        opposite = false
      for (const side of sides) {
        if (faces.has(side)) same++
        else if (faces.has((side[0] === '+' ? '-' : '+') + side.slice(1))) opposite = true
      }
      const here = contains(tag.p, room.poly)
      const exact = same >= 3 && same === sides.size && same === faces.size
      if (opposite) continue
      if (!exact && !here && same < 2) continue
      const shared = exact || here ? 0 : overlap(from, room)
      if (!exact && !here && shared < 1e-6) continue
      // Prefer the same enclosure even after a large translation. When a
      // room splits, the part containing the original label has priority.
      const score =
        (exact ? 100 : 0) +
        (here ? 10 : 0) +
        (2 * same) / Math.max(1, sides.size + faces.size) +
        shared / from.area
      options.push({ room, score })
    }
    options.sort((a, b) => b.score - a.score)
    const best = options[0]
    // Ambiguous split, lost enclosure, or losing a merge: keep the label
    // available in the recovery panel without applying it to a random floor.
    edits.set(tag.id, { ...tag, unplaced: true })
    if (!best || (options[1] && best.score - options[1].score < 1e-6)) continue
    const existing = claims.get(best.room)
    if (!existing || best.score > existing.score) claims.set(best.room, { tag, score: best.score })
  }
  for (const [room, { tag }] of claims) {
    if (contains(tag.p, room.poly)) edits.delete(tag.id)
    else edits.set(tag.id, { ...tag, p: room.p })
  }
  if (!edits.size) return next
  return { ...next, entities: next.entities.map((e) => edits.get(e.id) ?? e) }
}
