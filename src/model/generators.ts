import { blank, makeItem, makeOpening, makeRoof, makeWall } from './catalog'
import { uid, type Project, type Entity, type P, type Wall, type Roof } from './schema'
import { length } from './geometry'
import { outlineProperties, decode } from './operations'

export type Generator = {
  form: 'Pavilion' | 'Gallery'
  bays: number
  bay: number
  depth: number
  finish: 'Timber' | 'Concrete' | 'Brick'
  shade: number
  profile: Roof['shape']
}
export const initial: Generator = {
  form: 'Pavilion',
  bays: 4,
  bay: 3.2,
  depth: 6,
  finish: 'Timber',
  shade: 1.4,
  profile: 'hip',
}
function ring(points: P[], m: string, t = 0.22) {
  return points.map((pt, i) => makeWall(pt, points[(i + 1) % points.length], m, t))
}
function garden(p: Project, tree: 'tree' | 'pine') {
  const { w, d } = p.site
  const es = p.levels[0].entities
  for (const dx of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const y = -d * 0.38 + i * d * 0.15,
        x = (w * 0.41 + 0.6 * Math.sin(i * 39.15 + dx)) * dx
      const h = 3.2 + ((i * 7) % 4) * 0.9
      es.push(
        makeItem(tree, [x, y], { w: h * 0.51, d: h * 0.51, h, mat: ['leaf', 'spruce', 'moss'][i % 3] }),
      )
      for (let j = 0; j < 2; j++)
        es.push(
          makeItem('stone', [x + Math.sin(i + j), y + j * 0.5], {
            h: 0.65 + j * 0.26,
            w: 1.23,
            d: 0.91,
            r: i * 47,
            mat: 'ash',
          }),
        )
    }
}
export function generate(opts: Generator) {
  const { form, bays: n, bay: span, depth: d, shade, profile, finish } = opts
  const w = n * span,
    wallMat = { Timber: 'teak', Concrete: 'cement', Brick: 'brick' }[finish],
    frame = finish === 'Timber' ? 'walnut' : 'coal'
  const p = blank(form === 'Gallery' ? 'Inlet Gallery' : 'Orchard Pavilion'),
    l = p.levels[0],
    es = l.entities
  const addMany = (...objs: Entity[]) => es.push(...objs)
  function glazing(w: Wall, door = false, z = 0.08, height = l.height - 0.48) {
    return makeOpening(w.id, 0.5, door ? 'door' : 'window', {
      style: door ? 'sliding' : 'curtain',
      h: height,
      w: length(w) - 0.52,
      z: door ? 0 : z,
      mat: frame,
    })
  }
  p.site.w = w + 12
  p.site.d = d + 12
  if (form === 'Pavilion') {
    p.description =
      'A deep canopy wraps a transparent room. Repeated timber bays turn the garden edge into a sheltered outdoor living space.'
    p.site.latitude = 8
    l.height = 3.35
    const x = -w / 2,
      y = -d / 2
    const a = makeWall([x, y], [x, -y], wallMat),
      b = makeWall([-x, y], [-x, -y], wallMat)
    addMany(a, b, glazing(a), glazing(b))
    for (let j = 0; j < n; j++) {
      const left = x + span * j,
        right = left + span
      for (const side of [-1, 1]) {
        const host = makeWall([left, y * side], [right, y * side], wallMat)
        addMany(host, glazing(host, side === -1 && j === Math.floor(n / 2)))
      }
      if (j === 0 || j === n - 1)
        addMany(
          makeItem('screen', [left + span / 2, -y + 0.42], {
            w: span * 0.86,
            h: l.height,
            d: 0.14,
            mat: 'cedar',
            count: Math.round(span * 5),
          }),
        )
      addMany(
        makeItem('beam', [left, 0], {
          h: 0.23,
          d: 0.16,
          w: d + shade * 2,
          r: 90,
          z: l.height - 0.22,
          mat: wallMat,
        }),
      )
    }
    for (let j = 0; j <= n; j++)
      for (const dir of [-1, 1])
        addMany(
          makeItem('column', [x + j * span, (y - shade * 0.76) * dir], {
            mat: wallMat,
            h: l.height,
            w: 0.16,
            d: 0.16,
          }),
        )
    addMany(makeRoof([0, 0], w, d, { shape: profile, over: shade, mat: 'coal', pitch: 15, h: 0.16 }))
    for (const side of [-1, 1])
      addMany(
        makeItem('deck', [0, (d / 2 + 1) * side], { w: w + 1, d: 2, h: 0.21, z: -0.23, mat: 'oak' }),
      )
    addMany(
      makeItem('pool', [0, d / 2 + 3.35], { w: w * 0.91, d: 2.4 }),
      makeItem('sofa', [x + 2.55, -0.85], { mat: 'linen' }),
      makeItem('rug', [x + 2.55, 0], { mat: 'sand' }),
      makeItem('table', [x + 2.55, 0.37], { w: 1.65, h: 0.43, d: 0.64, mat: 'walnut' }),
      makeItem('lamp', [x + 0.69, -0.86]),
    )
    addMany(makeItem('table', [-x - 2, 0], { r: 90 }))
    for (const u of [-0.7, 0.7])
      for (const v of [-0.63, 0, 0.63])
        addMany(
          makeItem('chair', [-x - 2 + u, v], { r: u < 0 ? -90 : 90, mat: 'teak', w: 0.46, d: 0.45 }),
        )
    addMany({
      type: 'room',
      id: uid(),
      name: 'Garden room',
      function: 'Shared',
      target: 65,
      p: [0, 0],
      usage: 'Interior',
      mat: 'oak',
    })
    garden(p, 'tree')
  } else {
    p.description =
      'Two folded walls draw visitors into a tall sculpture court. A band of clerestories leaves the lower walls free for exhibitions.'
    p.site.mat = 'gravel'
    l.height = 5.4
    const x = w / 2,
      y = d / 2,
      k = Math.min(d * 0.24, w * 0.19)
    const poly: P[] = [
      [-x + k, -y],
      [x, -y],
      [x, y - k],
      [x - k, y],
      [-x + k, y],
      [-x, y - k],
      [-x, -y + k],
    ]
    const ws = ring(poly, wallMat, 0.38)
    addMany(...ws)
    for (const [j, wall] of ws.entries()) {
      if (j === 3) {
        addMany(
          makeOpening(wall.id, 0.5, 'door', {
            w: Math.min(3, length(wall) - 0.6),
            style: 'glass',
            mat: frame,
            h: 4.4,
          }),
        )
        continue
      }
      if (j === 2 || j === 4) addMany(glazing(wall, false, 0.1, 4.9))
      else addMany(glazing(wall, false, 3.84, 1.07))
    }
    addMany(
      makeItem('mass', [0, 0], {
        ...outlineProperties(poly),
        mat: 'ash',
        z: l.height,
        h: 0.39,
        name: 'Folded canopy',
      }),
    )
    const sail: P[] = [
      [-x - k * 0.3, y - k],
      [-x + k, y + 0.46],
      [x - k, y + 0.46],
      [x + k * 0.3, y - k],
      [x, y + shade],
      [-x, y + shade],
    ]
    addMany(
      makeItem('mass', [0, 0], {
        ...outlineProperties(sail),
        mat: wallMat,
        z: 4.7,
        h: 0.32,
        name: 'Entrance canopy',
      }),
    )
    for (let j = 0; j < n; j++) {
      const u = -x + span * (j + 0.5),
        z = 0.48 + (j % 3) * 0.24
      addMany(
        makeItem('block', [u, -y * 0.41], { w: 1.2, d: 1.2, h: z, mat: 'lime', name: 'Plinth' }),
        makeItem('stone', [u, -y * 0.41], {
          z: z + 0.19,
          w: 0.78,
          d: 0.83,
          h: 1.8 - (j % 2) * 0.75,
          r: j * 51,
          mat: j % 2 ? 'bronze' : 'coal',
        }),
      )
      addMany(makeItem('lamp', [u, -y + 0.57], { h: 2.72, light: 320, mat: 'coal' }))
    }
    addMany(
      makeItem('deck', [0, y + 1.35], { w: w * 0.62, d: 2.7, h: 0.15, z: -0.15, mat: 'sand' }),
      makeItem('path', [0, y + 4.1], { w: 3.5, d: 3.74, mat: 'cement' }),
    )
    for (const side of [-1, 1])
      addMany(
        makeItem('bench', [side * x * 0.5, y * 0.42], { mat: 'teak', w: 2.16 }),
        makeItem('pool', [side * (x * 0.55 + 1.65), y + 3.2], { w: x * 0.67, d: 3.3 }),
      )
    addMany({
      type: 'room',
      id: uid(),
      name: 'Exhibition hall',
      function: 'Shared',
      target: 80,
      p: [0, 0],
      usage: 'Interior',
      mat: 'cement',
    })
    garden(p, 'pine')
  }
  return decode(p)
}
export const orchard = () => generate(initial)
export const gallery = () =>
  generate({ ...initial, form: 'Gallery', finish: 'Concrete', depth: 10, bays: 5, shade: 1.8 })
