import { openings, walls, wallHeight, type Level, type P, type Wall, type Opening } from './schema'

// Each trim is expressed in the frame facing inward along the wall from
// that end. Its two faces stop at inset ± skew. A hub adds a central vertex
// between them so all the pieces of a multiway node meet at one point.
export type Trim = { skew: number; inset: number; hub?: boolean }
export type Joint = { start?: Trim; end?: Trim; covered?: [number, number] }
type End = { w: Wall; key: 'start' | 'end'; dir: P; available: number }
const results = new WeakMap<Level, { cuts: Map<string, Joint>; count: number; branches: number }>()
const cross = ([x, y]: P, [u, v]: P) => x * v - y * u
const dot = ([x, y]: P, [u, v]: P) => x * u + y * v

function solve(level: Level) {
  const prior = results.get(level)
  if (prior) return prior
  const cuts = new Map<string, Joint>()
  let count = 0,
    branches = 0
  const nodes = new Map<string, End[]>()
  const hosted = new Map<string, Opening[]>()
  for (const hole of openings(level)) {
    const list = hosted.get(hole.host) ?? []
    list.push(hole)
    hosted.set(hole.host, list)
  }
  const axes = walls(level).flatMap((w) => {
    const x = w.b[0] - w.a[0],
      y = w.b[1] - w.a[1],
      len = Math.hypot(x, y)
    if (len < 1e-6) return []
    const dir: P = [x / len, y / len]
    const holes = hosted.get(w.id) ?? []
    for (const key of ['start', 'end'] as const) {
      const sign = key === 'start' ? 1 : -1
      const p = key === 'start' ? w.a : w.b
      const id = p.map((n) => Math.round(n * 1e6)).join(',')
      let available = len * 0.48
      for (const hole of holes)
        available = Math.min(available, (sign === 1 ? hole.u : 1 - hole.u) * len - hole.w / 2 - 0.005)
      const list = nodes.get(id) ?? []
      list.push({ w, key, dir: [sign * dir[0], sign * dir[1]], available })
      nodes.set(id, list)
    }
    return [{ w, dir, len, holes }]
  })
  function apply(end: End, trim: Trim) {
    cuts.set(end.w.id, { ...cuts.get(end.w.id), [end.key]: trim })
  }
  // For a run that ends on an unsplit host, intersect both side lines
  // with the same host face. Leave the host and its opening IDs intact.
  function butt(end: End) {
    const { w, dir } = end
    const p = end.key === 'start' ? w.a : w.b
    const matches = axes.flatMap((host) => {
      if (host.w === w) return []
      const vector: P = [p[0] - host.w.a[0], p[1] - host.w.a[1]]
      const u = dot(host.dir, vector)
      if (u < 1e-6 || u > host.len - 1e-6 || Math.abs(cross(host.dir, vector)) > 1e-6) return []
      return [{ ...host, u }]
    })
    if (matches.length !== 1) return
    const host = matches[0]
    if (Math.abs(wallHeight(level, w) - wallHeight(level, host.w)) > 1e-6) return
    const sine = cross(host.dir, dir),
      cosine = dot(host.dir, dir)
    if (Math.abs(sine) < 1e-6) return
    const inset = host.w.t / (2 * Math.abs(sine))
    const skew = (-cosine * w.t) / (2 * sine)
    if (inset + Math.abs(skew) > Math.min(end.available, Math.max(w.t, host.w.t) * 2.5)) return
    const center = host.u + inset * cosine,
      half = w.t / (2 * Math.abs(sine))
    if (center - half < 0.005 || center + half > host.len - 0.005) return
    if (host.holes.some((o) => Math.abs(o.u * host.len - center) < half + o.w / 2 + 0.005)) return
    apply(end, { inset, skew })
    const existing = cuts.get(host.w.id)
    const covered: [number, number] = existing?.covered ?? [0, 0]
    covered[sine > 0 ? 1 : 0] += 2 * half
    cuts.set(host.w.id, { ...existing, covered })
    count++
    branches++
  }
  for (const ends of nodes.values()) {
    if (ends.length === 1) {
      if (level.fitBranches) butt(ends[0])
      continue
    }
    const [a, b] = ends
    if (ends.some((e) => Math.abs(wallHeight(level, e.w) - wallHeight(level, a.w)) > 1e-6)) continue
    if (ends.length === 2) {
      const sine = cross(a.dir, b.dir),
        cos = dot(a.dir, b.dir)
      if (Math.abs(sine) < 1e-6 && cos > 0) continue
      const ka = Math.abs(sine) < 1e-6 ? 0 : (b.w.t + a.w.t * cos) / (2 * sine)
      const kb = Math.abs(sine) < 1e-6 ? 0 : -(a.w.t + b.w.t * cos) / (2 * sine)
      const limit = Math.max(a.w.t, b.w.t) * 2.5
      if (Math.abs(ka) > Math.min(limit, a.available) || Math.abs(kb) > Math.min(limit, b.available))
        continue
      apply(a, { skew: ka, inset: 0 })
      apply(b, { skew: kb, inset: 0 })
      count++
      continue
    }
    if (!level.fitBranches) continue
    // Circularly ordered pairs intersect the + face of one end with the
    // - face of the next. Refuse an entire node if one wedge is unsafe.
    const heading = (e: End) => Math.atan2(e.dir[1], e.dir[0])
    ends.sort((u, v) => heading(u) - heading(v))
    const plus: number[] = [],
      minus: number[] = []
    const ok = ends.every((e, i) => {
      const j = (i + 1) % ends.length,
        f = ends[j],
        sine = cross(e.dir, f.dir),
        cos = dot(e.dir, f.dir)
      if (sine < -1e-6) return false
      if (Math.abs(sine) <= 1e-6) {
        if (cos > 0 || Math.abs(e.w.t - f.w.t) > 1e-6) return false
        plus[i] = minus[j] = 0
        return true
      }
      plus[i] = (f.w.t + e.w.t * cos) / (2 * sine)
      minus[j] = (e.w.t + f.w.t * cos) / (2 * sine)
      const limit = Math.max(e.w.t, f.w.t) * 2.5
      return (
        Math.abs(plus[i]) <= Math.min(limit, e.available) &&
        Math.abs(minus[j]) <= Math.min(limit, f.available)
      )
    })
    if (!ok) continue
    ends.forEach((e, i) =>
      apply(e, { inset: (plus[i] + minus[i]) / 2, skew: (plus[i] - minus[i]) / 2, hub: true }),
    )
    count++
    branches++
  }
  const result = { cuts, count, branches }
  results.set(level, result)
  return result
}
export const joints = (level: Level) => solve(level).cuts
export const jointCount = (level: Level) => solve(level).count
export const branchCount = (level: Level) => solve(level).branches
