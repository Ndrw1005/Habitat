import pc from 'polygon-clipping'
import Delaunator from 'delaunator'
import earcut from 'earcut'
import { elevation, type Project, type P } from './schema'
import {
  rad,
  rot,
  box,
  bounds,
  dot,
  geometry,
  union,
  sub,
  dist,
  eps,
  inside,
  intersect,
  lerp,
  clamp,
  precise,
} from './geometry'
export type Site = Project['site']
export function boundary(site: Site) {
  const [x, y] = site.center ?? [0, 0]
  return site.boundary
    ? site.boundary.map(([u, v]): P => [x + u * site.w, y + v * site.d])
    : box([x, y], site.w, site.d)
}
export function slopeVector(site: Site) {
  return rot([0, Math.tan(site.slope * rad)], (site.aspect || 0) * rad)
}
export const terrainDepth = 0.33
export const gradeDatum = -0.055
// A shared excavation mask keeps ground out of basement and ground-floor slabs.
export function excavation(p: Project) {
  return union(p.levels.flatMap((l, i) => (elevation(p, i) <= 0.01 ? geometry(l).slab : [])))
}
export function terrain(p: Project) {
  return pc.difference([boundary(p.site)], excavation(p))
}
export function baseGrade(site: Site, pt: P) {
  return dot(pt, slopeVector(site)) + gradeDatum
}
function planeContours(site: Site) {
  const angle = (site.aspect || 0) * rad
  const ring = boundary(site).map((pt) => rot(pt, -angle)),
    b = bounds(ring)
  const k = Math.tan(site.slope * rad)
  const lines: { a: P; b: P; z: number }[] = []
  if (!k) return lines
  const step = interval(site, Math.abs(b.d * k))
  const inc = step / Math.abs(k)
  const offset = -gradeDatum / k
  for (let y = Math.ceil((b.y - offset) / inc) * inc + offset; y < b.y + b.d; y += inc) {
    const hits: number[] = []
    for (let j = 0; j < ring.length; j++) {
      const p = ring[j],
        q = ring[(j + 1) % ring.length]
      if (p[1] > y !== q[1] > y) hits.push(p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]))
    }
    hits.sort((a, b) => a - b)
    for (let j = 0; j < hits.length - 1; j += 2)
      if (hits[j + 1] - hits[j] > 0.01)
        lines.push({
          a: rot([hits[j], y], angle),
          b: rot([hits[j + 1], y], angle),
          z: Math.round((y * k + gradeDatum) / step) * step,
        })
  }
  return lines
}

export type Spot = [number, number, number]
export const xy = ([x, y]: Spot): P => [x, y]
type Triangle = [Spot, Spot, Spot]
const cross = ([x, y]: P, [u, v]: P) => x * v - y * u
export function checkSpots(spots: Spot[]) {
  if (spots.length > 256) throw Error('A terrain study accepts up to 256 points.')
  for (const [i, v] of spots.entries()) {
    if (!v.every((n) => Number.isFinite(n) && Math.abs(n) <= 10000))
      throw Error('Use finite coordinates within 10,000 m of the origin.')
    for (let j = 0; j < i; j++)
      if (dist(xy(v), xy(spots[j])) < 0.01) throw Error('Keep survey points at least 1 cm apart.')
  }
}

export function inPlot(ring: P[], p: P) {
  if (inside(p, ring)) return true
  return ring.some((a, j) => {
    const b = ring[(j + 1) % ring.length],
      ab = sub(b, a)
    const t = clamp(dot(ab, sub(p, a)) / (dot(ab, ab) || 1), 0, 1)
    return dist(lerp(a, b, t), p) < eps
  })
}

function facet(t: Triangle) {
  const [a, b, c] = t.map(xy),
    u = sub(b, a),
    v = sub(c, a)
  const det = cross(u, v)
  if (Math.abs(det) < 1e-10) return
  const dz = t[1][2] - t[0][2],
    dh = t[2][2] - t[0][2]
  const at = (p: P, strict = false) => {
    const d = sub(p, a)
    const x = cross(d, v) / det,
      y = cross(u, d) / det
    if (strict && (x < -eps || y < -eps || x + y > 1 + eps)) return NaN
    return t[0][2] + x * dz + y * dh
  }
  return { ring: [a, b, c], at }
}
type Facet = NonNullable<ReturnType<typeof facet>>
// A rectangular plot needs no polygon clipping here. Re-entrant plots are
// intersected with each facet before contouring or integrating areas.
function triangulate(site: Site) {
  const plot = boundary(site)
  const active = (site.spots || []).filter((v) => inPlot(plot, xy(v)))
  const vertices = active.slice()
  for (const p of plot)
    if (!active.some((v) => dist(xy(v), p) < eps)) vertices.push([...p, baseGrade(site, p)])
  const { triangles: indices } = Delaunator.from(vertices)
  const facets: Facet[] = [],
    triangles: Triangle[] = []
  for (let i = 0; i < indices.length; i += 3) {
    const t: Triangle = [vertices[indices[i]], vertices[indices[i + 1]], vertices[indices[i + 2]]]
    const face = facet(t)
    if (!face) continue
    facets.push(face)
    if (!site.boundary) {
      triangles.push(t)
      continue
    }
    for (const [ring] of pc.intersection([plot], [face.ring])) {
      const ps = ring.slice(0, -1)
      const idx = earcut(ps.flat())
      const point = (k: number): Spot => [...ps[idx[k]], face.at(ps[idx[k]])]
      for (let j = 0; j < idx.length; j += 3) triangles.push([point(j), point(j + 1), point(j + 2)])
    }
  }
  const zs = triangles.flat().map((v) => v[2])
  return {
    facets,
    triangles,
    active,
    low: zs.length ? Math.min(...zs) : 0,
    high: zs.length ? Math.max(...zs) : 0,
  }
}
const meshCache = new WeakMap<Site, ReturnType<typeof triangulate>>()
export function surfaceMesh(site: Site) {
  const prior = meshCache.get(site)
  if (prior) return prior
  const mesh = triangulate(site)
  meshCache.set(site, mesh)
  return mesh
}
export function gradeAt(site: Site, v: P) {
  if (site.spots?.length) {
    for (const face of surfaceMesh(site).facets) {
      const z = face.at(v, true)
      if (Number.isFinite(z)) return z
    }
  }
  return baseGrade(site, v)
}
// Keep excavation openings in the rendered top and bottom surfaces.
// Emit skirts once around the final cut boundary, never between facets.
export function terrainPatches(p: Project, mask = terrain(p)) {
  return surfaceMesh(p.site).facets.flatMap((face) =>
    pc.intersection([face.ring], mask).map((poly) => ({ poly, at: face.at })),
  )
}
export function gradeKnots(site: Site, a: P, b: P) {
  if (!site.spots?.length) return [a, b]
  const cuts: P[] = []
  for (const { ring } of surfaceMesh(site).facets) {
    for (let i = 0; i < 3; i++) {
      const hit = intersect(a, b, ring[i], ring[(i + 1) % 3])
      if (hit && dist(hit, a) > eps && dist(hit, b) > eps) cuts.push(hit)
    }
  }
  cuts.sort((l, r) => dist(a, l) - dist(a, r))
  return [a, ...cuts.filter((v, i) => i === 0 || dist(cuts[i - 1], v) > eps), b]
}

export function interval(site: Site, range: number) {
  const step = site.contourInterval ?? Math.max(0.5, Math.ceil(range / 24))
  return step * Math.max(1, Math.ceil(range / (step * 80)))
}
type Line = { a: P; b: P; z: number }
const contourCache = new WeakMap<Site, Line[]>()
export function contours(site: Site) {
  if (!site.spots?.length) return planeContours(site)
  const found = contourCache.get(site)
  if (found) return found
  const lines = meshContours(site)
  contourCache.set(site, lines)
  return lines
}
function meshContours(site: Site) {
  if (!site.spots?.length) return planeContours(site)
  const mesh = surfaceMesh(site),
    step = interval(site, mesh.high - mesh.low)
  const lines: { a: P; b: P; z: number }[] = []
  const seen = new Set<string>()
  for (const t of mesh.triangles) {
    const zs = t.map((v) => v[2])
    for (let k = Math.ceil(Math.min(...zs) / step); k * step < Math.max(...zs); k++) {
      const z = k * step
      const hits: P[] = []
      t.forEach((p, i) => {
        const q = t[(i + 1) % 3]
        if (p[2] > z !== q[2] > z) hits.push(lerp(xy(p), xy(q), (z - p[2]) / (q[2] - p[2])))
      })
      if (hits.length !== 2 || dist(hits[0], hits[1]) < 0.0001) continue
      const [a, b] = hits
      const key = [precise(a).join(), precise(b).join()].sort().join('|')
      if (!seen.has(key)) {
        lines.push({ a, b, z })
        seen.add(key)
      }
    }
  }
  return lines
}

// The integral of a linear height over a triangle is its plan area times
// the mean of the three vertex heights. Split at zero before accumulation.
export function grading(site: Site, target = site.gradeTarget ?? 0) {
  const mesh = surfaceMesh(site)
  let cut = 0,
    fill = 0,
    area = 0,
    surface = 0
  for (const t of mesh.triangles) {
    const [a, b, c] = t
    const u = sub(xy(b), xy(a)),
      v = sub(xy(c), xy(a)),
      du = b[2] - a[2],
      dv = c[2] - a[2]
    const plan = Math.abs(cross(u, v)) * 0.5
    area += plan
    surface += Math.hypot(cross(u, v), du * v[0] - dv * u[0], du * v[1] - dv * u[1]) * 0.5
    const dz = t.map((q) => q[2] - target).sort((a, b) => a - b)
    const [lo, mid, hi] = dz
    const net = (plan * (lo + mid + hi)) / 3
    if (lo >= 0) cut += net
    else if (hi <= 0) fill -= net
    else if (mid >= 0) {
      const under = (plan * (-lo) ** 3) / (3 * (mid - lo) * (hi - lo))
      fill += under
      cut += net + under
    } else {
      const over = (plan * hi ** 3) / (3 * (hi - lo) * (hi - mid))
      cut += over
      fill += over - net
    }
  }
  return { cut, fill, area, surface, balance: target + (cut - fill) / (area || 1) }
}
