import { test, expect } from 'vitest'
import { blank, makeRoof, makeItem } from '../../src/model/catalog'
import { roofHeight, roofPanels, roofEdges } from '../../src/model/roofs'
import { roofFaces, totalArea, polyArea, rot, rad } from '../../src/model/geometry'
import { headroom, shortfall } from '../../src/model/headroom'
import { dxf } from '../../src/io/exchange'
import { decode } from '../../src/model/operations'
import { projection } from '../../src/model/drawings'
import { roofTypes } from '../../src/model/schema'

test('two pitches measured along the short span have independent areas and a continuous break', () => {
  for (const shape of ['mansard', 'gambrel'] as const) {
    const r = makeRoof([0, 0], 10, 6, { shape, pitch: 60, upperPitch: 30, breakRatio: 1 / 3, over: 0 })
    const lower = shape === 'mansard' ? 60 - 8 * 4 : 20
    expect(roofPanels(r).reduce((sum, q) => sum + q.area, 0)).toBeCloseTo(
      lower * 2 + ((60 - lower) * 2) / Math.sqrt(3),
      7,
    )
    expect(roofHeight(r, [0, 2])).toBeCloseTo(Math.sqrt(3), 8)
    expect(roofHeight(r, [0, 0])).toBeCloseTo(Math.sqrt(3) + 2 / Math.sqrt(3), 8)
    expect(roofHeight(r, [5, 0])).toBeCloseTo(shape === 'gambrel' ? roofHeight(r, [0, 0]) : 0)
    expect(roofFaces(r)).toHaveLength(shape === 'mansard' ? 8 : 4)
    expect(roofEdges(r).every((s) => [s.high, s.low].every((z) => z >= 0))).toBe(true)
  }
})
test('ridges, skirt cuts and apertures on long, square and transverse roofs preserve their plan area', () => {
  for (const shape of roofTypes)
    for (const [w, d] of [
      [9, 4],
      [4, 9],
      [5, 5],
    ]) {
      const r = makeRoof([1, -1], w, d, {
        shape,
        pitch: 58,
        upperPitch: 12,
        over: 0.3,
        skylight: { w: 3.4, d: 3.4, x: 0.1, y: 0 },
        r: 27,
      })
      const panels = roofPanels(r)
      expect(panels.reduce((n, q) => n + polyArea(q.poly), 0)).toBeCloseTo((w + 0.6) * (d + 0.6), 7)
      for (const q of panels)
        for (const pt of q.poly.flat()) expect(q.rise(pt)).toBeCloseTo(roofHeight(r, pt), 6)
      const p = blank()
      p.levels[0].entities.push(r)
      const sheet = projection(decode(p), 0, -1)
      expect(sheet.some((f) => f.mat === 'glass')).toBe(true)
      expect(sheet.flatMap((q) => q.points.flat()).every(Number.isFinite)).toBe(true)
      const lines = dxf(p, 0)
      expect(lines).toContain('ROOF_PROFILE')
      expect(lines.match(/SKYLIGHT/g)).toHaveLength(4)
    }
})
test('a sloped soffit clips only the part of a rotated tread below the target', () => {
  // One metre square tread at 1 m, soffit slopes from 2.5 m to 3.5 m.
  const p = blank(),
    l = p.levels[0]
  l.height = 2.5
  const stair = makeItem('stair', rot([0, 1.5], 32 * rad), { h: 1, z: 0, count: 1, w: 1, d: 1, r: 32 })
  l.entities.push(stair, makeRoof([0, 0], 4, 4, { shape: 'shed', over: 0, pitch: 45, r: 32 }))
  const row = headroom(p, 0, stair)[0]
  expect(row.nearest?.face.kind).toBe('Roof')
  expect(row.nearest!.gap).toBeCloseTo(1.5, 5)
  expect(totalArea(shortfall(row.nearest!, row.height + 2))).toBeCloseTo(0.5, 5)
  expect(totalArea(shortfall(row.nearest!, row.height + 2.25))).toBeCloseTo(0.75, 5)
})
