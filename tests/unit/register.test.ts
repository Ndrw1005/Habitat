import { test, expect } from 'vitest'
import { blank, makeWall, makeOpening } from '../../src/model/catalog'
import { openingMarks, setMarks } from '../../src/model/marks'
import { resolveLinks } from '../../src/model/links'
import { remove, replaceLevel, newLevel, decode, split } from '../../src/model/operations'
import { dxf, schedules } from '../../src/io/exchange'
import { openings } from '../../src/model/schema'

function fixture() {
  const p = blank(),
    l = p.levels[0],
    w = makeWall([-7, 1], [7, 1])
  const a = makeOpening(w.id, 0.16, 'door'),
    b = makeOpening(w.id, 0.4, 'door'),
    c = makeOpening(w.id, 0.85, 'window')
  l.entities = [w, a, b, c]
  return { p, l, w, a, b, c }
}
test('deleting an earlier opening and then adding on copied levels preserves legacy marks and counter state', () => {
  const { p, l, a, b, c } = fixture()
  expect(openingMarks(p).get(b.id)).toBe('D02')
  const deleted = decode(resolveLinks(p, replaceLevel(p, 0, remove(l, [a.id]))))
  expect(openingMarks(deleted).get(b.id)).toBe('D02')
  expect(p.register).toBeUndefined()
  const copy = decode(resolveLinks(deleted, newLevel(deleted, 0, 'copy')))
  expect([...openingMarks(copy).values()]).toEqual(['D02', 'W01', 'D03', 'W02'])
  const upper = copy.levels[1]
  const returned = decode(resolveLinks(copy, { ...copy, levels: [copy.levels[0]] }))
  const reissued = decode(resolveLinks(returned, newLevel(returned, 0, 'copy')))
  expect(openingMarks(reissued).get(c.id)).toBe('W01')
  expect([...openingMarks(reissued).values()]).toEqual(['D02', 'W01', 'D04', 'W03'])
  expect(openings(upper)[0].id).not.toBe(openings(reissued.levels[1])[0].id)
})
test('custom marks survive host changes, project I/O and filtered export', () => {
  const { p, l, a, b, w } = fixture()
  const named = setMarks(
    p,
    new Map([
      [a.id, ' 入口-ｂ '],
      [b.id, 'D03'],
    ]),
  )
  const next = decode(resolveLinks(named, replaceLevel(named, 0, split(l, w, 0.65))))
  expect(openingMarks(next).get(a.id)).toBe('入口-B')
  const csv = schedules(next, new Set([a.id]))
  expect(csv.split('\r\n')).toHaveLength(2)
  expect(csv).toContain('入口-B')
  expect(dxf(next, 0)).toContain('\\U+5165\\U+53E3-B')
  const fresh = resolveLinks(next, newLevel(next, 0, 'copy'))
  expect([...openingMarks(fresh).values()]).toContain('D04')
  expect(openingMarks(setMarks(next, new Map([[a.id, '']]))).get(a.id)).toBe('D01')
})
test('refuse duplicate, reserved, unsafe or stale labels without editing the source', () => {
  const { p, a, b } = fixture()
  expect(() =>
    setMarks(
      p,
      new Map([
        [a.id, 'A-1'],
        [b.id, 'a-1'],
      ]),
    ),
  ).toThrow(/reserved/)
  expect(() => setMarks(p, new Map([[a.id, 'D02']]))).toThrow(/reserved/)
  expect(() => setMarks(p, new Map([[a.id, '=1']]))).toThrow(/12/)
  const bad = setMarks(p, new Map([[a.id, 'AX']]))
  bad.register!.rows.pop()
  expect(() => decode(bad)).toThrow(/register/)
  expect(p.register).toBeUndefined()
})
