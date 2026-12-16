import { schedulesList, uid, type Sheet, type Project } from './schema'
import { directions } from './drawings'

// A3 coordinates are 3 SVG units per millimetre. Choose the largest standard scale that fits.
export function sheetScale(maxUnitsPerMetre: number, preferred = 0) {
  if (preferred > 0 && 3000 / preferred <= maxUnitsPerMetre)
    return { ratio: preferred, scale: 3000 / preferred }
  const required = 3000 / maxUnitsPerMetre
  const ratio =
    [
      5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1250,
      1500, 2000, 2500, 5000, 10000,
    ].find((n) => n >= required) ?? Math.ceil(required)
  return { ratio, scale: 3000 / ratio }
}
export { openingMarks } from './marks'
export { schedulesList }
export type PageSpec = {
  kind: 'Ceiling plan' | 'Floor plan' | 'Site plan' | 'Roof plan' | 'Elevation' | 'Section' | 'Schedule'
  level: number
  direction: number
  group: Sheet['group']
  page: number
}
export function sheetsFor(p: Project, selected: number, dir: number, rows: (group: string) => number) {
  const specs: PageSpec[] = []
  function sheet(
    kind: PageSpec['kind'],
    level = selected,
    direction = dir,
    group: Sheet['group'] = 'Rooms',
    page = 0,
  ) {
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

export function defaultSheet(p: Project, index: number): Sheet {
  return {
    id: uid(),
    kind: 'Portfolio',
    title: '',
    level: p.levels[index].id,
    dir: 0,
    cut: 0,
    offset: 0,
    grade: 'Façade',
    tone: 'Materials',
    tags: true,
    dimensions: 'Exterior chains',
    ratio: 0,
    group: 'Rooms',
    roof: true,
    exploded: false,
    flip: false,
  }
}
export function sheetLevel(p: Project, sheet: Sheet) {
  const i = p.levels.findIndex((l) => l.id === sheet.level)
  if (i < 0 && ['Elevation', 'Section', 'Schedule', 'Axonometric'].includes(sheet.kind)) return 0
  return i
}
export function illustrated(sheet: Sheet) {
  return (
    sheet.kind === 'Schedule' &&
    sheet.illustrated &&
    (sheet.group === 'Windows' || sheet.group === 'Doors')
  )
}
export const schedulePages = (sheet: Sheet, count: number) =>
  Math.max(1, Math.ceil(count / (illustrated(sheet) ? 6 : 15)))
export function bookPages(p: Project, rows: (group: Sheet['group']) => number) {
  return (p.sheets ?? []).flatMap((sheet) => {
    const count = sheet.kind === 'Schedule' ? schedulePages(sheet, rows(sheet.group)) : 1
    return Array.from({ length: count }, (_, page) => ({ sheet, page, i: sheetLevel(p, sheet) }))
  })
}
export function reorderBook(book: Sheet[], id: string, delta: number) {
  const next = book.slice(),
    i = next.findIndex((s) => s.id === id)
  if (i < 0 || i + delta < 0 || i + delta >= book.length) return book
  next.splice(i + delta, 0, ...next.splice(i, 1))
  return next
}
