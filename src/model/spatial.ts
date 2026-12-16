import { type P, type Level, walls } from './schema'

// A static bounding volume hierarchy for localized point and overlap tests.
// Results retain source order for deterministic snapping and diagnostics.
type Bounds = { left: number; top: number; right: number; bottom: number }
type Entry<T> = Bounds & { item: T; order: number }
type Node<T> = Bounds & ({ items: Entry<T>[] } | { a: Node<T>; b: Node<T> })
function overlaps(a: Bounds, b: Bounds) {
  return a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom
}
export function rectangle(points: P[]): Bounds {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const [x, y] of points) {
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  return { left, top, right, bottom }
}
function split<T>(items: Entry<T>[]): Node<T> {
  const area: Bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const entry of items) {
    area.left = Math.min(area.left, entry.left)
    area.right = Math.max(area.right, entry.right)
    area.top = Math.min(area.top, entry.top)
    area.bottom = Math.max(area.bottom, entry.bottom)
  }
  if (items.length <= 12) return { ...area, items }
  const wide = area.right - area.left > area.bottom - area.top
  items.sort((a, b) =>
    wide ? a.left + a.right - (b.left + b.right) : a.top + a.bottom - (b.top + b.bottom),
  )
  const mid = items.length >> 1
  return { ...area, a: split(items.slice(0, mid)), b: split(items.slice(mid)) }
}
export function spatialIndex<T>(source: T[], extent: (item: T) => Bounds) {
  const root = split(source.map((item, order) => ({ ...extent(item), item, order })))
  return (window: Bounds, after = -1) => {
    const found: Entry<T>[] = []
    function search(node: Node<T>) {
      if (!overlaps(node, window)) return
      if ('items' in node) {
        for (const e of node.items) if (e.order > after && overlaps(e, window)) found.push(e)
      } else {
        search(node.a)
        search(node.b)
      }
    }
    search(root)
    return found.sort((a, b) => a.order - b.order).map((e) => e.item)
  }
}
function centerlines(l: Level) {
  return spatialIndex(walls(l), (w) => rectangle([w.a, w.b]))
}
const indices = new WeakMap<Level, ReturnType<typeof centerlines>>()
export function nearWalls(l: Level, [x, y]: P, radius: number) {
  let query = indices.get(l)
  if (!query) indices.set(l, (query = centerlines(l)))
  return query({ left: x - radius, top: y - radius, right: x + radius, bottom: y + radius })
}
