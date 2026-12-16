import pc from 'polygon-clipping'
import { elevation, type Project, type P } from './schema'
import { rad, rot, box, bounds, dot, geometry, union } from './geometry'
type Site = Project['site']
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
export function gradeAt(site: Site, pt: P) {
  return dot(pt, slopeVector(site)) + gradeDatum
}
export function contours(site: Site) {
  const angle = (site.aspect || 0) * rad
  const ring = boundary(site).map((pt) => rot(pt, -angle)),
    b = bounds(ring)
  const k = Math.tan(site.slope * rad)
  const lines: { a: P; b: P; z: number }[] = []
  if (!k) return lines
  const step = Math.max(0.5, Math.ceil(Math.abs(b.d * k) / 24))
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
