import { test, expect } from 'vitest'
import { DataUtils } from 'three'
import { blank } from '../../src/model/catalog'
import { solar } from '../../src/model/analysis'
import { eveningAt, lightPresets, solarClock } from '../../src/model/solarTime'
import { panorama } from '../../src/scene/environment'
import { paddedTile, renderTiles } from '../../src/scene/print'

test('solar presets track date, hemisphere and project north with minute resolution', () => {
  const p = blank()
  for (const latitude of [-54, 0, 25, 48]) {
    p.site.latitude = latitude
    for (const day of [81, 172, 355]) {
      p.sun.day = day
      for (const altitude of [-5, 0, 6]) {
        const t = eveningAt(p, altitude)!
        expect(t).toBeGreaterThan(12)
        expect(Math.abs(altitude - solar(p, t).altitude)).toBeLessThan(0.13)
        expect(Math.abs(altitude - solar(p, 24 - t).altitude)).toBeLessThan(0.13)
        p.site.north += 12
        expect(eveningAt(p, altitude)).toBe(t)
      }
    }
  }
  expect(solarClock(17.99999)).toBe('18:00')
  expect(solarClock(1.05)).toBe('01:03')
})
test('the polar day offers no sunset, sunrise or dusk', () => {
  const p = blank()
  p.sun.day = 172
  p.site.latitude = 80
  expect(
    lightPresets(p)
      .filter((t) => t.time === undefined)
      .map((t) => t.name),
  ).toEqual(['Sunrise', 'Golden hour', 'Sunset', 'Dusk'])
  p.site.latitude = -90
  expect(eveningAt(p, 0)).toBeUndefined()
})
test('the solar glow follows the project orientation and disappears under overcast skies', () => {
  const p = blank()
  for (const north of [0, 90, 180, 270]) {
    p.site.north = north
    const { vector, altitude } = solar(p, 16)
    const a = panorama('Clear', vector, altitude)
    const b = panorama('Overcast', vector, altitude)
    const pixel = (map: typeof a, dir: number) => {
      const [x, y, z] = vector
      const { data, width, height } = map.image
      const u = Math.floor((Math.atan2(dir * z, dir * x) / (2 * Math.PI) + 0.5) * width) % width
      const v = Math.floor((Math.asin(y) / Math.PI + 0.5) * height)
      return DataUtils.fromHalfFloat(data![(u + v * width) * 4])
    }
    expect(pixel(a, 1)).toBeGreaterThan(pixel(a, -1) + 2)
    expect(Math.abs(pixel(b, 1) - pixel(b, -1))).toBeLessThan(0.3)
    a.dispose()
    b.dispose()
  }
})
test('padded sampling covers every pixel in each influence radius with no out of bounds reads', () => {
  for (const [w, h] of [
    [4096, 2210],
    [17, 1111],
    [1150, 1101],
    [31, 25],
  ]) {
    let area = 0
    for (const tile of renderTiles(w, h)) {
      const t = paddedTile(tile, w, h, 57)
      area += tile.w * tile.h
      expect(t.x).toBe(Math.max(tile.x - 57, 0))
      expect(t.y).toBe(Math.max(tile.y - 57, 0))
      expect(t.x + t.w).toBe(Math.min(w, tile.x + tile.w + 57))
      expect(t.y + t.h).toBe(Math.min(h, tile.y + tile.h + 57))
    }
    expect(area).toBe(w * h)
  }
})
