import { type Level, type P, type Project, type ReferenceGrid, walls, round } from './schema'
import { makeItem } from './catalog'
import { add, bounds, dist, precise, rad, rot, sub } from './geometry'
export const spanLimit = 19
const factor = (u: Project['units']) => (u === 'm' ? 1 : 0.3048)
export function parseBays(input: string, u: Project['units']) {
  const result: number[] = []
  const groups = input.trim().split(/[,，]/)
  for (const entry of groups) {
    const match = entry.trim().match(/^(?:(\d+)\s*[*x×]\s*)?(\d+\.?\d*|\.\d+)$/i)
    if (!match) return
    const n = Number(match[1] ?? 1),
      width = Number(match[2]) * factor(u)
    if (!n || result.length + n > spanLimit || round(width, 6) < 0.1 || round(width, 6) > 500) return
    for (let i = 0; i < n; i++) result.push(round(width, 6))
  }
  return result
}
export function bayString(bays: number[], u: Project['units']) {
  const parts: string[] = []
  for (let i = 0; i < bays.length;) {
    let j = i + 1
    while (j < bays.length && bays[i] === bays[j]) j++
    parts.push((j - i === 1 ? '' : j - i + ' × ') + round(bays[i] / factor(u), 6))
    i = j
  }
  return parts.join(', ')
}
function stops(bays: number[]) {
  const locations = [0]
  for (const length of bays) locations.push(round(locations.at(-1)! + length, 6))
  return locations
}
export function fittedGrid(l: Level): ReferenceGrid {
  const b = bounds(walls(l).flatMap((w) => [w.a, w.b]))

  const bays = (s: number) => {
    if (s < 0.1 || s > 9500) return [4, 4]
    const n = Math.min(spanLimit, Math.max(1, Math.ceil(s / 500), Math.round(s / 4)))
    return Array.from({ length: n }, () => round(s / n, 6))
  }
  return { origin: [b.x, b.y], x: bays(b.w), y: bays(b.d), angle: 0 }
}
function gridFrame(grid: ReferenceGrid) {
  const xs = stops(grid.x),
    ys = stops(grid.y)
  const world = (x: number, y: number) => precise(add(grid.origin, rot([x, y], grid.angle * rad)))
  return { xs, ys, world }
}
export function gridLines(grid: ReferenceGrid) {
  const { xs, ys, world } = gridFrame(grid)
  const letters = (i: number) => String.fromCharCode(i + 65)
  const lines = [
    ...xs.map((x, i) => ({ id: String(i + 1), a: world(x, 0), b: world(x, ys.at(-1)!) })),
    ...ys.map((y, i) => ({ id: letters(i), a: world(0, y), b: world(xs.at(-1)!, y) })),
  ]
  const nodes = ys.flatMap((y, j) => xs.map((x, i) => ({ name: letters(j) + (i + 1), p: world(x, y) })))
  return { lines, nodes, xs, ys, world }
}
export function onGrid(grid: ReferenceGrid, q: P, radius: number) {
  const { xs, ys, world } = gridFrame(grid)
  const [x, y] = rot(sub(q, grid.origin), -grid.angle * rad)
  const nearest = (values: number[], v: number) =>
    values.reduce((a, b) => (Math.abs(a - v) < Math.abs(b - v) ? a : b))
  const a = nearest(xs, x),
    b = nearest(ys, y)
  if (Math.hypot(a - x, b - y) < radius) return { p: world(a, b), kind: 'Grid intersection' }
  if (Math.abs(a - x) < radius && y >= 0 && y <= ys.at(-1)!) return { p: world(a, y), kind: 'Grid line' }
  if (Math.abs(b - y) < radius && x >= 0 && x <= xs.at(-1)!) return { p: world(x, b), kind: 'Grid line' }
}
export function gridColumns(l: Level, grid: ReferenceGrid, width: number) {
  const existing = l.entities.filter((e) => e.type === 'item' && e.kind === 'column')
  return gridLines(grid)
    .nodes.filter(({ p }) => !existing.some((e) => 'p' in e && dist(p, e.p) < 0.001))
    .map(({ name, p }) =>
      makeItem('column', p, { name, w: width, d: width, h: l.height, r: grid.angle }),
    )
}
