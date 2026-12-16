import { test, expect } from 'vitest'
import { blank, makeItem, makeWall } from '../../src/model/catalog'
import { box, dist } from '../../src/model/geometry'
import { makeCut } from '../../src/model/links'
import { samples } from '../../src/model/examples'
import { type Item } from '../../src/model/schema'
import { prepareRoutes, itinerary } from '../../src/model/routes'
import { walkDistance } from '../../src/model/stairRoutes'
import { guidedWalk } from '../../src/model/walk'
const options = { width: 0.75, headroom: 2, furniture: true, doors: 'Clear frames' as const }
function home(flight: Item['flight'] = 'Straight') {
  const p = blank()
  const shell = () => box([0, 0], 10, 10).map((v, i, a) => makeWall(v, a[(i + 1) % 4]))
  const l = p.levels[0]
  const stair = makeItem('stair', [0, 0], {
    w: flight === 'Straight' ? 1.2 : 3,
    d: 4,
    h: l.height,
    count: 16,
    flight,
    r: 29,
  })
  l.entities = [...shell(), stair]
  p.levels.push({ ...l, id: 'upper', entities: shell() })
  return { p, stair, q: makeCut(p, 0, stair) }
}
for (const kind of ['Straight', 'U-shaped', 'L-shaped'] as const)
  test(kind + ' rotated stair joins supported landings in both directions', () => {
    const { q } = home(kind)
    const study = prepareRoutes(q, options)
    const a = { i: 0, p: [-3, 3] as [number, number] },
      b = { i: 1, p: [3, -3] as [number, number] }
    const route = study(a, b)
    expect(route.links[0].issue).toBeUndefined()
    expect(route.connected).toBe(true)
    expect(route.legs).toHaveLength(3)
    expect(route.minimum).toBeGreaterThanOrEqual(options.width)
    const path = itinerary(route.legs)
    expect(path[0].i).toBe(0)
    expect(path.at(-1)?.i).toBe(1)
    expect(walkDistance(path)).toBeCloseTo(route.distance)
    expect(study(b, a).distance).toBeCloseTo(route.distance)
    expect(dist(path[0].p, a.p)).toBeLessThan(route.maps[0].step)
  })
test('unusable links give distinct reasons and never bridge disconnected floors', () => {
  const { p, q, stair } = home()
  const a = { i: 0, p: [-3, 3] as [number, number] },
    b = { i: 1, p: [3, -3] as [number, number] }
  expect(prepareRoutes(p, options)(a, b).links[0].issue).toMatch(/headroom/)
  expect(prepareRoutes(q, { ...options, width: 1.4 })(a, b).links[0].issue).toMatch(/narrow/)
  expect(prepareRoutes(home('Spiral').q, options)().links[0].issue).toMatch(/Spiral/)
  const blocked = {
    ...q,
    levels: q.levels.map((l, i) =>
      i ? l : { ...l, entities: [...l.entities, makeItem('chair', [0, 0], { h: 2.2 })] },
    ),
  }
  const clash = prepareRoutes(blocked, options)(a, b)
  expect(clash.links[0].issue).toMatch(/obstructed/)
  expect(clash.connected).toBe(false)
  expect(clash.maps[1].paths[1]).toBe('')
  expect(prepareRoutes(blocked, { ...options, furniture: false })(a, b).connected).toBe(true)
  const missing = {
    ...q,
    levels: q.levels.map((l, i) =>
      i ? l : { ...l, entities: l.entities.map((e) => (e.id === stair.id ? { ...stair, h: 3.7 } : e)) },
    ),
  }
  expect(prepareRoutes(missing, options)().links[0].issue).toMatch(/height/)
})
test('each multi-level example has a connected furnished itinerary and a continuous 3D walk', () => {
  for (const j of [0, 2, 3]) {
    const p = samples[j]()
    const find = prepareRoutes(p, options)
    const { links, rooms } = find()
    expect(links.every((v) => !v.issue)).toBe(true)
    const route = find({ i: 0, p: rooms[0][0]! }, { i: rooms.length - 1, p: rooms.at(-1)![0]! })
    expect(route.connected).toBe(true)
    expect(route.legs.filter((v) => v.stair)).toHaveLength(p.levels.length - 1)
    const walk = guidedWalk(itinerary(route.legs))
    expect(walk.total).toBeCloseTo(route.distance)
    expect(walk.pose(0).z).toEqual(p.base)
    expect(walk.pose(walk.total).i).toEqual(p.levels.length - 1)
    for (let x = 0.1; x < walk.total; x += 0.1)
      expect(Math.abs(walk.pose(x).z - walk.pose(x - 0.1).z)).toBeLessThanOrEqual(0.10001)
  }
})

test('a landing with a gap in the slab disconnects the upper level', () => {
  const { q } = home()
  const result = prepareRoutes(q, options)()
  const landing = result.links[0].top
  const voidCut = makeItem('void', landing.point, { w: 0.3, d: 0.3 })
  const model = {
    ...q,
    levels: q.levels.map((l, i) => (!i ? l : { ...l, entities: [...l.entities, voidCut] })),
  }
  const test = prepareRoutes(model, options)()
  expect(test.links[0].issue).toMatch(/Upper approach/)
})
test('a farther staircase becomes the active connection after a local obstruction', () => {
  const { p, stair } = home()
  const stairs = [-2, 2].map((x) => ({ ...stair, id: String(x), r: 0, p: [x, 0] as [number, number] }))
  p.levels[0].entities = [...p.levels[0].entities.filter((e) => e !== stair), ...stairs]
  const all = makeCut(makeCut(p, 0, stairs[0]), 0, stairs[1])
  const a = { i: 0, p: [-2, 3.3] as [number, number] },
    b = { i: 1, p: [-2, -3.3] as [number, number] }
  const route = prepareRoutes(all, options)(a, b)
  expect(route.legs.find((leg) => leg.stair)?.stair).toBe('-2')
  const blocked = {
    ...all,
    levels: all.levels.map((l, i) =>
      i ? l : { ...l, entities: [...l.entities, makeItem('column', [-2, 0], { h: 3 })] },
    ),
  }
  const next = prepareRoutes(blocked, options)(a, b)
  expect(next.legs.find((leg) => leg.stair)?.stair).toBe('2')
  expect(next.distance).toBeGreaterThan(route.distance)
})
