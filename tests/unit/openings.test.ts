import { test, expect } from 'vitest'
import { makeOpening, makeWall, blank } from '../../src/model/catalog'
import { dist, precise, area, wallPrisms } from '../../src/model/geometry'
import {
  chooseStyle,
  leaves,
  glazed,
  assembly,
  openingSolids,
  visibleLeaves,
  partRing,
} from '../../src/model/openings'
import { doorStyles, windowStyles, openings } from '../../src/model/schema'
import { decode, merge } from '../../src/model/operations'
import { lanternStudio } from '../../src/model/lantern'
import { projection, elevationView } from '../../src/model/drawings'
import { obstructions } from '../../src/model/shadows'
import { issues, metrics } from '../../src/model/analysis'
import { schedules, dxf } from '../../src/io/exchange'

test('every moving assembly keeps positive bounded parts, including open leaves and mirrored frames', () => {
  for (const type of ['door', 'window'] as const) {
    for (const style of type === 'door' ? doorStyles : windowStyles) {
      for (const open of [0, 0.22, 0.65, 1]) {
        const o = makeOpening('wall', 0.5, type, {
          style,
          w: 2.2,
          open,
          glazing: 'smoke',
          reverse: true,
          flip: true,
        })
        const parts = assembly(o, 0.18)
        expect(parts.some((v) => v.mat === 'smoke')).toBe(glazed(o))
        for (const v of parts) {
          expect(v.h).toBeGreaterThan(0)
          expect(v.base).toBeGreaterThanOrEqual(0)
          expect(v.base + v.h).toBeLessThanOrEqual(o.h + 1e-6)
          expect(area(partRing(v))).toBeGreaterThan(0)
        }
      }
    }
  }
})
test('folding leaf lengths remain constant and alternate sides of the track without detaching', () => {
  const o = makeOpening('wall', 0.5, 'door', { style: 'folding', w: 4, panels: 6 })
  const n = o.panels!
  for (const progress of [0, 0.5, 1]) {
    const parts = leaves(o, 0.2, progress)
    expect(parts).toHaveLength(n)
    for (const [j, v] of parts.entries()) {
      expect(dist(v.a, v.b)).toBeCloseTo((o.w - 2 * o.frame) / n, 8)
      if (j) expect(v.a).toEqual(parts[j - 1].b)
    }
    expect(parts.at(-1)!.b[1]).toBeCloseTo(0)
    if (progress === 1) expect(parts.at(-1)!.b[0] - parts[0].a[0]).toBeLessThan(0.52)
  }
  expect(assembly(o, 0.2, true).every((v) => v.role === 'frame')).toBe(true)
})
test('hinge and projection orientation are preserved on merging reversed hosts', () => {
  const p = blank(),
    l = p.levels[0],
    a = makeWall([-2, 0], [0, 0]),
    b = makeWall([5, 0], [0, 0])
  for (const style of ['bay', 'single', 'folding', 'pocket', 'sliding'] as const) {
    const o = makeOpening(b.id, 0.4, style === 'bay' ? 'window' : 'door', { style, w: 1.6, open: 0.63 })
    l.entities = [a, b, o]
    const prior = openingSolids(o, b).filter((v) => ['panel', 'glass'].includes(v.role))
    const level = merge(l, a, b),
      wall = level.entities.find((e) => e.type === 'wall')!
    const after = openingSolids(openings(level)[0], wall).filter((v) =>
      ['panel', 'glass'].includes(v.role),
    )
    expect(after.map((v) => v.ring.map(precise))).toEqual(prior.map((v) => v.ring.map(precise)))
  }
})
test('pocket leaves retract, sliders pass one another, high windows retain a usable sill', () => {
  const o = makeOpening('wall', 0.5, 'door', { style: 'pocket', open: 1 })
  expect(visibleLeaves(o, 0.17)).toHaveLength(0)
  expect(assembly(o, 0.2).some((v) => v.role === 'panel')).toBe(false)
  const [a, b] = leaves({ ...o, style: 'sliding' }, 0.2)
  expect(a.a[0]).toBeCloseTo(b.a[0])
  expect(a.a[1]).toBeGreaterThan(b.a[1])
  const high = chooseStyle(makeOpening('wall', 0.5, 'window'), 'clerestory', 3.1)
  expect(high.h + high.z).toBeCloseTo(2.9)
  expect(high.z).toBeGreaterThan(2)
})
test('a moving leaf alters projected faces and direct-sun blockers independently of the wall cut', () => {
  const p = blank(),
    w = makeWall([-3, 0], [3, 0]),
    o = makeOpening(w.id, 0.5, 'door', { mat: 'teak' })
  const closed = { ...p.levels[0], entities: [w, o] },
    opened = { ...closed, entities: [w, { ...o, open: 1 }] }
  const q = { ...p, levels: [closed] },
    r = { ...p, levels: [opened] }
  expect(wallPrisms(closed, w)).toEqual(wallPrisms(opened, w))
  expect(obstructions(q, closed)).not.toEqual(obstructions(r, opened))
  expect(elevationView(q, 0).faces).not.toEqual(elevationView(r, 0).faces)
  expect(projection(r, 0, 0.5).some((f) => f.mat === 'teak')).toBe(true)
  expect(projection(q, 0, 0.5).some((f) => f.mat === 'teak')).toBe(false)
})
test('Lantern Studio exports the panel paths, glazing, rough dimensions and configuration', () => {
  const p = decode(lanternStudio()),
    o = openings(p.levels[0])[0]
  expect(issues(p)).toEqual([])
  expect(metrics(p).net).toBeGreaterThan(55)
  expect(dxf(p, 0)).toContain('OPENING_PANEL')
  expect(schedules(p)).toContain('"folding","6","79","Smoke glass"')
  expect(schedules(p)).toContain('"bay","3","","Bronze glazing","0.86"')
  for (const bad of [
    { open: -1 },
    { open: 1.05 },
    { panels: 5 },
    { bayDepth: 12 },
    { glazing: 'unknown' },
  ]) {
    const q = structuredClone(p)
    Object.assign(
      q.levels[0].entities.find((v) => v.id === o.id)!,
      bad,
    )
    expect(() => decode(q)).toThrow()
  }
})
