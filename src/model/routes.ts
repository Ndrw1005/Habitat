import { type Project, type P, elevation } from './schema'
import { clearanceField, floorMap, type ClearanceField } from './circulation'
import { type StairConnection, type RouteOptions, stairConnection, walkDistance } from './stairRoutes'
import { type Walker } from './walk'
import { interior } from './analysis'
import { bounds, contains, dist } from './geometry'

export type Stop = { i: number; p: P }
type Portal = { to: number; link: StairConnection; descending: boolean }
type Leg = { nodes: Walker[]; distance: number; width: number; stair?: string }

class Frontier {
  private ids: number[] = []
  private values: number[] = []
  push(id: number, cost: number) {
    let k = this.ids.length
    while (k) {
      const up = (k - 1) >> 1
      if (this.values[up] <= cost) break
      this.ids[k] = this.ids[up]
      this.values[k] = this.values[up]
      k = up
    }
    this.ids[k] = id
    this.values[k] = cost
  }
  pop() {
    if (!this.ids.length) return
    const result = { id: this.ids[0], cost: this.values[0] }
    const value = this.values.pop()!,
      id = this.ids.pop()!
    if (!this.ids.length) return result
    let k = 0
    while (true) {
      let child = 2 * k + 1
      if (child >= this.ids.length) break
      if (child + 1 < this.ids.length && this.values[child + 1] < this.values[child]) child++
      if (this.values[child] >= value) break
      this.ids[k] = this.ids[child]
      this.values[k] = this.values[child]
      k = child
    }
    this.ids[k] = id
    this.values[k] = value
    return result
  }
}
function roomStops(p: Project, i: number, floor: ClearanceField) {
  const { step, nx, ny, x, y, pos, enough } = floor
  return interior(p.levels[i]).map((room) => {
    const b = bounds(room.poly[0])
    let score = Infinity,
      point: P | undefined
    for (let r = Math.max(0, Math.floor((b.y - y) / step)); r < ny && y + r * step <= b.y + b.d; r++)
      for (
        let col = Math.max(0, Math.floor((b.x - x) / step));
        col < nx && x + col * step <= b.x + b.w;
        col++
      ) {
        const k = r * nx + col
        if (!enough(k)) continue
        const q = pos(k),
          d = dist(q, room.p)
        if (d < score && contains(q, room.poly)) {
          point = q
          score = d
        }
      }
    return point
  })
}

export function prepareRoutes(p: Project, opts: RouteOptions) {
  const offsets: number[] = []
  let count = 0
  const floors = p.levels.map((l) => {
    const grid = clearanceField(l, opts.width, opts.furniture, opts.doors)
    offsets.push(count)
    count += grid.size
    if (count > 3500000) throw Error('Route study is too large')
    return grid
  })
  const links: StairConnection[] = []
  const portals = new Map<number, Portal[]>()
  p.levels.slice(0, -1).forEach((l, i) => {
    for (const e of l.entities)
      if (e.type === 'item' && e.kind === 'stair') {
        const link = stairConnection(p, i, e, floors, opts)
        links.push(link)
        if (link.issue) continue
        const a = offsets[i] + link.bottom.cell,
          b = offsets[i + 1] + link.top.cell
        const connect = (from: number, to: number, descending: boolean) => {
          const list = portals.get(from) ?? []
          list.push({ to, link, descending })
          portals.set(from, list)
        }
        connect(a, b, false)
        connect(b, a, true)
      }
  })
  const levels = new Uint8Array(count)
  offsets.forEach((from, i) => levels.fill(i, from, from + floors[i].size))
  const rooms = floors.map((f, i) => roomStops(p, i, f))
  const z = floors.map((_, i) => elevation(p, i))
  const cell = (stop?: Stop) => {
    if (!stop || !floors[stop.i]) return -1
    const floor = floors[stop.i],
      idx = floor.index(stop.p)
    return idx < 0 || !floor.enough(idx) ? -1 : offsets[stop.i] + idx
  }
  const costs = new Float64Array(count).fill(Infinity)
  const prior = new Int32Array(count)
  const transitions = new Map<number, Portal>()
  let origin = -1
  // Dijkstra on an implicit eight-neighbour raster. Each stair adds one
  // bidirectional edge weighted by its measured 3D centerline distance.
  function flood(start: number) {
    origin = start
    costs.fill(Infinity)
    transitions.clear()
    if (start < 0) return
    const queue = new Frontier()
    costs[start] = 0
    queue.push(start, 0)
    while (true) {
      const current = queue.pop()
      if (!current) break
      const { cost, id } = current
      if (cost > costs[id]) continue
      const level = levels[id],
        floor = floors[level],
        local = id - offsets[level]
      for (const d of floor.offsets) {
        const next = id + d
        const candidate =
          cost + (Math.abs(d) === 1 || Math.abs(d) === floor.nx ? 1 : Math.SQRT2) * floor.step
        if (candidate >= costs[next] || !floor.canMove(local, d)) continue
        costs[next] = candidate
        prior[next] = id
        if (transitions.has(next)) transitions.delete(next)
        queue.push(next, candidate)
      }
      const edges = portals.get(id)
      if (edges)
        for (const edge of edges) {
          const { to, link } = edge,
            candidate = cost + link.distance
          if (candidate >= costs[to]) continue
          prior[to] = id
          costs[to] = candidate
          transitions.set(to, edge)
          queue.push(to, candidate)
        }
    }
  }
  function trace(end: number) {
    const legs: Leg[] = []
    if (end < 0 || !Number.isFinite(costs[end])) return legs
    let route: Walker[] = [],
      width = Infinity
    function save() {
      if (route.length > 1) legs.push({ nodes: route.reverse(), distance: walkDistance(route), width })
      route = []
      width = Infinity
    }
    for (let k = end; ; k = prior[k]) {
      const i = levels[k],
        f = floors[i],
        local = k - offsets[i]
      route.push({ i, z: z[i], p: f.pos(local) })
      width = Math.min(width, f.clearance(local))
      if (k === origin) break
      const edge = transitions.get(k)
      if (edge) {
        save()
        const { link, descending } = edge
        legs.push({
          stair: link.id,
          width: link.width,
          nodes: descending ? [...link.nodes].reverse() : link.nodes,
          distance: link.distance,
        })
      }
    }
    save()
    return legs.reverse()
  }
  return (from?: Stop, to?: Stop) => {
    const start = cell(from),
      end = cell(to)
    if (origin !== start) flood(start)
    const maps = floors.map((f, i) =>
      floorMap(f, (k) => !from || Number.isFinite(costs[offsets[i] + k])),
    )
    const legs = trace(end)
    return {
      links,
      rooms,
      maps,
      legs,
      validStart: start >= 0,
      validEnd: end >= 0,
      connected: end >= 0 && Number.isFinite(costs[end]),
      distance: legs.reduce((d, v) => d + v.distance, 0),
      minimum: legs.length ? Math.min(...legs.map((v) => v.width)) : 0,
    }
  }
}
export type BuildingRoute = ReturnType<ReturnType<typeof prepareRoutes>>
export function itinerary(legs: Leg[]) {
  return legs.flatMap((leg, k) => (k ? leg.nodes.slice(1) : leg.nodes))
}
export function routeCSV(result: BuildingRoute, options: RouteOptions) {
  const rows = [
    'segment,type,level,x_m,y_m,elevation_m,distance_m,clear_width_m,target_width_m,stair_headroom_m,furniture,doors',
  ]
  let d = 0
  result.legs.forEach((leg, j) => {
    leg.nodes.forEach(({ p, i, z }, k) => {
      if (k) d += walkDistance([leg.nodes[k - 1], leg.nodes[k]])
      rows.push(
        [
          j + 1,
          leg.stair ? 'stair' : 'floor',
          i + 1,
          ...p,
          z,
          d,
          leg.width,
          options.width,
          options.headroom,
          Number(options.furniture),
          options.doors,
        ]
          .map((n) => (typeof n === 'number' ? Number(n.toFixed(5)) : n))
          .join(','),
      )
    })
  })
  return rows.join('\r\n') + '\r\n'
}
