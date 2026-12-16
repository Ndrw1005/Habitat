import { type Wall, type Level, type Roof, type Entity, walls } from './schema'
import { bounds, dist, eps, length, angle, rad, rot, clamp } from './geometry'
import { makeRoof } from './catalog'

// The building line goes through wall axes. The designer owns the roof rotation
// and overhang, so changing either never rotates the underlying walls.
function frame(ws: Wall[], degrees: number) {
  if (ws.length < 2) return
  const a = degrees * rad
  const { c, w, d } = bounds(ws.flatMap((w) => [rot(w.a, -a), rot(w.b, -a)]))
  if (Math.min(w, d) < 0.01) return
  return { p: rot(c, a), w, d }
}

type Frame = NonNullable<ReturnType<typeof frame>>
function matches(e: Roof, fit: Frame) {
  return Math.abs(e.w - fit.w) < eps && Math.abs(e.d - fit.d) < eps && dist(e.p, fit.p) < eps
}

export function roofOver(ws: Wall[]) {
  if (ws.length < 2) throw Error('Pick walls spanning a roof footprint.')
  const longest = ws.reduce((a, b) => (length(a) >= length(b) ? a : b))
  const r = (angle(longest.a, longest.b) / rad + 180) % 180
  const fit = frame(ws, r)
  if (!fit) throw Error('Pick walls spanning a roof footprint.')
  return makeRoof(fit.p, fit.w, fit.d, { r, shape: 'gable', follow: ws.map((w) => w.id) })
}

function linked(l: Level, e: Roof) {
  const ids = new Set(e.follow)
  return walls(l).filter((w) => ids.has(w.id))
}
export function checkRoof(l: Level, e: Roof) {
  if (!e.follow) return
  const ws = linked(l, e),
    fit = frame(ws, e.r)
  if (ws.length !== e.follow.length || !fit || !matches(e, fit))
    throw Error('Invalid linked roof footprint or wall reference.')
}
function reposition(x: number, size: number, before: number, after: number) {
  const freedom = (before - size) / 2 - 0.1
  return (freedom > eps ? clamp(x / freedom, -1, 1) : 0) * Math.max(0, (after - size) / 2 - 0.1)
}

export function followRoofs(before: Level | undefined, l: Level) {
  if (!l.entities.some((e) => e.type === 'roof' && e.follow)) return l
  let dirty = false
  const entities = l.entities.map((e): Entity => {
    if (e.type !== 'roof' || !e.follow) return e
    const old = before?.entities.find((v) => v.id === e.id)
    const ws = linked(l, e),
      fit = frame(ws, e.r)
    const removed =
      ws.length !== e.follow.length ||
      (old?.type === 'roof' && old.follow && old.follow.length > e.follow.length)
    if (!fit) {
      if (!removed || old?.type !== 'roof' || !old.follow)
        throw Error('Pick walls spanning a roof footprint.')
      dirty = true
      return { ...e, follow: undefined }
    }
    const original = old?.type === 'roof' && old.follow ? old : undefined
    if (original && e.r === original.r && !matches(e, original) && !matches(e, fit))
      throw Error('Move the linked walls or detach the roof first.')
    if (!removed && matches(e, fit)) return e
    const o = e.skylight
    if (o && (o.w + 0.2 > fit.w + eps || o.d + 0.2 > fit.d + eps)) {
      if (!removed) throw Error('The skylight no longer fits. Reduce it or detach the roof first.')
      dirty = true
      return { ...e, follow: undefined }
    }
    dirty = true
    return {
      ...e,
      ...fit,
      follow: removed ? ws.map((w) => w.id) : e.follow,
      skylight: o && {
        ...o,
        x: reposition(o.x, o.w, e.w, fit.w),
        y: reposition(o.y, o.d, e.d, fit.d),
      },
    }
  })
  return dirty ? { ...l, entities } : l
}
