import { test, expect } from 'vitest'
import { makeWall, makeOpening, blank } from '../../src/model/catalog'
import { decode, newLevel } from '../../src/model/operations'
import { openings } from '../../src/model/schema'
import {
  applyType,
  addType,
  makeType,
  typeIn,
  overrides,
  instances,
  reviseType,
  exportType,
  importType,
} from '../../src/model/openingTypes'
import { schedules } from '../../src/io/exchange'

function example() {
  const p = blank()
  const a = makeWall([0, 0], [6, 0])
  const o = makeOpening(a.id, 0.5, 'window', { w: 2, glazing: 'smoke', flip: true })
  p.levels[0].entities = [a, o]
  const t = makeType(o, 'West bay')
  return { p: addType(p, t, o), t }
}
test('changing a type crosses levels without moving instances or erasing dimensions and finishes', () => {
  const { p, t } = example()
  const q = newLevel(p, 0, 'copy')
  const [a, b] = instances(q, t.id)
  expect(a.id).not.toEqual(b.id)
  b.mat = 'oak'
  b.w = 1.6
  expect(overrides(b, t)).toEqual(['w', 'mat'])
  const revised = { ...t, mat: 'brick', w: 2.3, h: 1.2, frame: 0.09 }
  const updated = decode(reviseType(q, revised))
  const [c, d] = instances(updated, t.id)
  expect(c).toMatchObject({
    w: 2.3,
    mat: 'brick',
    h: 1.2,
    frame: 0.09,
    id: a.id,
    host: a.host,
    flip: true,
  })
  expect(d).toMatchObject({
    w: 1.6,
    mat: 'oak',
    h: 1.2,
    frame: 0.09,
    id: b.id,
    host: b.host,
    flip: true,
  })
  expect(schedules(updated)).toContain('"West bay"')
  expect(instances(decode(reviseType(q, revised, true)), t.id)[1]).toMatchObject({
    w: 2.3,
    mat: 'brick',
  })
  expect(() => decode(reviseType(q, { ...t, h: 3 }))).toThrow(/above wall/)
  expect(openings(q.levels[0])[0].h).toBe(1.55)
  expect(typeIn(p, t.id)).toBe(t)
})
test('portable definitions carry only referenced materials and never replace a local finish', () => {
  const { p, t } = example()
  const raw = JSON.parse(exportType(p, t))
  expect(Object.keys(raw.materials).sort()).toEqual(['coal', 'smoke'])
  expect(JSON.stringify(raw)).not.toContain(p.id)
  const target = blank()
  target.materials.coal.color = '#123abc'
  const copy = importType(target, raw)
  expect(copy.t.id).not.toBe(t.id)
  expect(copy.t.mat).not.toBe(t.mat)
  expect(copy.project.materials.coal.color).toBe('#123abc')
  expect(copy.project.materials[copy.t.mat]).toEqual(p.materials.coal)
  expect(copy.t.glazing).toBe('smoke')
  expect(() => importType(target, { ...raw, materials: {} })).toThrow()
  expect(() => importType(target, { ...raw, definition: { ...t, style: 'pocket' } })).toThrow()
  expect(() => decode({ ...p, openingTypes: [] })).toThrow()
})
test('door types keep hinge, direction, open fraction and host data instance-specific', () => {
  const door = makeOpening('wall', 0.3, 'door', { reverse: true, open: 0.65 })
  const t = makeType({ ...door, style: 'folding', panels: 6, w: 3.4 }, 'Loggia')
  expect(applyType(door, t)).toMatchObject({
    style: 'folding',
    panels: 6,
    w: 3.4,
    reverse: true,
    open: 0.65,
    u: 0.3,
  })
  expect(() => applyType(makeOpening('wall', 0.5, 'window'), t)).toThrow()
})
