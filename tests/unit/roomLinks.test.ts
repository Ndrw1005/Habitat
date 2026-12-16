import { expect, test } from 'vitest'
import { blank, makeWall, makeItem } from '../../src/model/catalog'
import { walls, type RoomTag, type P } from '../../src/model/schema'
import { box, geometry, contains, add } from '../../src/model/geometry'
import { unplacedRooms, placeRoom, followRooms } from '../../src/model/roomLinks'
import { resolveLinks } from '../../src/model/links'
import { issues, metrics } from '../../src/model/analysis'
import { decode, remove, shift, replaceLevel, changed } from '../../src/model/operations'

function tag(id: string, p: P): RoomTag {
  return {
    type: 'room',
    id,
    name: id,
    p,
    mat: 'cedar',
    usage: 'Interior',
    ceiling: { height: 2.55, mat: 'lime' },
    target: 20,
    function: 'Work',
  }
}
function studio(two = false) {
  const p = blank()
  const l = p.levels[0],
    corners = box([0, 0], 12, 6)
  l.entities = corners.map((a, i) => makeWall(a, corners[(i + 1) % 4]))
  const partition = makeWall([0, -3], [0, 3])
  const a = tag('West', [-2, 0]),
    b = tag('East', [2, 0])
  if (two) l.entities.push(partition, a, b)
  else l.entities.push(a)
  return { p, l, a, b, partition }
}
test('a large partition move keeps both identities and all finishes on their original sides', () => {
  const { l, p, partition, a, b } = studio(true)
  const next = decode(resolveLinks(p, replaceLevel(p, 0, shift(l, [partition.id], [-4, 0]))))
  const rooms = geometry(next.levels[0]).rooms.sort((a, b) => a.p[0] - b.p[0])
  expect(rooms[0].tag).toEqual({ ...a, p: rooms[0].p })
  expect(rooms[1].tag).toEqual(b)
  expect(rooms[0].area).toBeCloseTo(1.8 * 5.8)
  expect(rooms[1].area).toBeCloseTo(9.8 * 5.8)
  expect(metrics(next).net).toBeCloseTo(metrics(p).net)
  expect(a.p).toEqual([-2, 0])
})
test('wall-only translation preserves rooms without geographic overlap, even with reversed walls', () => {
  const { l } = studio(true)
  const shifted = shift(
    l,
    walls(l).map((w) => w.id),
    [100, -30],
  )
  const after = followRooms(l, shifted)
  expect(unplacedRooms(after)).toEqual([])
  for (const r of geometry(after).rooms) {
    expect(r.tag?.id).toBe(r.p[0] < 100 ? 'West' : 'East')
    expect(contains(r.tag!.p, r.poly)).toBe(true)
  }
})
test('a void covering a marker moves the label onto clear floor, while a pin stays fixed', () => {
  const { l, a } = studio()
  const withHole = { ...l, entities: [...l.entities, makeItem('void', a.p, { w: 1, d: 2 })] }
  const next = followRooms(l, withHole)
  expect(geometry(next).rooms[0].tag?.name).toBe('West')
  expect(geometry(next).rooms[0].area).toBeCloseTo(11.8 * 5.8 - 2)
  const pinned = changed(withHole, [{ ...a, follow: false }])
  expect(followRooms(l, pinned)).toBe(pinned)
  expect(unplacedRooms(pinned)).toHaveLength(1)
})
test('a merge preserves unresolved data for an explicit, reversible placement preview', () => {
  const { l, p, partition } = studio(true)
  const next = decode(resolveLinks(p, replaceLevel(p, 0, remove(l, [partition.id]))))
  const merged = next.levels[0]
  const lost = unplacedRooms(merged)
  expect(lost).toHaveLength(1)
  expect(lost[0].unplaced).toBe(true)
  expect(issues(next).some((i) => i.id === lost[0].id)).toBe(true)
  expect(() => placeRoom(merged, lost[0], geometry(merged).rooms[0])).toThrow()
  const divided = followRooms(merged, { ...merged, entities: [...merged.entities, partition] })
  const target = geometry(divided).rooms.find((r) => !r.tag)!
  const placed = placeRoom(divided, lost[0], target)
  expect(unplacedRooms(placed)).toEqual([])
  expect(geometry(placed).rooms.find((r) => r.tag?.id === lost[0].id)?.tag?.ceiling).toEqual(
    lost[0].ceiling,
  )
  expect(unplacedRooms(divided)).toEqual(lost)
})
test('split through a centered label is ambiguous, split to one side follows the original point', () => {
  const { l, a, partition } = studio()
  const centered = changed(l, [{ ...a, p: [0, 0] }])
  expect(
    unplacedRooms(followRooms(centered, { ...centered, entities: [...centered.entities, partition] })),
  ).toHaveLength(1)
  const clear = followRooms(l, { ...l, entities: [...l.entities, partition] })
  expect(geometry(clear).rooms.find((r) => r.tag)?.p[0]).toBeLessThan(0)
})
test('opening a room retains its metadata, while intentional marker moves and nonstructural edits are left alone', () => {
  const { l, a } = studio()
  expect(unplacedRooms(followRooms(l, remove(l, [walls(l)[0].id])))[0]).toMatchObject({
    ...a,
    unplaced: true,
  })
  const moved = changed(l, [{ ...a, p: add(a.p, [1, 1]) }])
  expect(followRooms(l, moved)).toBe(moved)
  const room = geometry(moved).rooms[0]
  expect(room.tag?.p).toEqual([-1, 1])
})
