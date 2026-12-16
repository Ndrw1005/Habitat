import { test, expect } from 'vitest'
import { blank, makeWall } from '../../src/model/catalog'
import { fittedGrid, parseBays, bayString, gridLines, gridColumns, onGrid } from '../../src/model/guides'
import { decode, newLevel } from '../../src/model/operations'
import { dxf } from '../../src/io/exchange'
import type { ReferenceGrid } from '../../src/model/schema'
const grid: ReferenceGrid = { angle: 90, origin: [1, 1], x: [3, 4], y: [5, 2] }
test('mixed repeated bay syntax is bounded and round-trips in decimal feet', () => {
  for (const input of ['3 × 4, 2.5', '3*4，2.5', '3x4,2.50'])
    expect(parseBays(input, 'm')).toEqual([4, 4, 4, 2.5])
  for (const input of ['', '0', '2,,4', '-2,3', '1000000x12', '0x4', '2x3x4', '10,501', '5, .09'])
    expect(parseBays(input, 'm')).toBeUndefined()
  expect(parseBays('2x10', 'ft')).toEqual([3.048, 3.048])
  expect(parseBays(bayString([4, 4, 2.4, 1.6], 'ft'), 'ft')).toEqual([4, 4, 2.4, 1.6])
})
test('snap on rotated axes is bounded to the grid and prefers a crossing', () => {
  const { nodes, lines } = gridLines(grid)
  expect(lines[1]).toEqual({ id: '2', a: [1, 4], b: [-6, 4] })
  expect(nodes[4]).toEqual({ name: 'B2', p: [-4, 4] })
  expect(onGrid(grid, [-4.03, 4.08], 0.1)).toEqual({ p: [-4, 4], kind: 'Grid intersection' })
  expect(onGrid(grid, [-4.03, 4.81], 0.1)).toEqual({ p: [-4, 4.81], kind: 'Grid line' })
  expect(onGrid(grid, [-4.03, -3], 0.1)).toBeUndefined()
})
test('grid follows the project, generated columns belong to one level and skip occupied centers', () => {
  const p = blank(),
    l = p.levels[0]
  p.guides = grid
  l.entities = [makeWall([-6, -3], [6, 5])]
  expect(fittedGrid(l)).toMatchObject({ origin: [-6, -3], x: [4, 4, 4], y: [4, 4] })
  const columns = gridColumns(l, grid, 0.32)
  expect(columns[4]).toMatchObject({ name: 'B2', p: [-4, 4], h: l.height, r: 90, w: 0.32 })
  l.entities.push(...columns)
  expect(gridColumns(l, grid, 0.32)).toHaveLength(0)
  const q = decode(newLevel(p, 0, 'above'))
  expect(q.guides).toEqual(grid)
  expect(gridColumns(q.levels[1], grid, 0.32)).toHaveLength(9)
  expect(dxf(q, 1).match(/GRID_ID/g)).toHaveLength(6)
  expect(() => decode({ ...q, guides: { ...grid, x: [0] } })).toThrow()
})
