import { isChinese, tr } from './index'
import { palette } from '../model/catalog'
import type { Room } from '../model/geometry'
import type { Project, Surface } from '../model/schema'

export function roomName(room: Room) {
  const generated = !room.tag && /^Room (\d+)$/.exec(room.name)
  return generated ? tr('Room {n}', { n: generated[1] }) : room.name
}

export function materialName(id: string, surface: Surface) {
  return palette[id]?.name === surface.name ? tr(surface.name) : surface.name
}

// Only apply to freshly generated templates. Never relabel saved or imported projects.
export function localTemplate(p: Project): Project {
  if (!isChinese()) return p
  const label = (name: string) => {
    if (name === 'Study') return tr('Study room')
    if (name === 'Studio') return tr('Garden studio room')
    const bedroom = /^Bedroom (\d+)$/.exec(name)
    return bedroom ? tr('Bedroom {n}', { n: bedroom[1] }) : tr(name)
  }
  return {
    ...p,
    name: tr(p.name),
    description: tr(p.description),
    levels: p.levels.map((l) => ({
      ...l,
      name: tr(l.name),
      entities: l.entities.map((e) => ({ ...e, name: label(e.name) })),
    })),
  }
}
