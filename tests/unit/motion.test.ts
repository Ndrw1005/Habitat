import { test, expect } from 'vitest'
import { blank, makeWall, makeOpening, makeItem } from '../../src/model/catalog'
import { wallPrisms, box, totalArea } from '../../src/model/geometry'
import { openings, doorStyles, type Opening } from '../../src/model/schema'
import { straightGap, travelStudy, sweep } from '../../src/model/motion'
import { circulation } from '../../src/model/circulation'
import { samples } from '../../src/model/examples'
import { operable } from '../../src/model/openings'

function fixture(opts: Partial<Opening> = {}) {
  const p = blank(),
    l = p.levels[0],
    ring = box([0, 0], 7, 5)
  const w = makeWall([0, -2.5], [0, 2.5])
  const o = makeOpening(w.id, 0.5, 'door', { w: 1.2, ...opts })
  l.entities = [...ring.map((v, i) => makeWall(v, ring[(i + 1) % 4])), w, o]
  return { l, w, o }
}
test('straight gaps account for two jambs, projected panel thickness, tracks and concealed pockets', () => {
  for (const style of doorStyles) {
    const { o } = fixture({ style })
    expect(straightGap(o, 0.2).width).toBeCloseTo(0, 5)
    const full = straightGap(o, 0.2, 1).width
    if (style === 'single') expect(full).toBeCloseTo(1.2 - 0.11 - 0.0275)
    if (style === 'double') expect(full).toBeCloseTo(1.2 - 0.11 - 0.055)
    if (style === 'pocket') expect(full).toBeCloseTo(1.2 - 0.11)
    if (style === 'sliding') expect(full).toBeCloseTo((1.2 - 0.11) / 2)
    if (style === 'folding') expect(full).toBeLessThan(1.2 - 0.11)
    expect(full).toBeGreaterThan(0.5)
    expect(straightGap({ ...o, flip: true, reverse: true }, 0.2, 1).width).toBeCloseTo(full)
  }
})
test('a door strike is detected through its sweep at the matching height, on the hinged side only', () => {
  const { w, l, o } = fixture()
  const q = makeItem('chair', [-0.62, -0.04], { w: 0.3, d: 0.3 })
  l.entities.push(
    q,
    makeItem('beam', q.p, { z: 2.7, h: 0.3 }),
    makeItem('chair', [0.7, -0.08], { w: 0.35, d: 0.22 }),
  )
  const study = travelStudy(l, o)!
  expect(study.failed).toBe(false)
  expect(study.conflicts.map((v) => v.id)).toEqual([q.id])
  expect(totalArea(study.travel)).toBeCloseTo((Math.PI * 1.09 ** 2) / 4 + 0.055 * 1.09, 1)
  expect(travelStudy(l, { ...o, flip: true })!.conflicts[0].id).not.toBe(q.id)
  expect(wallPrisms(l, w)).toHaveLength(3)
})
test('route fields distinguish a closed door from an unobstructed jamb and a half-width slider', () => {
  for (const style of ['single', 'sliding', 'folding', 'pocket'] as const) {
    const { l } = fixture({ style })
    const run = (mode: 'Clear frames' | 'Fully open' | 'As drawn', width = 0.75) =>
      circulation(l, width, true, [-2, 0], [2, 0], mode).route.length
    expect(run('Clear frames')).toBeGreaterThan(0)
    expect(run('As drawn')).toBe(0)
    if (style === 'sliding') {
      expect(run('Fully open')).toBe(0)
      expect(run('Fully open', 0.4)).toBeGreaterThan(0)
    } else expect(run('Fully open')).toBeGreaterThan(0)
  }
})
test('travel polygons are valid for moving panels in every example including oblique hosts', () => {
  for (const make of samples)
    for (const l of make().levels) {
      for (const o of openings(l).filter(operable)) {
        const result = travelStudy(l, o)!
        expect(result.failed, make.name + ' ' + o.style).toBe(false)
        expect(totalArea(result.travel)).toBeGreaterThan(0.01)
      }
    }
  for (const n of [2, 4, 6, 8] as const) {
    const { o, w } = fixture({ style: 'folding', panels: n, w: 3.6 })
    expect(totalArea(sweep(o, w))).toBeGreaterThan(0.25)
  }
})
