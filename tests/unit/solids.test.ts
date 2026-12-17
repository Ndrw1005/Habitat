import { test, expect } from 'vitest'
import earcut from 'earcut'
import { blank, makeWall, makeOpening } from '../../src/model/catalog'
import {
  wallSolids,
  wallPrisms,
  wallRing,
  area,
  totalArea,
  union,
  footprint,
  geometry,
} from '../../src/model/geometry'
import { type P, type Entity, type Level, walls, wallHeight } from '../../src/model/schema'
import { metrics, issues } from '../../src/model/analysis'
import { validate, decode, split } from '../../src/model/operations'
import { projection } from '../../src/model/drawings'
import { dxf } from '../../src/io/exchange'
function build(...entities: Entity[]) {
  const p = blank()
  p.levels[0] = { ...p.levels[0], entities, resolveOverlaps: true }
  return p
}
// Independent check by horizontal integration of the original footprints.
// This oracle applies to walls without openings.
function oracle(l: Level) {
  const ws = walls(l)
  const heights = [0, ...new Set(ws.map((w) => wallHeight(l, w)))].sort((a, b) => a - b)
  return heights
    .slice(1)
    .reduce(
      (sum, h, i) =>
        sum +
        (h - heights[i]) *
          totalArea(union(ws.filter((w) => wallHeight(l, w) >= h).map((w) => [wallRing(w, l)]))),
      0,
    )
}
// Re-clipping coincident results with the same sweep-line library can
// report an open ring. Use convex half-plane clipping as a second oracle.
function triangles(ring: P[]) {
  const ids = earcut(ring.flat()),
    out: P[][] = []
  for (let i = 0; i < ids.length; i += 3) out.push(ids.slice(i, i + 3).map((j) => ring[j]))
  return out
}
function overlap(a: P[], b: P[]) {
  let result = 0
  const right = triangles(b)
  for (const t of triangles(a))
    for (const u of right) {
      let pts = t
      for (let j = 0; j < 3; j++) {
        const [x, y] = u[j],
          [s, d] = u[(j + 1) % 3]
        const side = ([i, k]: P) => (s - x) * (k - y) - (d - y) * (i - x)
        const next: P[] = []
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i],
            q = pts[(i + 1) % pts.length],
            v = side(p),
            w = side(q)
          if (v >= 0) next.push(p)
          if (v >= 0 !== w >= 0) {
            const f = v / (v - w)
            next.push([p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])])
          }
        }
        pts = next
      }
      if (pts.length > 2) result += area(pts)
    }
  return result
}
function disjoint(l: Level) {
  const pieces = walls(l).flatMap((w) => wallPrisms(l, w))
  expect(wallSolids(l).failed).toBe(false)
  for (let i = 0; i < pieces.length; i++)
    for (const b of pieces.slice(i + 1)) {
      const a = pieces[i]
      if (Math.abs(a.z - b.z) >= (a.h + b.h) / 2 - 1e-6) continue
      expect(overlap(a.ring, b.ring)).toBeLessThan(1e-7)
    }
}
test('crossing walls at different heights keep intact axes, expose part of a return and export two legs', () => {
  const a = { ...makeWall([-3, 0], [3, 0], 'brick', 0.4), h: 4, back: 'teak' }
  const b = { ...makeWall([0, -2], [0, 2], 'lime', 0.2), h: 2, back: 'oak' }
  const p = build(a, b),
    l = p.levels[0]
  const net = wallSolids(l)
  expect(net.saved).toBeCloseTo(0.4 * 0.2 * 2, 6)
  expect(net.volume).toBeCloseTo(oracle(l), 6)
  expect(net.faces.get(a.id)).toEqual([
    expect.closeTo(6.4 * 4 - 0.2 * 2, 5),
    expect.closeTo(6.4 * 4 - 0.2 * 2, 5),
  ])
  expect(metrics(p).quantities.get('lime')).toBeCloseTo((4.2 - 0.4) * 2, 5)
  expect(metrics(p).quantities.get('oak')).toBeCloseTo((4.2 - 0.4) * 2, 5)
  expect(wallPrisms(l, b)).toHaveLength(2)
  expect(projection(p, 0, 0).filter((f) => f.entity === b.id)).toHaveLength(0)
  expect(dxf(p, 0)).not.toMatch(/NaN|Infinity/)
  expect(decode(JSON.parse(JSON.stringify(p))).levels[0]).toEqual(l)
  disjoint(l)
})
test('buried and collinear axes have a single finish and no coincident volumes', () => {
  const a = makeWall([-4, 0], [1, 0]),
    b = makeWall([0, 0], [4, 0]),
    c = makeWall([2, 0], [-2, 0])
  const p = build(a, b, c),
    l = p.levels[0]
  expect(wallSolids(l).buried.has(c.id)).toBe(true)
  expect(issues(p).some((v) => v.id === c.id && v.text.includes('fully covered'))).toBe(true)
  expect(metrics(p).quantities.get('lime')).toBeCloseTo(8.2 * l.height * 2)
  expect(wallSolids(l).volume).toBeCloseTo(oracle(l), 6)
  disjoint(l)
})
test('step in height inside a wider wall forms a real hole in the lower prism', () => {
  const a = { ...makeWall([-3, 0], [3, 0], 'brick', 1.4), h: 2 }
  const b = { ...makeWall([0, -0.3], [0, 0.3]), h: 4 }
  const p = build(a, b),
    l = p.levels[0]
  expect(wallSolids(l).volume).toBeCloseTo(oracle(l), 6)
  expect(wallPrisms(l, a).length).toBeGreaterThan(3)
  disjoint(l)
})
test('reject a wall cutting a window but allow a return below the sill', () => {
  const a = makeWall([-4, 0], [4, 0])
  const b = { ...makeWall([0, 0], [0, 3]), h: 0.75 }
  const o = makeOpening(a.id, 0.5, 'window')
  const p = build(a, b, o)
  expect(validate(p)).toBe(p)
  const volume = oracle(p.levels[0]) - 0.2 * o.w * o.h
  expect(wallSolids(p.levels[0]).volume).toBeCloseTo(volume, 5)
  const invalid = build(a, { ...b, h: 2 }, o)
  expect(() => decode(invalid)).toThrow(/block an opening/)
  expect(invalid.levels[0].entities).toHaveLength(3)
  const cut = split(p.levels[0], a, 0.22)
  expect(footprint(cut.entities[2], cut)).toEqual(footprint(o, p.levels[0]))
  expect(wallSolids(cut).volume).toBeCloseTo(volume, 6)
  disjoint(cut)
})
test('tangent returns hide only the matching finish below the lower top', () => {
  const a = { ...makeWall([-3, 0], [3, 0], 'brick', 0.4), h: 4 }
  const b = { ...makeWall([0, 0.3], [0, 2], 'lime', 0.2), h: 2 }
  const p = build(a, b)
  expect(wallSolids(p.levels[0]).saved).toBeCloseTo(0)
  expect(wallSolids(p.levels[0]).faces.get(a.id)).toEqual([expect.closeTo(25.6), expect.closeTo(25.2)])
})
test('repeated deterministic acute, oblique, mixed T, Y, X and six-way edits preserve the union across heights', () => {
  let seed = 867
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1000; i++) {
    const ws = Array.from({ length: 2 + (i % 5) }, (_, k) => {
      const r = (k * 2.1 + rand() * 0.45) % 6.28
      const pt = (s: number): P => [s * Math.cos(r), s * Math.sin(r)]
      const a = pt(i % 3 === 0 || k % 2 ? 0 : -3),
        b = pt(2 + rand())
      return { ...makeWall(a, b, 'lime', 0.1 + 0.3 * rand()), h: k % 2 ? 3 : 1 + rand() * 3 }
    })
    const l = { ...build(...ws).levels[0], miter: true, fitBranches: true }
    expect(wallSolids(l).volume, 'edit ' + i).toBeCloseTo(oracle(l), 4)
    expect(wallSolids(l).failed).toBe(false)
    expect(totalArea(geometry(l).solid)).toBeGreaterThan(0)
    expect(ws.flatMap((w) => wallPrisms(l, w)).every((s) => area(s.ring) > 0)).toBe(true)
    disjoint(l)
  }
})
