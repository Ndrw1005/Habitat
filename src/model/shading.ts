import {
  type Project,
  type Opening,
  type P,
  type Wall,
  type Level,
  type Shade,
  walls,
  openings,
  elevation,
} from './schema'
import { dot, sub, perp, unit, lerp, contains, add, mul, rad } from './geometry'
import { interior, solar } from './analysis'
import { obstructions, shadows } from './shadows'
import { terrain, terrainPatches, baseGrade } from './site'
import { sunshade, partRing } from './openings'

type V = [number, number, number]
type Face = V[][]
export const cols = 32,
  rows = 24
export function suggestedSide(l: Level, w: Wall, o: Opening) {
  const center = lerp(w.a, w.b, o.u),
    n = perp(unit(sub(w.b, w.a)))
  const enclosed = (side: number) =>
    interior(l).some((r) => contains(add(center, mul(n, side * (w.t / 2 + 0.025))), r.poly))
  const right = enclosed(1),
    left = enclosed(-1)
  return { reverse: right && !left, ambiguous: right === left }
}
export function normal(w: Wall, reverse: boolean) {
  return mul(perp(unit(sub(w.b, w.a))), reverse ? -1 : 1)
}
export function facing(p: Project, w: Wall, reverse: boolean) {
  const [x, y] = normal(w, reverse)
  return (((Math.atan2(x, -y) / rad - p.site.north) % 360) + 360) % 360
}

function frame(o: Opening) {
  const bottom = o.type === 'door' ? 0 : o.frame
  const w = o.w - 2 * o.frame,
    h = o.h - o.frame - bottom
  return { w, h, bottom, area: w * h, sx: cols / w, sy: rows / h }
}

// Clip each opaque surface to the incident side of the aperture. The third
// coordinate is signed depth along the chosen normal, measured in metres.
function front(ring: V[]) {
  const points: V[] = []
  const near = 1e-5
  ring.forEach((a, j) => {
    const b = ring[(j + 1) % ring.length]
    if (a[2] > near) points.push(a)
    if (a[2] > near !== b[2] > near) {
      const k = (near - a[2]) / (b[2] - a[2])
      points.push([a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1]), near])
    }
  })
  return points
}
function siteFaces(p: Project, i: number): Face[] {
  const z = elevation(p, i)
  const mask = terrain(p)
  const patches = p.site.spots?.length
    ? terrainPatches(p, mask)
    : mask.map((poly) => ({ poly, at: (pt: P) => baseGrade(p.site, pt) }))
  return patches.map(({ poly, at }) => poly.map((r) => r.map((v): V => [...v, at(v) - z])))
}
function scene(p: Project, i: number, w: Wall, o: Opening, reverse: boolean) {
  const center = lerp(w.a, w.b, o.u),
    u = unit(sub(w.b, w.a)),
    n = normal(w, reverse)
  const { sx, sy, bottom } = frame(o)
  const faces: Face[] = []
  const world = [...obstructions(p, p.levels[i], o.id), ...siteFaces(p, i)]
  for (const face of world) {
    const rings = face.map((r) =>
      front(
        r.map(([x, y, z]): V => {
          const v = sub([x, y], center)
          return [cols / 2 + dot(v, u) * sx, (z - o.z - bottom) * sy, dot(v, n)]
        }),
      ),
    )
    if (rings[0].length >= 3 && rings[0].some((a) => a[1] > 0))
      faces.push(rings.filter((r) => r.length >= 3))
  }
  return faces
}
function proposed(o: Opening, t: number, shade: Shade) {
  const faces: Face[] = []
  const { sx, sy, bottom } = frame(o)
  for (const panel of sunshade({ ...o, shade }, t)) {
    const outline = partRing(panel)
    const ring = (h: number) =>
      outline.map(([x, y]): V => [cols / 2 + x * sx, (h - bottom) * sy, Math.abs(y)])
    const a = ring(panel.base),
      b = ring(panel.base + panel.h)
    faces.push([a], [b])
    a.forEach((p, j) => {
      const k = (j + 1) % a.length
      faces.push([[p, a[k], b[k], b[j]]])
    })
  }
  return faces
}
export type Sample = { vector: V; blocked: Uint8Array; time: number }
export type Season = { day: number; samples: Sample[] }
export function baseline(p: Project, i: number, id: string, reverse: boolean): Season[] {
  const l = p.levels[i],
    o = openings(l).find((q) => q.id === id)!,
    w = walls(l).find((v) => v.id === o.host)!
  const u = unit(sub(w.b, w.a)),
    n = normal(w, reverse)
  const { sx, sy } = frame(o)
  const faces = scene(p, i, w, o, reverse)
  return Array.from(new Set([p.sun.day, 81, 172, 264, 355]), (day) => ({
    day,
    samples: Array.from({ length: 48 }, (_, j) => {
      const time = (j + 0.5) * 0.5
      const [dx, up, dy] = solar(p, time, day).vector
      const cos = dot(n, [dx, dy])
      const vector: V = [dot(u, [dx, dy]) * sx, up > 0 && cos > 1e-5 ? cos : 0, up * sy]
      const blocked = vector[1] > 0 ? shadows(faces, vector, [0, 0], 1, cols, rows) : new Uint8Array(0)
      return { time, vector, blocked }
    }),
  }))
}

// One grid represents the projected clear rectangle between jambs. The
// baseline is cached while the designer adjusts the candidate canopy.
export function evaluateShade(
  data: Season[],
  o: Opening,
  t: number,
  shade: Shade,
  beam: number,
  coefficient: number,
) {
  const candidate = proposed(o, t, shade)
  const factor = (frame(o).area * beam * coefficient) / (cols * rows * 1000)
  return data.map(({ day, samples }) => {
    let before = 0,
      after = 0
    const times = samples.map(({ time, vector, blocked }) => {
      const hit = vector[1] > 0 ? shadows(candidate, vector, [0, 0], 1, cols, rows) : new Uint8Array(0)
      const grid = new Uint8Array(cols * rows)
      let available = 0,
        lit = 0
      for (let k = 0; k < blocked.length; k++)
        if (!blocked[k]) {
          available++
          if (!hit[k]) lit++
          grid[k] = hit[k] ? 1 : 2
        }
      const unshaded = available * factor * vector[1],
        shaded = lit * factor * vector[1]
      before += unshaded * 0.5
      after += shaded * 0.5
      return {
        time,
        grid,
        unshaded,
        shaded,
        lit: lit / (cols * rows),
        available: available / (cols * rows),
      }
    })
    return { day, before, after, times }
  })
}
export function sunTable(result: ReturnType<typeof evaluateShade>, beam: number, coefficient: number) {
  const lines = [
    'day,solar_hour,beam_W_m2,gain_factor,base_lit_fraction,shaded_lit_fraction,base_kW,shaded_kW',
  ]
  for (const { day, times } of result)
    for (const r of times)
      lines.push(
        [day, r.time, beam, coefficient, r.available, r.lit, r.unshaded, r.shaded]
          .map((n) => Number(n.toFixed(6)))
          .join(','),
      )
  return lines.join('\r\n') + '\r\n'
}
