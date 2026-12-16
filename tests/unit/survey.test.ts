import { test, expect } from 'vitest'
import { blank, makeWall, makeItem } from '../../src/model/catalog'
import {
  type Spot,
  gradeAt,
  grading,
  surfaceMesh,
  contours,
  terrainPatches,
  checkSpots,
  baseGrade,
  gradeKnots,
} from '../../src/model/site'
import { groundSection } from '../../src/model/drawings'
import { elevationGrade } from '../../src/model/grade'
import { box, polyArea } from '../../src/model/geometry'
import { resolveLinks } from '../../src/model/links'
import { decode } from '../../src/model/operations'
import { surveyCSV, readSurvey } from '../../src/io/survey'
import { dxf } from '../../src/io/exchange'
const pyramid = () => {
  const p = blank()
  p.site = {
    ...p.site,
    w: 10,
    d: 10,
    contourInterval: 0.5,
    spots: [
      [-5, -5, 0],
      [5, -5, 0],
      [5, 5, 0],
      [-5, 5, 0],
      [0, 0, 3],
    ],
  }
  return p
}
test('a square pyramid has one-third the volume of its bounding box and precise half-height contours', () => {
  const { site } = pyramid()
  const study = grading(site)
  expect(study.area).toBeCloseTo(100)
  expect(study.surface).toBeCloseTo(20 * Math.hypot(3, 5))
  expect(study.cut).toBeCloseTo(100)
  expect(study.fill).toBeCloseTo(0)
  expect(study.balance).toBeCloseTo(1)
  const mid = grading(site, 1.5)
  expect(mid.cut).toBeCloseTo(12.5)
  expect(mid.fill).toBeCloseTo(62.5)
  const fair = grading(site, study.balance)
  expect(fair.cut).toBeCloseTo(fair.fill)
  for (const direction of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ])
    expect(gradeAt(site, [direction[0] * 2.5, direction[1] * 2.5])).toBeCloseTo(1.5)
  const lines = contours(site).filter((e) => e.z === 1.5)
  expect(lines.length).toBe(4)
  for (const line of lines) for (const pt of [line.a, line.b]) expect(gradeAt(site, pt)).toBeCloseTo(1.5)
})
test('cuts, all four elevations, exported contours and the rendered excavation reference one surface', () => {
  const p = decode(pyramid())
  expect(gradeKnots(p.site, [-5, 0], [5, 0])).toHaveLength(3)
  for (const dir of [0, 1, 2, 3]) {
    const runs = groundSection(p, dir, 0)
    expect(runs).toHaveLength(2)
    expect(runs[0].b[1]).toBeCloseTo(-3)
    const elevation = elevationGrade(p, dir, 'Site profile', 0)
    expect(elevation[0].profile[1][1]).toBeCloseTo(-3)
  }
  p.levels[0] = {
    ...p.levels[0],
    entities: box([0, 0], 4, 4).map((v, j, a) => makeWall(v, a[(j + 1) % 4])),
  }
  expect(terrainPatches(p).reduce((acc, q) => acc + polyArea(q.poly), 0)).toBeCloseTo(100 - 4.2 * 4.2)
  expect(groundSection(p, 0, 0).every((q) => q.b[0] < 0 || q.a[0] > 0)).toBe(true)
  expect(dxf(p, 0)).toContain('CONTOUR')
  expect(dxf(p, 0)).toContain('SPOT_HEIGHT')
})
test('concave plots are clipped and outlying survey points stay available for later reactivation', () => {
  const p = pyramid()
  p.site.boundary = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0],
    [0, 0],
    [0, 0.5],
    [-0.5, 0.5],
  ]
  const mesh = surfaceMesh(p.site)
  expect(mesh.active).toHaveLength(4)
  expect(grading(p.site).area).toBeCloseTo(75)
  expect(gradeAt(p.site, [0, 0])).toBeCloseTo(3)
  expect(surfaceMesh({ ...p.site, boundary: undefined }).active).toHaveLength(5)
})
test('an added point on the original inclined surface leaves the sloping plane unchanged', () => {
  const p = pyramid()
  p.site.slope = 15
  p.site.aspect = 23
  p.site.spots = [[1, 1, baseGrade(p.site, [1, 1])]]
  for (const x of [-4, 1, 3])
    for (const y of [-4, -1, 0, 4])
      expect(gradeAt(p.site, [x, y])).toBeCloseTo(baseGrade(p.site, [x, y]))
  const s = grading(p.site, -0.055)
  expect(s.cut).toBeCloseTo(s.fill)
})
test('survey CSV is round trippable and rejects coincident points or invalid data before editing', () => {
  const data: Spot[] = [
    [0, 0, -0.1],
    [2.45, -0.34, 1.6],
  ]
  expect(readSurvey(surveyCSV(data))).toEqual(data)
  expect(readSurvey('\uFEFFX,Y,Z\r\n 0,0,-1e-1\r\n2.45,-0.34,1.6')).toEqual(data)
  expect(() => readSurvey('1,2,3\n1,2,4')).toThrow(/1 cm/)
  expect(() => readSurvey('1,=1,3')).toThrow(/Line 1/)
  expect(() => checkSpots([[1, 2, NaN]])).toThrow()
  expect(() => checkSpots(Array.from({ length: 257 }, (_, i) => [i, 0, 0]))).toThrow(/256/)
  const p = pyramid()
  p.site.spots!.push([0, 0.005, 6])
  expect(() => decode(p)).toThrow(/1 cm/)
})
test('a linked tree follows its position, the latest survey and level datum with a user offset', () => {
  const p = pyramid()
  const tree = makeItem('pine', [0, 0], { gradeOffset: -0.1, z: 2.9 })
  p.levels[0].entities = [tree]
  const at = decode(p)
  const moved = decode(
    resolveLinks(at, { ...at, levels: [{ ...at.levels[0], entities: [{ ...tree, p: [2.5, 0] }] }] }),
  )
  expect(moved.levels[0].entities[0]).toMatchObject({ z: 1.4 })
  const next = decode(
    resolveLinks(moved, {
      ...moved,
      base: -3,
      site: { ...moved.site, spots: [...moved.site.spots!.slice(0, 4), [0, 0, 5]] },
    }),
  )
  expect(next.levels[0].entities[0]).toMatchObject({ z: 5.4 })
  expect(() => decode({ ...next, base: 0 })).toThrow(/terrain offset/)
})
