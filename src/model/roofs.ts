import pc, { type Polygon } from 'polygon-clipping'
import { type Roof, type P } from './schema'
import { box, rad, roofFaces, polyArea, dualPitch, breakRun, dist, eps } from './geometry'
export function roofHeight(e: Roof, [x, y]: P) {
  const d = e.d / 2 + e.over,
    w = e.w / 2 + e.over,
    k = Math.tan(e.pitch * rad)
  if (e.shape === 'flat') return 0
  if (e.shape === 'shed') return (d - y) * k
  if (e.shape === 'butterfly') return Math.abs(y) * k
  if (dualPitch(e)) {
    const s = breakRun(e)
    const r = e.shape === 'mansard' ? Math.min(w - Math.abs(x), d - Math.abs(y)) : d - Math.abs(y)
    return Math.min(r, s) * k + Math.max(0, r - s) * Math.tan((e.upperPitch ?? 15) * rad)
  }
  if (e.shape === 'hip') return Math.min(w - Math.abs(x), d - Math.abs(y)) * k
  return (d - Math.abs(y)) * k
}
export function roofPanels(e: Roof) {
  const panels: {
    poly: Polygon
    mat: string
    offset: number
    thickness: number
    area: number
    rise: (v: P) => number
  }[] = []
  for (const face of roofFaces(e)) {
    // Solve the facet plane once. Aperture cuts keep the same rise and surface scale.
    const [[x, y, z], [x1, y1, z1], [x2, y2, z2]] = face
    const det = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)
    const dx = ((z1 - z) * (y2 - y) - (z2 - z) * (y1 - y)) / det
    const dy = ((z2 - z) * (x1 - x) - (z1 - z) * (x2 - x)) / det
    const rise = ([a, b]: P) => z + dx * (a - x) + dy * (b - y)
    const slope = Math.hypot(1, dx, dy)
    const add = (items: Polygon[], mat: string, offset = 0, thickness = e.h) => {
      for (const poly of items)
        panels.push({ poly, mat, offset, thickness, area: polyArea(poly) * slope, rise })
    }
    const polygon = [face.map(([x, y]): P => [x, y])]
    const o = e.skylight
    if (!o) {
      add([polygon], e.mat)
      continue
    }
    const frame = [box([o.x, o.y], o.w, o.d)]
    const glass = [box([o.x, o.y], o.w - 0.12, o.d - 0.12)]
    add(pc.difference(polygon, frame), e.mat)
    add(pc.difference(pc.intersection(polygon, frame), glass), 'coal', 0.005, e.h + 0.09)
    add(pc.intersection(polygon, glass), 'glass', e.h + 0.03, 0.024)
  }
  return panels
}

export function roofEdges(e: Roof) {
  const segments: { a: P; b: P; low: number; high: number }[] = []
  if (e.shape === 'flat') return segments
  const x = e.w / 2,
    y = e.d / 2
  const kink = e.shape === 'gambrel' ? y + e.over - breakRun(e) : 0
  const ys = kink > eps && kink < y - eps ? [-y, -kink, 0, kink, y] : [-y, 0, y]
  function segment(a: P, b: P) {
    const low = roofHeight(e, a),
      high = roofHeight(e, b)
    if (dist(a, b) > eps && Math.max(low, high) > eps) segments.push({ a, b, low, high })
  }
  for (const sign of [-1, 1]) {
    segment([-x, sign * y], [x, sign * y])
    for (let j = 1; j < ys.length; j++) segment([sign * x, ys[j - 1]], [sign * x, ys[j]])
  }
  return segments
}
