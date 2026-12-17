import { applyType } from './openingTypes'
import type { OpeningType } from './schema'
import pc from 'polygon-clipping'
import { type Project, type Wall, type P, windowStyles, walls, openings, wallHeight } from './schema'
import { length, footprint, wallRing, dist, unit, dot, sub, openingIssue, eps } from './geometry'
import { makeOpening } from './catalog'

export const rhythms = ['Equal bays', 'Alternate widths', 'Narrow ends'] as const
export type ArraySettings = {
  definition?: OpeningType
  count: number
  ratio: number
  sill: number
  height: number
  gap: number
  rhythm: (typeof rhythms)[number]
  style: (typeof windowStyles)[number]
  stack: boolean
  flip: boolean
  mat: string
  glazing?: string
}
export function initialArray(p: Project, i: number, wall: Wall): ArraySettings {
  const h = wallHeight(p.levels[i], wall)
  return {
    count: 3,
    ratio: 0.68,
    sill: Math.min(0.85, h * 0.3),
    height: Math.min(1.55, h * 0.58),
    gap: 0.12,
    rhythm: 'Equal bays',
    style: 'fixed',
    stack: false,
    flip: false,
    mat: p.materials.coal ? 'coal' : wall.mat,
  }
}

// Use the selected wall direction as the reference for every row. Reversing
// the local axis also reverses the normal and the handing of a casement.
export function facadeHosts(p: Project, source: number, reference: Wall) {
  const result = []
  for (const [index, level] of p.levels.entries()) {
    const same = (a: P, b: P) => dist(a, b) <= 0.001
    const candidates =
      index === source
        ? [reference]
        : walls(level).filter(
            (w) =>
              (same(reference.a, w.a) && same(reference.b, w.b)) ||
              (same(reference.a, w.b) && same(reference.b, w.a)),
          )
    if (candidates.length !== 1) continue
    const wall = candidates[0],
      reverse = same(reference.a, wall.b)
    const axis = unit(sub(wall.b, wall.a)),
      span = length(wall),
      limit = wallHeight(level, wall)
    const outline = wallRing(wall, level)
    const obstacles: { a: number; b: number; top: number; bottom: number }[] = []
    for (const e of level.entities) {
      if (e.id === wall.id || !(e.type === 'wall' || (e.type === 'item' && e.kind === 'column')))
        continue
      const ring = footprint(e, level)
      const overlap = pc.intersection([outline], [ring])
      for (const polygon of overlap) {
        const xs = polygon[0].map((pt) => dot(sub(pt, wall.a), axis))
        obstacles.push({
          a: Math.min(...xs),
          b: Math.max(...xs),
          bottom: e.type === 'wall' ? 0 : e.z,
          top: e.type === 'wall' ? wallHeight(level, e) : e.z + e.h,
        })
      }
    }
    const existing = openings(level, wall.id)
    result.push({
      index,
      level,
      wall,
      limit,
      span,
      reverse,
      existing,
      obstacles,
      source: index === source,
    })
  }
  return result
}
type Hosts = ReturnType<typeof facadeHosts>
export function facadeProposal(
  hosts: Hosts,
  settings: ArraySettings,
  excluded: ReadonlySet<string> = new Set(),
) {
  const { count, ratio, gap, rhythm, style, stack, flip, mat, glazing, definition } = settings
  const sill = definition?.z ?? settings.sill,
    height = definition?.h ?? settings.height
  const weights = Array.from({ length: count }, (_, j) => {
    if (rhythm === 'Alternate widths' && j % 2) return 0.62
    if (rhythm === 'Narrow ends' && (j === 0 || j === count - 1)) return 0.58
    return 1
  })
  const total = weights.reduce((a, b) => a + b, 0)
  return hosts
    .filter((h) => stack || h.source)
    .map((host) => {
      const { span, wall, level, reverse, existing, obstacles } = host
      let offset = 0
      const cells = weights.map((weight, j) => {
        const key = wall.id + '_' + j
        const space = (weight / total) * span,
          x = offset + space / 2
        offset += space
        const center = reverse ? span - x : x
        const width = definition?.w ?? Math.min(space * ratio, space - gap)
        const lower = center - width / 2,
          upper = center + width / 2
        const raw = makeOpening(wall.id, center / span, 'window', {
          w: width,
          h: height,
          z: sill,
          style,
          mat,
          glazing,
          flip: reverse !== flip,
          reverse,
        })
        const o = definition ? applyType(raw, definition) : raw
        let problem =
          width < 0.25 || width > space - gap + eps
            ? 'Bay too narrow'
            : height < 0.2 || sill < 0
              ? 'Check sill and height'
              : openingIssue(level, o)
        if (
          !problem &&
          existing.some((v) => Math.abs(v.u * span - center) < (v.w + width) / 2 + gap - eps)
        )
          problem = 'Near an opening'
        if (
          !problem &&
          obstacles.some(
            (v) =>
              v.top > sill &&
              v.bottom < sill + height &&
              v.b > lower - gap / 2 + eps &&
              v.a < upper + gap / 2 - eps,
          )
        )
          problem = 'Wall or column'
        return { key, x, space, o, problem, muted: excluded.has(key) }
      })
      const added = cells.filter((c) => !c.problem && !c.muted).map((c) => c.o)
      const windowArea = [...existing, ...added]
        .filter((o) => o.type === 'window')
        .reduce((area, o) => area + o.w * o.h, 0)
      return { ...host, cells, added, windowArea }
    })
}
export type ArrayRow = ReturnType<typeof facadeProposal>[number]
export function insertRows(p: Project, rows: ArrayRow[]) {
  return {
    ...p,
    levels: p.levels.map((l, i) => {
      const row = rows.find((r) => r.index === i)
      if (!row?.added.length) return l
      return { ...l, entities: [...l.entities, ...row.added] }
    }),
  }
}
