import { retainMarks, checkMarks } from './marks'
import { gradeAt } from './site'
import { checkRoof, followRoofs } from './roofLinks'
import { followRooms } from './roomLinks'
import { tr } from '../locale'
import { makeItem } from './catalog'
import { elevation, type Project, type Item, type Level, type Entity } from './schema'
import { dist, eps } from './geometry'

function stairOn(l: Level | undefined, id: string) {
  return l?.entities.find((e): e is Item => e.type === 'item' && e.kind === 'stair' && e.id === id)
}
export function linkedCut(p: Project, i: number, id: string) {
  return p.levels[i + 1]?.entities.find(
    (e): e is Item => e.type === 'item' && e.kind === 'void' && e.stairCut?.stair === id,
  )
}
function matches(cut: Item, stair: Item) {
  const margin = cut.stairCut!.gap * 2
  return (
    dist(cut.p, stair.p) < eps &&
    Math.abs(cut.r - stair.r) < eps &&
    Math.abs(cut.w - stair.w - margin) < eps &&
    Math.abs(cut.d - stair.d - margin) < eps
  )
}
function sync(cut: Item, stair: Item): Item {
  const margin = cut.stairCut!.gap * 2
  return { ...cut, p: stair.p, r: stair.r, w: stair.w + margin, d: stair.d + margin }
}

export function makeCut(p: Project, i: number, stair: Item, gap = 0.05) {
  const upper = p.levels[i + 1]
  if (stair.kind !== 'stair' || !upper || linkedCut(p, i, stair.id))
    throw Error('Select a stair with an uncut level above.')
  const cut = sync(
    makeItem('void', stair.p, { name: tr('Stair opening'), stairCut: { stair: stair.id, gap } }),
    stair,
  )
  return {
    ...p,
    levels: p.levels.map((l) => (l === upper ? { ...upper, entities: [...upper.entities, cut] } : l)),
  }
}

export function validateLinks(p: Project) {
  checkMarks(p)
  const linked = new Set<string>()
  p.levels.forEach((l, i) => {
    for (const e of l.entities)
      if (e.type === 'roof') checkRoof(l, e)
      else if (e.type === 'item') {
        if (
          e.gradeOffset !== undefined &&
          (e.kind === 'stair' ||
            e.kind === 'void' ||
            Math.abs(gradeAt(p.site, e.p) + e.gradeOffset - elevation(p, i) - e.z) > eps)
        )
          throw Error('Invalid terrain offset or base height.')
        if (e.matchLevel && (e.kind !== 'stair' || Math.abs(e.h + e.z - l.height) > eps))
          throw Error('Stair height must meet the next floor.')
        const id = e.stairCut?.stair
        if (!id) continue
        const stair = stairOn(p.levels[i - 1], id)
        if (e.kind !== 'void' || !stair || linked.has(id) || !matches(e, stair))
          throw Error('Invalid stair opening reference or dimensions.')
        linked.add(id)
      }
  })
}

// Called once per edit, before validation. Preserve immutable level identities when nothing follows.
export function resolveLinks(before: Project, next: Project) {
  const levels = next.levels.map((l, i) => {
    const old = before.levels.find((q) => q.id === l.id)
    const below = next.levels[i - 1]
    const base = elevation(next, i)
    if (
      old === l &&
      below === before.levels[before.levels.indexOf(l) - 1] &&
      before.site === next.site &&
      elevation(before, before.levels.indexOf(l)) === base
    )
      return l
    let dirty = false
    const entities: Entity[] = []
    for (const e of l.entities) {
      if (e.type === 'item' && e.gradeOffset !== undefined) {
        const z = gradeAt(next.site, e.p) + e.gradeOffset - base
        if (Math.abs(z - e.z) > eps) {
          entities.push({ ...e, z })
          dirty = true
          continue
        }
      }
      if (e.type === 'item' && e.matchLevel && Math.abs(e.h + e.z - l.height) > eps) {
        entities.push({ ...e, h: l.height - e.z })
        dirty = true
        continue
      }
      if (e.type !== 'item' || !e.stairCut) {
        entities.push(e)
        continue
      }
      const { stair: id } = e.stairCut
      const current = stairOn(below, id)
      if (!current) {
        // Removing an individual stair removes its dependent aperture. A story insertion
        // or deletion retains the old cut as a standalone object for the designer to review.
        const prior = old && before.levels[before.levels.indexOf(old) - 1]
        if (!stairOn(prior, id)) throw Error('Missing stair below opening.')
        if (prior !== undefined && below?.id !== prior.id) entities.push({ ...e, stairCut: undefined })
        dirty = true
        continue
      }
      if (matches(e, current)) {
        entities.push(e)
        continue
      }
      const previous = old?.entities.find((q) => q.id === e.id)
      if (
        previous?.type === 'item' &&
        previous.stairCut?.gap === e.stairCut.gap &&
        (e.w !== previous.w || e.d !== previous.d || e.r !== previous.r || dist(e.p, previous.p) > eps)
      )
        throw Error('Move the stair below or detach its opening first.')
      entities.push(sync(e, current))
      dirty = true
    }
    const resolved = dirty ? { ...l, entities } : l
    return followRoofs(old, old ? followRooms(old, resolved) : resolved)
  })
  return retainMarks(before, levels.every((l, j) => l === next.levels[j]) ? next : { ...next, levels })
}
