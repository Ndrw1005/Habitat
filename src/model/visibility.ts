import pc, { type Polygon } from 'polygon-clipping'
import { area, bounds, lerp, precise, polyArea } from './geometry'
import type { P } from './schema'

type Plane = [number, number, number]
export type Vertex = [number, number, number] // sheet x, negative world height, depth
export type Face = {
  entity?: string
  points: P[]
  holes?: P[][]
  mat: string
  depth: number
  plane?: Plane
  cut?: boolean
}
const eps = 1e-6
// Depth is affine in sheet coordinates, including on pitched roof planes.
export function surface(rings: Vertex[][], mat: string): Face | undefined {
  const ring = rings[0]
  const [x, y, z] = ring[0]
  let det = 0,
    dx = 0,
    dy = 0
  for (let i = 1; i < ring.length - 1; i++) {
    const [a, b, c] = ring[i],
      [d, e, f] = ring[i + 1]
    const cross = (a - x) * (e - y) - (b - y) * (d - x)
    if (Math.abs(cross) <= Math.abs(det)) continue
    det = cross
    dx = ((c - z) * (e - y) - (b - y) * (f - z)) / det
    dy = ((a - x) * (f - z) - (c - z) * (d - x)) / det
  }
  if (Math.abs(det) < 1e-8) return
  const [points, ...holes] = rings.map((r) => r.map(([x, y]) => precise([x, y])))
  if (area(points) < 1e-8) return
  return {
    points,
    holes,
    mat,
    depth: ring.reduce((s, v) => s + v[2], 0) / ring.length,
    plane: [dx, dy, z - dx * x - dy * y],
  }
}
function prepare(f: Face, i: number) {
  const { x, y, w, d } = bounds(f.points)
  const poly = [f.points, ...(f.holes ?? [])]
  return {
    f,
    i,
    poly,
    plane: f.plane ?? ([0, 0, f.depth] as Plane),
    x,
    y,
    u: x + w,
    v: y + d,
    rect: poly.length === 1 && f.points.length <= 5 && Math.abs(area(f.points) - w * d) < 1e-9,
  }
}
type Patch = ReturnType<typeof prepare>
function frontOf(a: Plane, b: Plane) {
  return ([x, y]: P) => (a[0] - b[0]) * x + (a[1] - b[1]) * y + a[2] - b[2]
}
// Clip a polygon (possibly concave or pierced) at its depth intersection with
// another plane. Compute the convex half-plane mask on an expanded rectangle.
function closer(p: Patch, delta: (pt: P) => number, tie: boolean): Polygon[] {
  const { x, y, u, v, poly } = p
  const rect: P[] = [
    [x, y],
    [u, y],
    [u, v],
    [x, v],
  ]
  const values = rect.map(delta)
  const min = Math.min(...values),
    max = Math.max(...values)
  if (min >= -eps && max <= eps) return tie ? [poly] : []
  if (min >= -eps) return [poly]
  if (max <= eps) return []
  const r: P[] = [
    [x - 1, y - 1],
    [u + 1, y - 1],
    [u + 1, v + 1],
    [x - 1, v + 1],
  ]
  const clip: P[] = []
  for (let i = 0; i < 4; i++) {
    const a = r[i],
      b = r[(i + 1) % 4],
      s = delta(a),
      t = delta(b)
    if (s >= 0) clip.push(a)
    if (s < 0 !== t < 0) clip.push(lerp(a, b, s / (s - t)))
  }
  return pc.intersection(poly, [clip]).map((poly) => poly.map((ring) => ring.map(precise)))
}
function subtract(poly: Polygon, masks: Polygon[]) {
  try {
    return pc.difference(poly, ...masks)
  } catch {
    // Coincident intersections in a batch can defeat the sweep line. Reapply
    // one occluder at a time on the same micrometre grid used for footprints.
    let pieces = [poly]
    for (const mask of masks) {
      if (!pieces.length) break
      pieces = pc.difference(pieces, mask).map((part) => part.map((ring) => ring.map(precise)))
    }
    return pieces
  }
}
function split(p: Patch, polys: Polygon[]) {
  return polys
    .filter((poly) => polyArea(poly) > 1e-8)
    .map(([points, ...holes]) => ({ ...p.f, points, holes }))
}
// Compare only overlapping screen extents, closest candidates first. Each
// subtraction mask is limited to the part of the occluder in front of the
// subject. Equal depths resolve in model order for deterministic coplanar faces.
export function visibleFaces(faces: Face[], cut?: number) {
  const pieces =
    cut === undefined
      ? faces
      : faces.flatMap((f, i) => {
          const p = prepare(f, i)
          return split(p, closer(p, frontOf([0, 0, cut], p.plane), false))
        })
  if (pieces.length > 4500) return pieces
  const all = pieces.map(prepare)
  const result: Face[] = []
  subject: for (const a of all) {
    const masks: Polygon[] = []
    for (let j = all.length - 1; j >= 0; j--) {
      const b = all[j]
      if (a === b || b.x >= a.u - eps || b.y >= a.v - eps || a.x >= b.u - eps || a.y >= b.v - eps)
        continue
      const delta = frontOf(b.plane, a.plane)
      const left = Math.max(a.x, b.x),
        right = Math.min(a.u, b.u),
        top = Math.max(a.y, b.y),
        bottom = Math.min(a.v, b.v)
      const min = delta([
        b.plane[0] >= a.plane[0] ? left : right,
        b.plane[1] >= a.plane[1] ? top : bottom,
      ])
      const max = delta([
        b.plane[0] >= a.plane[0] ? right : left,
        b.plane[1] >= a.plane[1] ? bottom : top,
      ])
      if (max <= eps && (min < -eps || b.i < a.i)) continue
      if (min >= -eps) {
        if (b.rect && b.x <= a.x && b.y <= a.y && b.u >= a.u && b.v >= a.v) continue subject
        masks.push(b.poly)
      } else masks.push(...closer(b, delta, b.i > a.i))
    }
    if (!masks.length) result.push(a.f)
    else result.push(...split(a, subtract(a.poly, masks)))
  }
  return result
}

// A wall is split into jambs, heads and sills in 3D. Rejoin adjacent
// coplanar surfaces so their construction seams do not print as outlines.
export function joinWallFaces(faces: Face[]) {
  const groups = new Map<string, Face[]>()
  for (const f of faces) {
    const key = f.plane!.map((v) => Math.round(v * 1e4)).join(',')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(f)
  }
  return [...groups.values()].flatMap((group) => {
    if (group.length < 2) return group
    const [first, ...rest] = group
    try {
      return split(prepare(first, 0), pc.union([first.points], ...rest.map((f) => [f.points])))
    } catch {
      return group
    }
  })
}
