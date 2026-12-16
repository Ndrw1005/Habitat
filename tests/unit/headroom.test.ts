import { test, expect } from 'vitest'
import { blank, makeItem, makeWall } from '../../src/model/catalog'
import { box, totalArea } from '../../src/model/geometry'
import { headroom, lowSteps } from '../../src/model/headroom'
import { makeCut } from '../../src/model/links'
import { flights } from '../../src/model/stairs'

function fixture(flight: (typeof flights)[number] = 'Straight') {
  const p = blank()
  p.base = 1.7
  const ground = p.levels[0]
  const perimeter = () => box([0, 0], 8, 8).map((v, i, a) => makeWall(v, a[(i + 1) % 4]))
  const stair = makeItem('stair', [0, 0], {
    w: flight === 'Straight' ? 1 : 3,
    d: 4,
    flight,
    count: 15,
    z: 0,
    h: 3,
  })
  ground.height = 3
  ground.entities = [...perimeter(), stair]
  p.levels.push({ ...ground, id: 'upper', slab: 0.2, entities: perimeter() })
  return { p, stair }
}
test('measure from the top of every tread to the underside of the upper slab', () => {
  const { p, stair } = fixture()
  const result = headroom(p, 0, stair)
  expect(result[0].nearest?.gap).toBeCloseTo(2.6)
  expect(lowSteps(result, 2)[0].index).toBe(5)
  expect(result.at(-1)?.nearest?.gap).toBe(0)
  expect(lowSteps(result, 1.8)[0].index).toBe(6)
})
test('cutting the upper floor resolves all four layouts through a rotated opening', () => {
  for (const flight of flights) {
    const { p, stair } = fixture(flight)
    stair.r = 27
    expect(lowSteps(headroom(p, 0, stair), 2).length).toBe(11)
    expect(lowSteps(headroom(makeCut(p, 0, stair), 0, stair), 2)).toEqual([])
  }
})
test('intersections at the edge of a tread count even when the centre is unobstructed', () => {
  const { p, stair } = fixture()
  const beam = makeItem('beam', [0.55, 0], { w: 0.14, d: 5, z: 2.45, h: 0.25 })
  p.levels[0].entities.push(beam)
  const study = headroom(makeCut(p, 0, stair), 0, stair)
  expect(study[0].nearest?.face.id).toBe(beam.id)
  expect(totalArea(study[0].nearest!.area)).toBeCloseTo((0.02 * 4) / 15)
  expect(lowSteps(study, 2)[0].index).toBe(3)
  expect(study[14].nearest).toBeUndefined()
})
test('a linked opening through stacked flights still has finite clearance below the upper flight', () => {
  const { p, stair } = fixture()
  p.levels[1].entities.push({ ...stair, id: 'second' })
  const study = headroom(makeCut(p, 0, stair), 0, stair)
  expect(study[0].nearest?.gap).toBeCloseTo(2.89)
  expect(study[14].nearest?.face.id).toBe('second')
})
