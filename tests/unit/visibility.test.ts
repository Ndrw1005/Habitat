import { test, expect } from 'vitest'
import { surface, visibleFaces, type Face } from '../../src/model/visibility'
import { elevationView, projection } from '../../src/model/drawings'
import { samples } from '../../src/model/examples'
import { blank, makeRoof } from '../../src/model/catalog'
import { bounds, polyArea } from '../../src/model/geometry'
const area = (f: Face) => polyArea([f.points, ...(f.holes ?? [])])
const tilted = surface(
  [
    [
      [-3, 0, -3],
      [3, 0, 3],
      [3, 2, 3],
      [-3, 2, -3],
    ],
  ],
  'teak',
)!
const flat = surface(
  [
    [
      [-3, 0, 1],
      [3, 0, 1],
      [3, 2, 1],
      [-3, 2, 1],
    ],
  ],
  'oak',
)!
test('depth is resolved where faces cross, independent of mean or input order', () => {
  for (const faces of [
    [flat, tilted],
    [tilted, flat],
  ]) {
    const result = visibleFaces(faces)
    expect(result).toHaveLength(2)
    expect(area(result.find((f) => f.mat === 'teak')!)).toBeCloseTo(4)
    expect(area(result.find((f) => f.mat === 'oak')!)).toBeCloseTo(8)
  }
  expect(visibleFaces([flat, { ...flat, mat: 'tile' }]).map((f) => f.mat)).toEqual(['tile'])
})
test('section context removes only the near portion of an oblique face', () => {
  const [part] = visibleFaces([tilted], -1)
  expect(area(part)).toBeCloseTo(4)
  expect(bounds(part.points).w).toBeCloseTo(2)
  expect(visibleFaces([flat], 1)).toHaveLength(0)
})
test('pierced masks reveal material behind them, including clipped slopes', () => {
  const frame = {
    ...flat,
    holes: [
      [
        [-1, 0.5],
        [1, 0.5],
        [1, 1.5],
        [-1, 1.5],
      ] as [number, number][],
    ],
  }
  const part = visibleFaces([tilted, frame])
  expect(part.filter((f) => f.mat === 'teak').reduce((s, f) => s + area(f), 0)).toBeCloseTo(6)
  expect(area(part.find((f) => f.mat === 'oak')!)).toBeCloseTo(6)
  const roof = surface(
    [
      [
        [0, 1, 2],
        [1, 2, 1],
        [2, 1, 2],
      ],
    ],
    'glass',
  )!
  expect(roof.plane).toEqual([expect.closeTo(0), -1, 3])
})
test('sloping roof skylight is visible only from unobstructed directions', () => {
  const p = blank()
  p.levels[0].entities = [
    makeRoof([0, 0], 8, 6, {
      shape: 'gable',
      pitch: 38,
      mat: 'slate',
      skylight: { x: 0, y: 1.5, w: 1.3, d: 1.2 },
    }),
  ]
  const south = elevationView(p, 0),
    north = elevationView(p, 2)
  expect(south.fallback || north.fallback).toBe(false)
  expect(south.faces.some((f) => f.mat === 'glass')).toBe(true)
  expect(north.faces.some((f) => f.mat === 'glass')).toBe(false)
})
test('all example elevations and section backgrounds resolve without fallback or invalid outlines', () => {
  let raw = 0,
    visible = 0
  for (const build of samples) {
    const p = build()
    for (let dir = 0; dir < 4; dir++) {
      raw += projection(p, dir).length
      const view = elevationView(p, dir)
      visible += view.faces.length
      for (const v of [view, ...[-1.7, 0, 0.48, 3.5].map((cut) => elevationView(p, dir, cut))]) {
        expect(v.fallback, p.name + ' ' + dir + ' cut ' + v.cut).toBe(false)
        expect(v.faces.length).toBeGreaterThan(0)
        expect(v.faces.every((f) => Number.isFinite(area(f)) && area(f) > 0)).toBe(true)
      }
    }
  }
  expect(visible).toBeLessThan(raw)
}, 20000)

test('visible and cut faces resolve to the original selectable components', () => {
  const p = samples.find((build) => build().name === 'Lantern Studio')!()
  const items = new Map(p.levels.flatMap((l) => l.entities.map((e) => [e.id, e] as const)))
  const faces = elevationView(p, 0).faces
  for (const type of ['roof', 'wall', 'window']) {
    expect(
      faces.some((f) => f.entity && items.get(f.entity)?.type === type),
      type,
    ).toBe(true)
  }
  expect(
    projection(p, 0, 0).some((f) => f.cut && f.entity && items.get(f.entity)?.type === 'wall'),
  ).toBe(true)
})
