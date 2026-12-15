import { ceiling, lining } from './ceilings'
import { type P, type Project, type Level, walls, openings, elevation } from './schema'
import { add, angle, bounds, box, footprint, geometry, lerp, rad, rot, wallPieces } from './geometry'
import { roofHeight, roofPanels } from './roofs'
import { slices } from './drawings'
import { interior } from './analysis'

type Point = [number, number, number] // plan X, plan Y, elevation above the study floor
type Face = Point[][]
export function obstructions(p: Project, l: Level) {
  const faces: Face[] = []
  function prism(poly: P[][], z: number, h: number, rise: (pt: P) => number = () => 0) {
    const low = poly.map((ring) => ring.map((pt): Point => [...pt, Math.max(0, z + rise(pt))]))
    const high = poly.map((ring) => ring.map((pt): Point => [...pt, Math.max(0, z + h + rise(pt))]))
    if (high[0].every((pt) => pt[2] < 1e-5)) return
    faces.push(high)
    if (h < 1e-6) return
    faces.push(low)
    low.forEach((ring, k) =>
      ring.forEach((a, j) => {
        const next = (j + 1) % ring.length,
          b = ring[next]
        if (a[0] !== b[0] || a[1] !== b[1]) faces.push([[a, b, high[k][next], high[k][j]]])
      }),
    )
  }
  const first = Math.max(
    0,
    p.levels.findIndex((q) => q.id === l.id),
  )
  for (let index = first; index < p.levels.length; index++) {
    const level = index === first ? l : p.levels[index]
    const base = elevation(p, index) - elevation(p, first)
    if (index > first)
      for (const poly of geometry(level).slab) prism(poly, base - level.slab, level.slab)
    for (const room of interior(level)) {
      const finish = ceiling(p, level, room)
      if (finish && finish.mat !== 'glass')
        for (const panel of finish.panels) prism(panel, base + finish.height, lining)
    }
    const top = base + level.height
    if (index === p.levels.length - 1 && !level.entities.some((e) => e.type === 'roof'))
      for (const room of interior(level)) prism(room.poly, top, 0)
    for (const w of walls(level)) {
      const mid = lerp(w.a, w.b),
        a = angle(w.a, w.b)
      const part = (origin: P, x: number, z: number, width: number, height: number, d = w.t) => {
        prism([box(add(origin, rot([x, 0], a)), width, d, a / rad)], base + z, height)
      }
      for (const v of wallPieces(level, w)) part(mid, v.x, v.z - v.h / 2, v.w, v.h)
      for (const o of openings(level, w.id)) {
        const c = lerp(w.a, w.b, o.u),
          f = o.frame
        if (o.type === 'door' && !['sliding', 'glass'].includes(o.style)) {
          part(c, 0, o.z, o.w, o.h)
          continue
        }
        const n =
          o.style === 'curtain'
            ? Math.min(60, Math.ceil(o.w / 1.32))
            : ['sliding', 'casement', 'ribbon'].includes(o.style)
              ? 2
              : 1
        for (let j = 0; j <= n; j++) part(c, (o.w - f) * (j / n - 0.5), o.z, f, o.h, w.t * 0.92)
        for (const y of [0, o.h - f]) part(c, 0, o.z + y, o.w, f, w.t * 0.94)
        if (o.style === 'ribbon' || o.style === 'casement')
          part(c, 0, o.z + o.h * 0.7 - f / 2, o.w, f, w.t * 0.89)
      }
    }
    for (const e of level.entities) {
      if (e.type === 'roof') {
        const world = (pt: P) => add(e.p, rot(pt, e.r * rad))
        for (const panel of roofPanels(e)) {
          if (panel.mat === 'glass') continue
          const start = faces.length
          prism(panel.poly, top + e.z + panel.offset, panel.thickness, (pt) => roofHeight(e, pt))
          for (const pt of new Set(faces.slice(start).flat(2))) {
            const [x, y] = world([pt[0], pt[1]])
            pt[0] = x
            pt[1] = y
          }
        }
        if (e.shape !== 'flat') {
          const edge = box([0, 0], e.w, e.d)
          for (let j = 0; j < 4; j++)
            for (const t of [0, 0.5]) {
              const a = lerp(edge[j], edge[(j + 1) % 4], t),
                b = lerp(edge[j], edge[(j + 1) % 4], t + 0.5)
              const z = top + e.z
              faces.push([
                [
                  [...world(a), z],
                  [...world(b), z],
                  [...world(b), z + roofHeight(e, b)],
                  [...world(a), z + roofHeight(e, a)],
                ],
              ])
            }
        }
      }
      if (e.type !== 'item') continue
      if (['block', 'mass', 'deck', 'column', 'beam'].includes(e.kind) && e.mat !== 'glass')
        prism([footprint(e, level)], base + e.z, e.h)
      if (e.kind === 'screen' || e.kind === 'pergola') {
        const screen = e.kind === 'screen'
        for (let j = 0; j < e.count; j++) {
          const c = add(e.p, rot([e.w * ((j + 0.5) / e.count - 0.5), 0], e.r * rad))
          prism(
            [box(c, (0.56 * e.w) / e.count, e.d, e.r)],
            base + e.z + (screen ? 0 : 0.92 * e.h),
            e.h * (screen ? 1 : 0.08),
          )
        }
      }
    }
  }
  return faces
}

// Parallel projection onto a horizontal floor. Fill the union in a small binary
// raster using even-odd spans, retaining panel holes, overhangs and slab apertures.
export function shadows(
  faces: Face[],
  [dx, up, dy]: number[],
  origin: P,
  step: number,
  nx: number,
  ny: number,
) {
  const mask = new Uint8Array(nx * ny)
  if (up <= 1e-6) return mask.fill(1)
  for (const face of faces) {
    const projected = face.map((ring) =>
      ring.map(([x, y, z]): P => [
        (x - (z * dx) / up - origin[0]) / step,
        (y - (z * dy) / up - origin[1]) / step,
      ]),
    )
    const b = bounds(projected[0])
    if (b.x > nx || b.x + b.w < 0 || b.y > ny || b.y + b.d < 0) continue
    const end = Math.min(ny, Math.ceil(b.y + b.d - 0.5))
    for (let r = Math.max(0, Math.ceil(b.y - 0.5)); r < end; r++) {
      for (const [x1, x2] of slices(projected, r + 0.5)) {
        const a = Math.max(0, Math.ceil(x1 - 0.5)),
          b = Math.min(nx, Math.ceil(x2 - 0.5))
        if (b > a) mask.fill(1, r * nx + a, r * nx + b)
      }
    }
  }
  return mask
}
