import { tr } from '../locale'
import { type Project, type Level, type Entity, fmt, elevation } from './schema'
import { metrics, interior } from './analysis'
import { footprint, bounds } from './geometry'

// Compare model values without treating serialization order as a design edit.
function signature(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((key) => [key, v[key]]),
        )
      : v,
  )
}

export function compareLevels(before?: Level, after?: Level) {
  const map = (level?: Level) => new Map(level?.entities.map((e) => [e.id, e]))
  const a = map(before),
    b = map(after)
  const added: Entity[] = [],
    edited: Entity[] = [],
    removed: Entity[] = []
  for (const [id, entity] of b) {
    const prior = a.get(id)
    if (!prior) added.push(entity)
    else if (signature(entity) !== signature(prior)) edited.push(entity)
  }
  for (const [id, entity] of a) if (!b.has(id)) removed.push(entity)
  const pts = [before, after].flatMap((l) => l?.entities.flatMap((e) => footprint(e, l)) ?? [])
  const { x, y, w, d } = bounds(pts)
  const pad = Math.max(w, d, 5) * 0.06
  return { added, edited, removed, viewBox: [x - pad, y - pad, w + 2 * pad, d + 2 * pad].join(' ') }
}

export function compareProjects(before: Project, after: Project) {
  const a = metrics(before),
    b = metrics(after)
  const units = after.units
  function measure(label: string, x: number, y: number, power: number) {
    const display = (v: number) => (power ? fmt(v, units, power) : String(v))
    const delta = Number(((y - x) * (units === 'ft' ? 1 / 0.3048 : 1) ** power).toFixed(2))
    return {
      label,
      previous: display(x),
      current: display(y),
      delta: delta === 0 ? '—' : (delta > 0 ? '+' : '') + display(y - x),
    }
  }
  const roomCount = (p: Project) => p.levels.reduce((n, l) => n + interior(l).length, 0)
  const metricsRows = [
    measure('Rooms', roomCount(before), roomCount(after), 0),
    measure('Net floor', a.net, b.net, 2),
    measure('Gross floor', a.gross, b.gross, 2),
    measure('Footprint', a.footprint, b.footprint, 2),
    measure('Volume', a.volume, b.volume, 3),
    measure('Glazing', a.glazing, b.glazing, 2),
  ]
  const levels = Array.from(new Set([...after.levels, ...before.levels].map((l) => l.id))).map((id) => {
    const left = before.levels.find((l) => l.id === id),
      right = after.levels.find((l) => l.id === id)
    const datum = (p: Project, l: Level) => elevation(p, p.levels.indexOf(l))
    const changed =
      left &&
      right &&
      (!!left.miter !== !!right.miter ||
        !!left.fitBranches !== !!right.fitBranches ||
        left.height !== right.height ||
        left.slab !== right.slab ||
        left.name !== right.name ||
        datum(before, left) !== datum(after, right))
    const suffix = !left
      ? ' ' + tr('· Added')
      : !right
        ? ' ' + tr('· Removed')
        : changed
          ? ' ' + tr('· Level edited')
          : ''
    return { left, right, id, name: (right ?? left)!.name + suffix }
  })
  const fields = (['site', 'materials', 'sun', 'views', 'description'] as const).filter(
    (k) => signature(before[k]) !== signature(after[k]),
  )
  return { metricsRows, levels, fields }
}
