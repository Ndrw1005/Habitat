import { validateTypes } from './openingTypes'
import { tr } from '../locale'
import { maxCeilingHeight } from './ceilings'
import { validateLinks } from './links'
import { boundary, checkSpots } from './site'
import {
  uid,
  walls,
  openings,
  schema,
  type Entity,
  type Level,
  type P,
  type Project,
  type Wall,
} from './schema'
import {
  wallSolids,
  itemRing,
  simple,
  bounds,
  add,
  sub,
  mul,
  dist,
  length,
  lerp,
  precise,
  openingIssue,
  project,
  dot,
  perp,
  unit,
  eps,
} from './geometry'
export function validate(p: Project) {
  if (
    p.site.boundary &&
    (!simple(boundary(p.site)) || p.site.boundary.some((q) => q.some((v) => Math.abs(v) > 0.501)))
  )
    throw Error('Invalid site polygon.')
  if (p.site.spots?.length) checkSpots(p.site.spots)
  validateLinks(p)
  validateTypes(p)
  const ids = new Set<string>()
  for (const sheet of p.sheets ?? []) {
    if (ids.has(sheet.id)) throw Error('Duplicate object identifier.')
    ids.add(sheet.id)
  }
  for (const l of p.levels) {
    for (const e of [l, ...l.entities]) {
      if (ids.has(e.id)) throw Error('Duplicate object identifier.')
      ids.add(e.id)
    }
    for (const e of l.entities)
      if (
        !Object.hasOwn(p.materials, e.mat) ||
        ('host' in e && e.glazing && !Object.hasOwn(p.materials, e.glazing)) ||
        ('host' in e && e.shade && !Object.hasOwn(p.materials, e.shade.mat)) ||
        (e.type === 'wall' && e.back && !Object.hasOwn(p.materials, e.back))
      )
        throw Error('Missing material.')
    for (const e of l.entities)
      if (e.type === 'item' && e.kind === 'stair' && e.flight && e.flight !== 'Straight' && e.count < 4)
        throw Error('A winding stair needs at least four risers.')
    for (const e of l.entities)
      if (e.type === 'item' && e.kind === 'mass') {
        if (
          !e.outline ||
          !simple(itemRing(e)) ||
          e.outline.some((pt) => pt.some((n) => Math.abs(n) > 0.501))
        )
          throw Error('Polygon edges cannot cross or collapse.')
      }
    for (const e of l.entities)
      if (e.type === 'roof' && e.skylight) {
        const o = e.skylight
        if (
          Math.abs(o.x) + o.w / 2 > e.w / 2 - 0.1 + eps ||
          Math.abs(o.y) + o.d / 2 > e.d / 2 - 0.1 + eps
        )
          throw Error('Keep the skylight at least 10 cm inside the roof footprint.')
      }
    for (const e of l.entities)
      if (e.type === 'room' && e.ceiling) {
        if (!Object.hasOwn(p.materials, e.ceiling.mat)) throw Error('Missing ceiling finish.')
        if (e.ceiling.height > maxCeilingHeight(p, p.levels.indexOf(l)) + eps)
          throw Error(
            tr('Lower the ceiling in {room} to leave 4 cm below the level or slab above.', {
              room: e.name,
            }),
          )
      }
    for (const w of walls(l)) if (length(w) < 0.05) throw Error('Walls must be at least 5 cm long.')
    for (const o of openings(l)) {
      const err = openingIssue(l, o)
      if (err) throw Error(err)
    }
    if (l.resolveOverlaps) {
      const solids = wallSolids(l)
      if (solids.failed) throw Error('Wall clipping failed. Check the nearby wall ends.')
      if (solids.conflicts.size)
        throw Error('Another wall would block an opening. Move the wall or opening first.')
    }
  }
  if (!Object.hasOwn(p.materials, p.site.mat)) throw Error('Missing site material.')
  return p
}
export function decode(raw: unknown) {
  const parsed = schema.safeParse(raw)
  if (!parsed.success)
    throw Error(
      tr('Invalid project at {path}. Check dimensions or file version.', {
        path: parsed.error.issues[0].path.join('.'),
      }),
    )
  return validate(parsed.data)
}
export const changed = (l: Level, patch: Entity[]) => ({
  ...l,
  entities: l.entities.map((e) => patch.find((q) => q.id === e.id) || e),
})
export function remove(l: Level, ids: string[]) {
  return {
    ...l,
    entities: l.entities.filter((e) => !ids.includes(e.id) && !('host' in e && ids.includes(e.host))),
  }
}
export function subset(l: Level, ids: string[]) {
  return l.entities.filter((e) => ids.includes(e.id) || ('host' in e && ids.includes(e.host)))
}
export function cloneSet(es: Entity[], delta: P = [0, 0]): Entity[] {
  const ids = new Map(es.map((e) => [e.id, uid()])),
    groups = new Map<string, string>()
  return es.map((e) => {
    let v = { ...e, id: ids.get(e.id)! }
    if ('a' in v) {
      v.a = add(v.a, delta)
      v.b = add(v.b, delta)
    }
    if ('p' in v) v.p = add(v.p, delta)
    if ('host' in v) v.host = ids.get(v.host) || v.host
    if (v.type === 'roof' && v.follow) {
      if (v.follow.every((id) => ids.has(id))) v.follow = v.follow.map((id) => ids.get(id)!)
      else delete v.follow
    }
    if (v.type === 'item' && v.stairCut) delete v.stairCut
    if (v.type === 'item' && v.group) {
      if (!groups.has(v.group)) groups.set(v.group, uid())
      v.group = groups.get(v.group)
    }
    return v
  })
}
export function shift(l: Level, ids: string[], delta: P, handle?: 'a' | 'b') {
  const moved = new Map<string, P>()
  for (const w of walls(l))
    if (ids.includes(w.id))
      for (const k of ['a', 'b'] as const)
        if (!handle || k === handle) moved.set(precise(w[k]).join(), precise(add(w[k], delta)))
  const ws = walls(l)
  const moving = ws.filter((w) => ids.includes(w.id))
  return {
    ...l,
    entities: l.entities.map((e): Entity => {
      if (e.type === 'wall') {
        if (!moving.length) return e
        const adjust = (p: P) => {
          const target = moved.get(precise(p).join())
          if (target) return target
          for (const host of moving)
            if (host.id !== e.id) {
              const t = project(p, host)
              if (t > eps && t < 1 - eps && dist(p, lerp(host.a, host.b, t)) < eps)
                return precise(add(p, mul(delta, handle === 'a' ? 1 - t : handle === 'b' ? t : 1)))
            }
          return p
        }
        const a = adjust(e.a),
          b = adjust(e.b)
        return a === e.a && b === e.b ? e : { ...e, a, b }
      }
      if (e.type === 'dimension' && !ids.includes(e.id)) {
        const follow = (pt: P) => {
          const direct = moved.get(precise(pt).join())
          if (direct) return direct
          const host = moving.find((w) => dist(lerp(w.a, w.b, project(pt, w)), pt) < eps)
          if (!host) return pt
          const u = project(pt, host)
          return precise(add(pt, mul(delta, handle === 'a' ? 1 - u : handle === 'b' ? u : 1)))
        }
        return { ...e, a: follow(e.a), b: follow(e.b) }
      }
      if (!ids.includes(e.id)) return e
      if ('a' in e) return { ...e, a: add(e.a, delta), b: add(e.b, delta) }
      if ('p' in e) return { ...e, p: add(e.p, delta) }
      const w = ws.find((w) => w.id === e.host)
      return w && !ids.includes(w.id) ? { ...e, u: project(add(lerp(w.a, w.b, e.u), delta), w) } : e
    }),
  }
}
export function split(l: Level, w: Wall, t = 0.5) {
  const mid = precise(lerp(w.a, w.b, t)),
    right = { ...w, id: uid(), a: mid }
  return {
    ...l,
    entities: [
      ...l.entities.map((e): Entity =>
        e.id === w.id
          ? { ...w, b: mid }
          : e.type === 'roof' && e.follow?.includes(w.id)
            ? { ...e, follow: [...e.follow, right.id] }
            : 'host' in e && e.host === w.id
              ? e.u < t
                ? { ...e, u: e.u / t }
                : { ...e, host: right.id, u: (e.u - t) / (1 - t) }
              : e,
      ),
      right,
    ],
  }
}
export function merge(l: Level, a: Wall, b: Wall) {
  const v = unit(sub(a.b, a.a))
  const ps = [a.a, a.b, b.a, b.b].sort((p, q) => dot(sub(p, q), v))
  if (
    ps.some((p) => Math.abs(dot(sub(p, a.a), perp(v))) > eps) ||
    dist(ps[1], ps[2]) > eps ||
    ![a.a, a.b].some((p) => [b.a, b.b].some((q) => dist(p, q) < eps))
  )
    throw Error('Select two adjacent walls in a straight line.')
  const w = { ...a, a: ps[0], b: ps[3] }
  return {
    ...l,
    entities: l.entities
      .filter((e) => e.id !== b.id)
      .map((e): Entity => {
        if (e.id === a.id) return w
        if (e.type === 'roof' && e.follow?.includes(b.id))
          return { ...e, follow: [...new Set(e.follow.map((id) => (id === b.id ? a.id : id)))] }
        if ('host' in e && (e.host === a.id || e.host === b.id)) {
          const from = e.host === a.id ? a : b
          const reversed = dot(sub(from.b, from.a), v) < 0
          return {
            ...e,
            host: a.id,
            u: project(lerp(from.a, from.b, e.u), w),
            flip: reversed ? !e.flip : e.flip,
            reverse: reversed ? !e.reverse : e.reverse,
            shade: reversed && e.shade ? { ...e.shade, reverse: !e.shade.reverse } : e.shade,
          }
        }
        return e
      }),
  }
}
export function replaceLevel(p: Project, i: number, l: Level) {
  return { ...p, levels: p.levels.map((q, j) => (i === j ? l : q)) }
}
export function newLevel(p: Project, index: number, mode: 'copy' | 'above' | 'below') {
  const from = p.levels[index],
    below = mode === 'below'
  const l = {
    ...from,
    id: uid(),
    name: below ? tr('Basement') : tr('Level {n}', { n: index + 2 }),
    entities: mode === 'copy' ? cloneSet(from.entities) : [],
  }
  const levels = p.levels.slice()
  levels.splice(below ? 0 : index + 1, 0, l)
  return { ...p, levels, base: p.base - (below ? l.height : 0) }
}

export function outlineProperties(pts: P[]) {
  const b = bounds(pts)
  if (Math.min(b.w, b.d) < 0.025 || !simple(pts))
    throw Error('Pick at least three corners without crossing edges.')
  return {
    p: b.c,
    w: b.w,
    d: b.d,
    outline: pts.map((pt) => [(pt[0] - b.c[0]) / b.w, (pt[1] - b.c[1]) / b.d] as P),
  }
}

// Subtract existing collinear centerline intervals when appending contiguous rooms.
export function newSpans(w: Wall, existing: Wall[]): Wall[] {
  const dir = unit(sub(w.b, w.a)),
    n = perp(dir),
    len = length(w)
  let spans: P[] = [[0, len]]
  for (const v of existing) {
    if (Math.abs(dot(sub(v.a, w.a), n)) > eps || Math.abs(dot(sub(v.b, w.a), n)) > eps) continue
    const [a, b] = [dot(sub(v.a, w.a), dir), dot(sub(v.b, w.a), dir)].sort((a, b) => a - b)
    spans = spans.flatMap(([x, y]) => {
      if (a >= y - eps || b <= x + eps) return [[x, y]]
      return [
        [x, Math.min(a, y)],
        [Math.max(x, b), y],
      ].filter(([u, v]) => v - u >= 0.05) as P[]
    })
  }
  return spans.map(([x, y], i) => ({
    ...w,
    id: i ? uid() : w.id,
    a: precise(add(w.a, mul(dir, x))),
    b: precise(add(w.a, mul(dir, y))),
  }))
}
