import { test, expect } from 'vitest'
import { blank, makeWall, makeOpening, makeItem } from '../../src/model/catalog'
import { initialArray, facadeHosts, facadeProposal, insertRows } from '../../src/model/facade'
import { lerp, dist, length } from '../../src/model/geometry'
import { decode } from '../../src/model/operations'
import { openingSolids } from '../../src/model/openings'
import { uid } from '../../src/model/schema'
function setup() {
  const p = blank()
  const base = p.levels[0],
    w = makeWall([-6, 0], [6, 0])
  base.entities.push(w)
  const upper = makeWall(w.b, w.a)
  p.levels.push({ ...base, id: uid(), name: 'Upper', entities: [upper] })
  const settings = { ...initialArray(p, 0, w), stack: true }
  return { p, base, w, upper, settings }
}
test('reversed windows on an oblique wall retain world position, projection and handing', () => {
  const { p, w, upper, settings } = setup()
  w.a[1] = 3
  w.b[1] = -4
  const rows = facadeProposal(facadeHosts(p, 0, w), {
    ...settings,
    style: 'bay',
    count: 4,
    rhythm: 'Alternate widths',
  })
  expect(rows).toHaveLength(2)
  expect(rows[0].added).toHaveLength(4)
  for (const [j, a] of rows[0].added.entries()) {
    const b = rows[1].added[j]
    expect(dist(lerp(w.a, w.b, a.u), lerp(upper.a, upper.b, b.u))).toBeLessThan(1e-7)
    expect(a.w).toBeCloseTo(b.w)
    const first = openingSolids(a, w),
      second = openingSolids(b, upper)
    const xs = (parts: typeof first) => parts.flatMap((part) => part.ring.map(([x]) => x))
    expect(Math.min(...xs(first))).toBeCloseTo(Math.min(...xs(second)), 4)
  }
  expect(() => decode(insertRows(p, rows))).not.toThrow()
})
test('reserved door, partition and column block separate bays without touching other floors', () => {
  const { p, w, base, settings } = setup()
  const door = makeOpening(w.id, 0.5, 'door')
  base.entities.push(door, makeWall([-4, 0], [-4, 2]), makeItem('column', [4, 0]))
  const rows = facadeProposal(facadeHosts(p, 0, w), settings)
  expect(rows[0].added).toHaveLength(0)
  expect(rows[1].added).toHaveLength(3)
  const next = insertRows(p, rows)
  expect(next.levels[0]).toBe(base)
  expect(next.levels[0].entities).toContain(door)
  expect(p.levels[1].entities).toHaveLength(1)
})
test('the minimum pier limits window width and a skipped bay remains local to its floor', () => {
  const { p, w, settings } = setup()
  const rows = facadeProposal(
    facadeHosts(p, 0, w),
    { ...settings, count: 6, ratio: 0.92, gap: 0.62 },
    new Set([w.id + '_2']),
  )
  expect(rows[0].added).toHaveLength(5)
  expect(rows[1].added).toHaveLength(6)
  expect(rows[1].added[0].w).toBeCloseTo(length(w) / 6 - 0.62)
  expect(decode(insertRows(p, rows)).levels[1].entities).toHaveLength(7)
})
test('exclude unrelated levels and reject excessive heights or narrow bays', () => {
  const { p, w, upper, settings } = setup()
  upper.b = [-5.99, 0]
  const hosts = facadeHosts(p, 0, w)
  expect(hosts).toHaveLength(1)
  expect(facadeProposal(hosts, { ...settings, height: 4 })[0].added).toHaveLength(0)
  expect(facadeProposal(hosts, { ...settings, count: 20, gap: 1 })[0].added).toHaveLength(0)
})

test('typed bays retain fixed width across reversed hosts and update as one library type', async () => {
  const { makeType, addType, instances, reviseType } = await import('../../src/model/openingTypes')
  const { p, w, settings } = setup()
  const definition = makeType(
    makeOpening(w.id, 0.5, 'window', { w: 2, style: 'casement', frame: 0.08 }),
    'South',
  )
  const project = addType(p, definition)
  const hosts = facadeHosts(project, 0, w)
  const rows = facadeProposal(hosts, { ...settings, definition })
  const created = decode(insertRows(project, rows))
  const linked = instances(created, definition.id)
  expect(linked).toHaveLength(6)
  expect(linked.every((o) => o.w === 2 && o.frame === 0.08)).toBe(true)
  const next = decode(reviseType(created, { ...definition, w: 2.4 }))
  expect(instances(next, definition.id).every((o) => o.w === 2.4)).toBe(true)
  expect(
    facadeProposal(hosts, { ...settings, count: 7, definition }).flatMap((r) => r.added),
  ).toHaveLength(0)
})
