import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { blank, makeOpening, makeRoof, makeWall, makeItem } from '../../src/model/catalog'
import { geometry, box, intersect, roofFaces, totalArea, wallPieces } from '../../src/model/geometry'
import { merge, newLevel, remove, shift, split, decode } from '../../src/model/operations'
import { walls, openings, elevation } from '../../src/model/schema'
import { metrics, solar } from '../../src/model/analysis'
import { save, readProject, serialize, importProject, snapshot, snapshots } from '../../src/io/storage'
function fixture() {
  const p = blank(),
    l = p.levels[0],
    ps = box([0, 0], 6, 4)
  l.entities = ps.map((a, i) => makeWall(a, ps[(i + 1) % 4]))
  return { p, l, w: walls(l)[0] }
}
test('net, gross, volume from offset wall faces', () => {
  const { p } = fixture()
  expect(metrics(p).net).toBeCloseTo(5.8 * 3.8)
  expect(metrics(p).gross).toBeCloseTo(6.2 * 4.2)
  expect(metrics(p).volume).toBeCloseTo(5.8 * 3.8 * 3.2)
})
test('cross and T junctions partition automatically', () => {
  const { l } = fixture()
  l.entities.push(makeWall([0, -2], [0, 2]), makeWall([-3, 0], [3, 0]))
  expect(intersect([0, -2], [0, 2], [-3, 0], [3, 0])).toEqual([0, 0])
  expect(geometry(l).rooms).toHaveLength(4)
  expect(geometry(l).rooms[0].area).toBeCloseTo(2.8 * 1.8)
})
test('internal islands and voids have no double-counted area', () => {
  const { l, p } = fixture(),
    ps = box([0, 0], 2, 2)
  l.entities.push(
    ...ps.map((a, i) => makeWall(a, ps[(i + 1) % 4])),
    makeItem('void', [0, 0], { w: 1, d: 1 }),
  )
  expect(metrics(p).net).toBeCloseTo(5.8 * 3.8 - 2.2 ** 2 + 1.8 ** 2 - 1)
  expect(totalArea(geometry(l).slab)).toBeCloseTo(6.2 * 4.2 - 1)
})
test('openings preserved across split, merge, move and cascaded on deletion', () => {
  const { l, w } = fixture(),
    o = makeOpening(w.id, 0.25, 'door')
  l.entities.push(o)
  const parts = wallPieces(l, w)
  expect(parts.reduce((s, v) => s + v.w * v.h, 0)).toBeCloseTo(6.2 * 3.2 - 0.95 * 2.2)
  const next = split(l, w)
  expect(openings(next)[0].u).toBe(0.5)
  const combined = merge(next, walls(next)[0], walls(next).at(-1)!)
  expect(openings(combined)[0]).toEqual(o)
  const resized = shift(combined, [w.id], [0, -1])
  expect(geometry(resized).rooms[0].area).toBeCloseTo(5.8 * 4.8)
  expect(openings(remove(resized, [w.id]))).toHaveLength(0)
})
test('reject bad imports, overlapping openings and collapsed edges', () => {
  const { p, l, w } = fixture()
  expect(() => decode({ ...p, version: 42 })).toThrow()
  l.entities.push(makeOpening(w.id, 0.5, 'door'), makeOpening(w.id, 0.55, 'window'))
  expect(() => decode(p)).toThrow(/separate/)
  l.entities.pop()
  w.b = w.a
  expect(() => decode(p)).toThrow()
})
test('copied story has fresh references and elevations track basement', () => {
  const { p, l, w } = fixture()
  l.entities.push(makeOpening(w.id, 0.5, 'window'))
  const q = decode(newLevel(newLevel(p, 0, 'copy'), 1, 'below'))
  expect(elevation(q, 0)).toBe(-3.2)
  expect(elevation(q, 2)).toBe(3.2)
  expect(openings(q.levels[2])[0].host).toBe(walls(q.levels[2])[0].id)
  expect(metrics(q).gross).toBeCloseTo(metrics(p).gross * 2)
})
test('roof pitch, hip ridge, flat roof', () => {
  const r = makeRoof([0, 0], 10, 6, { pitch: 45, over: 0.5 })
  expect(roofFaces(r)[0][0][2]).toBe(0)
  expect(roofFaces({ ...r, shape: 'gable' })[0][2][2]).toBeCloseTo(3.5)
  expect(roofFaces({ ...r, shape: 'hip' })[0][2][0]).toBe(2)
})
test('equatorial equinox sunrise and northern summer noon', () => {
  const p = blank()
  p.site.latitude = 0
  expect(solar(p, 6, 81).azimuth).toBeCloseTo(90)
  expect(solar(p, 12, 81).altitude).toBeCloseTo(90)
  p.site.latitude = 45
  expect(solar(p, 12, 172).altitude).toBeCloseTo(68.45, 1)
})
test('IndexedDB optimistic lock, snapshot and portable file', async () => {
  const { p } = fixture()
  await save(p, 0)
  await expect(save(p, 0)).rejects.toThrow(/another tab/)
  expect((await readProject(p.id))?.project).toEqual(p)
  await snapshot(p, 'first')
  expect((await snapshots(p.id))[0].project).toEqual(p)
  const copy = importProject(serialize(p))
  expect(copy.id).not.toBe(p.id)
  expect(copy.levels).toEqual(p.levels)
})
import { samples } from '../../src/model/examples'
import { issues } from '../../src/model/analysis'
for (const create of samples)
  test(create.name, () => {
    const p = decode(create())
    expect(importProject(serialize(p)).levels).toEqual(p.levels)
    expect(issues(p)).toEqual([])
    expect(metrics(p).net).toBeGreaterThan(50)
  })
import { arcPoints, dist, footprint } from '../../src/model/geometry'
import { outlineProperties } from '../../src/model/operations'
import { groundSection, projection, slices } from '../../src/model/drawings'
test('arc wall interpolates a semicircle in either direction', () => {
  for (const side of [-1, 1]) {
    const pts = arcPoints([-3, 0], [0, side * 3], [3, 0])
    expect(pts[0]).toEqual([-3, 0])
    expect(pts.at(-1)).toEqual([3, 0])
    expect(pts[Math.floor(pts.length / 2)][1] * side).toBeGreaterThan(2.9)
    for (const p of pts) expect(dist(p, [0, 0])).toBeCloseTo(3, 5)
  }
  expect(arcPoints([0, 0], [1, 1], [2, 2])).toEqual([])
})
test('concave editable volumes and multi-interval cuts', () => {
  const outline = outlineProperties([
    [0, 0],
    [5, 0],
    [5, 3],
    [4, 3],
    [4, 1],
    [1, 1],
    [1, 3],
    [0, 3],
  ])
  const { l } = fixture(),
    e = makeItem('mass', [0, 0], outline)
  expect(slices([footprint(e, l)], 2)).toEqual([
    [0, 1],
    [4, 5],
  ])
  expect(() =>
    outlineProperties([
      [0, 0],
      [4, 2],
      [0, 2],
      [4, 0],
    ]),
  ).toThrow()
})
test('horizontal section crosses two end walls and slab', () => {
  const { p } = fixture()
  expect(projection(p, 0, 0)).toHaveLength(3)
  expect(projection(p, 0, 20)).toHaveLength(0)
})
import { wallBlocks, walkStep, type Walker } from '../../src/model/walk'
test('walk respects solid walls and allows door passage', () => {
  const { p, l, w } = fixture()
  expect(wallBlocks(p, 0, [0, -1.66], [0, -1.8], 1.65)).toBe(true)
  l.entities.push(makeOpening(w.id, 0.5, 'door'))
  expect(wallBlocks(p, 0, [0, -1.66], [0, -1.8], 1.65)).toBe(false)
})
test('walk traverses stairs in both directions with an upper slab cut', () => {
  const { p, l } = fixture()
  l.entities.push(makeItem('stair', [0, 0], { d: 3 }))
  const q = newLevel(p, 0, 'above')
  q.levels[1].entities.push(makeItem('void', [0, 0], { d: 3 }))
  let walker: Walker = { i: 0, p: [0, 1.6], z: 0 }
  for (let i = 0; i < 32; i++) walker = walkStep(q, walker, [0, -0.1], 1.65)
  expect(walker.z).toBeCloseTo(3.2)
  expect(walker.i).toBe(1)
  for (let i = 0; i < 32; i++) walker = walkStep(q, walker, [0, 0.1], 1.65)
  expect(walker.z).toBeCloseTo(0)
  expect(walker.i).toBe(0)
})
import { floorExposure, solarPath } from '../../src/model/daylight'
test('floor exposure distinguishes closed shell from full-height south glazing', () => {
  const { p, l } = fixture()
  p.site.latitude = 40
  expect(floorExposure(p, l, 355).lit).toBe(0)
  const q = structuredClone(l)
  q.entities.push(makeOpening(walls(q)[2].id, 0.5, 'window', { w: 5.6, z: 0, h: 3 }))
  expect(floorExposure(p, q, 355).lit).toBeGreaterThan(0.55)
  expect(solarPath(p, 355).length).toBeLessThan(solarPath(p, 172).length)
})
import { generate, initial } from '../../src/model/generators'
test('all bay and depth extremes of both generators yield a single valid enclosure', () => {
  for (const form of ['Pavilion', 'Gallery'] as const)
    for (const bays of [3, 7])
      for (const depth of [5, 12])
        for (const shade of [0.7, 2.5]) {
          const p = generate({ ...initial, form, bays, depth, shade })
          expect(geometry(p.levels[0]).rooms).toHaveLength(1)
          expect(issues(p)).toEqual([])
        }
})
import { newSpans } from '../../src/model/operations'
test('partial shared wall and reversed intervals are counted once', () => {
  const w = makeWall([0, 0], [10, 0])
  const spans = newSpans(w, [makeWall([6, 0], [3, 0]), makeWall([8, 0], [12, 0])])
  expect(spans.map((e) => [e.a, e.b])).toEqual([
    [
      [0, 0],
      [3, 0],
    ],
    [
      [6, 0],
      [8, 0],
    ],
  ])
  expect(newSpans(w, [w])).toHaveLength(0)
})
test('wall dimensions follow endpoints and right finish uses one face only', () => {
  const { l, p, w } = fixture()
  w.back = 'clay'
  l.entities.push({ type: 'dimension', id: 'dim', a: w.a, b: w.b, name: 'width', mat: 'ink' })
  const grown = shift(l, [w.id], [1, 0], 'b')
  expect(grown.entities.at(-1)).toMatchObject({ b: [4, -2] })
  expect(metrics(p).quantities.get('clay')).toBeCloseTo(19.2)
})
import { cameraPath } from '../../src/scene/flight'
test('camera trajectory visits its endpoints and interpolates field of view', () => {
  const path = cameraPath([
    { name: 'A', eye: [2, 5, 0], target: [0, 0, 0], fov: 40 },
    { name: 'B', eye: [4, 7, 4], target: [1, 1, 1], fov: 70 },
  ])
  expect(path(0).eye.toArray()).toEqual([2, 5, 0])
  expect(path(0.5).fov).toBeCloseTo(55)
  expect(path(1).eye.toArray()).toEqual([4, 7, 4])
})
import { boundary, contours, gradeAt } from '../../src/model/site'
test('non-rectangular plot sets coverage and supports rotated contours', () => {
  const { p } = fixture()
  p.site.w = 10
  p.site.d = 8
  p.site.boundary = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
  ]
  p.site.slope = 45
  p.site.aspect = 90
  expect(metrics(p).site).toBeCloseTo(40)
  expect(gradeAt(p.site, [-2, 0])).toBeCloseTo(1.945)
  expect(boundary(p.site)).toHaveLength(3)
  const lines = contours(p.site)
  expect(lines.length).toBeGreaterThan(2)
  for (const line of lines) {
    expect(line.a[0]).toBeCloseTo(line.b[0])
    expect(gradeAt(p.site, line.a)).toBeCloseTo(line.z)
    expect(gradeAt(p.site, line.b)).toBeCloseTo(line.z)
  }
})
import { archive } from '../../src/io/storage'
test('recovery checkpoint survives archive and stale writes cannot restore the project', async () => {
  const p = blank('Original')
  await save(p, 0)
  const q = { ...p, name: 'Changed' }
  await save(q, 1)
  expect((await snapshots(p.id))[0].project.name).toBe('Original')
  await archive(p.id, 2, true)
  expect((await readProject(p.id))?.archived).toBe(true)
  await expect(save(p, 2)).rejects.toThrow()
  await archive(p.id, 3, false)
  expect((await readProject(p.id))?.project.name).toBe('Changed')
})
import { flights, stairLayout } from '../../src/model/stairs'
import { stairFraction } from '../../src/model/walk'
test('stair landings and spiral sectors reach level height in order', () => {
  for (const flight of flights) {
    const stair = makeItem('stair', [0, 0], { flight, w: 3.6, d: 4.5, h: 3.24, count: 18 })
    const { treads, run } = stairLayout(stair)
    expect(treads).toHaveLength(18)
    expect(treads.at(-1)!.z).toBeCloseTo(3.24)
    expect(run).toBeGreaterThan(0.2)
    for (const [i, t] of treads.entries())
      expect(stairFraction(stair, t.center)).toBeCloseTo((i + (flight === 'Straight' ? 0.5 : 1)) / 18)
  }
})
import { roofPanels } from '../../src/model/roofs'
import { roofTypes } from '../../src/model/schema'
test('skylights cut each roof plane, preserve surface area and expose glass in sections', () => {
  const { p, l } = fixture()
  for (const shape of roofTypes) {
    const r = makeRoof([0, 0], 6, 4, {
      over: 0.2,
      shape,
      pitch: 30,
      upperPitch: 30,
      skylight: { x: 0, y: 0, w: 2, d: 1 },
      mat: 'teak',
    })
    const panels = roofPanels(r)
    const k = shape === 'flat' ? 1 : 1 / Math.cos(Math.PI / 6)
    expect(panels.reduce((v, q) => v + q.area, 0)).toBeCloseTo(6.4 * 4.4 * k)
    expect(panels.filter((q) => q.mat === 'teak').reduce((v, q) => v + q.area, 0)).toBeCloseTo(
      (6.4 * 4.4 - 2) * k,
    )
    l.entities.push(r)
    expect(projection(p, 0, 0.1).some((f) => f.mat === 'glass')).toBe(true)
    l.entities.pop()
  }
})
import { envelope, conduction } from '../../src/model/envelope'
test('directional exterior glass, conduction and orientation ignore internal walls', () => {
  const { p, l, w } = fixture()
  l.entities.push(makeOpening(w.id, 0.27, 'window', { w: 1.5, h: 1.5 }), makeWall([0, -2], [0, 2]))
  const sides = envelope(p)
  expect(sides[0].glazed).toBeCloseTo(2.25)
  const m = conduction(sides, 1, 2, 10)
  expect(m.total).toBeCloseTo(20 * 3.2)
  expect(m.opaquePower + m.glazingPower).toBeCloseTo(662.5)
  p.site.north = 90
  expect(envelope(p)[3].glazed).toBeCloseTo(2.25)
})
test('a double-height void trades usable area for room volume', () => {
  const { p } = fixture(),
    q = newLevel(p, 0, 'copy')
  q.levels[1].entities.push(makeItem('void', [0, 0], { w: 2, d: 2 }))
  expect(metrics(q).volume).toBeCloseTo(metrics(p).volume * 2)
  expect(metrics(q).net).toBeCloseTo(metrics(p).net * 2 - 4)
})
import { dock, repeatItems, turn, arrangements, settings } from '../../src/model/layout'
import { contains } from '../../src/model/geometry'
test('object alignment uses correct wall face, thickness, direction and reach', () => {
  const wall = makeWall([-3, 0], [3, 0]),
    sofa = makeItem('sofa', [0, 0.58])
  expect(dock(sofa, [wall], 0.12)).toMatchObject({ p: [0, 0.57], r: 0 })
  expect(dock({ ...sofa, p: [0, -1] }, [wall])).toMatchObject({ p: [0, -0.57], r: 180 })
  expect(dock({ ...sofa, p: [0, -1] }, [wall], 0.1)).toBeUndefined()
  expect(dock(sofa, [makeWall([0, 0], [0, 0.5])])).toBeUndefined()
})
test('group rotation around shared center and independent radial and grid copies', () => {
  const chairs = [makeItem('chair', [1, 1], { group: 'x' }), makeItem('chair', [3, 1], { group: 'x' })]
  expect(turn(chairs, 90).map((e) => e.p)).toEqual([
    [2, 0],
    [2, 2],
  ])
  const opt = { columns: 4, rows: 2, dx: 2, dy: 3, rotation: 0 }
  const radial = repeatItems(chairs, { type: 'Radial', ...opt })
  expect(radial).toHaveLength(6)
  expect(radial[0].p).toEqual([0, 2])
  expect(radial[0].group).toEqual(radial[1].group)
  expect(radial[0].group).not.toEqual(radial[2].group)
  expect(new Set([...radial, ...chairs].map((e) => e.id)).size).toBe(8)
  const grid = repeatItems(chairs, { type: 'Grid', ...opt })
  expect(grid.at(-1)!.p).toEqual([9, 4])
  expect(chairs[0].p).toEqual([1, 1])
})
test('room proposals keep all six furniture arrangements inside the enclosure', () => {
  const { l } = fixture()
  const r = geometry(l).rooms[0]
  for (const setting of settings) {
    const proposals = arrangements(l, r, setting)
    expect(proposals.length, setting).toBeGreaterThan(0)
    for (const set of proposals)
      for (const e of set) expect(footprint(e, l).every((p) => contains(p, r.poly))).toBe(true)
  }
  const blocked = { ...l, entities: [...l.entities, makeItem('block', [0, 0], { w: 5.7, d: 3.7 })] }
  expect(arrangements(blocked, r, 'Study')).toEqual([])
})
import { openingMarks, sheetScale, sheetsFor } from '../../src/model/documentation'
test('coordinated reference numbers, scaled A3 frames and all schedule pages', () => {
  const { l, w, p } = fixture()
  l.entities.push(makeOpening(w.id, 0.24, 'door'), makeOpening(w.id, 0.68, 'window'))
  const project = newLevel(p, 0, 'copy')
  expect([...openingMarks(project).values()]).toEqual(['D01', 'W01', 'D02', 'W02'])
  const specs = sheetsFor(project, 0, 3, (g) => (g === 'Rooms' ? 31 : 0))
  expect(specs.filter((s) => s.kind === 'Floor plan')).toHaveLength(2)
  expect(specs.filter((s) => s.kind === 'Schedule').map((s) => s.page)).toEqual([0, 1, 2])
  expect(specs.filter((s) => s.kind === 'Section')[0].direction).toBe(3)
  expect(sheetScale(34)).toEqual({ ratio: 100, scale: 30 })
  expect(sheetScale(18).scale).toBeLessThanOrEqual(18)
})
test('skylights admit sun through the folded roof and a double-height space', () => {
  const { p, l } = fixture()
  p.site.latitude = 0
  const roof = makeRoof([0, 0], 6, 4, {
    shape: 'gable',
    pitch: 15,
    skylight: { x: 0, y: 0, w: 3, d: 2 },
  })
  l.entities.push(roof)
  expect(floorExposure(p, l, 81).mean).toBeGreaterThan(0)
  const q = newLevel(p, 0, 'copy')
  l.entities.pop()
  expect(floorExposure(q, l, 81).mean).toBe(0)
  const upper = q.levels[1]
  const r = {
    ...q,
    levels: [l, { ...upper, entities: [...upper.entities, makeItem('void', [0, 0], { w: 3, d: 2 })] }],
  }
  expect(floorExposure(r, l, 81).mean).toBeGreaterThan(0)
})
test('overhangs reduce sun hours and changing plan north reverses solar access', () => {
  const { p, l } = fixture()
  p.site.latitude = 40
  l.entities.push(makeOpening(walls(l)[2].id, 0.5, 'window', { w: 5, z: 0, h: 3 }))
  const bare = floorExposure(p, l, 355)
  const shaded = { ...l, entities: [...l.entities, makeRoof([0, 0], 6, 4, { over: 6 })] }
  expect(floorExposure(p, shaded, 355).mean).toBeLessThan(bare.mean)
  expect(floorExposure({ ...p, site: { ...p.site, north: 180 } }, l, 355).mean).toBe(0)
})
import { circulation } from '../../src/model/circulation'
test('circulation fits through a framed door, finds a detour and detects a blocked route', () => {
  const { l } = fixture()
  const partition = makeWall([0, -2], [0, 2])
  l.entities.push(partition, makeOpening(partition.id, 0.67, 'door', { w: 1.1 }))
  const check = (v: typeof l, width: number, furniture = true) =>
    circulation(v, width, furniture, [-1.5, -0.9], [1.5, -0.9])
  const pass = check(l, 0.8)
  expect(pass.distance).toBeGreaterThan(3)
  expect(pass.clearance).toBeGreaterThanOrEqual(0.8)
  expect(pass.reachable).toBe(pass.free)
  expect(check(l, 1.25).route).toHaveLength(0)
  const blocked = { ...l, entities: [...l.entities, makeItem('shelf', [-0.32, 0.68], { r: 90 })] }
  expect(check(blocked, 0.8).route).toHaveLength(0)
  expect(check(blocked, 0.8, false).route.length).toBeGreaterThan(0)
})
import { guidedWalk, walkSeconds } from '../../src/model/walk'
test('walk interpolation uses real distance across bends', () => {
  const course = guidedWalk([
    [1, 1],
    [1, 2],
    [1, 4],
    [4, 4],
  ])
  expect(course.total).toBe(6)
  expect(course.pose(0.4).p).toEqual([1, 1.4])
  expect(course.pose(4.5).p).toEqual([2.5, 4])
  expect(course.pose(100).p).toEqual([4, 4])
})
import { linkedCut, makeCut, resolveLinks } from '../../src/model/links'
import { cloneSet, changed, replaceLevel } from '../../src/model/operations'
test('linked stair and aperture track level height, transform, gap, deletion, independent copies', () => {
  const { p, l } = fixture()
  const stair = makeItem('stair', [0, 0], { matchLevel: true, r: 15 })
  l.entities.push(stair)
  const built = decode(makeCut(newLevel(p, 0, 'above'), 0, stair))
  const original = linkedCut(built, 0, stair.id)!
  expect(original.w).toBeCloseTo(stair.w + 0.1)
  const edited = replaceLevel(
    built,
    0,
    changed({ ...l, height: 3.6 }, [{ ...stair, p: [1, 1], r: 90, w: 1.42 }]),
  )
  const next = decode(resolveLinks(built, edited))
  expect(next.levels[0].entities.at(-1)).toMatchObject({ h: 3.6 })
  const cut = linkedCut(next, 0, stair.id)!
  expect(cut).toMatchObject({ p: [1, 1], r: 90, w: 1.52 })
  expect(original.p).toEqual([0, 0])
  expect(cloneSet([cut])[0]).not.toHaveProperty('stairCut')
  expect(() => decode(edited)).toThrow()
  const deleted = resolveLinks(next, replaceLevel(next, 0, remove(next.levels[0], [stair.id])))
  expect(deleted.levels[1].entities).toHaveLength(0)
  const inserted = decode(resolveLinks(next, newLevel(next, 0, 'above')))
  expect(inserted.levels[2].entities[0]).toMatchObject({ id: cut.id })
  expect(linkedCut(inserted, 1, stair.id)).toBeUndefined()
})
import { ceiling } from '../../src/model/ceilings'
test('suspended ceiling tracks aperture area and feeds volume, finish and drawing set', () => {
  const { l, p } = fixture()
  l.entities.push(
    {
      id: 'room',
      type: 'room',
      name: 'Quiet',
      p: [-1, 1],
      mat: 'oak',
      usage: 'Interior',
      ceiling: { height: 2.5, mat: 'cedar' },
    },
    makeRoof([0, 0], 6, 4, { skylight: { x: 0, y: 0, w: 1.2, d: 1 } }),
  )
  const validated = decode(p)
  const r = geometry(l).rooms[0]
  expect(ceiling(p, l, r)!.area).toBeCloseTo(5.8 * 3.8 - 1.2)
  expect(metrics(validated).volume).toBeCloseTo((5.8 * 3.8 - 1.2) * 2.5 + 1.2 * 3.2)
  expect(metrics(p).quantities.get('cedar')).toBeCloseTo(5.8 * 3.8 - 1.2)
  expect(sheetsFor(p, 0, 0, () => 0).some((s) => s.kind === 'Ceiling plan')).toBe(true)
  expect(() => decode({ ...p, levels: [{ ...l, height: 2.5 }] })).toThrow(/Lower the ceiling/)
})
import { libraryBackup, restoreCopies } from '../../src/io/storage'
import { parseLibrary } from '../../src/io/library'
test('portable library keeps archive state, recovery slots and snapshot ownership separate', async () => {
  const { p } = fixture()
  await save(p, 0)
  await snapshot(p, 'First option')
  await save({ ...p, name: 'Revised' }, 1)
  await archive(p.id, 2, true)
  const backup = await libraryBackup()
  const chosen = backup.projects.filter((q) => q.project.id === p.id)
  const data = parseLibrary(JSON.stringify({ ...backup, projects: chosen }))
  const [copy] = await restoreCopies(data)
  expect(copy).not.toBe(p.id)
  const entry = await readProject(copy)
  expect(entry?.archived).toBe(true)
  expect(entry?.project.name).toBe('Revised')
  expect(entry?.project.levels).toEqual(p.levels)
  const versions = await snapshots(copy)
  expect(versions.map((v) => v.label)).toEqual(
    expect.arrayContaining(['First option', 'Automatic recovery']),
  )
  expect(versions.every((v) => v.project.id === copy)).toBe(true)
  expect(versions.some((v) => v.id.startsWith('recovery-' + copy + '-'))).toBe(true)
  expect((await readProject(p.id))?.rev).toBe(3)
  expect(() => parseLibrary(JSON.stringify({ ...data, projects: [...chosen, ...chosen] }))).toThrow(
    /Duplicate project/,
  )
  data.projects[0].versions[0].project.id = 'unrelated'
  expect(() => parseLibrary(JSON.stringify(data))).toThrow(/different project/)
  expect(() => parseLibrary(JSON.stringify(p))).toThrow(/Single/)
})
test('guided routes keep their distance at low frame rates while manual steps stay bounded', () => {
  const duration = (n: number, ms: number) => n * walkSeconds(ms, true)
  expect(duration(10, 400)).toBeCloseTo(duration(240, 1000 / 60))
  expect(walkSeconds(400, false)).toBeCloseTo(0.06)
  expect(walkSeconds(-10, true)).toBe(0)
  expect(walkSeconds(6000, true)).toBe(0.5)
})
test('ground sections share the 3D excavation, rotation and elevation datum', () => {
  const { p } = fixture()
  p.site.w = 20
  p.site.d = 14
  p.site.slope = 30
  const front = groundSection(p, 0, 1)
  expect(front).toHaveLength(2)
  expect(front[0].a[0]).toBeCloseTo(-10)
  expect(front[0].b[0]).toBeCloseTo(-3.1)
  expect(front[1].a[0]).toBeCloseTo(3.1)
  expect(front[1].b[1]).toBeCloseTo(-gradeAt(p.site, [10, 1]))
  const side = groundSection(p, 1, 0, [-5, 5])
  expect(side).toHaveLength(2)
  expect(side[0].b[0]).toBeCloseTo(-2.1)
  expect(side[1].b[1]).toBeCloseTo(-gradeAt(p.site, [0, 5]))
  expect(side[0].a[1]).toBeGreaterThan(side[1].b[1])
  expect(groundSection(p, 1, 15)).toEqual([])
  p.base = 3.2
  expect(groundSection(p, 0, 1)).toHaveLength(1)
})
test('concave ground sections preserve separate islands and reversed cuts', () => {
  const p = blank()
  p.site.w = 12
  p.site.d = 10
  p.site.slope = -12
  p.site.boundary = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [0.25, 0.5],
    [0.25, 0],
    [-0.25, 0],
    [-0.25, 0.5],
    [-0.5, 0.5],
  ]
  const a = groundSection(p, 0, 1),
    b = groundSection(p, 2, -1)
  expect(a.map(({ a, b }) => [a[0], b[0]])).toEqual([
    [-6, -3],
    [3, 6],
  ])
  expect(b).toHaveLength(2)
  expect(a[0].a[1]).toBeCloseTo(b[1].b[1])
})
import { compareLevels, compareProjects } from '../../src/model/compare'
test('snapshot comparisons match level IDs after inserting a basement and express deltas in current units', () => {
  const { p, l } = fixture()
  const next = newLevel(structuredClone(p), 0, 'below')
  next.units = 'ft'
  const level = next.levels[1]
  walls(level)[0].t = 0.42
  level.entities.push(makeItem('chair', [0, 0]))
  const { levels, metricsRows } = compareProjects(p, next)
  expect(levels[0].left).toBeUndefined()
  expect(levels[1].left).toBe(l)
  expect(levels[1].right).toBe(level)
  expect(levels[1].name).toBe(l.name)
  const area = metricsRows.find((r) => r.label === 'Net floor')!
  expect(area.previous).toMatch(/ft²$/)
  expect(area.delta).toBe('-6.87 ft²')
  expect(compareLevels(l, level).added).toHaveLength(1)
  expect(compareLevels(l, level).edited).toHaveLength(1)
  expect(compareLevels(level, l).removed).toHaveLength(1)
  expect(compareProjects(next, p).levels[1].right).toBeUndefined()
  expect(compareLevels(l, decode(p).levels[0]).edited).toHaveLength(0)
})
