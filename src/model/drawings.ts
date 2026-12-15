import { terrain, gradeAt, terrainDepth } from './site'
import { ceiling, lining } from './ceilings'
import { roofHeight, roofPanels } from './roofs'
import { worldStairs } from './stairs'
import { type P, type Project, elevation, walls, openings, wallHeight } from './schema'
import { box, angle, lerp, wallPieces, rot, rad, geometry, roofFaces, add, footprint } from './geometry'
export type Face = { points: P[]; mat: string; depth: number; cut?: boolean }
export const directions = ['South', 'West', 'North', 'East'] as const
export function slices(poly: P[][], y: number) {
  const hits: number[] = []
  for (const ring of poly)
    for (let i = 0; i < ring.length; i++) {
      const [x1, y1] = ring[i],
        [x2, y2] = ring[(i + 1) % ring.length]
      if (y1 > y !== y2 > y) hits.push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1))
    }
  hits.sort((a, b) => a - b)
  const pairs: P[] = []
  for (let i = 0; i < hits.length - 1; i += 2)
    if (hits[i + 1] - hits[i] > 0.00001) pairs.push([hits[i], hits[i + 1]])
  return pairs
}
// Section coordinates use horizontal drawing position and negative world height.
export function groundSection(p: Project, direction: number, cut: number, window?: P) {
  const angle = (direction * Math.PI) / 2
  const point = (u: number): P => [u, -gradeAt(p.site, rot([u, cut], angle))]
  const runs: { a: P; b: P; band: P[] }[] = []
  for (const region of terrain(p)) {
    const rings = region.map((r) => r.map((v) => rot(v, -angle)))
    for (const [left, right] of slices(rings, cut)) {
      const x = Math.max(window?.[0] ?? -Infinity, left)
      const y = Math.min(window?.[1] ?? Infinity, right)
      if (y - x < 1e-5) continue
      const a = point(x),
        b = point(y)
      runs.push({ a, b, band: [a, b, [y, b[1] + terrainDepth], [x, a[1] + terrainDepth]] })
    }
  }
  return runs.sort((r, s) => r.a[0] - s.a[0])
}
export function projection(p: Project, direction = 0, cut?: number) {
  const result: Face[] = []
  const convert = (pt: P) => rot(pt, (-direction * Math.PI) / 2)
  function rect(
    a: number,
    b: number,
    z: number,
    h: number,
    mat: string,
    depth: number,
    section = false,
  ) {
    if (b - a > 0.001)
      result.push({
        points: [
          [a, -z],
          [b, -z],
          [b, -z - h],
          [a, -z - h],
        ],
        mat,
        depth,
        cut: section,
      })
  }
  function solid(rings: P[][], z: number, h: number, m: string, priority = 0) {
    const polygon = rings.map((r) => r.map(convert))
    if (cut !== undefined) {
      for (const [a, b] of slices(polygon, cut)) rect(a, b, z, h, m, 10 + priority, true)
    } else {
      const r = polygon[0]
      for (let i = 0; i < r.length; i++) {
        const a = r[i],
          b = r[(i + 1) % r.length]
        rect(Math.min(a[0], b[0]), Math.max(a[0], b[0]), z, h, m, (a[1] + b[1]) / 2 + priority)
      }
    }
  }
  p.levels.forEach((l, i) => {
    const z = elevation(p, i)
    for (const poly of geometry(l).slab) solid(poly, z - l.slab, l.slab, 'cement')
    if (cut !== undefined)
      for (const room of geometry(l).rooms) {
        const finish = ceiling(p, l, room)
        if (finish)
          for (const panel of finish.panels) solid(panel, z + finish.height, lining, finish.mat)
      }
    for (const w of walls(l)) {
      const mid = lerp(w.a, w.b),
        a = angle(w.a, w.b)
      if (cut === undefined) {
        solid(
          [footprint(w, l)],
          z,
          wallHeight(l, w),
          w.back && Math.cos(a - (direction * Math.PI) / 2) > 0 ? w.back : w.mat,
        )
      } else
        for (const piece of wallPieces(l, w))
          solid(
            [box(add(mid, rot([piece.x, 0], a)), piece.w, w.t, a / rad)],
            z + piece.z - piece.h / 2,
            piece.h,
            w.mat,
          )
      for (const o of openings(l, w.id)) {
        const c = lerp(w.a, w.b, o.u),
          f = o.frame
        const part = (x: number, y: number, width: number, height: number, mat: string, depth: number) =>
          solid([box(add(c, rot([x, 0], a)), width, w.t, a / rad)], z + o.z + y, height, mat, depth)
        const n =
          o.style === 'curtain'
            ? Math.ceil(o.w / 1.32)
            : ['double', 'sliding', 'casement'].includes(o.style)
              ? 2
              : 1
        part(
          0,
          0,
          o.w,
          o.h,
          o.type === 'window' || o.style === 'sliding' || o.style === 'glass' ? 'glass' : o.mat,
          0.004,
        )
        for (let j = 0; j <= n; j++) part((j / n - 0.5) * (o.w - f), 0, f, o.h, o.mat, 0.007)
        for (const y of [0, o.h - f]) part(0, y, o.w, f, o.mat, 0.008)
      }
    }
    for (const e of l.entities) {
      if (e.type === 'item') {
        if (['void', 'tree', 'pine', 'plant', 'stone', 'rug', 'lamp'].includes(e.kind)) continue
        if (
          cut === undefined &&
          ![
            'column',
            'beam',
            'block',
            'mass',
            'deck',
            'pergola',
            'screen',
            'rail',
            'pool',
            'path',
          ].includes(e.kind)
        )
          continue
        const piece = (x: number, y: number, w: number, d: number, h: number, up = 0, mat = e.mat) =>
          solid([box(add(e.p, rot([x, y], e.r * rad)), w, d, e.r)], z + e.z + up, h, mat)
        if (e.kind === 'stair') {
          for (const step of worldStairs(e))
            solid([step.ring], z + e.z + step.z - step.thickness, step.thickness, e.mat)
        } else if (e.kind === 'rail' || e.kind === 'screen' || e.kind === 'pergola') {
          const pergola = e.kind === 'pergola'
          for (let j = 0; j < e.count; j++)
            piece(
              e.w * ((j + 0.5) / e.count - 0.5),
              0,
              (e.w / e.count) * (e.kind === 'rail' ? 0.06 : 0.56),
              e.d,
              e.h * (pergola ? 0.08 : 1),
              pergola ? e.h * 0.92 : 0,
            )
          if (pergola)
            for (const x of [-0.42, 0.42])
              for (const y of [-0.42, 0.42]) piece(x * e.w, y * e.d, 0.08, 0.08, e.h)
          if (e.kind === 'rail') {
            piece(0, 0, e.w, e.d, 0.06, e.h - 0.06, 'coal')
            if (e.mat === 'glass') piece(0, 0, e.w, e.d, e.h - 0.06)
          }
        } else solid([footprint(e, l)], z + e.z, e.h, e.mat)
      }
      if (e.type === 'roof') {
        if (cut !== undefined) {
          const toWorld = (pt: P) => convert(add(e.p, rot(pt, e.r * rad)))
          for (const panel of roofPanels(e)) {
            const rings = panel.poly.map((r) => r.map(toWorld))
            for (const [a, b] of slices(rings, cut)) {
              const at = (x: number): P => {
                const local = rot([x, cut], (direction * Math.PI) / 2)
                const point = rot([local[0] - e.p[0], local[1] - e.p[1]], -e.r * rad)
                return [x, -(z + l.height + e.z + panel.offset + roofHeight(e, point))]
              }
              const A = at(a),
                B = at(b)
              result.push({
                points: [A, B, [b, B[1] - panel.thickness], [a, A[1] - panel.thickness]],
                depth: 24,
                mat: panel.mat,
                cut: true,
              })
            }
          }
          continue
        }
        for (const face of roofFaces(e)) {
          const ring = face.map(([x, y, dz]) => {
            const [u, v] = convert(add(e.p, rot([x, y], e.r * rad)))
            return [u, v, z + l.height + e.z + dz]
          })
          if (cut === undefined) {
            const top = ring.map(([x, , z]): P => [x, -z - e.h])
            result.push({
              points: top,
              mat: e.mat,
              depth: ring.reduce((s, v) => s + v[1], 0) / ring.length,
            })
            for (let j = 0; j < ring.length; j++) {
              const [x, y, h] = ring[j],
                [X, Y, H] = ring[(j + 1) % ring.length]
              if (Math.abs(x - X) < 0.001) continue
              const depth = (y + Y) / 2
              result.push({
                points: [
                  [x, -h],
                  [X, -H],
                  [X, -H - e.h],
                  [x, -h - e.h],
                ],
                mat: e.mat,
                depth: depth + 0.01,
              })
              if (e.shape !== 'flat')
                result.push({
                  points: [
                    [x, -z - l.height],
                    [X, -z - l.height],
                    [X, -H],
                    [x, -h],
                  ],
                  mat: 'lime',
                  depth: depth - 0.01,
                })
            }
          }
        }
      }
    }
  })
  return result.sort((a, b) => a.depth - b.depth)
}
