import pc, { type MultiPolygon } from 'polygon-clipping'
import { type P, type Item, type Project, elevation } from './schema'
import { ceiling, lining } from './ceilings'
import { footprint, geometry, totalArea, eps, box, bounds, lerp, rot, rad, add, sub } from './geometry'
import { roofPanels } from './roofs'
import { openingSolids } from './openings'
import { worldStairs } from './stairs'

type Soffit = {
  kind: 'Slab' | 'Ceiling' | 'Beam' | 'Stair' | 'Roof' | 'Sunshade'
  level: number
  bottom: number
  top: number
  shape: MultiPolygon
  id?: string
  slope?: { underside: (v: P) => number; thickness: number }
}
function surfaces(p: Project, from: number, stair: Item) {
  const list: Soffit[] = []
  for (let level = from; level < p.levels.length; level++) {
    const l = p.levels[level]
    const z = elevation(p, level) - elevation(p, from)
    const { rooms, slab } = geometry(l)
    if (level > from && slab.length)
      list.push({ kind: 'Slab', level, bottom: z - l.slab, top: z, shape: slab })
    for (const room of rooms) {
      const finish = ceiling(p, l, room)
      if (finish?.panels.length)
        list.push({
          kind: 'Ceiling',
          level,
          bottom: z + finish.height,
          top: z + finish.height + lining,
          shape: finish.panels,
          id: room.tag?.id,
        })
    }
    for (const e of l.entities) {
      if ((e.type === 'window' || e.type === 'door') && e.shade) {
        const host = l.entities.find((v) => v.id === e.host)
        if (host?.type === 'wall')
          for (const part of openingSolids(e, host))
            if (part.role === 'shade') {
              const bottom = z + part.base
              list.push({
                kind: 'Sunshade',
                level,
                id: e.id,
                shape: [[part.ring]],
                bottom,
                top: bottom + part.h,
              })
            }
      }
      if (e.type === 'roof') {
        const world = (v: P) => add(e.p, rot(v, e.r * rad))
        for (const panel of roofPanels(e)) {
          const poly = panel.poly.map((r) => r.map(world))
          const underside = (v: P) =>
            z + l.height + e.z + panel.offset + panel.rise(rot(sub(v, e.p), -e.r * rad))
          const heights = poly[0].map(underside)
          list.push({
            kind: 'Roof',
            level,
            id: e.id,
            shape: [poly],
            bottom: Math.min(...heights),
            top: Math.max(...heights) + panel.thickness,
            slope: { underside, thickness: panel.thickness },
          })
        }
      }
      if (e.type !== 'item' || e.id === stair.id) continue
      const bottom = z + e.z
      if (e.kind === 'beam')
        list.push({
          kind: 'Beam',
          level,
          bottom,
          top: bottom + e.h,
          shape: [[footprint(e, l)]],
          id: e.id,
        })
      if (e.kind === 'stair')
        for (const tread of worldStairs(e))
          list.push({
            kind: 'Stair',
            level,
            bottom: bottom + tread.z - tread.thickness,
            top: bottom + tread.z,
            shape: [[tread.ring]],
            id: e.id,
          })
    }
  }
  return list
}
// Clip the enclosing rectangle against an affine height, then intersect
// with the original polygons so holes, ridge breaks and separate islands survive.
function clipHeight(shape: MultiPolygon, signed: (v: P) => number): MultiPolygon {
  const vertices = shape.flat(2)
  if (!vertices.length) return []
  const signs = vertices.map(signed)
  if (Math.max(...signs) <= eps) return []
  if (Math.min(...signs) >= -eps) return shape
  const { w, d, c } = bounds(vertices)
  const rect = box(c, w + 2, d + 2)
  const ring: P[] = []
  rect.forEach((v, i) => {
    const next = rect[(i + 1) % 4],
      a = signed(v),
      b = signed(next)
    if (a >= 0) ring.push(v)
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) ring.push(lerp(v, next, a / (a - b)))
  })
  return ring.length < 3 ? [] : pc.intersection(shape, [ring])
}

export function shortfall(hit: { area: MultiPolygon; face: Soffit }, limit: number) {
  const sloped = hit.face.slope
  return sloped
    ? clipHeight(hit.area, (v) => limit - sloped.underside(v))
    : hit.face.bottom + eps < limit
      ? hit.area
      : []
}

function measure(p: Project, from: number, stair: Item) {
  const faces = surfaces(p, from, stair)
  return worldStairs(stair).map((t, i) => {
    const height = stair.z + t.z
    const hits = faces
      .flatMap((face) => {
        // Also detect a top tread embedded in the next slab. Ignore solids
        // entirely under the tread, including a beam that just supports it.
        if (face.top < height - eps || (face.kind !== 'Slab' && face.top <= height + eps)) return []
        const overlap = pc.intersection([t.ring], face.shape)
        const slope = face.slope
        const area = slope
          ? clipHeight(overlap, (v) => slope.underside(v) + slope.thickness - height)
          : overlap
        if (totalArea(area) < 1e-6) return []
        const bottom = slope ? Math.min(...area.flat(2).map(slope.underside)) : face.bottom
        return [{ face, area, gap: Math.max(0, bottom - height) }]
      })
      .sort((a, b) => a.gap - b.gap)
    return { ...t, height, index: i + 1, hits, nearest: hits[0] as (typeof hits)[number] | undefined }
  })
}
type Study = ReturnType<typeof measure>
const cache = new WeakMap<Project, WeakMap<Item, Study>>()
export function headroom(p: Project, from: number, stair: Item) {
  let group = cache.get(p)
  if (!group) {
    group = new WeakMap()
    cache.set(p, group)
  }
  const last = group.get(stair)
  if (last) return last
  const study = measure(p, from, stair)
  group.set(stair, study)
  return study
}
export function lowSteps(study: Study, target: number) {
  return study.filter((t) => t.nearest && t.nearest.gap + eps < target)
}
