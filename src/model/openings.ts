import { type Opening, type P, type Wall } from './schema'
import { box, rot, angle, dist, add, lerp, rad } from './geometry'

export type Leaf = { a: P; b: P }
export type Part = {
  p: P
  w: number
  d: number
  base: number
  h: number
  r: number
  mat: string
  role: 'frame' | 'glass' | 'panel' | 'handle' | 'cap' | 'shade'
  ring?: P[]
}
export const glazed = (o: Opening) =>
  o.type === 'window' || ['glass', 'sliding', 'folding'].includes(o.style)
export const operable = (o: Opening) =>
  o.type === 'door' || o.style === 'casement' || o.style === 'sliding'
export const panelCount = (o: Opening) =>
  o.style === 'folding'
    ? (o.panels ?? 4)
    : o.style === 'bay'
      ? 3
      : o.style === 'curtain' || o.style === 'clerestory'
        ? Math.min(60, Math.ceil(o.w / 1.32))
        : ['double', 'sliding', 'casement', 'ribbon'].includes(o.style)
          ? 2
          : 1
export function chooseStyle(o: Opening, style: Opening['style'], wallHeight: number): Opening {
  const result = { ...o, style, open: undefined }
  if (style === 'clerestory') {
    const h = Math.min(0.62, wallHeight * 0.32)
    return { ...result, h, z: Math.max(0, wallHeight - h - Math.min(0.2, wallHeight * 0.1)) }
  }
  if (o.style === 'clerestory') {
    const h = Math.min(1.55, wallHeight * 0.6)
    return { ...result, h, z: Math.min(0.85, wallHeight - h) }
  }
  return result
}

// Local x follows the host wall. The two sign changes mirror the complete
// mechanism about the jambs or wall centre. Open is a fraction of full travel.
export function leaves(o: Opening, t: number, travel = o.open ?? 0): Leaf[] {
  const n = panelCount(o),
    half = o.w / 2 - o.frame,
    step = (2 * half) / n
  const signs = (x: number, y: number): P => [x * (o.reverse ? -1 : 1), y * (o.flip ? -1 : 1)]
  const segment = (x: number, y: number, u: number, v: number) => ({ a: signs(x, y), b: signs(u, v) })
  if (o.style === 'bay') {
    const front = t / 2 + (o.bayDepth ?? 0.6)
    const shoulder = half * 0.6
    return [
      segment(-half, 0, -shoulder, front),
      segment(-shoulder, front, shoulder, front),
      segment(shoulder, front, half, 0),
    ]
  }
  if (o.style === 'pocket') return [segment(-half - 2 * half * travel, 0, half - 2 * half * travel, 0)]
  if (o.style === 'sliding') {
    const d = Math.min(0.029, t * 0.21)
    return [segment(-half + half * travel, d, half * travel, d), segment(0, -d, half, -d)]
  }
  if (o.style === 'folding') {
    const limit = Math.min(84 * rad, Math.acos(Math.min(0.95, 0.046 / step)))
    const theta = travel * limit
    const x = step * Math.cos(theta),
      y = step * Math.sin(theta)
    return Array.from({ length: n }, (_, k) =>
      segment(-half + k * x, k % 2 ? y : 0, -half + (k + 1) * x, k % 2 ? 0 : y),
    )
  }
  if (operable(o)) {
    const a = (travel * Math.PI) / 2,
      x = step * Math.cos(a),
      y = step * Math.sin(a)
    const out = [segment(-half, 0, -half + x, y)]
    if (n === 2) out.push(segment(half, 0, half - x, y))
    return out
  }
  return Array.from({ length: n }, (_, k) => segment(-half + k * step, 0, -half + (k + 1) * step, 0))
}

// The part of a pocket door inside the host cavity is concealed, including
// when the wall itself ends before the theoretical pocket.
export function visibleLeaves(o: Opening, t: number) {
  const spans = leaves(o, t)
  if (o.style !== 'pocket') return spans
  if ((o.open ?? 0) >= 1) return []
  const half = o.w / 2 - o.frame
  return [{ a: [o.reverse ? half : -half, 0] as P, b: spans[0].b }]
}

// Each part uses local plan coordinates and a base above the opening sill.
// The wall cut itself always remains the rectangular rough opening.
export function leafThickness(o: Opening, t: number, width: number) {
  return o.style === 'sliding' || o.style === 'folding'
    ? Math.min(0.045, t * 0.34, width * 0.24)
    : Math.min(0.055, Math.min(0.077, t * 0.92) * 0.84, width * 0.24)
}
// The horizontal plate is 80 mm thick, with optional 60 mm side fins.
// Their direction is independent of hinge and panel motion.
export function sunshade(o: Opening, t: number): Part[] {
  const s = o.shade
  if (!s) return []
  const w = o.w + 2 * s.extra,
    y = ((s.reverse ? -1 : 1) * (t + s.depth)) / 2
  const common = { mat: s.mat, r: 0, d: s.depth, role: 'shade' as const }
  const parts: Part[] = [{ ...common, w, p: [0, y], base: o.h + s.gap, h: 0.08 }]
  if (s.fins)
    for (const k of [-1, 1])
      parts.push({ ...common, w: 0.06, h: o.h + s.gap, p: [k * (w / 2 - 0.03), y], base: 0 })
  return parts
}
export function assembly(o: Opening, t: number, walk = false) {
  const parts: Part[] = sunshade(o, t)
  const { w, h, frame: f } = o
  const glass = glazed(o),
    frame = glass ? o.mat : 'walnut'
  const d = Math.min(0.077, t * 0.92),
    bay = o.style === 'bay'
  const sill = o.type === 'window' ? f : 0
  function part(
    p: P,
    w: number,
    d: number,
    base: number,
    h: number,
    r: number,
    mat: string,
    role: Part['role'],
  ) {
    if (Math.min(w, d, h) > 1e-6) parts.push({ p, w, d, base, h, r, mat, role })
  }
  for (const k of [-1, 1]) part([(k * (w - f)) / 2, 0], f, t * 0.92, 0, h, 0, frame, 'frame')
  part([0, 0], w - 2 * f, t * 0.94, h - f, f, 0, frame, 'frame')
  if (sill) part([0, 0], w - 2 * f, t * 0.94, 0, sill, 0, frame, 'frame')
  if (walk && o.type === 'door') return parts
  const spans = visibleLeaves(o, t)
  if (bay) {
    const outline = [spans[0].a, ...spans.map((v) => v.b)]
    for (const base of [0, h - f])
      parts.push({ p: [0, 0], w, d: t, base, h: f, r: 0, mat: frame, role: 'cap', ring: outline })
  }
  // Fixed screens share a single pane behind mullions to avoid internal glass seams.
  if (!operable(o) && !bay) {
    const n = spans.length
    for (let j = 1; j < n; j++)
      part(
        spans[j].a,
        Math.min(f, ((w - 2 * f) / n) * 0.6),
        t * 0.92,
        sill,
        h - sill - f,
        0,
        frame,
        'frame',
      )
    if (o.style === 'ribbon') part([0, 0], w - 2 * f, t * 0.89, h * 0.7 - f / 2, f, 0, frame, 'frame')
    part(
      [0, 0],
      w - 2 * f,
      Math.min(0.018, d * 0.6),
      sill,
      h - f - sill,
      0,
      o.glazing ?? 'glass',
      'glass',
    )
    return parts
  }
  for (const { a, b } of spans) {
    const r = angle(a, b),
      width = dist(a, b),
      mid = lerp(a, b)
    const stock = leafThickness(o, t, width)
    const local = (x: number, y = 0) => add(mid, rot([x, y], r))
    const height = h - f - sill
    if (glass) {
      const bar = Math.min(f * 0.74, width * 0.19, height * 0.19)
      for (const k of [-1, 1])
        part(local((k * (width - bar)) / 2), bar, stock, sill, height, r, frame, 'frame')
      for (const base of [sill, h - f - bar])
        part(mid, width - 2 * bar, stock, base, bar, r, frame, 'frame')
      if (o.style === 'casement')
        part(mid, width - 2 * bar, stock, sill + 0.7 * height - bar / 2, bar, r, frame, 'frame')
      part(
        mid,
        width - 2 * bar,
        stock * 0.32,
        sill + bar,
        height - 2 * bar,
        r,
        o.glazing ?? 'glass',
        'glass',
      )
    } else {
      part(mid, width, stock, sill, height, r, o.mat, 'panel')
      const handle = Math.min(0.14, width * 0.24)
      for (const k of [-1, 1])
        part(
          local(width / 2 - handle * 1.2, k * (stock / 2 + 0.024)),
          handle,
          0.048,
          Math.min(height * 0.6, 1),
          Math.min(0.035, height * 0.1),
          r,
          'bronze',
          'handle',
        )
    }
  }
  return parts
}
export function partRing(part: Part) {
  return part.ring ?? box(part.p, part.w, part.d, part.r / rad)
}
export function toHost(w: Wall, o: Opening) {
  const center = lerp(w.a, w.b, o.u),
    a = angle(w.a, w.b)
  return (v: P) => add(center, rot(v, a))
}
export function openingSolids(o: Opening, w: Wall) {
  const world = toHost(w, o)
  return assembly(o, w.t).map((part) => ({
    ...part,
    ring: partRing(part).map(world),
    base: part.base + o.z,
  }))
}
