import { readingHouse } from './reading'
import { gallery, orchard } from './generators'
import { lanternStudio } from './lantern'
import { blank, makeWall, makeItem, makeOpening, makeRoof } from './catalog'
import { uid, type RoomFunction, type Wall, type Kind, type Opening, type Roof } from './schema'
import { length } from './geometry'

function builder(name: string, w: number, d: number, base = 0) {
  const p = blank(name)
  p.base = base
  p.site = { ...p.site, w, d, mat: 'gravel' }
  let l = p.levels[0]
  function floor(name: string, height = 3.2) {
    l = { id: uid(), name, height, entities: [], slab: 0.22 }
    p.levels.push(l)
  }
  function wall(x: number, y: number, X: number, Y: number, mat = 'lime', t = 0.22) {
    const v = makeWall([x, y], [X, Y], mat, t)
    l.entities.push(v)
    return v
  }
  function rect(x: number, y: number, X: number, Y: number, m = 'lime') {
    return [wall(x, y, X, y, m), wall(X, y, X, Y, m), wall(x, Y, X, Y, m), wall(x, y, x, Y, m)] as const
  }
  function label(x: number, y: number, name: string, mat = 'oak', outside = false) {
    const program: Record<string, [RoomFunction, number]> = {
      'Living & dining': ['Living', 46],
      Kitchen: ['Service', 15],
      Study: ['Work', 12],
      Landing: ['Circulation', 8],
      Bath: ['Service', 6],
      'Principal suite': ['Sleeping', 24],
      'Great room': ['Living', 30],
      Bedroom: ['Sleeping', 14],
      Studio: ['Work', 45],
      'Guest suite': ['Sleeping', 34],
      'Family room': ['Living', 40],
      'Living hall': ['Living', 95],
      'Bedroom 1': ['Sleeping', 20],
      'Bedroom 2': ['Sleeping', 18],
      Gallery: ['Circulation', 24],
    }
    const schedule = program[name]
    l.entities.push({
      id: uid(),
      type: 'room',
      ...(schedule ? { function: schedule[0], target: schedule[1] } : {}),
      p: [x, y],
      name,
      mat,
      usage: outside ? 'Outside' : 'Interior',
    })
  }
  function item(
    kind: Kind,
    x: number,
    y: number,
    w?: number,
    d?: number,
    h?: number,
    mat?: string,
    r = 0,
    z?: number,
    count?: number,
  ) {
    const o = makeItem(kind, [x, y])
    Object.assign(o, {
      w: w ?? o.w,
      d: d ?? o.d,
      h: h ?? o.h,
      mat: mat ?? o.mat,
      r,
      z: z ?? o.z,
      count: count ?? o.count,
    })
    l.entities.push(o)
    return o
  }
  function open(
    w: Wall,
    u = 0.5,
    width = 0.96,
    style: Opening['style'] = 'single',
    h = 2.24,
    z = 0,
    mat = style === 'single' ? 'walnut' : 'coal',
  ) {
    l.entities.push(
      makeOpening(
        w.id,
        u,
        ['single', 'double', 'glass', 'sliding', 'pocket'].includes(style) ? 'door' : 'window',
        { style, w: width, h, z, mat },
      ),
    )
  }
  function glass(w: Wall, u = 0.5, width = length(w) - 0.65, h = 2.82, z = 0.04) {
    open(w, u, width, 'curtain', h, z)
  }
  function roof(
    x: number,
    y: number,
    X: number,
    Y: number,
    mat = 'lime',
    h = 0.32,
    over = 0.5,
    shape: Roof['shape'] = 'flat',
    pitch = 18,
  ) {
    l.entities.push(makeRoof([(x + X) / 2, (y + Y) / 2], X - x, Y - y, { mat, h, over, shape, pitch }))
  }
  function tree(x: number, y: number, h = 4.5, mat = 'leaf', pine = false, z = 0) {
    item(pine ? 'pine' : 'tree', x, y, h * (pine ? 0.37 : 0.71), h * (pine ? 0.37 : 0.68), h, mat, 0, z)
  }
  function dining(x: number, y: number) {
    item('table', x, y)
    for (const dx of [-0.65, 0, 0.65])
      for (const dy of [-0.77, 0.77])
        item('chair', x + dx, y + dy, 0.48, 0.49, 0.79, 'walnut', dy < 0 ? 0 : 180)
  }
  function living(x: number, y: number) {
    item('rug', x, y, 3.6, 2.6, 0.025, 'sand')
    item('sofa', x, y - 0.99, 2.9, 1, 0.78, 'linen')
    item('table', x, y + 0.15, 1.45, 0.65, 0.36, 'teak')
    item('chair', x + 1.45, y + 0.45, 0.7, 0.68, 0.74, 'olive', 110)
    item('lamp', x - 1.65, y - 0.73)
  }
  function kitchen(x: number, y: number) {
    item('island', x, y, 3.4, 0.75, 0.91, 'oak')
    item('range', x - 0.65, y)
    item('sink', x + 0.82, y, 0.76, 0.57, 0.12, 'chalk', 0, 0.91)
    item('fridge', x + 2.22, y)
    item('island', x, y + 1.8, 3.2, 0.9, 0.93, 'sand')
  }
  function bath(x: number, y: number) {
    item('wc', x - 0.68, y - 0.95)
    item('sink', x + 0.45, y - 1)
    item('bath', x, y + 0.94)
  }
  function bed(x: number, y: number) {
    item('rug', x, y + 0.55, 2.8, 2, 0.02, 'linen')
    item('bed', x, y)
    item('lamp', x - 1.28, y - 0.65)
    item('desk', x, y + 1.9)
  }
  return {
    p,
    floor,
    wall,
    rect,
    label,
    item,
    open,
    glass,
    roof,
    tree,
    dining,
    living,
    kitchen,
    bath,
    bed,
  }
}
function courtyard() {
  const {
    p,
    floor,
    wall,
    rect,
    label,
    item,
    open,
    glass,
    roof,
    tree,
    dining,
    living,
    kitchen,
    bath,
    bed,
  } = builder('Courtyard House', 24, 19)
  p.description =
    'A sheltered garden mediates between the living pavilion and a quiet sleeping wing. Oak fins filter afternoon light across the pool terrace.'
  const [north, east, south, west] = rect(-8, -6, 8, 4)
  glass(north, 0.35, 8)
  glass(east, 0.23, 3.65)
  glass(east, 0.73, 4.75)
  glass(south, 0.255, 7.45)
  open(south, 0.594, 2.5, 'sliding', 2.86)
  glass(south, 0.86, 3.6)
  glass(west)
  const [n, e, s, w] = rect(-2, -2, 2, 1.6, 'teak')
  for (const a of [n, e, s, w]) glass(a)
  label(0, 0, 'Garden', 'gravel', true)
  tree(0, -0.2, 2.75, 'moss')
  label(-5, 2, 'Living & dining')
  const part = wall(3, -6, 3, 4, 'lime', 0.14)
  open(part, 0.24)
  open(part, 0.76)
  const cut = wall(3, -1.5, 8, -1.5, 'lime', 0.14)
  open(cut, 0.3)
  label(5, -4, 'Kitchen', 'tile')
  label(5, 1, 'Study')
  kitchen(5.12, -5.3)
  living(-5.4, 1.45)
  dining(-5.38, -3.6)
  item('shelf', 5.6, -1, 3.2)
  item('desk', 5.52, 1.2, 2, 0.88)
  item('chair', 5.5, 0.45)
  item('plant', 7.3, 3.22)
  const courtyardStair = item('stair', -0.35, -4.8, 1.2, 4.5, 3.2, 'oak', 90)
  // Keep the lower canopies outside the private floor and the full stair opening.
  roof(-8.53, -6.53, -3.1, 4.53, 'lime', 0.31, 0)
  roof(-3.1, 1.46, 8.53, 4.53, 'lime', 0.31, 0)
  roof(-3.1, -6.53, 8.53, -6.1, 'lime', 0.31, 0)
  roof(8.05, -6.1, 8.53, 1.46, 'lime', 0.31, 0)
  item('deck', 0, 5.3, 17, 2.6, 0.23, 'teak')
  item('pool', -3.7, 7.22, 9.5, 2.5, 0.16)
  item('deck', -4, 5.97, 10, 1, 0.14, 'sand', 0, -0.05)
  for (const i of [0, 1, 2, 3, 4])
    item('path', 3.7, 6.45 + i * 0.65, 2.4, 0.56, 0.12, 'cement', 0, -0.05)
  item('screen', 5.6, 4.49, 3.3, 0.2, 3.2, 'cedar', 0, 0, 19)
  item('screen', 8.39, 1.66, 4.3, 0.19, 3.2, 'teak', 90, 0, 24)
  item('beam', 0, 4.42, 17, 0.52, 0.34, 'lime', 0, 2.9)
  for (const x of [-8, -0.1, 7.94]) item('column', x, 4.48, 0.32, 0.35, 3.1, 'lime')
  item('bench', -5, 5.12, 2.8, 0.56, 0.4, 'linen')
  item('plant', -7.55, 5.2)
  for (const [x, y, h, m] of [
    [-10, 3, 5, 0],
    [-10, -4, 7, 1],
    [-7, -7, 4, 1],
    [-3, -7.8, 6, 0],
    [4, -7.3, 6.8, 1],
    [7.5, -7.2, 5, 0],
    [9.8, -5.4, 7.2, 1],
    [10, -0.4, 4.8, 0],
    [9, 6.6, 3.6, 0],
    [-9.95, 7.42, 2.9, 1],
  ]) {
    tree(x, y, h, m ? 'leaf' : 'moss')
    tree(x - 0.65, y + 0.38, h * 0.5, 'spruce')
  }
  for (const x of [-10.1, 10.12]) {
    item('deck', x, 0, 3.1, 17, 0.11, 'lawn', 0, -0.118)
    for (let i = 0; i < 14; i++)
      tree(
        x + Math.sin(i * 45) * 0.86,
        i * 1.21 - 8,
        1.45 + (i % 4) * 0.24,
        i % 2 ? 'moss' : 'leaf',
        false,
        -0.52,
      )
  }
  floor('Private floor', 3)
  const [a, b, c, d] = rect(-3, -6, 7.95, 1.36, 'teak')
  glass(a, 0.78, 4.12, 2.52)
  glass(c, 0.78, 4.12, 2.72)
  glass(c, 0.22, 3.73, 2.72)
  glass(b, 0.5, 5.8, 2.74)
  open(d, 0.75, 2.4, 'fixed', 1.65, 0.92)
  const part2 = wall(3.2, -6, 3.2, 1.36, 'lime', 0.15)
  open(part2, 0.38)
  const bathwall = wall(-3, -2.16, 3.2, -2.16, 'lime', 0.15)
  open(bathwall, 0.76)
  item('void', -0.35, -4.8, 1.24, 4.54, 0.05, 'chalk', 90).stairCut = {
    stair: courtyardStair.id,
    gap: 0.02,
  }
  label(-1, -3, 'Landing')
  label(-1, 0, 'Bath', 'tile')
  label(5, 0, 'Principal suite')
  bath(-0.6, -0.43)
  bed(5.55, -3.74)
  item('screen', -1, 1.7, 3.7, 0.22, 3.02, 'cedar', 0, 0, 20)
  item('screen', 8.22, -4.5, 3, 0.16, 3, 'cedar', 90, 0, 17)
  item('deck', 2.45, 2.6, 11.9, 2.47, 0.16, 'oak', 0, 0.33)
  item('rail', 2.45, 3.82, 11.85, 0.055, 0.96, 'glass', 0, 0.48, 9)
  item('rail', 8.33, 2.57, 2.54, 0.055, 0.96, 'glass', 90, 0.48, 2)
  item('plant', 7.47, 2.6, 1.36, 1.3, 1.9, 'spruce', 0, 0.49)
  roof(-3, -6, 8, 1.36, 'lime', 0.36, 0.69)
  return p
}
function cabin() {
  const { p, rect, wall, glass, open, label, bed, roof, living, tree, item, kitchen, bath } = builder(
    'Pine Cabin',
    19,
    16,
  )
  p.description =
    'A compact timber retreat under a single folded roof. The long glass elevation opens onto a low deck in the pines.'
  p.site.mat = 'lawn'
  p.site.latitude = 51
  const [a, b, c, d] = rect(-5.5, -3.6, 5.5, 3.6, 'cedar')
  glass(c, 0.33, 6.45)
  open(c, 0.826, 2.34, 'sliding', 2.82)
  glass(d, 0.48, 4.7)
  open(b, 0.7, 2.1, 'fixed', 1.3, 1.12)
  open(a, 0.32, 2.4, 'ribbon', 0.85, 1.42)
  const v = wall(1.8, -3.6, 1.8, 3.6)
  open(v, 0.23)
  open(v, 0.68)
  wall(1.8, -0.45, 5.5, -0.45)
  label(0, 0, 'Great room')
  label(4, -2, 'Bath', 'slate')
  label(4, 1, 'Bedroom')
  kitchen(-3.2, -3)
  living(-2, 1.54)
  bed(3.64, 0.95)
  bath(3.64, -1.98)
  roof(-5.5, -3.6, 5.5, 3.6, 'coal', 0.21, 0.76, 'gable', 30)
  const canopy = p.levels[0].entities.at(-1)
  if (canopy?.type === 'roof') canopy.skylight = { w: 2.6, d: 1.5, x: -1.5, y: 1.75 }
  item('deck', 0, 4.7, 12, 2.36, 0.17, 'oak')
  item('block', -4, -1, 0.76, 0.84, 5.8, 'brick')
  item('bench', 1, 5)
  for (let i = 0; i < 16; i++) {
    const x = i < 6 ? -7.6 : i < 12 ? 7.55 : (i - 13.5) * 3,
      y = i < 12 ? (i % 6) * 2.26 - 6 : -6.38
    tree(x + Math.sin(i) * 0.68, y, 4 + (i % 4), i % 2 ? 'leaf' : 'spruce', true)
  }
  return p
}
function loft() {
  const { p, floor, wall, rect, glass, open, label, item, dining, living, kitchen, bed, bath, roof } =
    builder('Foundry Loft', 22, 17)
  p.description =
    'A masonry shell with a lightweight steel mezzanine. Repeated factory glazing gives the studio a double-height outlook.'
  p.site.mat = 'cement'
  for (let i = 0; i < 2; i++) {
    if (i) floor('Mezzanine')
    const [n, e, s, w] = rect(-7, -5, 7, 5, 'brick')
    for (let k = 0; k < 6; k++) {
      glass(s, (k + 0.5) / 6, 1.94, 2.5, 0.38)
      glass(n, (k + 0.5) / 6, 1.94, 2.5, 0.38)
    }
    for (let k = 0; k < 4; k++) {
      glass(e, (k + 0.5) / 4, k === 1 && i ? 1.36 : 2.1, 2.5, 0.38)
      if (!i && !k) open(w, 0.125, 1.48, 'double')
      else glass(w, (k + 0.5) / 4, 2.1, 2.5, 0.38)
    }
    for (const x of [-4.6, 0, 4.6]) {
      item('column', x, -0.4, 0.22, 0.22, 3.2, 'coal')
      item('beam', x, 0, 10, 0.21, 0.26, 'coal', 90, 2.94)
    }
    if (!i) {
      kitchen(1.5, -4.3)
      dining(3.52, 1.86)
      living(-2.6, 2.32)
      item('stair', -6, -1.38, 1.2, 4.8, 3.2, 'walnut')
      label(1, 1, 'Studio', 'cement')
      item('shelf', -2.5, -4.55, 3)
    } else {
      item('void', 0, 2.28, 13.9, 5.35)
      item('void', -6, -2.08, 1.22, 3.4)
      item('rail', 0.76, -0.52, 12.28)
      open(wall(2.33333, -5, 2.33333, -0.4), 0.78)
      wall(2.33333, -0.4, 7, -0.4)
      label(-2, -2, 'Bedroom')
      label(5, -2, 'Bath', 'tile')
      bed(-1, -3.5)
      bath(5.1, -2.78)
      roof(-7, -5, 7, 5, 'zinc', 0.2, 0.16, 'shed', 7)
    }
  }
  return p
}
function hillside() {
  const {
    p,
    rect,
    wall,
    open,
    glass,
    item,
    tree,
    roof,
    label,
    floor,
    bed,
    dining,
    kitchen,
    living,
    bath,
  } = builder('Hillside Residence', 28, 24, -3.2)
  p.description =
    'A stepped home on a south-facing slope. A double-height living space opens toward the valley, below a bridge of bedrooms.'
  p.levels[0].name = 'Lower ground'
  p.site.slope = -16
  p.site.mat = 'lawn'
  p.site.latitude = 35
  const [, b, c] = rect(-7, 0, 7, 8, 'cement')
  open(c, 0.22, 4.8, 'sliding', 2.64)
  glass(c, 0.75, 6.12)
  glass(b, 0.79, 2.8)
  open(wall(0, 0, 0, 8), 0.72)
  label(-2, 5, 'Guest suite')
  label(3, 5, 'Family room', 'tile')
  living(3.2, 5.3)
  bed(-3.6, 3.5)
  const stairs = () => item('stair', -5.8, 3.6, 1.26, 4.5, 3.2, 'teak', 180)
  const lowerStair = stairs()
  lowerStair.matchLevel = true
  floor('Garden floor')
  const [n, e, s, w] = rect(-7, -5, 7, 8, 'lime')
  glass(s, 0.21, 5.4)
  open(s, 0.5, 2.16, 'sliding', 2.86)
  glass(s, 0.774, 5.46)
  glass(e, 0.63, 8.3)
  glass(w, 0.7, 6)
  open(n, 0.36, 1.45, 'double')
  glass(n, 0.68, 6.92)
  item('void', -5.8, 3.6, 1.32, 4.56, 0.1, 'chalk', 180).stairCut = { stair: lowerStair.id, gap: 0.03 }
  const upperStair = item('stair', -4.24, 3, 1.26, 4.5, 3.2, 'teak', 180)
  upperStair.matchLevel = true
  kitchen(2.75, -4.32)
  dining(2, -0.4)
  living(3.48, 5.35)
  label(1, 1, 'Living hall', 'oak')
  const bathwall = wall(-3.4, -5, -3.4, -1.3)
  open(bathwall, 0.5)
  wall(-7, -1.3, -3.4, -1.3)
  bath(-5.16, -3.15)
  label(-5, -3, 'Bath', 'tile')
  item('deck', 0, 9.35, 15, 2.75, 0.3, 'teak', 0, -0.3)
  item('rail', 0, 10.67, 15, 0.07, 1.04, 'glass', 0, 0, 12)
  item('pergola', -3.7, 9.29, 7.2, 2.75, 3, 'teak')
  for (const x of [-6.85, -0.4, 6.85]) item('column', x, 10.51, 0.32, 0.32, 3.2, 'cement', 0, -3.2)
  for (const x of [-6, 5, 6]) item('lamp', x, 9.7, 0.35, 0.35, 0.77, 'coal')
  for (let i = 0; i < 20; i++) {
    const x = i < 10 ? -10.46 : 10.46,
      y = (i % 10) * 2.2 - 10
    tree(
      x + Math.sin(i) * 1.5,
      y,
      3 + (i % 5),
      i % 3 ? 'leaf' : 'moss',
      i % 2 === 0,
      y * Math.tan((-16 * Math.PI) / 180),
    )
  }
  floor('Bedroom floor')
  const [N, E, S, W] = rect(-7, -5, 7, 8, 'teak')
  glass(S, 0.52, 12.9)
  glass(E, 0.68, 7.5)
  glass(N, 0.16, 3.84)
  glass(N, 0.5, 4.4)
  glass(N, 0.84, 3.84)
  glass(W, 0.68, 7.5)
  item('void', -4.24, 3, 1.32, 4.56, 0.1, 'chalk', 180).stairCut = { stair: upperStair.id, gap: 0.03 }
  item('void', 3.4, 5, 6.8, 5.68)
  item('rail', 3.4, 2, 6.8)
  item('rail', -0.1, 5, 5.86, 0.06, 1, 'coal', 90)
  const pts = [-7, -2.5, 2.5, 7]
  for (let i = 0; i < 3; i++) {
    const x = (pts[i] + pts[i + 1]) / 2
    open(wall(pts[i], -0.18, pts[i + 1], -0.18), 0.8)
    if (i) wall(pts[i], -5, pts[i], -0.18)
    label(x, -2, i === 1 ? 'Bath' : 'Bedroom ' + (i ? 2 : 1), i === 1 ? 'tile' : 'oak')
    if (i === 1) bath(x, -2.86)
    else bed(x, -3.34)
  }
  label(-2, 2, 'Gallery')
  item('desk', -2, 6.53, 2.5)
  item('chair', -2, 5.85)
  item('shelf', -5.44, 7.46)
  roof(-7, -5, 7, 0.2, 'coal', 0.23, 0.5, 'shed', 12)
  roof(-7, 0.5, 7, 8, 'lime', 0.3, 0.64)
  return p
}
export const samples = [courtyard, cabin, loft, hillside, orchard, gallery, readingHouse, lanternStudio]
export const titles = [
  'Courtyard House',
  'Pine Cabin',
  'Foundry Loft',
  'Hillside Residence',
  'Orchard Pavilion',
  'Inlet Gallery',
  'Cedar Reading House',
  'Lantern Studio',
]
