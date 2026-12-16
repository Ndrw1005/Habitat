import type { Item } from './schema'
type BoxPart = (x: number, y: number, z: number, w: number, d: number, h: number, mat: string) => void
// Centered boxes in the item's local frame, shared by WebGL and section cuts.
export function furnitureParts(e: Item, cube: BoxPart) {
  const { w, d, h, mat: m, kind: k, count: n } = e
  const part = (x: number, y: number, z: number, a: number, b: number, c: number, mt = m) =>
    cube(x * w, y * d, z * h, a * w, b * d, c * h, mt)
  const legs = (z: number, mt = 'walnut') => {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) cube(a * w * 0.424, b * d * 0.412, (h * z) / 2, 0.056, 0.056, h * z, mt)
  }
  if (k === 'chair' || k === 'sofa' || k === 'bench') {
    const sofa = k === 'sofa',
      bench = k === 'bench',
      z = bench ? 0.91 : 0.49
    legs(z - 0.09)
    part(0, 0, z, 1, 1, 0.18)
    if (!bench) part(0, -0.43, 0.73, 1, 0.14, 0.54)
    if (sofa) {
      for (const side of [-1, 1]) part(side * 0.46, 0, 0.64, 0.08, 1, 0.37)
      for (let i = 0; i < n; i++) {
        const x = 0.84 * ((i + 0.5) / n - 0.5)
        part(x, 0.05, 0.59, 0.82 / n, 0.83, 0.16)
        part(x, -0.28, 0.8, 0.82 / n, 0.2, 0.39)
      }
    }
  } else if (k === 'desk' || k === 'table') {
    legs(0.93, m)
    part(0, 0, 0.95, 1, 1, 0.1)
  } else if (k === 'bed') {
    part(0, 0, 0.22, 1, 1, 0.38, 'walnut')
    part(0, -0.47, 0.61, 1, 0.06, 0.78)
    part(0, 0.01, 0.47, 0.99, 0.96, 0.22, 'chalk')
    part(0, 0.18, 0.56, 1, 0.61, 0.11)
    for (const j of [-0.24, 0.24]) part(j, -0.27, 0.62, 0.4, 0.22, 0.12, 'linen')
  } else return false
  return true
}
