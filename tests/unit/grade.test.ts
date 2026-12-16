import { test, expect } from 'vitest'
import { blank, makeWall } from '../../src/model/catalog'
import { box, precise } from '../../src/model/geometry'
import { gradeAt } from '../../src/model/site'
import { elevationGrade, facadeEdges } from '../../src/model/grade'
function slopingSite() {
  const p = blank()
  const ring = box([1, 1], 6, 4)
  p.levels[0].entities = ring.map((v, i) => makeWall(v, ring[(i + 1) % 4]))
  p.site.slope = 25
  return p
}
test('facade grade reads the leading slab from all directions including an oblique site slope', () => {
  const p = slopingSite()
  p.site.aspect = 28
  for (let dir = 0; dir < 4; dir++) {
    const [t] = elevationGrade(p, dir, 'Façade', 0, [-5, 5])
    expect(t.profile[0][0]).toBe(-5)
    expect(t.profile.at(-1)![0]).toBe(5)
    t.plan.forEach((point, i) => {
      expect(point[(dir + 1) % 2]).toBeCloseTo([3.1, -2.1, -1.1, 4.1][dir])
      expect(t.profile[i][1]).toBeCloseTo(-gradeAt(p.site, point))
    })
  }
})
test('setbacks are preserved, gaps interpolated, hidden courtyards omitted and diagonal edges clipped', () => {
  expect(
    facadeEdges(
      [
        [
          [-4, 0],
          [0, 2],
          [0, 4],
          [-2, 4],
          [-2, 2],
          [-4, 1],
        ],
        box([3, 0], 2, 2),
      ],
      [-3, 3],
      0,
    ),
  ).toEqual([
    { a: [-3, 1.5], b: [-2, 2] },
    { a: [-2, 4], b: [0, 4] },
    { a: [0, 4], b: [2, 1] },
    { a: [2, 1], b: [3, 1] },
  ])
  const p = slopingSite()
  p.levels[0].entities.push(makeWall([-1, 2], [-1, 0]))
  expect(
    elevationGrade(p, 0, 'Façade')[0].plan.every((v) => Math.abs(v[1] - 3.1) < 0.00001),
  ).toBeTruthy()
})
test('a reference profile is continuous across excavation but clipped at inset site edges', () => {
  const p = slopingSite()
  p.site.w = 12
  p.site.boundary = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [0.25, 0.5],
    [0.25, 0],
    [-0.25, 0],
    [-0.25, 0.5],
    [-0.5, 0.5],
  ]
  const a = elevationGrade(p, 0, 'Site profile', 1),
    b = elevationGrade(p, 2, 'Site profile', -1)
  expect(a.map((t) => t.plan)).toEqual([
    [
      [-6, 1],
      [-3, 1],
    ],
    [
      [3, 1],
      [6, 1],
    ],
  ])
  expect(b[1].plan.map(precise)).toEqual(a[0].plan.slice().reverse())
  expect(elevationGrade(p, 0, 'Site profile', -1)).toHaveLength(1)
  expect(elevationGrade(p, 0, 'Site profile', 18)).toEqual([])
  expect(elevationGrade(p, 0, 'Off')).toEqual([])
})
test('elevated structures and vacant sites use the center of the site', () => {
  const p = slopingSite()
  p.base = 4
  p.site.center = [0, 3]
  expect(elevationGrade(p, 0, 'Façade')[0].plan).toEqual([
    [-15, 3],
    [15, 3],
  ])
})
