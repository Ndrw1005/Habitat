import { stairLayout } from './stairs'
import { inside } from './geometry'
import { elevation, openings, walls, type Item, type P, type Project } from './schema'
import { rad, rot, dist, sub, length, lerp, project, clamp, contains, geometry } from './geometry'

export type Walker = { p: P; i: number; z: number }
export function wallBlocks(p: Project, i: number, from: P, to: P, eye: number) {
  const l = p.levels[i]
  return walls(l).some((w) => {
    const t = project(to, w),
      d = dist(to, lerp(w.a, w.b, t))
    if (d > w.t / 2 + 0.16 || d >= dist(from, lerp(w.a, w.b, project(from, w))) - 1e-8) return false
    return !openings(l, w.id).some(
      (o) =>
        o.type === 'door' && o.z < 0.2 && o.h > eye && Math.abs(t - o.u) * length(w) < o.w / 2 - 0.12,
    )
  })
}
export function stairFraction(stair: Item, pt: P) {
  const [x, y] = rot(sub(pt, stair.p), -stair.r * rad)
  if (Math.abs(x) > stair.w / 2 || Math.abs(y) > stair.d / 2 + 0.025) return
  if (stair.flight && stair.flight !== 'Straight') {
    const step = stairLayout(stair).treads.find((t) => inside([x, y], t.ring))
    return step ? step.z / stair.h : undefined
  }
  return clamp(0.5 - y / stair.d, 0, 1)
}
export function walkStep(p: Project, walker: Walker, move: P, eye: number): Walker {
  const { i, p: from, z } = walker
  const goal: P = [from[0] + move[0], from[1] + move[1]]
  const to = wallBlocks(p, i, from, goal, eye)
    ? (
        [
          [goal[0], from[1]],
          [from[0], goal[1]],
        ] as P[]
      ).find((q) => !wallBlocks(p, i, from, q, eye)) || from
    : goal
  // Use a continuous ramp along the stair run to avoid a jump at every nosing.
  for (const idx of [i, i - 1]) {
    const current = p.levels[idx],
      above = p.levels[idx + 1]
    if (!current || !above) continue
    for (const e of current.entities) {
      if (e.type !== 'item' || e.kind !== 'stair' || Math.abs(e.h + e.z - current.height) > 0.09)
        continue
      const f = stairFraction(e, to)
      if (f === undefined) continue
      const floor = elevation(p, idx) + e.z + f * e.h
      if (Math.abs(floor - z) > 0.34) return walker
      if (
        geometry(above).slab.some((shape) => contains(to, shape)) &&
        floor + eye > elevation(p, idx + 1) - above.slab
      )
        return walker
      return { p: to, z: floor, i: f > 0.5 ? idx + 1 : idx }
    }
  }
  const base = elevation(p, i)
  if (Math.abs(base - z) > 0.34) return walker
  const hole = p.levels[i].entities.some(
    (e) => e.type === 'item' && e.kind === 'void' && stairFraction(e, to) !== undefined,
  )
  if (hole) return walker
  return { p: to, i, z: base }
}

// Sample a clearance path by distance so playback speed is independent of grid size.
export function guidedWalk(input: (Walker | P)[]) {
  const path = input.map((node): Walker => (Array.isArray(node) ? { p: node, i: 0, z: 0 } : node))
  const distance = [0]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    distance.push(distance[i - 1] + Math.hypot(dist(a.p, b.p), a.z - b.z))
  }
  const total = distance.at(-1)!
  function at(offset: number): Walker {
    if (offset >= total) return path.at(-1)!
    if (offset <= 0) return path[0]
    let low = 0,
      high = distance.length - 1
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2)
      if (distance[mid] < offset) low = mid
      else high = mid
    }
    const a = path[low],
      b = path[high]
    const f = (offset - distance[low]) / (distance[high] - distance[low])
    return { p: lerp(a.p, b.p, f), z: a.z + (b.z - a.z) * f, i: f < 0.5 ? a.i : b.i }
  }
  return {
    total,
    pose: (offset: number) => {
      const [x, y] = sub(at(offset + 0.72).p, at(offset - 0.15).p)
      return { ...at(offset), yaw: Math.atan2(-x, -y) }
    },
  }
}

// A guided route is sampled by distance and can safely span a slow frame. Manual
// motion still needs a bounded step for collision tests and user control.
export function walkSeconds(intervalMs: number, guided: boolean) {
  const elapsed = Math.max(0, intervalMs) / 1000
  // A renderer stall during shader compilation must not consume a whole tour.
  return Math.min(guided ? 0.5 : 0.06, elapsed)
}
