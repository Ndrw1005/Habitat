import { blank, makeItem, makeWall, makeOpening, makeRoof } from './catalog'
import { type Item, type Kind, type P, type Wall, uid, round } from './schema'
import { defaultSheet } from './documentation'
import { tr } from '../locale'
import { length } from './geometry'

export type HallOptions = {
  banks: number
  seats: number
  rows: number
  pitch: number
  aisle: number
  rise: number
  finish: 'Timber' | 'Concrete' | 'Brick'
  fabric: 'rust' | 'ink' | 'olive'
}
export const smallHall: HallOptions = {
  banks: 3,
  seats: 8,
  rows: 12,
  pitch: 1.04,
  aisle: 1.5,
  rise: 0,
  finish: 'Brick',
  fabric: 'rust',
}
export const largeHall: HallOptions = { ...smallHall, banks: 4, seats: 10, rows: 25, rise: 0.08 }
export function seatCount(o: HallOptions) {
  return o.rows * o.banks * o.seats
}
export function hall(o: HallOptions) {
  const p = blank('Alder Hall'),
    l = p.levels[0],
    es = l.entities
  const { banks, seats, rows, pitch, aisle, rise } = o
  const spacing = 0.62,
    block = seats * spacing,
    side = Math.max(1.85, aisle + 0.45)
  const w = round(2 * side + banks * block + (banks - 1) * aisle),
    x = w / 2
  const cross = rows >= 16 ? aisle : 0,
    mid = Math.ceil(rows / 2)
  const stageDepth = Math.min(8, Math.max(4.5, w * 0.23))
  const d = round(stageDepth + pitch * rows + 4 + cross),
    y = d / 2
  const height = round(Math.max(6.6, w * 0.21, 5.5 + rows * rise), 2)
  const wallMat = { Brick: 'brick', Timber: 'teak', Concrete: 'cement' }[o.finish]
  const foyer = 4.6,
    entry = y + foyer
  l.height = height
  p.site = { ...p.site, w: w + 16, d: d + 22, mat: 'gravel', center: [0, 3.5] }
  p.description =
    'A public hall with a shaded colonnade, a glazed foyer and clerestory light between deep piers. The stage faces individually numbered seats.'
  p.sun = { day: 140, time: 14.2, sky: 'Clear', exposure: 1.23 }
  function item(
    kind: Kind,
    cx: number,
    cy: number,
    w: number,
    d: number,
    h: number,
    mat: string,
    z = 0,
    extra: Partial<Item> = {},
  ) {
    const obj = makeItem(kind, [round(cx, 5), round(cy, 5)], { w, d, h, z, mat, ...extra })
    es.push(obj)
    return obj
  }
  function wall(a: P, b: P, mat = wallMat, h = 0, t = 0.32) {
    const host = makeWall(a, b, mat, t)
    host.h = h
    host.back = mat === wallMat ? 'birch' : 'lime'
    es.push(host)
    return host
  }
  function glass(host: Wall, at: number, width: number, base: number, h: number, door = false) {
    es.push(
      makeOpening(host.id, at / length(host), door ? 'door' : 'window', {
        w: width,
        h,
        mat: door ? 'teak' : 'coal',
        style: door ? 'double' : 'curtain',
        z: base,
        ...(door ? { open: 0.82 } : {}),
        flip: true,
      }),
    )
  }
  wall([-x, -y], [x, -y])
  const back = wall([-x, y], [x, y])
  const foyerHeight = 4
  const front = wall([-x, entry], [x, entry], 'teak', foyerHeight, 0.23)
  const bays = Math.max(4, Math.round(d / 4.3)),
    span = d / bays
  for (const sign of [-1, 1]) {
    const flank = wall([x * sign, -y], [x * sign, y])
    const lobby = wall([sign * x, y], [sign * x, entry], wallMat, foyerHeight)
    glass(lobby, foyer / 2, foyer - 0.76, 0.16, 3.56)
    for (let j = 0; j < bays; j++) {
      const offset = (j + 0.5) * span
      const exit = j === bays - 1 || j === Math.floor(stageDepth / span)
      if (exit) glass(flank, offset, 1.9, 0, 2.65, true)
      else glass(flank, offset, span - 0.92, height - 2.66, 2.04)
      if (!exit)
        item('screen', sign * (x - 0.25), -y + offset, span - 0.54, 0.12, height - 3.22, 'cedar', 0.24, {
          r: 90,
          count: Math.max(6, Math.round(span / 0.135)),
        })
    }
    for (let j = 0; j <= bays; j++)
      item('column', sign * (x + 0.35), -y + span * j, 0.95, 0.42, height + 0.15, wallMat)
    item('beam', sign * (x + 0.25), 0, 0.76, d + 0.46, 0.36, 'sand', height - 0.34)
  }
  const blocks = Array.from({ length: banks }, (_, k) => -x + side + block / 2 + k * (block + aisle))
  const axes = [-x, ...blocks.slice(1).map((cx) => cx - block / 2 - aisle / 2), x]
  const entrances = [-x + 1.36, ...axes.slice(1, -1), x - 1.36]
  for (const v of entrances) {
    const width = Math.min(1.94, Math.max(1.5, aisle + 0.24))
    glass(back, v + x, width, 0, 2.7, true)
    const sliding = makeOpening(front.id, (v + x) / w, 'door', {
      style: 'sliding',
      w: 2,
      h: 3.42,
      mat: 'coal',
      open: 0.86,
    })
    es.push(sliding)
  }
  for (let j = 1; j < entrances.length; j++) {
    const space = entrances[j] - entrances[j - 1]
    const center = (entrances[j] + entrances[j - 1]) / 2
    glass(front, center + x, space - 2.38, 0.11, 3.31)
    if (space > 4.8) item('bench', center, y + 0.58, space - 2.82, 0.59, 0.47, 'walnut', 0.01)
  }
  es.push(
    {
      type: 'room',
      p: [0, 0],
      name: 'Auditorium',
      mat: 'oak',
      id: uid(),
      usage: 'Interior',
      function: 'Shared',
    },
    {
      type: 'room',
      p: [0, y + foyer * 0.5],
      name: 'Foyer',
      id: uid(),
      mat: 'sand',
      usage: 'Interior',
      function: 'Circulation',
    },
  )
  const stageWidth = w * 0.76
  item('deck', 0, -y + stageDepth / 2 + 0.12, stageWidth, stageDepth - 0.46, 0.78, 'teak', 0, {
    name: tr('Stage'),
  })
  item('screen', 0, -y + 0.35, stageWidth + 0.55, 0.21, height - 1.6, 'walnut', 0.35, {
    count: Math.min(100, Math.floor(stageWidth / 0.18)),
  })
  item(
    'block',
    0,
    -y + 0.55,
    Math.min(10, stageWidth * 0.66),
    0.13,
    Math.min(height - 2.2, stageWidth * 0.35),
    'linen',
    1.56,
  )
  item('desk', -stageWidth * 0.32, -y + stageDepth - 1.26, 1.16, 0.63, 1.1, 'walnut', 0.78)
  for (const sign of [-1, 1])
    for (let k = 0; k < 4; k++)
      item(
        'deck',
        sign * (stageWidth / 2 + 0.16 + k * 0.32),
        -y + stageDepth - 1.52,
        0.32,
        1.6,
        (0.78 * (4 - k)) / 5,
        'oak',
      )
  const first = -y + stageDepth + 1.65
  const rowAt = (j: number) => first + (j + 0.5) * pitch + (j >= mid ? cross : 0)
  for (let row = 0; row < rows; row++) {
    const cy = rowAt(row)
    const z = round(row * rise, 4)
    if (z > 0) item('deck', 0, cy, w - 2 * side + 0.48, pitch, z, 'oak')
    if (cross && row === mid && z > 0)
      item('deck', 0, cy - pitch / 2 - cross / 2, w - 2 * side + 0.48, cross, z, 'oak')
    for (const [bank, cx] of blocks.entries())
      for (let col = 0; col < seats; col++) {
        const px = cx + (col - (seats - 1) / 2) * spacing
        const name =
          String(row + 1).padStart(2, '0') +
          '–' +
          String.fromCharCode(65 + bank) +
          String(col + 1).padStart(2, '0')
        item('chair', px, cy, 0.548, 0.55, 0.915, o.fabric, z + 0.006, { r: 180, name })
      }
  }
  if (rise > 0) {
    const edge = x - side + 0.21
    item('rail', 0, rowAt(rows - 1) + pitch / 2 - 0.04, edge * 2, 0.05, 1.1, 'coal', (rows - 1) * rise, {
      count: Math.min(100, Math.ceil(w / 0.6)),
    })
    for (const v of [-edge, edge])
      for (let row = 0; row < rows; row++) {
        if (row * rise < 0.3) continue
        item('rail', v, rowAt(row), pitch, 0.05, 1.1, 'coal', row * rise, { count: 3, r: 90 })
      }
  }
  for (let j = 0; j <= bays; j++)
    item('beam', 0, -y + j * span, w + 0.6, 0.24, 0.66, 'teak', height - 0.64)
  const lights = Math.min(6, Math.max(2, Math.round(w / 6)))
  for (let k = 0; k < lights; k++) {
    const width = w / lights,
      cx = -x + (k + 0.5) * width
    es.push(
      makeRoof([cx, 0], width, d + 1.52, {
        mat: 'zinc',
        over: 0,
        h: 0.23,
        skylight: { x: 0, y: 0, w: 0.98, d: d * 0.68 },
      }),
    )
    for (const sign of [-1, 1])
      item('beam', cx + sign * 0.62, 0, 0.15, d + 0.12, 0.38, 'birch', height - 0.37)
  }
  es.push(
    makeRoof([0, entry - 1.17], w + 2, foyer + 2.86, {
      over: 0,
      mat: 'coal',
      z: foyerHeight - height,
      h: 0.2,
    }),
  )
  item('deck', 0, entry + 1.94, w + 3, 4.28, 0.14, 'cement', -0.14)
  for (const v of axes) {
    item('column', v, entry + 1.97, 0.35, 0.42, foyerHeight, 'cement')
    item('beam', v, entry + 1.3, 0.21, 2.62, 0.32, 'teak', foyerHeight - 0.32)
  }
  item('beam', 0, entry + 2.34, w + 2, 0.26, 0.45, 'cedar', foyerHeight - 0.33)
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const h = 4.5 + ((k * 7) % 4) * 0.85
      item(
        'tree',
        sign * (x + 4 + 0.36 * Math.sin(k * 2)),
        ((k - 1.84) * d) / 4,
        h * 0.63,
        h * 0.63,
        h,
        k % 2 ? 'moss' : 'leaf',
      )
    }
    item('path', sign * (x * 0.56), entry + 4.8, w * 0.33, 4.8, 0.1, 'sand', -0.1)
  }
  p.guides = {
    origin: [-x, -y],
    x: axes.slice(1).map((v, j) => round(v - axes[j], 6)),
    y: [...Array(bays).fill(round(span, 6)), foyer],
    angle: 0,
  }
  p.views = [
    {
      name: tr('From the stalls'),
      eye: [-0.6, 1.22 + Math.floor(rows * 0.58) * rise, rowAt(Math.floor(rows * 0.58))],
      target: [0, 2.45, -y + 1.65],
      fov: 67,
    },
    {
      name: tr('From the stage'),
      eye: [-stageWidth * 0.28, 2.5, -y + 2.2],
      target: [0, 1.35 + rows * rise * 0.55, y - 1.2],
      fov: 68,
    },
    {
      name: tr('Entrance court'),
      eye: [w * 0.38, foyerHeight + 2, entry + w * 1.1],
      target: [0, 2.45, entry - 1.3],
      fov: 43,
    },
  ]
  p.sheets = [
    { ...defaultSheet(p, 0), kind: 'Portfolio', camera: p.views[2] },
    { ...defaultSheet(p, 0), kind: 'Floor plan', tags: false, dimensions: 'Overall extents' },
    {
      ...defaultSheet(p, 0),
      kind: 'Section',
      dir: 1,
      cut: round(-blocks[0] + (seats % 2 ? 0 : spacing / 2) - 0.548 * 0.424, 5),
    },
    { ...defaultSheet(p, 0), kind: 'Axonometric', roof: false },
  ]
  return p
}
