import { tr } from '../locale'
import { blank, makeItem, makeRoof, makeOpening, makeWall } from './catalog'
import { defaultSheet } from './documentation'
import { layout } from './boards'
import { box } from './geometry'
import { uid, type Kind, type Item } from './schema'

export function lanternStudio() {
  const p = blank('Lantern Studio'),
    l = p.levels[0]
  p.description = tr(
    'The long folding door opens a painting room to a sheltered timber terrace. A projecting bronze-glazed bay faces the garden. High north windows bring light above the storage wall.',
  )
  p.site = { ...p.site, w: 22, d: 17, north: -10, latitude: 24.6, mat: 'gravel' }
  p.sun = { day: 291, time: 14.9, sky: 'Clear', exposure: 1.18 }
  l.height = 3.6
  l.miter = true
  l.fitBranches = true
  const corners = box([0, 0], 11.4, 6)
  const [north, east, south, west] = corners.map((a, i) => ({
    ...makeWall(a, corners[(i + 1) % 4], i === 2 ? 'cedar' : 'brick', 0.24),
    back: 'lime',
  }))
  const divider = makeWall([-2.45, -3], [-2.45, 3], 'birch', 0.18)
  l.entities = [
    north,
    east,
    south,
    west,
    divider,
    makeOpening(south.id, 0.36, 'door', {
      style: 'folding',
      w: 6.78,
      h: 3.16,
      frame: 0.08,
      panels: 6,
      open: 0.79,
      flip: true,
      mat: 'coal',
    }),
    makeOpening(east.id, 0.52, 'window', {
      style: 'bay',
      w: 3.56,
      h: 2.24,
      z: 0.59,
      frame: 0.11,
      bayDepth: 0.86,
      flip: true,
      mat: 'teak',
      glazing: 'smoke',
    }),
    makeOpening(north.id, 0.64, 'window', {
      style: 'clerestory',
      w: 7.28,
      h: 0.82,
      z: 2.47,
      frame: 0.07,
    }),
    makeOpening(south.id, 0.854, 'window', {
      style: 'sliding',
      w: 2.48,
      h: 1.92,
      z: 0.96,
      open: 0.58,
      mat: 'teak',
    }),
    makeOpening(west.id, 0.66, 'window', {
      style: 'casement',
      w: 1.8,
      h: 1.56,
      z: 1.18,
      open: 0.42,
      flip: true,
    }),
    makeOpening(divider.id, 0.56, 'door', {
      style: 'pocket',
      w: 1.26,
      h: 2.52,
      mat: 'walnut',
      open: 0.74,
    }),
    {
      type: 'room',
      id: uid(),
      name: 'Painting room',
      p: [1.05, 1.16],
      usage: 'Interior',
      mat: 'oak',
      target: 45,
      function: 'Work',
    },
    {
      type: 'room',
      id: uid(),
      name: 'Print room',
      p: [-4, 0.35],
      usage: 'Interior',
      mat: 'opal',
      target: 16,
      function: 'Work',
    },
    makeRoof([0, 0], 11.4, 6, {
      shape: 'shed',
      over: 0.96,
      pitch: 7.5,
      mat: 'coal',
      h: 0.19,
      skylight: { x: 1.52, y: -0.9, w: 5.9, d: 1.24 },
    }),
  ]
  function item(kind: Kind, x: number, y: number, o: Partial<Item> = {}) {
    l.entities.push(makeItem(kind, [x, y], o))
  }
  item('deck', 0, 4.46, { w: 11.64, d: 2.72, h: 0.19, z: -0.23, mat: 'teak' })
  item('pergola', 1.5, 4.43, { w: 8.48, d: 2.55, h: 3.24, count: 26, mat: 'cedar' })
  item('bench', -4.3, 4.68, { w: 1.68, mat: 'oak' })
  item('plant', -5.17, 3.72, { h: 1.46 })
  item('plant', 5.29, 5.36, { h: 1.58 })
  item('table', 1.42, -0.6, { w: 3.86, d: 1.36, mat: 'birch' })
  for (const x of [0.05, 1.42, 2.79]) {
    item('chair', x, 0.57, { w: 0.5, d: 0.51, mat: 'indigo' })
    item('chair', x, -1.77, { w: 0.5, d: 0.51, mat: 'rust', r: 180 })
  }
  for (const x of [-0.99, 1.59, 4.17])
    item('shelf', x, -2.62, { w: 2.54, d: 0.41, h: 2.08, mat: 'walnut' })
  item('bench', 5.27, 0.13, { r: 90, w: 2.61, d: 0.48, mat: 'cedar' })
  item('plant', 4.7, -1.8, { w: 0.88, d: 0.88, h: 1.7 })
  item('lamp', 4.82, 2.17, { light: 420 })
  item('lamp', -1.82, -1.55, { light: 420 })
  item('island', -4.02, 2.38, { mat: 'ash' })
  item('desk', -4.08, -1.24, { w: 2.13, d: 1.04 })
  item('chair', -4.07, -0.28, { w: 0.55, d: 0.5, mat: 'olive' })
  item('shelf', -4.04, -2.64, { w: 2.72 })
  item('path', -0.85, 7.2, { w: 1.68, d: 2.63 })
  for (const side of [-1, 1]) {
    item('deck', 8.56 * side, 0, { w: 4.6, d: 16.8, h: 0.06, z: -0.1, mat: 'lawn' })
    for (const [x, y, h] of [
      [7.6, -4.8, 5.8],
      [9, 1.2, 4.6],
      [7.4, 5.8, 3.73],
    ]) {
      item('tree', x * side, y, { h, w: h * 0.7, d: h * 0.72 })
    }
    for (let j = 0; j < 5; j++)
      item('plant', (2.38 + j * 0.78) * side, 6.44, { h: 0.7 + (j % 3) * 0.16, w: 0.76, d: 0.74 })
  }
  p.views = [
    { name: tr('From the garden'), eye: [9.4, 4.75, 16.3], target: [0.1, 1.6, 0.48], fov: 36 },
    { name: tr('At the worktable'), eye: [-1.95, 1.62, 1.9], target: [3.6, 1.3, -0.58], fov: 61 },
  ]
  const frames = layout(p, 'Studio review')
  frames[5].mat = 'brick'
  frames[6].mat = 'cedar'
  p.sheets = [
    { ...defaultSheet(p, 0), kind: 'Presentation board', frames },
    { ...defaultSheet(p, 0), kind: 'Floor plan' },
    { ...defaultSheet(p, 0), kind: 'Elevation' },
    { ...defaultSheet(p, 0), kind: 'Section', dir: 3, cut: -1.42 },
  ]
  return p
}
