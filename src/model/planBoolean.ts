import pc, { type Polygon, type MultiPolygon } from 'polygon-clipping'
import type { P } from './schema'

// For nearly coincident intersections the sweep may fail to close a ring.
// Retry from an orthogonal sweep and then a rotated one. Each transformation
// is rigid and reversible, with no intentional change of physical tolerance.
export function planBoolean(
  kind: 'union' | 'difference' | 'intersection',
  a: Polygon,
  ...b: Polygon[]
): MultiPolygon {
  const apply = pc[kind]
  try {
    return apply(a, ...b)
  } catch (original) {
    for (const [c, s] of [
      [0, 1],
      [0.8, 0.6],
      [-0.6, 0.8],
    ]) {
      function transform(poly: Polygon, inverse = false) {
        const sin = inverse ? -s : s
        return poly.map((r) => r.map(([x, y]): P => [c * x - sin * y, sin * x + c * y]))
      }
      try {
        return apply(transform(a), ...b.map((p) => transform(p))).map((p) => transform(p, true))
      } catch {
        /* Continue with the next sweep direction. */
      }
    }
    throw original
  }
}
