import { solar, interior } from './analysis'
import { walls, openings, wallHeight, type P, type Project, type Level } from './schema'
import { bounds, contains, dist, intersect, lerp } from './geometry'
export function solarPath(p: Project, day = p.sun.day) {
  return Array.from({ length: 97 }, (_, i) => {
    const t = i / 4,
      { vector, altitude } = solar(p, t, day)
    return { t, altitude, x: vector[0], y: vector[2] }
  }).filter((q) => q.altitude >= 0)
}
export function floorExposure(p: Project, l: Level, day = p.sun.day) {
  const rooms = interior(l),
    ws = walls(l).map((w) => ({
      w,
      h: wallHeight(l, w),
      holes: openings(l, w.id)
        .filter((o) => o.type === 'window' || o.style === 'glass' || o.style === 'sliding')
        .map((o) => ({ ...o, c: lerp(w.a, w.b, o.u) })),
    }))
  const samples = Array.from({ length: 24 }, (_, t) => solar(p, t + 0.5, day).vector).filter(
    (v) => v[1] > 0,
  )
  const b = bounds(rooms.flatMap((r) => r.poly[0]))
  const step = Math.max(0.25, Math.max(b.w, b.d) / 90, Math.sqrt((b.d * b.w) / 3600))
  const cells: { x: number; y: number; hours: number }[] = []
  const test = (pt: P, [dx, up, dy]: number[]) => {
    const far: P = [pt[0] + dx * 30000, pt[1] + dy * 30000]
    let first = Infinity,
      blocked = Infinity
    for (const { w, h, holes } of ws) {
      const cross = intersect(pt, far, w.a, w.b)
      if (!cross) continue
      const z = (dist(pt, cross) * up) / Math.hypot(dx, dy)
      first = Math.min(first, z)
      if (
        z > h ||
        holes.some(
          (o) => o.z + o.frame <= z && o.z + o.h - o.frame >= z && dist(cross, o.c) < o.w / 2 - o.frame,
        )
      )
        continue
      blocked = Math.min(blocked, z)
    }
    return first < l.height && blocked === Infinity
  }
  for (let x = b.x + step / 2; x < b.x + b.w; x += step)
    for (let y = b.y + step / 2; y < b.y + b.d; y += step) {
      if (!rooms.some((r) => contains([x, y], r.poly))) continue
      cells.push({ x, y, hours: samples.filter((v) => test([x, y], v)).length })
    }
  return {
    cells,
    step,
    lit: cells.length ? cells.filter((c) => c.hours > 0).length / cells.length : 0,
    daylight: samples.length,
  }
}
