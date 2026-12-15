import { solar, interior } from './analysis'
import { type Project, type Level } from './schema'
import { bounds, contains } from './geometry'
import { obstructions, shadows } from './shadows'
export function solarPath(p: Project, day = p.sun.day) {
  return Array.from({ length: 97 }, (_, i) => {
    const t = i / 4,
      { vector, altitude } = solar(p, t, day)
    return { t, altitude, x: vector[0], y: vector[2] }
  }).filter((q) => q.altitude >= 0)
}
export function exposureStudy(p: Project, l: Level) {
  const rooms = interior(l),
    b = bounds(rooms.flatMap((r) => r.poly[0]))
  const step = Math.max(0.2, Math.max(b.w, b.d) / 108, Math.sqrt((b.d * b.w) / 5000))
  const nx = Math.ceil(b.w / step),
    ny = Math.ceil(b.d / step)
  const positions: { x: number; y: number; index: number; room: number }[] = []
  for (let r = 0; r < ny; r++)
    for (let c = 0; c < nx; c++) {
      const x = b.x + (c + 0.5) * step,
        y = b.y + (r + 0.5) * step
      const room = rooms.findIndex((a) => contains([x, y], a.poly))
      if (room >= 0) positions.push({ x, y, index: r * nx + c, room })
    }
  const faces = obstructions(p, l)
  return (day: number, north = p.site.north) => {
    const oriented = { ...p, site: { ...p.site, north } }
    const samples = Array.from({ length: 24 }, (_, t) => solar(oriented, t + 0.5, day).vector).filter(
      (v) => v[1] > 0,
    )
    const shade = samples.map((v) => shadows(faces, v, [b.x, b.y], step, nx, ny))
    const totals = rooms.map((r) => ({ name: r.name, count: 0, lit: 0, sum: 0 }))
    const cells = positions.map(({ x, y, index, room }) => {
      const hours = shade.reduce((a, m) => a + 1 - m[index], 0)
      const zone = totals[room]
      zone.count++
      zone.sum += hours
      if (hours > 0) zone.lit++
      return { x, y, hours }
    })
    const count = cells.length || 1
    return {
      cells,
      step,
      lit: totals.reduce((n, z) => n + z.lit, 0) / count,
      mean: totals.reduce((n, z) => n + z.sum, 0) / count,
      daylight: samples.length,
      totals,
    }
  }
}
export function floorExposure(p: Project, l: Level, day = p.sun.day) {
  return exposureStudy(p, l)(day)
}
