import { type Item, type Level, type P, walls, openings } from './schema'
import {
  bounds,
  box,
  dist,
  footprint,
  geometry,
  angle,
  lerp,
  rad,
  rot,
  add,
  wallPrisms,
} from './geometry'
import { type DoorMode, leafRings } from './motion'
import { toHost, openingSolids } from './openings'
import { slices } from './drawings'

// Two passes of the lower envelope of squared distances to occupied grid sites.
// Coordinates in the distance field are integer cell centers.
function transform(data: Float64Array, offset: number, stride: number, n: number) {
  const points = new Int32Array(n),
    limits = new Float64Array(n + 1),
    f = new Float64Array(n)
  for (let j = 0; j < n; j++) f[j] = data[offset + j * stride]
  let k = 0
  limits[0] = -Infinity
  limits[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s: number
    while (true) {
      const v = points[k]
      s = (f[q] + q * q - f[v] - v * v) / (2 * (q - v))
      if (s > limits[k]) break
      k--
    }
    k++
    points[k] = q
    limits[k] = s
    limits[k + 1] = Infinity
  }
  k = 0
  for (let j = 0; j < n; j++) {
    while (limits[k + 1] < j) k++
    const v = points[k]
    data[offset + j * stride] = (j - v) ** 2 + f[v]
  }
}

// Planting crowns may overhang indoor rooms. Treat the stem as a solid
// obstacle and leave canopy clearance for a separate overhead study.
export function routeFootprint(e: Item, l: Level) {
  return e.kind === 'tree' || e.kind === 'pine' ? box(e.p, e.w * 0.044, e.w * 0.044) : footprint(e, l)
}
const cache = new WeakMap<Level, Map<string, ReturnType<typeof field>>>()
function field(l: Level, furniture: boolean, position: DoorMode) {
  const slab = geometry(l).slab
  const b = bounds(slab.flat(2)),
    step = Math.max(0.035, b.w / 450, b.d / 450)
  const nx = Math.ceil(b.w / step) + 2,
    ny = Math.ceil(b.d / step) + 2,
    x = b.x - step,
    y = b.y - step
  const data = new Float64Array(nx * ny)
  function paint(poly: P[][], value: number) {
    const rect = bounds(poly[0])
    const last = Math.min(ny, Math.ceil((rect.y + rect.d - y) / step))
    for (let row = Math.max(0, Math.floor((rect.y - y) / step)); row < last; row++)
      for (const [a, b] of slices(poly, y + (row + 0.5) * step)) {
        const j = Math.max(0, Math.ceil((a - x) / step - 0.5)),
          k = Math.min(nx, Math.ceil((b - x) / step - 0.5))
        if (k > j) data.fill(value, row * nx + j, row * nx + k)
      }
  }
  for (const poly of slab) paint(poly, 1e9)
  for (const w of walls(l)) {
    const a = angle(w.a, w.b)
    for (const seg of wallPrisms(l, w))
      if (seg.z - seg.h / 2 < 1.95 && seg.z + seg.h / 2 > 0.02) paint([seg.ring], 0)
    for (const o of openings(l, w.id)) {
      if (o.shade)
        for (const piece of openingSolids(o, w))
          if (piece.role === 'shade' && piece.base < 1.95 && piece.base + piece.h > 0.035)
            paint([piece.ring], 0)
      const c = lerp(w.a, w.b, o.u)
      if (o.type !== 'door' || o.z > 0.02 || o.h - o.frame < 1.95) paint([box(c, o.w, w.t, a / rad)], 0)
      else {
        for (const i of [-1, 1])
          paint([box(add(c, rot([(i * (o.w - o.frame)) / 2, 0], a)), o.frame, w.t, a / rad)], 0)
        if (position !== 'Clear frames') {
          const world = toHost(w, o)
          for (const ring of leafRings(position === 'Fully open' ? { ...o, open: 1 } : o, w.t)) {
            const poly = ring.map(world)
            paint([poly], 0)
            // Scan thin panels along their edges too. A panel can otherwise
            // fall wholly between grid rows and create a false shortcut.
            poly.forEach((a, i) => {
              const b = poly[(i + 1) % poly.length]
              const count = Math.ceil((dist(a, b) * 2) / step)
              for (let j = 0; j <= count; j++) {
                const [u, v] = lerp(a, b, j / (count || 1)),
                  ix = Math.floor((u - x) / step),
                  iy = Math.floor((v - y) / step)
                if (ix >= 0 && iy >= 0 && ix < nx && iy < ny) data[iy * nx + ix] = 0
              }
            })
          }
        }
      }
    }
  }
  for (const e of l.entities)
    if (
      e.type === 'item' &&
      e.z < 1.95 &&
      e.z + e.h > 0.035 &&
      !['rug', 'path', 'deck', 'pergola'].includes(e.kind) &&
      (furniture ||
        ['mass', 'block', 'beam', 'column', 'stair', 'rail', 'screen', 'void'].includes(e.kind))
    )
      paint([routeFootprint(e, l)], 0)
  for (let row = 0; row < ny; row++) transform(data, row * nx, 1, nx)
  for (let col = 0; col < nx; col++) transform(data, col, nx, ny)
  return { data, step, x, y, nx, ny }
}

export function clearanceField(l: Level, width: number, furniture: boolean, position: DoorMode) {
  const key = String(furniture) + position
  const store = cache.get(l) ?? new Map<string, ReturnType<typeof field>>()
  if (!store.has(key)) store.set(key, field(l, furniture, position))
  cache.set(l, store)
  const { data, step, nx, ny, x, y } = store.get(key)!
  const enough = (k: number) => (Math.sqrt(data[k]) - 0.5) * step * 2 >= width
  const pos = (k: number): P => [x + ((k % nx) + 0.5) * step, y + (Math.floor(k / nx) + 0.5) * step]
  function index(p: P) {
    const a = Math.floor((p[0] - x) / step),
      b = Math.floor((p[1] - y) / step)
    return a < 0 || a >= nx || b < 0 || b >= ny ? -1 : b * nx + a
  }
  const clearance = (k: number) => (Math.sqrt(data[k]) - 0.5) * step * 2
  const offsets = [-1, 1, nx, -nx, 1 + nx, 1 - nx, -1 + nx, -1 - nx]
  const canMove = (k: number, d: number) => {
    if (!enough(k + d)) return false
    if (Math.abs(d) === 1 || Math.abs(d) === nx) return true
    const vertical = Math.sign(d) * nx
    return enough(k + vertical) && enough(k + d - vertical)
  }
  return { pos, index, enough, clearance, step, nx, ny, x, y, size: data.length, offsets, canMove }
}
export type ClearanceField = ReturnType<typeof clearanceField>

export function circulation(
  l: Level,
  width: number,
  furniture = true,
  from?: P,
  to?: P,
  position: DoorMode = 'Clear frames',
) {
  const grid = clearanceField(l, width, furniture, position)
  const { size, index, pos, enough, clearance: gap, offsets, canMove } = grid
  const start = from ? index(from) : -1,
    end = to ? index(to) : -1
  const prior = new Int32Array(size).fill(-1),
    queue = new Int32Array(size)
  let n = 0
  if (start >= 0 && enough(start)) {
    queue[n++] = start
    prior[start] = start
  }
  for (let j = 0; j < n; j++) {
    const k = queue[j]
    for (const d of offsets) {
      if (prior[k + d] !== -1 || !canMove(k, d)) continue
      prior[k + d] = k
      queue[n++] = k + d
    }
  }
  const route: P[] = []
  let distance = 0,
    clearance = Infinity
  if (end >= 0 && prior[end] >= 0) {
    for (let k = end; ; k = prior[k]) {
      route.push(pos(k))
      clearance = Math.min(clearance, gap(k))
      if (start === k) break
      distance += dist(pos(k), pos(prior[k]))
    }
    route.reverse()
  }
  return { ...floorMap(grid, (k) => !from || prior[k] >= 0), route, distance, clearance, reachable: n }
}
export function floorMap(grid: ClearanceField, reachable: (cell: number) => boolean) {
  const { nx, ny, x, y, step, enough } = grid
  let free = 0
  const paths = ['', '']
  for (let row = 0; row < ny; row++) {
    for (let col = 0; col < nx;) {
      const k = row * nx + col
      if (!enough(k)) {
        col++
        continue
      }
      const active = Number(reachable(k))
      const a = col
      do {
        col++
        free++
      } while (col < nx && enough(row * nx + col) && active === Number(reachable(row * nx + col)))
      paths[active] += 'M' + a + ' ' + row + 'h' + (col - a) + 'v1H' + a + 'Z'
    }
  }
  return { paths, free, step, x, y }
}
