import { test, expect } from 'vitest'
import { blank, makeOpening, makeWall } from '../../src/model/catalog'
import { type P, type Wall, type Entity, type Level, walls } from '../../src/model/schema'
import {
  area,
  dist,
  geometry,
  rot,
  totalArea,
  wallPrisms,
  wallRing,
  box,
} from '../../src/model/geometry'
import { branchCount, jointCount, joints } from '../../src/model/junctions'
import { metrics } from '../../src/model/analysis'
import { decode, shift } from '../../src/model/operations'

const fixture = (entities: Entity[]) => {
  const p = blank()
  const l = p.levels[0]
  Object.assign(l, { entities, miter: true, fitBranches: true })
  return { p, l }
}
function noOverlap(l: Level) {
  const sum = walls(l).reduce((a, w) => a + area(wallRing(w, l)), 0)
  expect(totalArea(geometry(l).solid)).toBeCloseTo(sum, 5)
}
function radial(angles: number[], widths: number[] = []) {
  return angles.map((angle, i) =>
    makeWall([0, 0], rot([3, 0], (angle * Math.PI) / 180), 'lime', widths[i] ?? 0.2),
  )
}
test('a three-way corner spans its center with exact shared seams', () => {
  const ws = radial([0, 90, 180])
  const { l } = fixture(ws)
  expect(jointCount(l)).toBe(1)
  expect(branchCount(l)).toBe(1)
  expect(wallRing(ws[1], l)).toEqual([
    [0.1, 0.1],
    [0.1, 3.1],
    [-0.1, 3.1],
    [-0.1, 0.1],
    [0, 0],
  ])
  expect(wallPrisms(l, ws[0])[0].ring).toEqual(wallRing(ws[0], l))
  noOverlap(l)
  expect(totalArea(geometry(l).solid)).toBeCloseTo(6.2 * 0.2 + 3 * 0.2)
  expect(geometry({ ...l, fitBranches: false }).rooms).toHaveLength(0)
})
test('Y, X and oblique nodes of mixed thickness conserve material across arbitrary wall directions', () => {
  for (const angles of [
    [0, 125, 240],
    [17, 123, 181, 289],
    [15, 82, 154, 233, 320],
  ]) {
    const ws = radial(angles, [0.18, 0.27, 0.25, 0.14, 0.2])
    const { l, p } = fixture(ws)
    expect(branchCount(l)).toBe(1)
    const reverse = {
      ...l,
      entities: ws.map((w, i) => (i % 2 ? { ...w, a: w.b, b: w.a } : w)).reverse(),
    }
    noOverlap(l)
    noOverlap(reverse)
    expect(totalArea(geometry(reverse).solid)).toBeCloseTo(totalArea(geometry(l).solid), 5)
    const lengths = ws.flatMap((w) => {
      const [a, b, c, d] = wallRing(w, l)
      // Finish takeoffs stop at the free endpoint, excluding both square cap extensions.
      return [dist(a, b) - w.t / 2, dist(c, d) - w.t / 2]
    })
    expect(metrics(p).quantities.get('lime')).toBeCloseTo(lengths.reduce((a, b) => a + b) * l.height, 4)
    expect(joints(decode(p).levels[0]).size).toBe(ws.length)
  }
})
test('oblique branch against continuous host touches face and removes covered finish on the correct side', () => {
  const host = { ...makeWall([-5, 0], [5, 0]), back: 'chalk' }
  const branch = makeWall([0, 0], [3, 4], 'teak', 0.24)
  const { p, l } = fixture([host, branch])
  expect(branchCount(l)).toBe(1)
  noOverlap(l)
  const profile = wallRing(branch, l)
  expect(profile[0][1]).toBeCloseTo(0.1, 5)
  expect(profile[3][1]).toBeCloseTo(0.1, 5)
  expect(dist(profile[0], profile[3])).toBeCloseTo(0.24 / 0.8)
  const finish = metrics(p).quantities
  expect(finish.get('chalk')).toBeCloseTo((10 - 0.3) * 3.2)
  expect(finish.get('lime')).toBeCloseTo(10 * 3.2)
  expect(finish.get('teak')).toBeCloseTo(2 * (5 - 0.1 / 0.8) * 3.2)
  const reverse = { ...l, entities: [host, { ...branch, a: branch.b, b: branch.a }] }
  noOverlap(reverse)
  expect(totalArea(geometry(reverse).solid)).toBeCloseTo(totalArea(geometry(l).solid))
})
test('reject an entire junction when a reveal, height step, short return or acute angle conflicts', () => {
  const ws = radial([0, 90, 180])
  const door = makeOpening(ws[1].id, 0.185, 'door', { w: 1 })
  const l = fixture([...ws, door]).l
  expect(branchCount(l)).toBe(0)
  expect(joints(l).size).toBe(0)
  for (const ends of [[ws[0], ws[1], { ...ws[2], h: 4 }], radial([0, 1, 180]), radial([0, 30, 60])]) {
    expect(branchCount(fixture(ends).l)).toBe(0)
  }
  const host = makeWall([-4, 0], [4, 0])
  const crossed = fixture([host, ws[1], makeOpening(host.id, 0.5, 'door')])
  expect(branchCount(crossed.l)).toBe(0)
})
test('an enclosed plan with T and X joints retains openings and area under a wall edit', () => {
  const corners = box([0, 0], 10, 8)
  const shell = corners.map((a, i) => makeWall(a, corners[(i + 1) % 4]))
  const arms: Wall[] = (
    [
      [5, 0],
      [0, 4],
      [-5, 0],
      [0, -4],
    ] as P[]
  ).map((v) => makeWall([0, 0], v))
  const door = makeOpening(arms[0].id, 0.6, 'door')
  const { l } = fixture([...shell, ...arms, door])
  expect(branchCount(l)).toBe(5)
  expect(jointCount(l)).toBe(9)
  expect(geometry(l).rooms).toHaveLength(4)
  for (const r of geometry(l).rooms) expect(r.area).toBeCloseTo(4.8 * 3.8)
  noOverlap(l)
  const parts = wallPrisms(l, arms[0])
  expect(parts).toHaveLength(3)
  expect(parts[1].custom).toBe(false)
  const moved = shift(l, [shell[1].id], [1, 0])
  expect(branchCount(moved)).toBe(5)
  expect(geometry(moved).rooms).toHaveLength(4)
  noOverlap(moved)
})
