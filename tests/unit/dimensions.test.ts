import { test, expect } from 'vitest'
import { makeWall, makeOpening, blank } from '../../src/model/catalog'
import { box } from '../../src/model/geometry'
import { sides, stations, packLabels, dimensionValue, dimensionLayout } from '../../src/model/dimensions'
import { type P } from '../../src/model/schema'

function walls(r: P[]) {
  return r.map((v, i) => ({ ...makeWall(v, r[(i + 1) % r.length]), t: 0.2 }))
}
test('cut faces follow the outside of the wall union and ignore interior doors', () => {
  const l = blank().levels[0],
    ring = walls(box([0, 0], 8, 5))
  const divider = makeWall([-4, 0], [4, 0])
  const window = makeOpening(ring[0].id, 0.25, 'window', { w: 1.4 })
  l.entities = [...ring, window, divider, makeOpening(divider.id, 0.5, 'door')]
  const chain = stations(l, sides[0])
  expect(chain.map((p) => p[0])).toEqual([-4.1, -2.7, -1.3, 4.1])
  expect(chain.map((p) => p[1])).toEqual([2.6, 2.6, 2.6, 2.6])
  const result = dimensionLayout(l, 'm', 40, false)
  expect(result.chains[0].labels.map((v) => v.text)).toEqual(['1400', '1400', '5400'])
  expect(result.chains.map((c) => c.total)).toEqual(['8200', '5200', '8200', '5200'])
  expect(result.chains[2].labels).toHaveLength(0)
  expect(dimensionLayout(l, 'ft', 40, true).chains[0].labels).toHaveLength(0)
  expect(dimensionValue(0.3048, 'ft')).toBe('1.000')
  expect(
    stations(
      { ...l, entities: l.entities.map((e) => (e.id === window.id ? { ...window, u: 0.5 } : e)) },
      sides[0],
    )[1][0],
  ).toBeCloseTo(-0.7)
})
test('a recessed wing keeps its own depth and a fully screened window is omitted', () => {
  const l = blank().levels[0]
  const ring = walls([
    [0, 0],
    [4, 0],
    [4, 2],
    [9, 2],
    [9, 6],
    [0, 6],
  ])
  const window = makeOpening(ring[2].id, 0.5, 'window', { w: 2 })
  l.entities = [...ring, window]
  expect(stations(l, sides[0])).toEqual([
    [-0.1, 0.1],
    [4.1, 0.1],
    [5.5, -1.9],
    [7.5, -1.9],
    [9.1, -1.9],
  ])
  const wall = makeWall([4, 0], [9, 0])
  wall.t = 0.2
  expect(stations({ ...l, entities: [...l.entities, wall] }, sides[0])).toEqual([
    [-0.1, 0.1],
    [9.1, 0.1],
  ])
})
test('a tilted window contributes projected jambs only on its dominant axis', () => {
  const l = blank().levels[0],
    ring = walls([
      [0, 0],
      [8, 6],
      [5, 10],
      [-3, 4],
    ])
  l.miter = true
  l.entities = [...ring, makeOpening(ring[0].id, 0.5, 'window', { w: 2 })]
  const [top, right, bottom, left] = sides.map((s) => stations(l, s))
  expect(top).toHaveLength(5)
  expect(top[3][0] - top[2][0]).toBeCloseTo(1.6)
  expect([right, bottom, left].map((c) => c.length)).toEqual([3, 3, 3])
})
test('three paper lanes keep labels separate and account for unreadable intervals', () => {
  const pts: P[] = Array.from({ length: 20 }, (_, i) => [i * 0.11, 2])
  const compact = packLabels(pts, 'm', 40)
  expect(compact.some((v) => v.lane === 2)).toBe(true)
  expect(compact.filter((v) => v.lane === -1).length).toBeGreaterThan(0)
  for (const label of compact)
    for (const other of compact)
      if (other !== label && other.lane === label.lane && label.lane >= 0)
        expect(Math.abs(other.center - label.center)).toBeGreaterThanOrEqual(
          (other.width + label.width) / 2,
        )
  expect(packLabels(pts, 'm', 300).every((v) => v.lane === 0)).toBe(true)
})
