import pc, { type MultiPolygon } from 'polygon-clipping'
import { type Item, type Project, elevation } from './schema'
import { ceiling, lining } from './ceilings'
import { footprint, geometry, totalArea, eps } from './geometry'
import { worldStairs } from './stairs'

type Soffit = {
  kind: 'Slab' | 'Ceiling' | 'Beam' | 'Stair'
  level: number
  bottom: number
  top: number
  shape: MultiPolygon
  id?: string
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
function measure(p: Project, from: number, stair: Item) {
  const faces = surfaces(p, from, stair)
  return worldStairs(stair).map((t, i) => {
    const height = stair.z + t.z
    const hits = faces
      .flatMap((face) => {
        // Also detect a top tread embedded in the next slab. Ignore solids
        // entirely under the tread, including a beam that just supports it.
        if (face.top < height - eps || (face.kind !== 'Slab' && face.top <= height + eps)) return []
        const area = pc.intersection([t.ring], face.shape)
        if (totalArea(area) < 1e-6) return []
        return [{ face, area, gap: Math.max(0, face.bottom - height) }]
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
