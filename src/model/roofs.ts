import pc, { type Polygon } from 'polygon-clipping'
import { type Roof, type P } from './schema'
import { box, rad, roofFaces, polyArea } from './geometry'
export function roofHeight(e: Roof, [x, y]: P) {
  const d = e.d / 2 + e.over,
    w = e.w / 2 + e.over,
    k = Math.tan(e.pitch * rad)
  if (e.shape === 'flat') return 0
  if (e.shape === 'shed') return (d - y) * k
  if (e.shape === 'butterfly') return Math.abs(y) * k
  if (e.shape === 'hip') return Math.min(w - Math.abs(x), d - Math.abs(y)) * k
  return (d - Math.abs(y)) * k
}
export function roofPanels(e: Roof) {
  const panels: { poly: Polygon; mat: string; offset: number; thickness: number; area: number }[] = []
  const slope = e.shape === 'flat' ? 1 : 1 / Math.cos(e.pitch * rad)
  const add = (items: Polygon[], mat: string, offset = 0, thickness = e.h) => {
    for (const poly of items) panels.push({ poly, mat, offset, thickness, area: polyArea(poly) * slope })
  }
  for (const face of roofFaces(e)) {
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
