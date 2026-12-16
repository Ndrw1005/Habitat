import { test, expect } from 'vitest'
import { enteredPoint } from '../../src/model/entry'
test('first, absolute, relative Cartesian and clockwise polar input retain their units', () => {
  expect(enteredPoint('=-2.1,6', 'm', undefined, [0, 0])).toEqual([-2.1, 6])
  expect(enteredPoint('＝２，３', 'm', [12, 8], [0, 0])).toEqual([2, 3])
  expect(enteredPoint('2X3', 'm', [12, 8], [0, 0])).toEqual([14, 11])
  expect(enteredPoint('4<90', 'm', [1, 2], [4, 0])).toEqual([1, 6])
  expect(enteredPoint('10∠-90', 'ft', [1, 2], [4, 0])).toEqual([1, -1.048])
  expect(enteredPoint('10', 'ft', [1, 2], [1, 5])).toEqual([1, 5.048])
})
test('only valid pairs and existing intersections produce a point', () => {
  const grid = { origin: [0, 0] as [number, number], x: [4, 5], y: [2, 6], angle: 90 }
  expect(enteredPoint('@b3', 'ft', undefined, [0, 0], grid)).toEqual([-2, 9])
  for (const text of ['@A5', '@Z1', '=', '1,', '-', '4,,4', '2.2.2', '=<45', '10001', '2x3<30']) {
    expect(enteredPoint(text, 'm', [0, 0], [1, 0], grid)).toBeUndefined()
  }
})
