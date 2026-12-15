import { openings, walls, wallHeight, type Level, type P, type Wall, type Opening } from './schema'

// Signed distances along a wall to the two ends of each cut. A negative
// face offset and a positive face offset meet at the original endpoint.
export type Joint = { start?: number; end?: number }
type End = { w: Wall; key: 'start' | 'end'; dir: P; available: number }
const results = new WeakMap<Level, Map<string, Joint>>()

export function joints(level: Level) {
  let map = results.get(level)
  if (map) return map
  map = new Map()
  const nodes = new Map<string, End[]>()
  const hosted = new Map<string, Opening[]>()
  for (const hole of openings(level)) {
    const list = hosted.get(hole.host) ?? []
    list.push(hole)
    hosted.set(hole.host, list)
  }
  for (const w of walls(level)) {
    const x = w.b[0] - w.a[0],
      y = w.b[1] - w.a[1],
      length = Math.hypot(x, y)
    if (length < 1e-6) continue
    const holes = hosted.get(w.id) ?? []
    for (const key of ['start', 'end'] as const) {
      const sign = key === 'start' ? 1 : -1
      const p = key === 'start' ? w.a : w.b
      const id = p.map((n) => Math.round(n * 1e6)).join(',')
      let available = length * 0.48
      for (const hole of holes)
        available = Math.min(available, (sign === 1 ? hole.u : 1 - hole.u) * length - hole.w / 2 - 0.005)
      const list = nodes.get(id) ?? []
      list.push({ w, key, dir: [(sign * x) / length, (sign * y) / length], available })
      nodes.set(id, list)
    }
  }
  for (const ends of nodes.values()) {
    if (ends.length !== 2) continue
    const [a, b] = ends
    if (Math.abs(wallHeight(level, a.w) - wallHeight(level, b.w)) > 1e-6) continue
    const [x, y] = a.dir,
      [u, v] = b.dir
    const cross = x * v - y * u,
      cos = x * u + y * v
    if (Math.abs(cross) < 1e-6 && cos > 0) continue
    // Intersect opposing offset face lines in local coordinates. Both walls
    // accept the same seam or neither does. Never clip an opening or invert a face.
    const ka = Math.abs(cross) < 1e-6 ? 0 : (b.w.t + a.w.t * cos) / (2 * cross)
    const kb = Math.abs(cross) < 1e-6 ? 0 : -(a.w.t + b.w.t * cos) / (2 * cross)
    const limit = Math.max(a.w.t, b.w.t) * 2.5
    if (Math.abs(ka) > Math.min(limit, a.available) || Math.abs(kb) > Math.min(limit, b.available))
      continue
    map.set(a.w.id, { ...map.get(a.w.id), [a.key]: ka })
    map.set(b.w.id, { ...map.get(b.w.id), [b.key]: kb })
  }
  results.set(level, map)
  return map
}

export function jointCount(level: Level) {
  let n = 0
  for (const cut of joints(level).values()) {
    if (cut.start !== undefined) n++
    if (cut.end !== undefined) n++
  }
  return n / 2
}
