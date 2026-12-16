import { test, expect } from 'vitest'
import { blank } from '../../src/model/catalog'
import {
  bookPages,
  defaultSheet,
  reorderBook,
  sheetLevel,
  sheetScale,
} from '../../src/model/documentation'
import { decode, newLevel } from '../../src/model/operations'
import { uid } from '../../src/model/schema'

test('sheet settings and title blocks survive a native round trip with independent cameras', () => {
  const p = blank()
  expect(decode(p).sheets).toBeUndefined()
  p.views.push({ name: 'Interior', eye: [0, 1, 2], target: [0, 1, 0], fov: 43 })
  p.sheets = [
    {
      ...defaultSheet(p, 0),
      title: '坡地之家',
      camera: p.views[0],
      ratio: 150,
      dir: 2,
      cut: -3.6,
      grade: 'Site profile',
      offset: 1.2,
    },
  ]
  p.titleBlock = { studio: '基隆', author: 'Author', code: 'H-01', revision: 'C', date: '2026-12-16' }
  p.views = []
  expect(decode(JSON.parse(JSON.stringify(p)))).toEqual(p)
  const saved = p.sheets[0]
  for (const patch of [
    { id: p.levels[0].id },
    { ratio: 5 },
    { dir: 4 },
    { kind: 'Move' },
    { camera: { ...saved.camera, fov: 123 } },
    { cut: Infinity },
  ]) {
    expect(() => decode({ ...p, sheets: [{ ...saved, ...patch }] })).toThrow()
  }
  expect(() => decode({ ...p, sheets: [saved, saved] })).toThrow()
})
test('level insertion preserves a linked plan, deletion flags the orphan and does not shift it to an unrelated level', () => {
  const p = blank()
  const sheet = { ...defaultSheet(p, 0), kind: 'Floor plan' as const }
  p.sheets = [sheet]
  const q = newLevel(p, 0, 'below')
  expect(sheetLevel(q, sheet)).toBe(1)
  q.levels.pop()
  expect(sheetLevel(decode(q), sheet)).toBe(-1)
  expect(sheetLevel(q, { ...sheet, kind: 'Schedule' })).toBe(0)
})
test('print order expands each schedule in place, even when rows change', () => {
  const p = blank()
  const cover = defaultSheet(p, 0),
    schedule = { ...defaultSheet(p, 0), kind: 'Schedule' as const }
  p.sheets = reorderBook([cover, { ...schedule, id: uid(), group: 'Doors' }, schedule], schedule.id, -1)
  const pages = bookPages(p, (g) => (g === 'Rooms' ? 31 : 0))
  expect(pages.map((v) => v.page)).toEqual([0, 0, 1, 2, 0])
  expect(pages.map((v) => v.sheet.group)).toEqual(['Rooms', 'Rooms', 'Rooms', 'Rooms', 'Doors'])
  expect(bookPages(p, () => 1)).toHaveLength(3)
  expect(reorderBook(p.sheets, cover.id, -1)).toBe(p.sheets)
})
test('requested scale is honored when safe and reduced if geometry would be cropped', () => {
  expect(sheetScale(45, 100)).toEqual({ ratio: 100, scale: 30 })
  expect(sheetScale(45, 10)).toEqual({ ratio: 75, scale: 40 })
})
