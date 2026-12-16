import { afterEach, expect, test } from 'vitest'
import { detectLanguage, setLanguage, tr, matchesLabel } from '../../src/locale'
import { traditionalChinese } from '../../src/locale/zhTW'
import { localTemplate, materialName, roomName } from '../../src/locale/names'
import { fitText, wrapText } from '../../src/locale/typography'
import { palette, catalog, blank, makeWall } from '../../src/model/catalog'
import { samples } from '../../src/model/examples'
import { roofTypes, styles } from '../../src/model/schema'
import { box, geometry } from '../../src/model/geometry'
import { decode } from '../../src/model/operations'
import { schedules, dxf } from '../../src/io/exchange'

afterEach(() => setLanguage('en'))

test('use the Traditional Chinese script and region hints with an English fallback', () => {
  for (const tag of ['zh-TW', 'zh_HK', 'zh-hant', 'zh-Hant-TW', 'ZH-mo', 'zh-Hant-US'])
    expect(detectLanguage(tag)).toBe('zh-TW')
  for (const tag of ['zh-CN', 'zh-Hans-TW', 'zh', 'en-TW', 'en', 'zh-Hantfoo', ''])
    expect(detectLanguage(tag)).toBe('en')
})

test('retain all interpolation variables and treat project text as literal input', () => {
  const vars = (s: string) => s.match(/\{\w+\}/g)?.sort() ?? []
  for (const [key, value] of Object.entries(traditionalChinese)) {
    expect(value.trim(), key).not.toBe('')
    expect(vars(value), key).toEqual(vars(key))
  }
  setLanguage('zh-TW')
  expect(tr('Compare {name}', { name: 'Room $& {name}' })).toBe('比較「Room $& {name}」')
  expect(tr('constructor')).toBe('constructor')
  expect(matchesLabel('Sofa', ' 沙發')).toBe(true)
  expect(matchesLabel('Sofa', 'SOFA')).toBe(true)
})

test('cover every built-in finish, item, roof and opening, preserving renamed materials', () => {
  setLanguage('zh-TW')
  for (const [id, m] of Object.entries(palette)) expect(materialName(id, m)).not.toBe(m.name)
  for (const name of [...Object.values(catalog).map(([name]) => name), ...styles, ...roofTypes])
    expect(tr(name)).not.toBe(name)
  expect(materialName('oak', { ...palette.oak, name: 'Room' })).toBe('Room')
  expect(materialName('custom', palette.oak)).toBe('White oak')
})

test('localize all six new examples and keep saved model data unchanged on a language switch', () => {
  for (const sample of samples) {
    setLanguage('en')
    const source = sample()
    const original = JSON.stringify(source)
    setLanguage('zh-TW')
    const project = decode(localTemplate(sample()))
    const names = [
      project.name,
      project.description,
      ...project.levels.flatMap((l) => [l.name, ...l.entities.map((e) => e.name)]),
    ]
    expect(names.filter((s) => !/\p{Script=Han}/u.test(s))).toEqual([])
    expect(JSON.stringify(source)).toBe(original)
    expect(project.levels.map((l) => l.entities.map((e) => e.type))).toEqual(
      source.levels.map((l) => l.entities.map((e) => e.type)),
    )
    const saved = JSON.stringify(project)
    setLanguage('en')
    expect(JSON.stringify(project)).toBe(saved)
  }
})

test('wrap continuous Chinese and break Latin text at words without splitting Unicode characters', () => {
  expect(fitText('台北市住宅', 6)).toBe('台北市')
  expect(fitText('A𠮷B', 2)).toBe('A')
  expect(wrapText('推開窗戶看見山景', 8)).toEqual(['推開窗戶', '看見山景'])
  expect(wrapText('Courtyard House', 10)).toEqual(['Courtyard', 'House'])
  expect(wrapText('平面圖\n立面圖', 12)).toEqual(['平面圖', '立面圖'])
})

test('translate schedules and derived room labels while preserving authored text and DXF linework', () => {
  const p = blank('Room'),
    l = p.levels[0],
    ps = box([0, 0], 6, 4)
  l.entities = ps.map((a, i) => makeWall(a, ps[(i + 1) % 4]))
  const room = geometry(l).rooms[0]
  expect(roomName(room)).toBe('Room 1')
  setLanguage('zh-TW')
  expect(roomName(room)).toBe('房間 1')
  expect(schedules(p)).toContain('\uFEFF"樓層","分類"')
  expect(schedules(p)).toContain('"Ground floor","房間","房間 1"')
  expect(dxf(p, 0)).toContain('\\U+623F\\U+9593 1')
  l.entities.push({
    type: 'room',
    p: room.p,
    name: 'Window',
    id: 'label',
    mat: 'oak',
    usage: 'Interior',
  })
  const edited = { ...p, levels: [{ ...l }] }
  expect(schedules(edited)).toContain('"Window"')
  expect(dxf(edited, 0)).toContain('Window')
  expect(p.name).toBe('Room')
})
