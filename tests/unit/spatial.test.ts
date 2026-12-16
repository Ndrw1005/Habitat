import { expect, test } from 'vitest'
import { nearWalls, rectangle, spatialIndex } from '../../src/model/spatial'
import { blank, makeWall, makeItem } from '../../src/model/catalog'
import { issues } from '../../src/model/analysis'
import { box, footprint, totalArea } from '../../src/model/geometry'
import pc from 'polygon-clipping'

test('spatial queries match inclusive brute force, even for crossing walls and ties', () => {
  const list = Array.from({ length: 250 }, (_, i) =>
    rectangle(box([i % 17, (i * 7) % 23], 1 + (i % 4), 0.75, i * 13)),
  )
  const get = spatialIndex(list, (e) => e)
  for (const [k, r] of list.entries()) {
    const expected = list.filter(
      (q, j) =>
        k < j && q.left <= r.right && q.right >= r.left && q.top <= r.bottom && q.bottom >= r.top,
    )
    expect(get(r, k)).toEqual(expected)
  }
  const l = blank().levels[0],
    a = makeWall([-400, 0], [400, 0]),
    b = makeWall([0, -500], [0, 500])
  l.entities = [a, b, makeWall([1, 1], [20, 20])]
  expect(nearWalls(l, [0, 0], 1)).toHaveLength(3)
  expect(nearWalls(l, [0, 0], 0.01)).toEqual([a, b])
  expect(nearWalls({ ...l, entities: [b] }, [0, 0], 0.01)).toEqual([b])
})
test('the overlap report retains exact polygon and height checks in source order', () => {
  const p = blank(),
    l = p.levels[0]
  const items = Array.from({ length: 120 }, (_, i) =>
    makeItem('chair', [(i % 8) * 0.475, ((i * 3) % 13) * 0.46], {
      z: i % 7 === 0 ? 3 : 0,
      r: i * 7,
      w: 0.56,
      d: 0.66,
    }),
  )
  l.entities = items
  const all = items.flatMap((a, i) =>
    items
      .slice(i + 1)
      .flatMap((b) =>
        a.z === b.z && totalArea(pc.intersection([footprint(a, l)], [footprint(b, l)])) > 0.025
          ? [a.id]
          : [],
      ),
  )
  expect(all.length).toBeGreaterThan(20)
  expect(issues(p).map((v) => v.id)).toEqual(all)
})
