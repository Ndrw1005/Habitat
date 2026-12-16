import { test, expect } from 'vitest'
import { blank, makeWall, makeOpening, makeItem } from '../../src/model/catalog'
import { decode, remove } from '../../src/model/operations'
import { box, geometry } from '../../src/model/geometry'
import { type RoomTag } from '../../src/model/schema'
import { areaSummary, connections, toSquareMetres } from '../../src/model/program'
import { schedules } from '../../src/io/exchange'
function house() {
  const p = blank(),
    l = p.levels[0],
    pts = box([0, 0], 8, 4)
  const shell = pts.map((v, i) => makeWall(v, pts[(i + 1) % 4]))
  const divider = makeWall([0, -2], [0, 2])
  const west: RoomTag = {
    id: 'west',
    name: 'West',
    p: [-2, 0],
    type: 'room',
    function: 'Work',
    target: 17,
    usage: 'Interior',
    mat: 'oak',
  }
  const east: RoomTag = { ...west, id: 'east', name: 'East', p: [2, 0], target: 10, function: 'Living' }
  const entry = makeOpening(shell[1].id, 0.5, 'door')
  const link = makeOpening(divider.id, 0.5, 'door')
  l.entities = [...shell, divider, west, east, entry, link, makeOpening(shell[3].id, 0.5, 'window')]
  return { p, l, entry, link, east, west }
}
test('each target contributes its own shortfall without surplus canceling a deficit', () => {
  const { p, l, east, west } = house()
  const room = 3.8 * 3.8
  const report = areaSummary(geometry(l).rooms)
  expect(report.area).toBeCloseTo(room * 2)
  expect(report.target).toBe(27)
  expect(report.shortfall).toBeCloseTo(17 - room)
  expect(report.groups.get('Work')).toBeCloseTo(room)
  expect(toSquareMetres(500, 'ft')).toBeCloseTo(46.45152)
  expect(decode(p).levels[0].entities).toContainEqual(west)
  const outside = {
    ...l,
    entities: l.entities.map((v) => (v === east ? { ...east, usage: 'Outside' as const } : v)),
  }
  expect(areaSummary(geometry(outside).rooms).target).toBe(17)
})
test('door depth is a shortest chain, ignoring windows, voids and doors across an open cut', () => {
  const { l, entry, link, east } = house()
  const graph = connections(l)
  const room = geometry(l).rooms.find((r) => r.tag?.id === 'west')!
  expect(graph.depth.get(room)).toBe(2)
  expect(graph.links).toHaveLength(2)
  expect(connections(remove(l, [entry.id])).depth.size).toBe(0)
  expect(connections(remove(l, [link.id])).depth.size).toBe(1)
  const cut = makeItem('void', [0.6, 0], { w: 1, d: 2 })
  expect(connections({ ...l, entities: [...l.entities, cut] }).links).toHaveLength(1)
  const changed = (usage: RoomTag['usage']) => ({
    ...l,
    entities: l.entities.map((e) => (e === east ? { ...east, usage } : e)),
  })
  expect(connections(changed('Void')).links).toHaveLength(0)
  expect(connections(changed('Outside')).links).toHaveLength(1)
})
test('CSV keeps signed variances numeric and escapes formula-like labels', () => {
  const { p, west } = house()
  west.name = '=A1'
  const lines = schedules(p).split('\r\n')
  expect(lines.every((line) => line.split('","').length === 21)).toBe(true)
  expect(lines[1]).toContain('"\'=A1"')
  expect(lines[1]).toContain('"17.000","-2.560","2"')
  const raw = structuredClone(p)
  const entry = raw.levels[0].entities.find((v) => v.id === 'west')
  if (entry?.type === 'room') entry.target = -2
  expect(() => decode(raw)).toThrow()
})
