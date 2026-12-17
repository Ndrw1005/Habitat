import { test, expect } from 'vitest'
import { measure } from '../../src/model/measure'
import { enteredPoint } from '../../src/model/entry'

test('project lengths distinguish factors, additive units, mixed feet and inches', () => {
  for (const [source, result] of [
    ['3.5m + 150mm', 3.65],
    ['(2m + 1) * 2', 6],
    ['-1.2m / 4', -0.3],
    ['２公尺＋３５公分', 2.35],
    ['2*(300mm+15cm)', 0.9],
    ['-5\' 6 1/2"', -1.6891],
    ['1/2"', 0.0127],
    ['5ft 6in', 1.6764],
    ['3’', 0.9144],
  ] as const)
    expect(measure(source, 'm'), source).toBeCloseTo(result, 8)
  expect(measure('2 + 12in', 'ft')).toBeCloseTo(0.9144)
  expect(measure('+=50mm', 'ft', 1)).toBe(1.05)
  expect(measure('/=4', 'ft', 4)).toBe(1)
  expect(measure('*=2', 'm', 4)).toBe(8)
})
test('malformed and dimensionally invalid input cannot mutate project lengths', () => {
  for (const s of [
    '',
    '1/0',
    '2m*3ft',
    '(2m',
    '3mm2',
    '2m/5m',
    '0/0',
    '10-',
    'Infinity',
    '1.2.3',
    '5e3',
    '3m +',
    '2.5<90',
    '1'.repeat(200),
    '2ft 4m',
    '+=1cm',
  ])
    expect(measure(s, 'm'), s).toBeUndefined()
})
test('keyboard points receive metre values just once', () => {
  expect(enteredPoint('=1m+50cm,2ft', 'ft', undefined, [0, 0])).toEqual([1.5, 0.6096])
  expect(enteredPoint('2400mm/2<90°', 'ft', [1, 1], [0, 0])).toEqual([1, 2.2])
})
