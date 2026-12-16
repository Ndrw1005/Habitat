import { type Level, type P, type Project, walls, openings } from './schema'
import { add, bounds, geometry, lerp, mul, perp, unit, sub } from './geometry'
import { sheetScale } from './documentation'
import { facadeEdges } from './grade'

export type Side = { axis: 0 | 1; sign: 1 | -1 }
export const sides: Side[] = [
  { axis: 0, sign: -1 },
  { axis: 1, sign: 1 },
  { axis: 0, sign: 1 },
  { axis: 1, sign: -1 },
]
const eps = 0.0001
// Each side has increasing plan X or Y and positive depth towards the viewer.
// Use the union before cutting openings, so a sightline cannot reach the rooms.
export function stations(l: Level, { axis, sign }: Side) {
  const local = (p: P): P => [p[axis], p[1 - axis] * sign]
  const rings = geometry(l).solid.map((poly) => poly[0].map(local))
  if (!rings.length) return []
  const b = bounds(rings.flat())
  const spans = facadeEdges(rings, [b.x, b.x + b.w], 0)
  const pts = spans.flatMap(({ a, b }) => [a, b])
  function exposed([x, y]: P) {
    return spans.some(
      ({ a, b }) =>
        x >= a[0] - eps &&
        x <= b[0] + eps &&
        Math.abs(y - (a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]))) < eps,
    )
  }
  for (const w of walls(l)) {
    const u = unit(sub(w.b, w.a))
    // Choose the dominant axis once, even for diagonal windows.
    if ((Math.abs(u[0]) >= Math.abs(u[1]) ? 0 : 1) !== axis) continue
    const normal = perp(u)
    const outward = mul(normal, (Math.sign(normal[1 - axis]) * sign * w.t) / 2)
    for (const o of openings(l, w.id)) {
      const c = add(lerp(w.a, w.b, o.u), outward)
      const jambs = [-1, 1].map((k) => local(add(c, mul(u, (k * o.w) / 2))))
      if (jambs.every(exposed) && exposed(local(c))) pts.push(...jambs)
    }
  }
  pts.sort((a, b) => a[0] - b[0])
  const result: P[] = []
  for (const v of pts) {
    const last = result.at(-1)
    if (!last || v[0] - last[0] >= 0.0005) result.push(v)
    else if (v[1] > last[1]) last[1] = v[1]
  }
  return result
}

export function dimensionValue(metres: number, units: Project['units']) {
  return units === 'm' ? Math.round(metres * 1000).toString() : (metres / 0.3048).toFixed(3)
}
// Spacing and type sizes are A3 paper coordinates. Place longer segments
// first so that a congested group cannot displace the major bays.
export function packLabels(points: P[], units: Project['units'], scale: number) {
  const labels = points.slice(1).map(([end], j) => {
    const start = points[j][0],
      text = dimensionValue(end - start, units)
    const width = 6.8 * text.length + 6
    return { center: ((start + end) * scale) / 2, width, span: (end - start) * scale, text, lane: -1 }
  })
  const rows = Array.from({ length: 3 }, () => [] as typeof labels)
  for (const label of [...labels].sort((a, b) => b.span - a.span)) {
    if (label.span < 1.3) continue
    const lane = rows.findIndex((row) =>
      row.every((v) => Math.abs(v.center - label.center) >= (label.width + v.width) / 2),
    )
    if (lane === -1) continue
    label.lane = lane
    rows[lane].push(label)
  }
  return labels
}
export function dimensionLayout(l: Level, units: Project['units'], scale: number, overall: boolean) {
  const chains = sides.flatMap((side) => {
    const raw = stations(l, side)
    if (raw.length < 2) return []
    const first = raw[0],
      last = raw.at(-1)!
    const points = overall ? [first, last] : raw
    const labels = points.length > 2 ? packLabels(points, units, scale) : []
    const total = dimensionValue(last[0] - first[0], units)
    return [{ ...side, points, labels, total }]
  })
  const omitted = chains.reduce((sum, s) => sum + s.labels.filter((v) => v.lane < 0).length, 0)
  return { chains, omitted }
}

// Paper units stay fixed as the model changes scale. Each retry adds room
// for another row. Even the densest chain has at most three rows.
export function fitDimensions(
  l: Level,
  units: Project['units'],
  box: ReturnType<typeof bounds>,
  w: number,
  h: number,
  preferred: number,
  overall: boolean,
) {
  let pad = overall ? 34 : 58
  for (;;) {
    const max = Math.min(
      (w - 2 * pad - 32) / Math.max(0.1, box.w),
      (h - 2 * pad - 68) / Math.max(0.1, box.d),
    )
    const print = sheetScale(max, preferred)
    const layout = dimensionLayout(l, units, print.scale, overall)
    const rows = Math.max(0, ...layout.chains.flatMap((c) => c.labels.map((v) => v.lane + 1)))
    const needed = rows ? 58 + 14 * (rows - 1) : 34
    if (needed <= pad) return { ...print, ...layout }
    pad = needed
  }
}
