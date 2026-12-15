import { test, expect } from 'vitest'
import { makeWall, makeOpening, blank } from '../../src/model/catalog'
import { area, geometry, wallPrisms, wallRing, length, totalArea } from '../../src/model/geometry'
import { joints } from '../../src/model/junctions'
import { type P, walls } from '../../src/model/schema'
import { decode, shift } from '../../src/model/operations'
import { metrics } from '../../src/model/analysis'
const mixed = () => {
  const project = blank()
  const level = project.levels[0]
  level.miter = true
  const pts: P[] = [
    [-4, -2],
    [3, -2],
    [5, 2],
    [-2, 4],
  ]
  level.entities = pts.map((p, i) => makeWall(p, pts[(i + 1) % 4], 'lime', 0.15 + i * 0.05))
  return { project, level }
}
test('mixed thickness oblique walls share seams without gaps or doubled floor area', () => {
  const { level, project } = mixed()
  const ws = walls(level)
  const rings = ws.map((w) => wallRing(w, level))
  expect(joints(level).size).toBe(4)
  for (let i = 0; i < ws.length; i++) {
    const next = rings[(i + 1) % 4]
    expect(rings[i][1]).toEqual(next[0])
    expect(rings[i][2]).toEqual(next[3])
    expect(wallPrisms(level, ws[i])[0].ring).toEqual(rings[i])
    expect(area(rings[i])).toBeCloseTo(length(ws[i]) * ws[i].t, 4)
  }
  const g = geometry(level)
  expect(g.rooms).toHaveLength(1)
  expect(totalArea(g.solid)).toBeCloseTo(
    rings.reduce((sum, ring) => sum + area(ring), 0),
    5,
  )
  expect(metrics(project).gross).toBeCloseTo(totalArea(g.solid) + g.rooms[0].area, 5)
  expect(decode(project).levels[0].miter).toBe(true)
  const move = shift(level, [ws[0].id], [0, -0.6])
  expect(geometry(move).rooms).toHaveLength(1)
  expect(geometry(move).rooms[0].area).toBeGreaterThan(g.rooms[0].area)
})
test('wall direction changes preserve the same corner and outside area', () => {
  const { level } = mixed()
  const reverse = {
    ...level,
    entities: walls(level).map((w, i) => (i % 2 ? { ...w, a: w.b, b: w.a } : w)),
  }
  expect(totalArea(geometry(reverse).slab)).toBeCloseTo(totalArea(geometry(level).slab), 6)
  expect(geometry(reverse).rooms).toHaveLength(1)
})
test('openings retain full reveal width and square fallback applies to both sides of unsafe cuts', () => {
  const { level } = mixed()
  const [w, adjacent] = walls(level)
  const door = makeOpening(w.id, 0.5, 'door')
  const l = { ...level, entities: [...level.entities, door] }
  const parts = wallPrisms(l, w)
  expect(parts).toHaveLength(3)
  expect(parts[1].custom).toBe(false)
  expect(parts.reduce((s, v) => s + area(v.ring) * v.h, 0)).toBeCloseTo(
    (length(w) * l.height - door.w * door.h) * w.t,
    4,
  )
  const near = {
    ...level,
    entities: [...level.entities, { ...door, u: 1 - (door.w / 2 + 0.03) / length(w) }],
  }
  expect(joints(near).get(w.id)?.end).toBeUndefined()
  expect(joints(near).get(adjacent.id)?.start).toBeUndefined()
  const high = { ...l, entities: l.entities.map((e) => (e === w ? { ...w, h: 4 } : e)) }
  expect(joints(high).has(w.id)).toBe(false)
  expect(joints(high).get(adjacent.id)?.start).toBeUndefined()
})
test('collinear continuations butt at the center and multi-way nodes keep the square fallback', () => {
  const a = makeWall([-2, 0], [0, 0]),
    b = makeWall([0, 0], [3, 0])
  const level = { ...blank().levels[0], miter: true, entities: [a, b] }
  expect(wallRing(a, level)[1][0]).toBe(0)
  expect(wallRing(b, level)[0][0]).toBe(0)
  expect(joints({ ...level, entities: [a, b, makeWall([0, 0], [0, 2])] }).size).toBe(0)
  expect(joints({ ...level, entities: [a, makeWall([0, 0], [-2, 0.01])] }).size).toBe(0)
})
test('computed exterior and interior finish areas use the respective cut face lengths', () => {
  const { project, level } = mixed()
  for (const wall of walls(level)) wall.back = 'chalk'
  const expected = walls(level).reduce((sum, w) => {
    const [a, b] = wallRing(w, level)
    return sum + Math.hypot(b[0] - a[0], b[1] - a[1]) * level.height
  }, 0)
  const counts = metrics(project).quantities
  expect(counts.get('lime')).toBeCloseTo(expected, 4)
  expect(counts.get('chalk')).toBeLessThan(expected)
})
