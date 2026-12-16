import { openings, type Project } from './schema'
import { directions } from './drawings'

// A3 coordinates are 3 SVG units per millimetre. Choose the largest standard scale that fits.
export function sheetScale(maxUnitsPerMetre: number) {
  const required = 3000 / maxUnitsPerMetre
  const ratio =
    [
      5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1250,
      1500, 2000, 2500, 5000, 10000,
    ].find((n) => n >= required) ?? Math.ceil(required)
  return { ratio, scale: 3000 / ratio }
}
export function openingMarks(p: Project) {
  const counts = { window: 0, door: 0 }
  const marks = new Map<string, string>()
  for (const l of p.levels)
    for (const e of openings(l))
      marks.set(e.id, (e.type === 'window' ? 'W' : 'D') + String(++counts[e.type]).padStart(2, '0'))
  return marks
}

export const schedulesList = ['Rooms', 'Doors', 'Windows', 'Materials', 'Room program']
export type PageSpec = {
  kind: 'Ceiling plan' | 'Floor plan' | 'Site plan' | 'Roof plan' | 'Elevation' | 'Section' | 'Schedule'
  level: number
  direction: number
  group: string
  page: number
}
export function sheetsFor(p: Project, selected: number, dir: number, rows: (group: string) => number) {
  const specs: PageSpec[] = []
  function sheet(kind: PageSpec['kind'], level = selected, direction = dir, group = '', page = 0) {
    specs.push({ kind, level, direction, group, page })
  }
  sheet('Site plan')
  p.levels.forEach((_, i) => sheet('Floor plan', i))
  p.levels.forEach((l, i) => {
    if (l.entities.some((e) => e.type === 'room' && e.ceiling)) sheet('Ceiling plan', i)
    if (l.entities.some((e) => e.type === 'roof')) sheet('Roof plan', i)
  })
  directions.forEach((_, i) => sheet('Elevation', selected, i))
  sheet('Section')
  for (const g of schedulesList)
    for (let q = 0; q < Math.ceil(rows(g) / 15); q++) sheet('Schedule', selected, dir, g, q)
  return specs
}
