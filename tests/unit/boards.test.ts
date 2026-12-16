import { test, expect } from 'vitest'
import { blank } from '../../src/model/catalog'
import { defaultSheet } from '../../src/model/documentation'
import {
  layout,
  boardLayouts,
  frameFor,
  dragFrame,
  frameLevel,
  missingFrame,
  place,
  sheetShots,
} from '../../src/model/boards'
import { decode, newLevel } from '../../src/model/operations'
import { samples } from '../../src/model/examples'
import { type Sheet } from '../../src/model/schema'

test('every layout fits its sheet and frame interiors do not overlap', () => {
  for (const build of samples) {
    const p = build()
    for (const variant of boardLayouts) {
      const frames = layout(p, variant)
      p.sheets = [{ ...defaultSheet(p, 0), kind: 'Presentation board', frames }]
      expect(decode(p).sheets).toEqual(p.sheets)
      for (const a of frames) {
        if (a.kind === 'Material sample') expect(p.materials[a.mat!]).toBeDefined()
        for (const b of frames)
          if (a !== b)
            expect(a.x + a.w <= b.x || a.y + a.h <= b.y || b.x + b.w <= a.x || b.y + b.h <= a.y).toBe(
              true,
            )
      }
    }
  }
})
test('edge, centre and grid alignment snap only within tolerance, with independent bypass', () => {
  const f = frameFor(blank(), 'Floor plan', { x: 150, y: 186, w: 300, h: 120 })
  const sibling = { ...f, id: 'other', x: 609, y: 351 }
  const move = dragFrame(f, [f, sibling], [157, 122])
  expect(move.frame.x + f.w).toBe(609)
  expect(move.guideX).toBe(609)
  expect(move.guideY).toBeUndefined()
  expect(move.frame.y).toBe(309)
  expect(dragFrame(f, [sibling], [157, 110], false, false).frame.x).toBe(307)
  const resize = dragFrame(f, [sibling], [155, 49], true)
  expect(resize.frame.w).toBe(459)
  expect(resize.frame.h).toBe(165)
  expect(dragFrame(f, [], [332, 0]).frame.x + f.w / 2).toBe(630)
  expect(place(f, { x: -33, y: -22, w: 10000, h: 10000 })).toMatchObject({
    x: 45,
    y: 120,
    w: 1170,
    h: 672,
  })
  expect(dragFrame(f, [], [-400, -700], true).frame).toMatchObject({ w: 108, h: 72 })
})
test('an independent figure follows an inserted level and keeps its original camera', () => {
  const p = newLevel(blank(), 0, 'copy')
  p.views = [{ name: 'Saved', eye: [1, 2, 3], target: [0, 1, 0], fov: 40 }]
  const frames = layout(p, 'Studio review')
  const plan = frames[1]
  plan.level = p.levels[1].id
  const s: Sheet = { ...defaultSheet(p, 0), kind: 'Presentation board', frames }
  p.views = []
  const q = newLevel(p, 0, 'below')
  expect(frameLevel(q, plan, 1)).toBe(2)
  q.levels.pop()
  expect(missingFrame(q, s)).toBe(true)
  expect(sheetShots(s)[0].camera?.eye).toEqual([1, 2, 3])
  for (const list of [
    [plan, plan],
    [{ ...plan, x: -1 }],
    [{ ...plan, w: 5000 }],
    [{ ...plan, h: 0 }],
    [{ ...plan, size: 91 }],
  ]) {
    expect(() => decode({ ...p, sheets: [{ ...s, frames: list }] })).toThrow()
  }
})
