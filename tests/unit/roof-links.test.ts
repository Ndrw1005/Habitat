import { test, expect } from 'vitest'
import { blank, makeWall } from '../../src/model/catalog'
import { roofOver } from '../../src/model/roofLinks'
import { resolveLinks } from '../../src/model/links'
import {
  cloneSet,
  decode,
  merge,
  shift,
  split,
  remove,
  replaceLevel,
  changed,
} from '../../src/model/operations'
import { type Roof, type Level, walls } from '../../src/model/schema'
import { box } from '../../src/model/geometry'
function fixture(r = 0) {
  const p = blank()
  const ws = box([2, -1], 8, 5, r).map((a, i, v) => makeWall(a, v[(i + 1) % 4]))
  const roof = roofOver(ws)
  roof.skylight = { w: 2, d: 1, x: 1.45, y: 0 }
  const l = p.levels[0]
  l.entities = [...ws, roof]
  const run = (after: Level) => decode(resolveLinks(p, replaceLevel(p, 0, after))).levels[0]
  return { ws, l, roof, run }
}
function cover(l: Level) {
  return l.entities.find((e): e is Roof => e.type === 'roof')!
}
test('move wall axes without stretching the skylight, retain position relative to permitted travel', () => {
  const { l, roof, ws, run } = fixture()
  const next = cover(run(shift(l, [ws[1].id], [2, 0])))
  expect(next.w).toBeCloseTo(10)
  expect(next.p).toEqual([3, -1])
  expect(next.skylight!.x).toBeCloseTo(1.95)
  expect(next.skylight!.w).toBe(2)
  expect(roof.w).toBe(8)
  expect(() => run(shift(l, [ws[1].id], [-6, 0]))).toThrow(/skylight/)
  expect(() => run(shift(l, [roof.id], [0.5, 0.5]))).toThrow(/detach/)
  expect(
    cover(
      run(
        shift(
          l,
          l.entities.map((e) => e.id),
          [1, 2],
        ),
      ),
    ).p,
  ).toEqual([3, 1])
})
test('the editable ridge axis drives the bounding rectangle even on a rotated plan', () => {
  const { roof, run, l } = fixture(23)
  expect(roof.r).toBeCloseTo(23, 4)
  expect(roof.w).toBeCloseTo(8, 4)
  const turned = cover(run(changed(l, [{ ...roof, r: roof.r + 90 }])))
  expect(turned.w).toBeCloseTo(5, 4)
  expect(turned.d).toBeCloseTo(8, 4)
})
test('split, merge, delete and paste translate or safely detach links', () => {
  const { ws, l, run, roof } = fixture()
  const next = run(split(l, ws[1]))
  expect(cover(next).follow).toHaveLength(5)
  expect(cover(run(merge(next, walls(next)[1], walls(next).at(-1)!))).follow).toHaveLength(4)
  expect(
    cover(
      run(
        remove(
          l,
          ws.slice(0, 3).map((w) => w.id),
        ),
      ),
    ).follow,
  ).toBeUndefined()
  const copy = run({ ...l, entities: cloneSet(l.entities, [7, 0]) })
  expect(cover(copy).follow).toEqual(walls(copy).map((w) => w.id))
  expect((cloneSet([roof])[0] as Roof).follow).toBeUndefined()
  const p = blank()
  p.levels[0] = changed(l, [{ ...roof, follow: [ws[0].id, 'ghost'] }])
  expect(() => decode(p)).toThrow(/wall reference/)
})
