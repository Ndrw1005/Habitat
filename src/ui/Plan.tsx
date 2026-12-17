import { nearWalls } from '../model/spatial'
import { tr, isComposing, language } from '../locale'
import { gridLines, onGrid } from '../model/guides'
import { ReferenceAxes } from './ReferenceAxes'
import { enteredPoint } from '../model/entry'
import { followRoofs } from '../model/roofLinks'
import { followRooms } from '../model/roomLinks'
import { roomName } from '../locale/names'
import { HeadroomOverlay } from './StairStudy'
import { TravelOverlay } from './TravelStudy'
import { PathMap, RouteInfo, useRoute } from './Circulation'
import { dock } from '../model/layout'
import { split } from '../model/operations'
import { rotate, erase, duplicate, copy, paste, startWalk } from '../store'
import { type Item } from '../model/schema'
import { boundary } from '../model/site'
import { DaylightMap, useExposure } from './SunPath'
import { memo, type ComponentProps, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Minus, Plus, Scan, Magnet, Grid2x2 } from 'lucide-react'
import { get, set, useStore, select, choose, addEntities, layer, notify, update } from '../store'
import { type P, type Level, uid, fmt, walls, round, type Kind } from '../model/schema'
import {
  arcPoints,
  add,
  sub,
  dist,
  box,
  angle,
  bounds,
  footprint,
  geometry,
  intersect,
  mul,
  precise,
  lerp,
  nearest,
  clamp,
  rot,
  rad,
} from '../model/geometry'
import { applyType, typeIn } from '../model/openingTypes'
import { catalog, makeItem, makeWall, makeOpening, makeRoof } from '../model/catalog'
import { shift, changed, outlineProperties, newSpans } from '../model/operations'
import { Drawing, Dim, Symbol2D, accent, pointstr } from './Drawing'

interface Drag {
  p: P
  initial: P
  kind: 'pan' | 'move' | 'marquee'
  ids: string[]
  handle?: 'a' | 'b'
  vertex?: number
}
const PlanDrawing = memo(function PlanDrawing({
  locale: _,
  ...props
}: ComponentProps<typeof Drawing> & { locale: string }) {
  return <Drawing {...props} />
})
const draw = ['wall', 'room', 'dimension', 'roof', 'mass', 'arc']
export function Plan({
  onPreview,
  section,
}: {
  onPreview?: (l: Level | undefined) => void
  section?: { cut: number; dir: number; move: (z: number) => void }
} = {}) {
  const s = useStore(),
    { p, i, sel, tool, grid, snap } = s,
    l = p.levels[i],
    guides = s.showGuides ? p.guides : undefined
  const exposure = useExposure()
  const route = useRoute()
  const svg = useRef<SVGSVGElement>(null)
  const [[width, height], resize] = useState<P>([800, 600])
  const [center, look] = useState<P>([0, 0]),
    [scale, zoom] = useState(40)
  const [anchor, begin] = useState<P>(),
    [cursor, point] = useState<P>([0, 0]),
    [hint, indicate] = useState('')
  const [drag, hold] = useState<Drag>(),
    [preview, show] = useState<Level>(),
    [typed, type] = useState('')
  useLayoutEffect(() => {
    onPreview?.(preview)
  }, [preview, onPreview])
  const [vertices, plot] = useState<P[]>([])
  const [menu, context] = useState<{ x: number; y: number; p: P }>()
  const [placed, ghost] = useState<Item>()
  const popup = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menu) return
    const dismiss = (e: Event) => {
      if (!popup.current?.contains(e.target as Node)) context(undefined)
    }
    const exit = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      if (e.key === 'Escape') {
        context(undefined)
        e.stopImmediatePropagation()
      }
    }
    window.addEventListener('pointerdown', dismiss, true)
    window.addEventListener('wheel', dismiss, true)
    window.addEventListener('keydown', exit, true)
    popup.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    return () => {
      window.removeEventListener('pointerdown', dismiss, true)
      window.removeEventListener('wheel', dismiss, true)
      window.removeEventListener('keydown', exit, true)
    }
  }, [menu])
  const [space, grab] = useState(false)
  const origin = sub(center, [width / scale / 2, height / scale / 2]),
    ws = walls(l)
  // A resize should refit the last requested extent, never jump to a new selection.
  const fitted = useRef<P[] | undefined>(undefined)
  const view = (ps: P[]) => {
    const b = bounds(ps)
    look(b.c)
    zoom(clamp(Math.min(width / (b.w + 3), height / (b.d + 3)), 4, 250))
  }
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => resize([e.contentRect.width, e.contentRect.height]))
    observer.observe(svg.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const es = l.entities.filter((e) => !sel.length || sel.includes(e.id))
    const pts = es.length ? es.flatMap((e) => footprint(e, l)) : boundary(p.site)
    if (guides && !sel.length) pts.push(...gridLines(guides).lines.flatMap((g) => [g.a, g.b]))
    fitted.current = pts
  }, [s.fit, i, p.id])
  useEffect(() => {
    if (fitted.current && width && height) view(fitted.current)
  }, [s.fit, i, p.id, width, height])
  useEffect(() => {
    begin(undefined)
    type('')
    show(undefined)
    hold(undefined)
    plot([])
    context(undefined)
    ghost(undefined)
  }, [tool, i, p.id, s.rotate])
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const q = local(e),
        k = clamp(scale * Math.exp(-e.deltaY * 0.0018), 3, 650)
      fitted.current = undefined
      look(add(center, mul(sub(q, center), 1 - scale / k)))
      zoom(k)
    }
    const el = svg.current!
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })
  function local(e: { clientX: number; clientY: number }): P {
    const b = svg.current!.getBoundingClientRect()
    return add(origin, [(e.clientX - b.left) / scale, (e.clientY - b.top) / scale])
  }
  function snapTo(q: P, constrain = false, off = false, skip: string[] = []): P {
    const gridPoint = q.map((v) => round(Math.round(v / grid) * grid)) as P
    let r = snap && !off ? gridPoint : q,
      label = ''
    if (anchor && constrain) {
      const a = (Math.round(angle(anchor, q) / (Math.PI / 4)) * Math.PI) / 4
      r = precise(add(anchor, rot([dist(anchor, r), 0], a)))
      label = '45°'
    } else if (snap && !off) {
      const all = nearWalls(l, q, 10 / scale)
        .filter((w) => !skip.includes(w.id))
        .concat(s.underlay && i ? nearWalls(p.levels[i - 1], q, 10 / scale) : [])
      let best = 10 / scale
      const check = (v: P, name: string) => {
        if (dist(q, v) < best) {
          best = dist(q, v)
          r = v
          label = name
        }
      }
      for (const [i, w] of all.entries()) {
        check(w.a, 'End')
        check(w.b, 'End')
        check(lerp(w.a, w.b), 'Midpoint')
        if (tool === 'wall' || tool === 'dimension') {
          for (let j = 0; j < i; j++) {
            const hit = intersect(w.a, w.b, all[j].a, all[j].b)
            if (hit) check(hit, 'Intersection')
          }
          if (anchor) {
            const foot = nearest(anchor, [w])
            if (foot) check(foot.p, 'Perpendicular')
          }
        }
      }
      const guide = guides && onGrid(guides, q, 9 / scale)
      if (guide?.kind === 'Grid intersection') check(guide.p, guide.kind)
      const n = nearest(q, all)
      if (!label && n && n.d < 8 / scale) {
        r = nearest(gridPoint, [n.w])!.p
        label = 'Wall'
      }
      if (guide && !label) {
        r = guide.p
        label = guide.kind
      }
      if (anchor && !label) {
        if (Math.abs(q[0] - anchor[0]) < 6 / scale) r[0] = anchor[0]
        if (Math.abs(q[1] - anchor[1]) < 6 / scale) r[1] = anchor[1]
      }
    }
    indicate(label)
    return precise(r)
  }
  function polygon(pts: P[]) {
    try {
      if (addEntities([makeItem('mass', [0, 0], outlineProperties(pts))])) {
        plot([])
        set({ tool: 'select' })
      }
    } catch (e) {
      notify(e)
    }
  }
  const coordinates = useRef<HTMLInputElement>(null)
  const previous = vertices.at(-1) ?? anchor
  const target = typed ? enteredPoint(typed, p.units, previous, cursor, guides) : undefined
  function submitPoint() {
    if (typed && !target) {
      notify('Enter a valid point or visible grid intersection.')
      coordinates.current?.select()
      return
    }
    coordinates.current?.blur()
    type('')
    if (target) finish(target, true)
    else begin(undefined)
  }
  function finish(q: P, exact = false) {
    if (tool === 'arc') {
      if (vertices.length < 2) {
        plot([...vertices, q])
        return
      }
      const pts = arcPoints(vertices[0], vertices[1], q)
      if (!pts.length || pts.some((pt, j) => j > 0 && dist(pts[j - 1], pt) < 0.05)) {
        notify('Choose three distinct points on a wider arc.')
        plot([])
        return
      }
      if (addEntities(pts.slice(1).map((v, j) => makeWall(pts[j], v)))) {
        plot([])
        set({ tool: 'select' })
      }
      return
    }
    if (tool === 'mass') {
      if (vertices.length > 2 && dist(q, vertices[0]) < (exact ? 0.000001 : 10 / scale)) {
        polygon(vertices)
        return
      }
      if (!vertices.length || dist(q, vertices.at(-1)!) > 0.025) plot([...vertices, q])
      return
    }

    if (!anchor) {
      begin(q)
      return
    }
    if (dist(anchor, q) < 0.05) return
    const b = bounds([anchor, q])
    if (tool === 'room' || tool === 'roof') {
      if (Math.min(b.w, b.d) < 0.3) {
        notify('Pick two opposite corners.')
        return
      }
      const ps = box(b.c, b.w, b.d)
      const es =
        tool === 'room'
          ? ps.flatMap((a, j) => newSpans(makeWall(a, ps[(j + 1) % 4]), ws))
          : [makeRoof(b.c, b.w, b.d)]
      if (!es.length) notify('These walls already exist.')
      else if (addEntities(es)) set({ tool: 'select' })
    } else if (tool === 'wall') {
      const segments = newSpans(makeWall(anchor, q), ws)
      if (!segments.length) {
        notify('Wall already exists')
        return
      }
      if (addEntities(segments)) {
        begin(q)
        type('')
        return
      }
    } else
      addEntities([{ id: uid(), type: 'dimension', a: anchor, b: q, mat: 'ink', name: tr('Dimension') }])
    begin(undefined)
    type('')
  }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isComposing(e)) return
      if (
        s.dialog ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      if (tool === 'mass' && vertices.length && ['Enter', 'Backspace', 'Delete'].includes(e.key)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.key === 'Enter') polygon(vertices)
        else plot(vertices.slice(0, -1))
        return
      }
      if (e.key === 'Escape') {
        plot([])
        begin(undefined)
        type('')
        hold(undefined)
        show(undefined)
      }
      if (e.code === 'Space') {
        e.preventDefault()
        grab(true)
      }
      if (!draw.includes(tool) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Enter' && (anchor || typed)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        submitPoint()
      } else if (['=', '@'].includes(e.key) || (previous && /^[0-9.,+(-]$/.test(e.key))) {
        e.stopImmediatePropagation()
        e.preventDefault()
        type(e.key)
        coordinates.current?.focus({ preventScroll: true })
      } else if (anchor && e.key === 'Backspace') {
        e.stopImmediatePropagation()
        e.preventDefault()
        type('')
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') grab(false)
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up)
    }
  })
  function placement(raw: P, q: P, off: boolean) {
    const item = makeItem(tool as Kind, q, { r: s.rotate })
    if (tool === 'stair') {
      item.h = l.height
      item.matchLevel = true
    }
    const aligned = snap && !off && dock({ ...item, p: raw }, ws, Math.min(0.24, 10 / scale))
    if (aligned) indicate('Wall face')
    return aligned || item
  }
  function pointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.button === 2) {
      if (tool !== 'select') {
        choose('select')
        return
      }
      const id = (e.target as Element).closest('[data-id]')?.getAttribute('data-id')
      if (!id || !sel.includes(id)) select(id ? [id] : [])
      context({
        x: Math.min(window.innerWidth - 202, e.clientX),
        y: Math.max(6, Math.min(window.innerHeight - 312, e.clientY)),
        p: local(e),
      })
      return
    }
    const raw = local(e),
      q = snapTo(raw, e.shiftKey, e.altKey),
      target = e.target as Element
    svg.current!.setPointerCapture(e.pointerId)
    const drag = (kind: Drag['kind'], ids: string[] = [], handle?: Drag['handle']) =>
      hold({ p: raw, initial: [e.clientX, e.clientY], kind, ids, handle })
    if (space || tool === 'pan' || e.button === 1) {
      drag('pan')
      return
    }
    if (tool === 'route') {
      set({ waypoints: s.waypoints.length === 1 && route?.reachable ? [s.waypoints[0], raw] : [raw] })
      return
    }
    if (draw.includes(tool)) {
      type('')
      finish(q)
      return
    }
    if (tool === 'door' || tool === 'window') {
      const near = nearest(raw, ws)
      if (!near || near.d > Math.max(0.38, 14 / scale)) return notify('Click directly on a wall.')
      const o = makeOpening(near.w.id, near.u, tool)
      const t = typeIn(p, s.placingType)
      if (s.placingType && !t) return notify('Invalid opening type.')
      if (addEntities([t ? applyType(o, t) : o]) && !e.shiftKey)
        set({ tool: 'select', placingType: undefined })
      return
    }
    if (tool === 'note') {
      if (addEntities([{ type: 'note', a: q, b: q, mat: 'ink', name: tr('Note'), id: uid() }]))
        set({ tool: 'select' })
      return
    }
    if (tool in catalog) {
      const item = placement(raw, q, e.altKey)
      if (addEntities([item]) && !e.shiftKey) set({ tool: 'select' })
      return
    }
    const id = target.closest('[data-id]')?.getAttribute('data-id'),
      room = target.closest('[data-room]')?.getAttribute('data-room')
    if (room != null) {
      if (s.locked.includes('Rooms')) return
      const r = geometry(l).rooms[Number(room)]
      if (r.tag) select([r.tag.id])
      else
        addEntities([
          { id: uid(), name: roomName(r), p: r.p, mat: r.mat, type: 'room', usage: 'Interior' },
        ])
      return
    }
    if (id) {
      if (target.hasAttribute('data-vertex')) {
        hold({
          kind: 'move',
          ids: [id],
          p: raw,
          initial: [e.clientX, e.clientY],
          vertex: Number(target.getAttribute('data-vertex')),
        })
        return
      }
      const ids = e.shiftKey
        ? sel.includes(id)
          ? sel.filter((x) => x !== id)
          : [...sel, id]
        : sel.includes(id)
          ? sel
          : [id]
      select(ids)
      if (get().sel.includes(id))
        drag('move', get().sel, target.getAttribute('data-handle') as Drag['handle'])
      return
    }
    if (!e.shiftKey) select([])
    drag('marquee', e.shiftKey ? sel : [])
  }
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const raw = local(e)
    if (drag?.kind === 'pan') {
      fitted.current = undefined
      look(add(center, sub(drag.p, raw)))
      return
    }
    const q = snapTo(raw, e.shiftKey, e.altKey, drag?.ids)
    point(q)
    if (tool in catalog && tool !== 'mass') ghost(placement(raw, q, e.altKey))
    if (drag?.kind === 'move' && dist(raw, drag.p) * scale > 2) {
      if (drag.vertex !== undefined) {
        const obj = l.entities.find((e) => e.id === drag.ids[0])
        if (obj?.type === 'item') {
          const pts = footprint(obj, l)
          pts[drag.vertex] = q
          try {
            const v = outlineProperties(pts.map((pt) => rot(sub(pt, obj.p), -obj.r * rad)))
            show(changed(l, [{ ...obj, ...v, p: add(obj.p, rot(v.p, obj.r * rad)) }]))
          } catch {
            show(undefined)
          }
        }
        return
      }
      let delta = sub(raw, drag.p)
      const wall = ws.find((w) => w.id === drag.ids[0])
      if (drag.handle && wall) delta = sub(q, wall[drag.handle])
      else if (snap && !e.altKey) delta = delta.map((n) => round(Math.round(n / grid) * grid)) as P
      const single = drag.ids.length === 1 && l.entities.find((e) => e.id === drag.ids[0])
      const aligned =
        snap &&
        !e.altKey &&
        single &&
        single.type === 'item' &&
        dock({ ...single, p: add(single.p, sub(raw, drag.p)) }, ws, Math.min(0.2, 8 / scale))
      if (aligned) indicate('Wall face')
      const next = aligned ? changed(l, [aligned]) : shift(l, drag.ids, delta, drag.handle)
      try {
        const draft = followRoofs(l, followRooms(l, next))
        geometry(draft)
        show(draft)
      } catch {
        show(undefined)
      }
    }
  }
  function up() {
    if (preview && drag?.kind === 'move') update(preview)
    if (drag?.kind === 'marquee' && dist(drag.p, cursor) * scale > 4) {
      const b = bounds([drag.p, cursor])
      select([
        ...drag.ids,
        ...l.entities
          .filter(
            (e) =>
              !s.hidden.includes(layer(e)) &&
              footprint(e, l).every(
                ([x, y]) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.d,
              ),
          )
          .map((e) => e.id),
      ])
    }
    show(undefined)
    hold(undefined)
  }
  const current = preview || l,
    selected = current.entities.find((e) => sel.length === 1 && e.id === sel[0])
  const factor = scale * grid < 9 ? Math.ceil(9 / (scale * grid)) : 1,
    spacing = grid * factor
  const endpoint = target ?? cursor
  const marque = drag?.kind === 'marquee' ? drag.p : anchor,
    rect = marque && bounds([marque, endpoint])
  const scaleBar = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((n) => n * scale >= 50) || 50
  return (
    <div className="plan">
      <svg
        ref={svg}
        data-testid="plan"
        width="100%"
        height="100%"
        viewBox={`${origin.join(' ')} ${width / scale} ${height / scale}`}
        style={{
          cursor: space || tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair',
        }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={pointerDown}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          hold(undefined)
          show(undefined)
        }}
      >
        <defs>
          <pattern id="grid" patternUnits="userSpaceOnUse" width={spacing} height={spacing}>
            <circle cx={spacing / 2} cy={spacing / 2} r={0.84 / scale} fill="#a6aaa5" opacity=".67" />
          </pattern>
        </defs>
        <rect
          x={origin[0]}
          y={origin[1]}
          width={width / scale + spacing}
          height={height / scale + spacing}
          fill="url(#grid)"
          transform={`translate(${-spacing / 2} ${-spacing / 2})`}
        />
        {s.underlay && i > 0 && (
          <g opacity=".23" pointerEvents="none">
            <PlanDrawing locale={language()} p={p} l={p.levels[i - 1]} labels={false} />
          </g>
        )}
        <PlanDrawing
          locale={language()}
          p={p}
          l={current}
          sel={sel}
          hidden={s.hidden}
          labels={s.labels}
          site
          size={clamp(12 / scale, 0.135, 0.38)}
        />
        {guides && <ReferenceAxes grid={guides} scale={scale} />}
        {s.inspectHeadroom && selected?.type === 'item' && selected.kind === 'stair' && (
          <HeadroomOverlay p={p} i={i} e={selected} />
        )}
        {s.inspectTravel && selected && 'host' in selected && <TravelOverlay l={current} o={selected} />}
        {route && <PathMap r={route} points={s.waypoints} scale={scale} />}
        {s.exposureMap && <DaylightMap data={exposure} />}
        {selected?.type === 'wall' && (
          <>
            <Dim
              a={selected.a}
              b={selected.b}
              offset={-0.4}
              size={13 / scale}
              text={fmt(dist(selected.a, selected.b), p.units)}
              color={accent}
            />
            {(['a', 'b'] as const).map((k) => (
              <circle
                key={k}
                data-id={selected.id}
                data-handle={k}
                cx={selected[k][0]}
                cy={selected[k][1]}
                r={6 / scale}
                fill="#fff"
                stroke={accent}
                strokeWidth={2 / scale}
                cursor="move"
              />
            ))}
          </>
        )}
        {selected?.type === 'item' &&
          selected.kind === 'mass' &&
          footprint(selected, current).map(([x, y], j) => (
            <circle
              key={j}
              cx={x}
              cy={y}
              r={5 / scale}
              data-id={selected.id}
              data-vertex={j}
              stroke={accent}
              strokeWidth={1.8 / scale}
              cursor="move"
              fill="white"
            />
          ))}
        <g pointerEvents="none">
          {!!vertices.length && (
            <>
              <polyline
                points={pointstr(
                  tool === 'arc' && vertices.length === 2
                    ? arcPoints(vertices[0], vertices[1], endpoint)
                    : [...vertices, endpoint],
                )}
                stroke={accent}
                strokeWidth={tool === 'arc' ? 0.19 : 2 / scale}
                fill={tool === 'arc' ? 'none' : accent}
                fillOpacity=".15"
              />
              {vertices.map(([x, y], j) => (
                <circle key={j} cx={x} cy={y} r={(j ? 3 : 6) / scale} fill={accent} />
              ))}
            </>
          )}
          {tool in catalog && tool !== 'mass' && (
            <g opacity=".65">
              <Symbol2D e={placed || makeItem(tool as Kind, cursor, { r: s.rotate })} color="#f09462" />
            </g>
          )}
          {rect && (tool === 'room' || tool === 'roof' || drag?.kind === 'marquee') && (
            <rect
              x={rect.x}
              y={rect.y}
              width={rect.w}
              height={rect.d}
              fill={accent}
              fillOpacity=".12"
              stroke={accent}
              strokeWidth={1.6 / scale}
            />
          )}
          {anchor &&
            rect &&
            (tool === 'room' || tool === 'roof' ? (
              <>
                <Dim
                  a={[rect.x, rect.y]}
                  b={[rect.x + rect.w, rect.y]}
                  text={fmt(rect.w, p.units)}
                  size={13 / scale}
                  color={accent}
                />
                <Dim
                  a={[rect.x, rect.y]}
                  b={[rect.x, rect.y + rect.d]}
                  text={fmt(rect.d, p.units)}
                  color={accent}
                  size={13 / scale}
                />
              </>
            ) : (
              <>
                <line
                  x1={anchor[0]}
                  y1={anchor[1]}
                  x2={endpoint[0]}
                  y2={endpoint[1]}
                  stroke={accent}
                  strokeWidth={tool === 'wall' ? 0.2 : 2 / scale}
                />
                <Dim
                  a={anchor}
                  b={endpoint}
                  offset={-0.35}
                  text={fmt(dist(anchor, endpoint), p.units)}
                  color={accent}
                  size={13 / scale}
                />
              </>
            ))}
          {section && (
            <g transform={'rotate(' + section.dir * 90 + ')'} data-testid="section-line">
              <line
                x1={-25000}
                x2={25000}
                y1={section.cut}
                y2={section.cut}
                stroke="#325fba"
                strokeWidth={1.5 / scale}
                strokeDasharray={9 / scale + ' ' + 4 / scale}
                pointerEvents="none"
              />
              {tool === 'select' && (
                <line
                  x1={-25000}
                  x2={25000}
                  y1={section.cut}
                  y2={section.cut}
                  stroke="transparent"
                  pointerEvents="stroke"
                  strokeWidth={10 / scale}
                  style={{ cursor: section.dir % 2 ? 'ew-resize' : 'ns-resize' }}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    e.currentTarget.setPointerCapture(e.pointerId)
                  }}
                  onPointerUp={(e) => e.stopPropagation()}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                    e.stopPropagation()
                    section.move(round(rot(local(e), (-section.dir * Math.PI) / 2)[1], 2))
                  }}
                />
              )}
            </g>
          )}
          {target && (
            <circle
              data-testid="point-preview"
              cx={target[0]}
              cy={target[1]}
              r={5 / scale}
              fill={accent}
              stroke="white"
              strokeWidth={1.5 / scale}
            />
          )}
          {!typed &&
            (tool !== 'select' || drag?.handle || (drag?.kind === 'move' && hint === 'Wall face')) &&
            hint && (
              <g transform={`translate(${cursor}) scale(${1 / scale})`}>
                <circle r="4" fill={accent} />
                <text x="12" y="-10" fontSize="12" fill={accent}>
                  {tr(hint)}
                </text>
              </g>
            )}
        </g>
      </svg>
      {route && <RouteInfo r={route} />}
      {menu && (
        <div
          ref={popup}
          className="contextMenu"
          role="group"
          aria-label={tr('Plan actions')}
          style={{ left: menu.x, top: menu.y }}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => context(undefined)}
        >
          {selected?.type === 'wall' && (
            <>
              <button onClick={() => update(split(l, selected, nearest(menu.p, [selected])!.u))}>
                {tr('Split here')}
              </button>
              {(['door', 'window'] as const).map((kind) => (
                <button
                  key={kind}
                  onClick={() =>
                    addEntities([makeOpening(selected.id, nearest(menu.p, [selected])!.u, kind)])
                  }
                >
                  {tr(kind === 'door' ? 'Insert door here' : 'Insert window here')}
                </button>
              ))}
            </>
          )}
          {selected?.type === 'room' &&
            selected.usage === 'Interior' &&
            geometry(l).rooms.some((r) => r.tag?.id === selected.id) && (
              <button onClick={() => set({ dialog: 'arrange' })}>{tr('Suggest furniture')}</button>
            )}
          {!!sel.length && (
            <>
              {l.entities.filter((e) => sel.includes(e.id)).every((e) => 'r' in e) && (
                <button onClick={rotate}>
                  {tr('Rotate 90°')} <kbd>R</kbd>
                </button>
              )}
              {l.entities.filter((e) => sel.includes(e.id)).every((e) => e.type === 'item') && (
                <button onClick={() => set({ dialog: 'pattern' })}>{tr('Repeat objects')}</button>
              )}
              <button onClick={copy}>{tr('Copy')}</button>
              <button onClick={duplicate}>{tr('Duplicate')}</button>
              <button onClick={erase}>{tr('Delete')}</button>
            </>
          )}
          {!sel.length && (
            <>
              <button onClick={() => choose('wall')}>
                {tr('Draw wall')} <kbd>W</kbd>
              </button>
              <button onClick={() => choose('room')}>
                {tr('Draw room')} <kbd>B</kbd>
              </button>
              <button onClick={() => choose('dimension')}>
                {tr('Measure')} <kbd>M</kbd>
              </button>
            </>
          )}
          {(!selected || selected.type === 'room') && (
            <button onClick={() => startWalk([menu.p])}>{tr('Walk from here')}</button>
          )}
          {!!s.clipboard.length && <button onClick={paste}>{tr('Paste')}</button>}
          <button onClick={() => set({ fit: s.fit + 1 })}>
            {tr(sel.length ? 'Fit selection' : 'Fit project')} <kbd>F</kbd>
          </button>
        </div>
      )}
      {!s.guided && l.entities.length === 0 && tool === 'select' && (
        <div className="starter">
          <strong>{tr('Sketch the first room')}</strong>
          <p>{tr('Choose two opposite corners, or click once and enter width,depth.')}</p>
          <button className="primary" onClick={() => choose('room')}>
            {tr('Draw a room')} <kbd>B</kbd>
          </button>
        </div>
      )}
      <div
        className="compass"
        title={tr('Project north')}
        style={{ transform: 'rotate(' + p.site.north + 'deg)' }}
      >
        N
        <svg width="19" height="24" viewBox="0 0 20 24">
          <path fill="currentColor" d="M10 0L19 23L10 17L1 23Z" />
          <path fill="white" d="M10 3V16L3 20Z" />
        </svg>
      </div>
      <div className="scale" style={{ width: scaleBar * scale }}>
        {fmt(scaleBar, p.units, 1, 1)}
      </div>
      {s.exposureMap && (
        <button className="heatLegend" onClick={() => set({ exposureMap: false })}>
          {exposure === undefined ? (
            tr('Projecting shadows…')
          ) : exposure === null ? (
            tr('Study unavailable')
          ) : !exposure.cells.length ? (
            tr('No enclosed floor to sample')
          ) : (
            <>
              {tr('0 h')} <span /> {tr('6+ h')}　{Math.round(exposure.lit * 100)}
              {tr('% sunlit ·')} {exposure.mean.toFixed(1)} {tr('h mean')}
            </>
          )}
          　×
        </button>
      )}
      {draw.includes(tool) && (
        <div className="precision pointEntry">
          <input
            aria-label={tr('Point coordinates')}
            ref={coordinates}
            value={typed}
            maxLength={60}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck="false"
            placeholder={previous ? tr('Length · Δx,Δy · length<°') : tr('Start at =X,Y')}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (isComposing(e.nativeEvent)) return
              if (e.key === 'Enter') {
                e.preventDefault()
                submitPoint()
              }
              if (e.key === 'Escape') {
                e.stopPropagation()
                type('')
                e.currentTarget.blur()
              }
            }}
          />
          <span>{p.units}</span>
          <button
            aria-label={tr('Place point')}
            title={tr('Place point')}
            disabled={!typed}
            onClick={submitPoint}
          >
            ↵
          </button>
        </div>
      )}
      <div className="viewbar">
        <button
          title={tr('Snap (G)')}
          className={snap ? 'active' : ''}
          onClick={() => set({ snap: !snap })}
        >
          <Magnet />
        </button>
        <select
          title={tr('Grid interval')}
          aria-label={tr('Grid interval')}
          value={grid}
          onChange={(e) => set({ grid: Number(e.target.value) })}
        >
          {[0.01, 0.05, 0.1, 0.25, 0.5, 1].map((v) => (
            <option key={v} value={v}>
              {fmt(v, p.units)}
            </option>
          ))}
        </select>
        <button
          title={tr('Layout grid')}
          className={guides ? 'active' : ''}
          onClick={() => set({ dialog: 'guides' })}
        >
          <Grid2x2 />
        </button>
        <i />
        <button
          title={tr('Zoom out')}
          onClick={() => {
            fitted.current = undefined
            zoom(clamp(scale / 1.25, 3, 650))
          }}
        >
          <Minus />
        </button>
        <button title={tr('Fit selection or project (F)')} onClick={() => set({ fit: s.fit + 1 })}>
          <Scan />
        </button>
        <button
          title={tr('Zoom in')}
          onClick={() => {
            fitted.current = undefined
            zoom(clamp(scale * 1.25, 3, 650))
          }}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}
