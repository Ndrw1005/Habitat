import { type P, type Project, type ReferenceGrid } from './schema'
import { add, rot, rad, precise, angle } from './geometry'
import { gridLines } from './guides'

function number(s: string) {
  return /^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/.test(s) ? Number(s) : NaN
}
// Absolute points use the plan origin. Relative polar angles run clockwise
// in screen coordinates. Distances use project units, with no grid rounding.
export function enteredPoint(
  text: string,
  units: Project['units'],
  anchor: P | undefined,
  cursor: P,
  grid?: ReferenceGrid,
): P | undefined {
  const input = text.normalize('NFKC').trim().toUpperCase().replaceAll('×', 'X').replaceAll('∠', '<')
  if (input.startsWith('@'))
    return grid && gridLines(grid).nodes.find((v) => v.name === input.slice(1))?.p
  const absolute = input.startsWith('=')
  const body = absolute ? input.slice(1) : input
  const factor = units === 'm' ? 1 : 0.3048
  const parts = body.split(/[,X<]/).map((n) => number(n.trim()))
  if (parts.some((n) => !Number.isFinite(n)) || parts.length > 2) return
  const [n, b] = parts
  let target: P
  if (parts.length === 1 || body.includes('<')) {
    if (absolute || !anchor) return
    const a = parts.length === 1 ? angle(anchor, cursor) : b * rad
    target = add(anchor, rot([n * factor, 0], a))
  } else {
    const pair: P = [n * factor, b * factor]
    target = absolute || !anchor ? pair : add(anchor, pair)
  }
  return target.every((n) => Math.abs(n) <= 10000) ? precise(target) : undefined
}
