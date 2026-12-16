import { test, expect } from 'vitest'
import { blank, makeWall, makeOpening, makeItem } from '../../src/model/catalog'
import { type Shade, openings } from '../../src/model/schema'
import { box } from '../../src/model/geometry'
import { merge, decode } from '../../src/model/operations'
import { openingSolids } from '../../src/model/openings'
import { baseline, evaluateShade, suggestedSide, facing, sunTable } from '../../src/model/shading'
import { travelStudy } from '../../src/model/motion'
import { headroom } from '../../src/model/headroom'
import { dxf } from '../../src/io/exchange'
function fixture() {
  const p = blank(),
    l = p.levels[0]
  p.site.latitude = 45
  p.sun.day = 81
  const w = makeWall([-3, 2], [3, 2]),
    o = makeOpening(w.id, 0.5, 'window', { w: 2, h: 2, z: 0.55, frame: 0.05, style: 'fixed' })
  const shade: Shade = { depth: 0.95, extra: 0.4, gap: 0.05, fins: false, reverse: false, mat: 'coal' }
  l.entities = [
    w,
    o,
    ...box([0, 0], 6, 4)
      .map((v, i, a) => makeWall(v, a[(i + 1) % 4]))
      .filter((_, i) => i !== 2),
  ]
  return { p: decode(p), l, w, o, shade }
}
test('equinox at 45 degrees, the horizontal overhang shades to mid-height at solar noon', () => {
  const { p, l, w, o, shade } = fixture()
  expect(suggestedSide(l, w, o)).toEqual({ reverse: false, ambiguous: false })
  expect(facing(p, w, false)).toBeCloseTo(180)
  const data = baseline(p, 0, o.id, false)
  const result = evaluateShade(data, o, w.t, shade, 800, 0.5)
  const noon = result[0].times[24]
  // Both vertical and normal direction cosines are cos(hour angle)/sqrt(2).
  // Half the aperture remains, with a subcell lateral shift at 12:15.
  expect(noon.time).toBe(12.25)
  expect(noon.lit).toBeCloseTo(0.5, 3)
  expect(noon.shaded).toBeCloseTo(
    (1.9 ** 2 * 0.5 * 0.8 * 0.5 * Math.cos(Math.PI / 48)) / Math.sqrt(2),
    4,
  )
  expect(noon.available).toBeGreaterThan(0.9)
  expect(result[0].after).toBeLessThan(result[0].before)
  expect(result[0].times[0].shaded).toBe(0)
  const fins = evaluateShade(data, o, w.t, { ...shade, fins: true }, 800, 0.5)
  expect(fins[0].after).toBeLessThan(result[0].after)
  expect(sunTable(result, 800, 0.5).trim().split('\r\n')).toHaveLength(1 + 48 * 4)
})
test('shade depth and solar coefficients respond independently of stored canopy, orientation and external blockers', () => {
  const { p, w, o, shade } = fixture()
  const energy = () => evaluateShade(baseline(p, 0, o.id, false), o, w.t, shade, 800, 0.5)[0]
  const start = energy()
  p.levels[0].entities = p.levels[0].entities.map((e) => (e.id === o.id ? { ...o, shade } : e))
  expect(energy().before).toBeCloseTo(start.before)
  expect(dxf(p, 0)).toContain('SUNSHADE')
  const dark = evaluateShade(baseline(p, 0, o.id, false), o, w.t, shade, 800, 0)[0]
  expect(dark.after).toBe(0)
  expect(dark.times[24].lit).toBeCloseTo(0.5)
  p.site.north = 180
  expect(energy().before).toBe(0)
  p.site.north = 0
  p.levels[0].entities.push(makeItem('block', [0, 3], { w: 6, d: 0.4, h: 6, z: 0 }))
  expect(energy().times[24].available).toBe(0)
})
test('a reversed wall merge keeps the shade on its physical side', () => {
  const { w, o, l, shade } = fixture()
  const second = makeWall([6, 2], [3, 2])
  l.entities = [second, w, { ...o, shade }]
  const combined = merge(l, second, w)
  const next = openings(combined)[0]
  expect(next.shade?.reverse).toBe(true)
  const host = combined.entities.find((q) => q.type === 'wall')!
  expect(
    openingSolids(next, host)
      .find((v) => v.role === 'shade')!
      .ring.every((q) => q[1] > 2),
  ).toBe(true)
})
test('tight fins can interfere with the panel on the same opening', () => {
  const { l, o, shade } = fixture()
  const door = {
    ...o,
    type: 'door' as const,
    style: 'single' as const,
    z: 0,
    frame: 0.04,
    shade: { ...shade, extra: 0, fins: true },
  }
  l.entities = l.entities.map((e) => (e.id === o.id ? door : e))
  expect(travelStudy(l, door)?.conflicts.map((v) => v.id)).toContain(door.id)
  const clear = { ...door, shade: { ...door.shade, extra: 0.25 } }
  const revised = { ...l, entities: l.entities.map((e) => (e.id === o.id ? clear : e)) }
  expect(travelStudy(revised, clear)?.conflicts).toEqual([])
})
test('a canopy over the outside flight is measured relative to each tread', () => {
  const { p, w, o, shade } = fixture()
  const stair = makeItem('stair', [0, 2.64], {
    d: 4,
    w: 1,
    count: 15,
    flight: 'Straight',
    h: 3,
    z: 0,
    r: 90,
  })
  p.levels[0].entities = [w, { ...o, shade }, stair]
  const gap = headroom(p, 0, stair)[7].nearest!
  expect(gap.face.kind).toBe('Sunshade')
  expect(gap.gap).toBeCloseTo(2.6 - (8 * 3) / 15)
})
