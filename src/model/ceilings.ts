import pc from 'polygon-clipping'
import { type Project, type Level } from './schema'
import { type Room, footprint, box, rot, add, rad, totalArea } from './geometry'

export const lining = 0.024
export function maxCeilingHeight(p: Project, i: number) {
  return p.levels[i].height - (p.levels[i + 1]?.slab ?? 0) - 0.04
}
// A ceiling follows the enclosed floor, minus openings in the story above and
// the vertical projection of skylights hosted by roofs on this story.
export function ceiling(p: Project, l: Level, room: Room) {
  const surface = room.tag?.ceiling
  if (!surface || room.tag?.usage !== 'Interior') return
  const next = p.levels[p.levels.indexOf(l) + 1]
  const cuts =
    next?.entities.flatMap((e) =>
      e.type === 'item' && e.kind === 'void' ? [[footprint(e, next)]] : [],
    ) ?? []
  for (const e of l.entities)
    if (e.type === 'roof' && e.skylight) {
      const { x, y, w, d } = e.skylight
      cuts.push([box(add(e.p, rot([x, y], e.r * rad)), w, d, e.r)])
    }
  const panels = pc.difference(room.poly, ...cuts)
  return { ...surface, panels, area: totalArea(panels) }
}
