import { blank, makeItem, makeOpening, makeRoof, makeWall } from './catalog'
import { box } from './geometry'
import { uid, type Item, type Kind, type P, type RoomFunction, type Wall } from './schema'

// The partitions share a three-way hub. All three end on uninterrupted
// hosts, so the example exercises both branch cases with real openings.
export function readingHouse() {
  const p = blank('Cedar Reading House')
  p.description =
    'Three reading rooms meet under a folded zinc roof. Angled timber partitions frame a shared entrance, while a long roof light brings the sky to the quiet tables.'
  p.site = { ...p.site, w: 31, d: 26, north: 12, latitude: 24.8, mat: 'lawn' }
  p.sun = { day: 297, time: 15.6, sky: 'Clear', exposure: 1.08 }
  const l = p.levels[0]
  l.height = 3.65
  l.miter = true
  l.fitBranches = true
  const add = (...entities: typeof l.entities) => l.entities.push(...entities)
  const corners = box([0, 0], 14.4, 11.6)
  const shell = corners.map((v, i) => ({
    ...makeWall(v, corners[(i + 1) % 4], 'cedar', 0.26),
    back: 'lime',
  }))
  const [north, east, south, west] = shell
  const ends: P[] = [
    [0, -5.8],
    [-7.2, 4.15],
    [7.2, 4.15],
  ]
  const dividers = ends.map((pt, i) => ({
    ...makeWall([0, 0], pt, 'birch', [0.24, 0.18, 0.2][i]),
    back: 'oak',
  }))
  add(...shell, ...dividers)
  function glass(host: Wall, u: number, width: number, sill = 0.14, height = 3.19) {
    add(
      makeOpening(host.id, u, 'window', {
        w: width,
        z: sill,
        h: height,
        style: 'curtain',
        mat: 'coal',
        frame: 0.068,
      }),
    )
  }
  for (const u of [0.25, 0.75]) glass(north, u, 5.85, 0.83, 2.4)
  glass(east, 0.39, 7.6)
  glass(west, 0.61, 7.6)
  glass(south, 0.214, 5.08)
  glass(south, 0.786, 5.08)
  add(makeOpening(south.id, 0.5, 'door', { style: 'glass', w: 1.95, h: 3.33, mat: 'coal' }))
  dividers.forEach((w, i) =>
    add(
      makeOpening(w.id, i === 0 ? 0.39 : 0.38, 'door', {
        style: 'pocket',
        w: 1.32,
        h: 2.6,
        mat: 'walnut',
      }),
    ),
  )
  function label(name: string, p: P, kind: RoomFunction, target: number, mat: string) {
    add({ type: 'room', id: uid(), name, p, usage: 'Interior', function: kind, target, mat })
  }
  label('Quiet reading', [-4, -2], 'Work', 51, 'oak')
  label('Book club', [4, -2], 'Shared', 55, 'birch')
  label('Welcome hall', [0, 3.75], 'Circulation', 42, 'tile')
  add(
    makeRoof([0, 0], 11.6, 14.4, {
      r: 90,
      shape: 'butterfly',
      pitch: 10,
      mat: 'zinc',
      h: 0.2,
      over: 1.16,
      skylight: { x: -0.85, y: 3.5, w: 6.2, d: 1.4 },
    }),
  )
  function item(kind: Kind, x: number, y: number, params: Partial<Item> = {}) {
    add(makeItem(kind, [x, y], params))
  }
  for (const side of [-1, 1]) {
    for (const x of [1.86, 4, 6.14])
      item('shelf', side * x, -5.42, { w: 2.05, d: 0.38, h: 2.35, mat: 'walnut' })
    item('shelf', 0.36 * side, -4.2, { r: 90, w: 2.32 })
    for (const y of [-4, -0.7, 2.6])
      item('screen', side * 7.84, y, { r: 90, w: 2.25, d: 0.22, h: 3.65, count: 10, mat: 'cedar' })
    for (const y of [-5.9, 5.9]) item('column', side * 7.84, y, { w: 0.2, d: 0.2, h: 3.65, mat: 'teak' })
    item('screen', side * 5.7, 6.22, { w: 2.6, d: 0.22, h: 3.65, count: 10, mat: 'cedar' })
    item('bench', side * 4.4, 4.85, { w: 2.9 })
    item('plant', side * 6.44, 4.9)
    item('lamp', side * 6.2, -4.6, { light: 420 })
    item('lamp', side * 2.5, 4.9, { light: 270 })
  }
  for (const y of [-3.55, -0.44]) {
    item('table', -3.85, y, { w: 3.6, d: 1, mat: 'teak' })
    for (const x of [-5.12, -3.85, -2.58]) {
      item('chair', x, y + 0.87, { w: 0.53, d: 0.52, mat: 'olive' })
      item('chair', x, y - 0.87, { w: 0.53, d: 0.52, r: 180, mat: 'olive' })
    }
  }
  item('rug', 4.15, -1.83, { w: 4.1, d: 4.3, mat: 'linen' })
  item('sofa', 4.15, -3.45, { w: 3.3, mat: 'rust' })
  item('sofa', 4.15, -0.1, { w: 3.3, r: 180, mat: 'olive' })
  item('table', 4.15, -1.75, { w: 1.84, d: 0.85, h: 0.39, mat: 'walnut' })
  item('chair', 6.01, -1.74, { r: 90, mat: 'linen' })
  item('plant', 1.66, -3.7)
  item('island', 0, 1.45, { w: 2.14, d: 0.72, mat: 'oak', h: 1.04 })
  item('deck', 0, 7.04, { w: 16.1, d: 2.17, h: 0.12, z: -0.14, mat: 'teak' })
  item('path', 0, 10.54, { w: 2.72, d: 4.86, mat: 'aggregate' })
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = s * (10.8 + Math.sin(j * 3.75 + s) * 1.85),
        y = -8.65 + j * 4.97
      item(j === 2 ? 'pine' : 'tree', x, y, {
        w: 3.8,
        d: 3.8,
        h: 4.2 + ((j * 1.7) % 3),
        mat: j % 2 ? 'moss' : 'leaf',
      })
    }
    item('tree', s * 5.6, -9.2, { w: 4.8, d: 4.8, h: 6.6, mat: 'leaf' })
    item('bench', s * 4.7, 7.38, { w: 2.5, mat: 'walnut' })
    for (let j = 0; j < 6; j++)
      item('plant', s * (3 + j * 1.39), 9.8 + 0.51 * Math.sin(j * 4), {
        h: 0.8 + (j % 3) * 0.35,
        w: 1.42,
        d: 1.3,
        mat: j % 2 ? 'moss' : 'leaf',
      })
  }
  return p
}
