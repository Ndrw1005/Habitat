import { test, expect } from 'vitest'
import { projection } from '../../src/model/drawings'
import { hall, smallHall, largeHall, seatCount } from '../../src/model/hall'
import { decode } from '../../src/model/operations'
import { issues, interior } from '../../src/model/analysis'
import { type Item } from '../../src/model/schema'

const cases = [
  smallHall,
  largeHall,
  { ...smallHall, seats: 4, banks: 2, rows: 4, aisle: 1.1, finish: 'Concrete' as const },
  {
    ...smallHall,
    seats: 19,
    banks: 6,
    rows: 40,
    pitch: 1.25,
    rise: 0.12,
    aisle: 2.4,
    finish: 'Timber' as const,
  },
]
for (const size of cases)
  test(
    'hall for ' + seatCount(size) + ' people has editable seat locations and separated circulation',
    () => {
      const p = decode(hall(size)),
        l = p.levels[0]
      const seats = l.entities.filter((e): e is Item => e.type === 'item' && e.kind === 'chair')
      expect(l.entities.length).toBeLessThan(5000)
      expect(seats).toHaveLength(seatCount(size))
      expect(new Set(seats.map((q) => q.name)).size).toBe(seats.length)
      expect(seats.at(-1)!.z).toBeCloseTo(size.rise * (size.rows - 1) + 0.006)
      expect(interior(l)).toHaveLength(2)
      expect(p.views).toHaveLength(3)
      expect(p.sheets).toHaveLength(4)
      const section = p.sheets!.find((s) => s.kind === 'Section')!
      const cut = projection(p, section.dir, section.cut)
      expect(cut.filter((f) => f.mat === size.fabric).length).toBeGreaterThanOrEqual(2 * size.rows)
      const time = performance.now()
      expect(issues(p)).toEqual([])
      if (process.env.PERF) console.log(l.entities.length, Math.round(performance.now() - time))
    },
  )
