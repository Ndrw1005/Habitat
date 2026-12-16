import type { Project, P } from './schema'
import { boundary, excavation, gradeAt, gradeKnots } from './site'
import { bounds, inside, intersect, lerp, precise, rot } from './geometry'

import { gradeModes } from './schema'
export { gradeModes }
export type GradeMode = (typeof gradeModes)[number]
export type Trace = { plan: P[]; profile: P[] }
type Edge = { a: P; b: P }
const eps = 1e-6
function at({ a, b }: Edge, x: number): P {
  return [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])]
}

// In view coordinates, the observer looks toward decreasing y. The union
// has disjoint outer edges, so their depth order can change only at vertices.
export function facadeEdges(rings: P[][], window: P, fallback: number) {
  const edges: Edge[] = []
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      if (Math.abs(a[0] - b[0]) > eps) edges.push(a[0] < b[0] ? { a, b } : { a: b, b: a })
    }
  }
  const events = [...new Set(edges.flatMap((e) => [e.a[0], e.b[0]]))].sort((a, b) => a - b)
  edges.sort((a, b) => a.a[0] - b.a[0])
  let start = 0,
    active: Edge[] = []
  const spans: Edge[] = []
  let previous: Edge | undefined
  for (let i = 1; i < events.length; i++) {
    const left = events[i - 1],
      right = events[i],
      mid = (left + right) / 2
    if (right - left < eps) continue
    active = active.filter((e) => e.b[0] > mid)
    while (start < edges.length && edges[start].a[0] <= mid) active.push(edges[start++])
    if (!active.length) continue
    const front = active.reduce((a, b) => (at(a, mid)[1] > at(b, mid)[1] ? a : b))
    const last = spans.at(-1)
    if (last && previous === front) last.b = at(front, right)
    else {
      const a = at(front, left)
      // Bridge gaps between wings along a straight line on the site.
      if (last && left - last.b[0] > eps) spans.push({ a: last.b, b: a })
      spans.push({ a, b: at(front, right) })
    }
    previous = front
  }
  const [x0, x1] = window
  if (!spans.length) return [{ a: [x0, fallback], b: [x1, fallback] } as Edge]
  const first = spans[0].a,
    last = spans.at(-1)!.b
  if (x0 < first[0]) spans.unshift({ a: [x0, first[1]], b: first })
  if (x1 > last[0]) spans.push({ a: last, b: [x1, last[1]] })
  return spans.flatMap((e) => {
    const left = Math.max(e.a[0], x0),
      right = Math.min(e.b[0], x1)
    return right - left > eps ? [{ a: at(e, left), b: at(e, right) }] : []
  })
}

export function elevationGrade(p: Project, direction: number, mode: GradeMode, offset = 0, window?: P) {
  if (mode === 'Off') return []
  const angle = (direction * Math.PI) / 2
  const local = (v: P) => precise(rot(v, -angle))
  const plot = boundary(p.site).map(local),
    box = bounds(plot)
  const range: P = window ?? [box.x, box.x + box.w]
  const spans = facadeEdges(
    mode === 'Façade' ? excavation(p).map((r) => r[0].map(local)) : [],
    range,
    mode === 'Façade' ? box.c[1] : offset,
  )
  const traces: Trace[] = []
  // Clip against the actual plot, including re-entrant corners. Preserve
  // depth jumps as vertical steps in the projected profile.
  for (const edge of spans) {
    const { a, b } = edge
    const events = gradeKnots(p.site, rot(a, angle), rot(b, angle)).map((v) => local(v)[0])
    for (let j = 0; j < plot.length; j++) {
      const pt = intersect(a, b, plot[j], plot[(j + 1) % plot.length])
      if (pt && pt[0] > a[0] && pt[0] < b[0]) events.push(pt[0])
    }
    events.sort((a, b) => a - b)
    for (let j = 1; j < events.length; j++) {
      const x = events[j - 1],
        y = events[j]
      if (y - x < eps) continue
      const v = at(edge, x),
        w = at(edge, y),
        m = lerp(v, w)
      if (!inside(m, plot) && !inside([m[0], m[1] - eps], plot) && !inside([m[0], m[1] + eps], plot))
        continue
      const prev = traces.at(-1)?.profile.at(-1)
      if (!prev || Math.abs(prev[0] - x) > eps) traces.push({ plan: [], profile: [] })
      const trace = traces.at(-1)!
      for (const pt of [v, w]) {
        const world = rot(pt, angle)
        const last = trace.plan.at(-1)
        if (last && Math.hypot(last[0] - world[0], last[1] - world[1]) < eps) continue
        trace.plan.push(world)
        trace.profile.push([pt[0], -gradeAt(p.site, world)])
      }
    }
  }
  return traces
}
