import { expect, test } from 'vitest'
import { blank, makeItem, makeWall, makeOpening } from '../../src/model/catalog'
import { hall, smallHall, largeHall } from '../../src/model/hall'
import { decode } from '../../src/model/operations'
import {
  defaultSight,
  prepareSight,
  sections,
  chairs,
  seatView,
  sightCSV,
} from '../../src/model/sightlines'
import { segmentIndex } from '../../src/model/spatial'

function fixture() {
  const p = blank(),
    l = p.levels[0]
  const near = makeItem('chair', [0, 2], { name: 'A' }),
    far = makeItem('chair', [0, 4], { name: 'B' })
  l.entities.push(near, far)
  const opts = defaultSight(l)
  opts.target = [0, 0]
  opts.height = 1.15
  return { p, l, opts, near, far }
}

test('the occupied comparison tests a finite cylinder, excluding the viewing seat', () => {
  const { l, opts, near } = fixture()
  const run = prepareSight(l)
  const { seats, profile } = run(opts, 1)
  expect(seats[0].hit).toBeUndefined()
  expect(seats[1].hit?.person).toBe(true)
  expect(seats[1].hit?.id).toBe(near.id)
  expect(seats[1].hit?.t).toBeCloseTo((2 - opts.radius) / 4, 7)
  expect(seats[1].empty).toBeUndefined()
  expect(profile.filter((v) => v.person)).toHaveLength(1)
  expect(run({ ...opts, occupied: false }, 1).seats[1].hit).toBeUndefined()
  expect(run({ ...opts, height: 1.6 }, 1).seats[1].hit).toBeUndefined()
  expect(run({ ...opts, target: [1, 0] }, 1).seats[1].hit).toBeUndefined()
})
test('a broad obstruction can start below the ray and intersect it partway along the footprint', () => {
  const { l, opts } = fixture()
  const deck = makeItem('deck', [0, 1.5], { z: 0, w: 3, d: 2, h: 0.575 })
  l.entities.push(deck)
  const hit = prepareSight(l)({ ...opts, height: 0, occupied: false }, 1).seats[1].hit
  expect(hit?.id).toBe(deck.id)
  expect(hit?.t).toBeCloseTo(0.5)
})
test('a rotated column can intercept the path and be nearer than another obstruction', () => {
  const { l, opts } = fixture()
  const far = makeItem('column', [0, 1.5]),
    near = makeItem('block', [0.3, 3], { d: 0.5, w: 0.5, r: 45 })
  l.entities.push(far, near)
  const row = prepareSight(l)(opts, 1).seats[1]
  expect(row.hit?.id).toBe(near.id)
  expect(row.empty?.id).toBe(near.id)
})
test('a solid wall blocks the view while a ray through the glass of a fixed window passes', () => {
  const { l, opts } = fixture()
  const w = makeWall([-2, 1], [2, 1])
  l.entities.push(w)
  expect(prepareSight(l)(opts, 0).seats[0].empty?.id).toBe(w.id)
  l.entities.push(makeOpening(w.id, 0.5, 'window', { style: 'fixed', w: 1.5, h: 2, z: 0.5 }))
  expect(prepareSight(l)(opts, 0).seats[0].empty).toBeUndefined()
  expect(prepareSight(l)({ ...opts, height: 5 }, 0).seats[0].empty?.id).toBe(w.id)
})
test('multiple spans on a U-shaped section and reversed segment queries', () => {
  expect(
    sections(
      [0, 1],
      [5, 1],
      [
        [1, 0],
        [2, 0],
        [2, 2],
        [3, 2],
        [3, 0],
        [4, 0],
        [4, 3],
        [1, 3],
      ],
    ),
  ).toEqual([
    [0.2, 0.4],
    [0.6, 0.8],
  ])
  const index = segmentIndex(
    Array.from({ length: 20 }, (_, i) => i),
    (i) => ({ left: i, top: i, right: i + 0.2, bottom: i + 0.2 }),
  )
  const seen: number[] = []
  index([19, 3.1], [0, 3.1], (v) => seen.push(v))
  expect(seen).toEqual([3])
})
test('an editable study stores assumptions and a camera uses the floor datum exactly once', () => {
  const { l, p, opts, far } = fixture()
  l.sightline = opts
  far.z = 0.24
  const camera = seatView(far, opts, 3.4, 'B')
  expect(camera.eye[1]).toBeCloseTo(4.79)
  expect(camera.target[1]).toBeCloseTo(4.55)
  expect(decode(p).levels[0].sightline).toEqual(opts)
  expect(() => decode({ ...p, levels: [{ ...l, sightline: { ...opts, radius: 2 } }] })).toThrow()
  far.name = '=SUM("a")'
  const csv = sightCSV(l, opts, prepareSight(l)(opts, 1).seats)
  expect(csv).toContain(`"'=SUM(""a"")"`)
})
for (const size of [smallHall, largeHall]) {
  test('seating comparison at ' + size.rows + ' rows', () => {
    const l = hall(size).levels[0]
    const options = defaultSight(l)
    const stage = l.entities.find((e) => e.type === 'item' && e.name === 'Stage')
    expect(stage?.type === 'item' && stage.p).toEqual(options.target)
    const run = prepareSight(l)
    const { seats } = run(options, 0)
    expect(seats.length).toBe(chairs(l).length)
    expect(seats.some((s) => s.hit?.person)).toBe(true)
    expect(seats.some((s) => !s.hit)).toBe(true)
    expect(seats.filter((s) => !s.empty).length).toBeGreaterThan(seats.length * 0.94)
    expect(seats.filter((s) => !s.hit)).toHaveLength(size.rows === 12 ? 186 : 746)
  })
}
test('height samples match individual rays through overlapping obstacles and below a beam', () => {
  const { l, opts } = fixture()
  l.entities.push(
    makeItem('beam', [0, 0.7], { w: 2, d: 0.26, h: 0.36, z: 2.1 }),
    makeItem('block', [0, 1.5], { w: 1, d: 0.3, h: 0.58, z: 0 }),
  )
  const run = prepareSight(l)
  const { heights } = run(opts, 1)
  expect(heights[0].count).toBeLessThan(2)
  expect(Math.max(...heights.map((s) => s.count))).toBe(2)
  for (const { height, count } of heights) {
    const rows = run({ ...opts, height }, 1).seats
    expect(count, 'height ' + height).toBe(rows.filter((s) => !s.hit).length)
  }
})
