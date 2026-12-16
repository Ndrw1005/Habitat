import { uid, type Project, type BoardFrame, type Sheet, type P } from './schema'
import { clamp } from './geometry'
import { metrics } from './analysis'
export const boardLayouts = [
  'Studio review',
  'Plans and sections',
  'Finish study',
  'Blank board',
] as const
export type BoardLayout = (typeof boardLayouts)[number]
export const boardBounds = { x: 45, y: 120, w: 1170, h: 672 }
type Rect = typeof boardBounds
type Figure = BoardFrame['kind']
type Placement = [Figure, number, number, number, number]
const templates: Record<BoardLayout, Placement[]> = {
  'Studio review': [
    ['Model view', 45, 120, 726, 444],
    ['Floor plan', 798, 120, 417, 336],
    ['Elevation', 798, 480, 417, 174],
    ['Key figures', 798, 675, 417, 117],
    ['Text block', 45, 588, 411, 204],
    ['Material sample', 480, 588, 132, 204],
    ['Material sample', 639, 588, 132, 204],
  ],
  'Plans and sections': [
    ['Floor plan', 45, 120, 567, 405],
    ['Area plan', 648, 120, 567, 405],
    ['Section', 45, 540, 567, 252],
    ['Elevation', 648, 540, 567, 252],
  ],
  'Finish study': [
    ['Model view', 45, 120, 750, 471],
    ['Text block', 828, 120, 387, 306],
    ['Key figures', 828, 453, 387, 138],
    ...Array.from({ length: 6 }, (_, i): Placement => ['Material sample', 45 + i * 198, 612, 180, 180]),
  ],
  'Blank board': [],
}
export function frameFor(p: Project, kind: Figure, rect: Rect, ordinal = 0): BoardFrame {
  const f: BoardFrame = { id: uid(), kind, ...rect }
  if (kind === 'Material sample') {
    const ids = [
      ...new Set([
        ...metrics(p).quantities.keys(),
        'cedar',
        'cement',
        'teak',
        'lime',
        'oak',
        'coal',
        ...Object.keys(p.materials),
      ]),
    ].filter((k) => Object.hasOwn(p.materials, k))
    f.mat = ids[ordinal % ids.length]
  }
  if (kind === 'Text block') f.text = p.description.slice(0, 1400)
  if (kind === 'Model view' && p.views.length) f.camera = p.views[ordinal % p.views.length]
  return f
}
export function layout(p: Project, name: BoardLayout): BoardFrame[] {
  let material = 0
  return templates[name].map(([kind, x, y, w, h]) =>
    frameFor(p, kind, { x, y, w, h }, kind === 'Material sample' ? material++ : 0),
  )
}
export function place(frame: BoardFrame, box: Partial<Rect>) {
  const { x, y, w, h } = boardBounds
  const width = clamp(Math.round(box.w ?? frame.w), 108, w),
    height = clamp(Math.round(box.h ?? frame.h), 72, h)
  return {
    ...frame,
    w: width,
    h: height,
    x: clamp(Math.round(box.x ?? frame.x), x, x + w - width),
    y: clamp(Math.round(box.y ?? frame.y), y, y + h - height),
  }
}
export type Alignment = { frame: BoardFrame; guideX?: number; guideY?: number }
// Move and scale in paper coordinates. A millimetre is three drawing units.
// Compare edges and centres with sibling figures and the printable boundary.
export function dragFrame(
  f: BoardFrame,
  others: BoardFrame[],
  [dx, dy]: P,
  resize = false,
  snap = true,
): Alignment {
  const guide = (coord: 'x' | 'y', size: 'w' | 'h', distance: number) => {
    const points = (r: Rect) => [r[coord], r[coord] + r[size], r[coord] + r[size] / 2]
    const anchors = resize ? [f[coord] + f[size]] : points(f)
    const grid = snap ? Math.round(distance / 3) * 3 : Math.round(distance)
    let adjust = grid,
      line: number | undefined,
      best = 6.01
    if (snap)
      for (const b of [boardBounds, ...others]) {
        if ('id' in b && b.id === f.id) continue
        for (const edge of anchors)
          for (const location of points(b)) {
            const delta = location - edge
            const error = Math.abs(distance - delta)
            if (error < best) {
              best = error
              adjust = Math.round(delta)
              line = location
            }
          }
      }
    return [adjust, line] as const
  }
  const [x, guideX] = guide('x', 'w', dx),
    [y, guideY] = guide('y', 'h', dy)
  const frame = resize
    ? place(f, { w: Math.min(1215 - f.x, f.w + x), h: Math.min(792 - f.y, f.h + y) })
    : place(f, { x: f.x + x, y: f.y + y })
  return {
    frame,
    guideX: (resize ? frame.w - f.w : frame.x - f.x) === x ? guideX : undefined,
    guideY: (resize ? frame.h - f.h : frame.y - f.y) === y ? guideY : undefined,
  }
}

export function replaceFrame(frames: BoardFrame[], frame: BoardFrame) {
  return frames.map((f) => (f.id === frame.id ? frame : f))
}
export function usesLevel(f: BoardFrame) {
  return ['Floor plan', 'Site plan', 'Roof plan', 'Area plan', 'Ceiling plan', 'Room legend'].includes(
    f.kind,
  )
}
export function frameLevel(p: Project, f: BoardFrame, i: number) {
  return usesLevel(f) && f.level ? p.levels.findIndex((l) => l.id === f.level) : i
}
export function missingFrame(p: Project, s: Sheet) {
  return s.kind === 'Presentation board' && s.frames?.some((f) => frameLevel(p, f, 0) < 0)
}
export function shot(s: Sheet, f: BoardFrame): Sheet {
  return {
    ...s,
    kind: 'Portfolio',
    camera: f.camera,
    roof: f.roof ?? true,
    exploded: f.exploded ?? false,
  }
}
export function sheetShots(s: Sheet) {
  return s.kind === 'Presentation board'
    ? (s.frames ?? []).filter((f) => f.kind === 'Model view').map((f) => shot(s, f))
    : [s]
}
