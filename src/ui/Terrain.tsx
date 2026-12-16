import { useRef, useState, useMemo, type PointerEvent } from 'react'
import { Undo2, Redo2, Download, Upload, Trash2, Check, MapPinPlus } from 'lucide-react'
import { commit, set, useStore } from '../store'
import { tr } from '../locale'
import { download } from '../io/download'
import { readSurvey, surveyCSV } from '../io/survey'
import { fmt, round, type P } from '../model/schema'
import { contains } from '../model/geometry'
import { excavation } from '../model/site'
import { bounds, geometry, clamp, lerp, dist } from '../model/geometry'
import {
  boundary,
  surfaceMesh,
  gradeAt,
  grading,
  interval,
  contours,
  inPlot,
  checkSpots,
  xy,
  type Spot,
  type Site,
} from '../model/site'
import { path, pointstr } from './Drawing'
import { Input } from './Sidebars'

const ramp = ['#3f7069', '#639387', '#a0b69a', '#c4c6a1', '#ded1a9', '#d8b487', '#b68563']
function tint(f: number) {
  const n = clamp(f, 0, 1) * (ramp.length - 1),
    i = Math.min(ramp.length - 2, Math.floor(n))
  function channel(s: string, c: number) {
    return parseInt(s.slice(c, c + 2), 16)
  }
  return (
    'rgb(' +
    [1, 3, 5]
      .map((c) => Math.round(channel(ramp[i], c) * (1 - n + i) + channel(ramp[i + 1], c) * (n - i)))
      .join(',') +
    ')'
  )
}
// A triangle cut by a horizontal target has at most four vertices on either side.
function region(t: Spot[], target: number, cut: boolean) {
  const points: P[] = []
  if (t.every((q) => Math.abs(q[2] - target) < 1e-9)) return ''
  t.forEach((a, i) => {
    const b = t[(i + 1) % 3]
    const lo = a[2] > target,
      hi = b[2] > target
    if (lo === cut) points.push(xy(a))
    if (lo !== hi) points.push(lerp(xy(a), xy(b), (target - a[2]) / (b[2] - a[2])))
  })
  return pointstr(points)
}
function relief(t: Spot[], min: number, max: number, j: number) {
  const [a, b, c] = t
  const x = b[0] - a[0],
    y = b[1] - a[1],
    u = c[0] - a[0],
    v = c[1] - a[1],
    d = x * v - y * u
  const dx = ((b[2] - a[2]) * v - (c[2] - a[2]) * y) / d
  const dy = ((c[2] - a[2]) * x - (b[2] - a[2]) * u) / d
  const norm = dx * dx + dy * dy
  const pts = pointstr(t.map(xy))
  if (norm < 1e-12 || max - min < 1e-6 || !Number.isFinite(norm))
    return <polygon points={pts} fill={max === min ? '#a8b99b' : tint((a[2] - min) / (max - min))} />
  const start = (min - a[2]) / norm,
    end = (max - a[2]) / norm
  return (
    <>
      <defs>
        <linearGradient
          id={'terrainTone' + j}
          gradientUnits="userSpaceOnUse"
          x1={a[0] + start * dx}
          y1={a[1] + start * dy}
          x2={a[0] + end * dx}
          y2={a[1] + end * dy}
        >
          {ramp.map((v, i) => (
            <stop key={v} offset={i / (ramp.length - 1)} stopColor={v} />
          ))}
        </linearGradient>
      </defs>
      <polygon points={pts} fill={'url(#terrainTone' + j + ')'} />
    </>
  )
}

export function Terrain() {
  const { p, i } = useStore()
  const [past, record] = useState<Site[]>([])
  const [ahead, forward] = useState<Site[]>([])
  const [site, change] = useState(p.site)
  const [index, pick] = useState(0)
  const [earth, compare] = useState(false)
  const [wire, lines] = useState(true)
  const [showPlan, trace] = useState(true)
  const [align, ground] = useState(false)
  const landscape = useMemo(() => {
    const dug = excavation(p)
    const ring = boundary(p.site)
    const ids = p.levels.flatMap((l) =>
      l.entities.flatMap((e) =>
        e.type === 'item' &&
        e.gradeOffset === undefined &&
        ['tree', 'pine', 'stone'].includes(e.kind) &&
        inPlot(ring, e.p) &&
        !dug.some((poly) => contains(e.p, poly))
          ? [e.id]
          : [],
      ),
    )
    return new Set(ids)
  }, [p])
  const [error, warn] = useState('')
  const [pointer, aim] = useState<P>()
  const [drag, move] = useState<{ j: number; p: P }>()
  const file = useRef<HTMLInputElement>(null)
  const units = p.units,
    map = useRef<SVGSVGElement>(null)
  const plot = boundary(site),
    b = bounds(plot),
    scale = Math.max(b.w / 650, b.d / 405)
  const spots = site.spots ?? [],
    current = spots[index]
  const mesh = surfaceMesh(site),
    target = site.gradeTarget ?? 0
  const report = useMemo(() => grading(site), [site])
  const curves = useMemo(() => contours(site), [site])
  const inc = interval(site, mesh.high - mesh.low)
  const slab = geometry(p.levels[i]).slab
  const height = (v: number) => fmt(v, units)
  const save = (patch: Partial<Site>, select = index) => {
    try {
      const next = { ...site, ...patch }
      if (next.spots) checkSpots(next.spots)
      if (next.contourInterval != null && (next.contourInterval < 0.05 || next.contourInterval > 1000))
        throw Error('Choose an interval from 0.05 to 1,000 m.')
      if (Math.abs(next.gradeTarget ?? 0) > 10000)
        throw Error('Use finite coordinates within 10,000 m of the origin.')
      const result = surfaceMesh(next)
      if (!result.triangles.length) throw Error('Check the plot and survey positions.')
      record([...past.slice(-49), site])
      forward([])
      change(next)
      pick(clamp(select, 0, Math.max(0, (next.spots?.length ?? 0) - 1)))
      warn('')
    } catch (e) {
      warn(tr((e as Error).message))
    }
  }
  function history(redo: boolean) {
    const previous = (redo ? ahead : past).at(-1)
    if (!previous) return
    record(redo ? [...past, site] : past.slice(0, -1))
    forward(redo ? ahead.slice(0, -1) : [...ahead, site])
    change(previous)
    pick(0)
    warn('')
  }
  function add(v: P) {
    if (!inPlot(plot, v)) {
      warn(tr('Pick a point inside the plot.'))
      return
    }
    save({ spots: [...spots, [...v, round(gradeAt(site, v), 5)]] }, spots.length)
  }
  function field(k: number, value: number) {
    const patched: Spot = [...current]
    patched[k] = value
    save({ spots: spots.map((q, j) => (j === index ? patched : q)) })
  }
  function position(e: PointerEvent): P {
    const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(map.current!.getScreenCTM()!.inverse())
    return [round(at.x, 2), round(at.y, 2)]
  }
  async function load(file: File) {
    try {
      if (file.size > 65536) throw Error('Use a survey CSV smaller than 64 KB.')
      const incoming = readSurvey(await file.text())
      if (!incoming.some((v) => inPlot(plot, xy(v))))
        throw Error('No survey points fall inside this plot. Check the origin and units.')
      save({ spots: incoming }, 0)
    } catch (e) {
      warn(tr((e as Error).message))
    }
  }
  const at = pointer && inPlot(plot, pointer) ? pointer : current ? xy(current) : undefined
  const readings = [
    { name: 'Lowest', v: height(mesh.low) },
    { name: 'Highest', v: height(mesh.high) },
    { name: 'Surface area', v: fmt(report.surface, units, 2, 1) },
    { name: 'Cut', v: fmt(report.cut, units, 3, 1) },
    { name: 'Fill', v: fmt(report.fill, units, 3, 1) },
  ]
  return (
    <div className="terrainView">
      <div className="terrainNumbers">
        {readings.map(({ name, v }) => (
          <span key={name}>
            {tr(name)}
            <b data-metric={name}>{v}</b>
          </span>
        ))}
        <div className="row">
          <button title={tr('Undo terrain edit')} disabled={!past.length} onClick={() => history(false)}>
            <Undo2 />
          </button>
          <button title={tr('Redo terrain edit')} disabled={!ahead.length} onClick={() => history(true)}>
            <Redo2 />
          </button>
        </div>
      </div>
      <div className="terrainGrid">
        <div>
          <div className="terrainActions">
            <button aria-pressed={!earth} onClick={() => compare(false)}>
              {tr('Elevations')}
            </button>
            <button aria-pressed={earth} onClick={() => compare(true)}>
              {tr('Cut and fill')}
            </button>
            <label>
              <input type="checkbox" checked={wire} onChange={(e) => lines(e.target.checked)} />
              {tr('Mesh')}
            </label>
            <label>
              <input type="checkbox" checked={showPlan} onChange={(e) => trace(e.target.checked)} />
              {tr('Footprint')}
            </label>
          </div>
          <svg
            ref={map}
            className="terrainMap"
            aria-label={tr('Survey map')}
            viewBox={[b.c[0] - 350 * scale, b.c[1] - 226 * scale, 700 * scale, 452 * scale].join(' ')}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary) return
              const node = (e.target as Element).closest('[data-point]')
              if (node) {
                const j = Number(node.getAttribute('data-point'))
                pick(j)
                move({ j, p: xy(spots[j]) })
                e.currentTarget.setPointerCapture(e.pointerId)
              } else add(position(e))
            }}
            onPointerMove={(e) => {
              const v = position(e)
              aim(v)
              if (drag && inPlot(plot, v)) move({ ...drag, p: v })
            }}
            onPointerUp={() => {
              if (drag && dist(xy(spots[drag.j]), drag.p) > 0.001)
                save({ spots: spots.map((s, j) => (j === drag.j ? [...drag.p, s[2]] : s)) }, drag.j)
              move(undefined)
            }}
            onPointerCancel={() => move(undefined)}
            onPointerLeave={() => aim(undefined)}
          >
            {mesh.triangles.map((t, j) => (
              <g key={j} stroke={wire ? '#283a3260' : 'none'} strokeWidth={0.85 * scale}>
                {earth ? (
                  <>
                    <polygon points={region(t, target, true)} fill="#d99a6c" />
                    <polygon points={region(t, target, false)} fill="#8cb5bd" />
                  </>
                ) : (
                  relief(t, mesh.low, mesh.high, j)
                )}
              </g>
            ))}
            {curves.map(({ a, b, z }, j) => (
              <line
                key={j}
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
                stroke="#fff"
                strokeOpacity=".84"
                strokeWidth={scale * (Math.round(z / inc) % 5 ? 1.2 : 2.2)}
              />
            ))}
            {showPlan &&
              slab.map((poly, j) => (
                <path
                  key={j}
                  d={path(poly)}
                  fill="#fff"
                  fillOpacity=".32"
                  fillRule="evenodd"
                  stroke="#313c39"
                  strokeWidth={1.25 * scale}
                  strokeDasharray={`${5 * scale} ${3 * scale}`}
                />
              ))}
            <polygon points={pointstr(plot)} stroke="#375149" strokeWidth={1.6 * scale} fill="none" />
            {spots.map((q, j) => {
              if (!mesh.active.includes(q)) return null
              const [x, y] = drag?.j === j ? drag.p : xy(q)
              return (
                <g key={j} data-point={j} transform={`translate(${x} ${y}) scale(${scale})`}>
                  <circle r="12" fill="transparent" />
                  <circle
                    r={index === j ? 7 : 4.2}
                    stroke="white"
                    strokeWidth="2"
                    fill={index === j ? '#e85124' : '#233f35'}
                  />
                  {(spots.length <= 24 || index === j) && (
                    <text
                      y="-11"
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="650"
                      paintOrder="stroke"
                      stroke="white"
                      strokeWidth="3"
                      fill="#1d3831"
                    >
                      {height(q[2]).split(' ')[0]}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
          <div className="terrainLegend">
            {earth ? (
              <span className="earthLegend">
                <i />
                {tr('Cut')} <i />
                {tr('Fill')}
              </span>
            ) : (
              <span>
                {height(mesh.low)}
                <i />
                {height(mesh.high)}
              </span>
            )}
            <span>
              {at
                ? 'X ' + height(at[0]) + ' · Y ' + height(at[1]) + ' · Z ' + height(gradeAt(site, at))
                : tr('Local survey coordinates')}
            </span>
          </div>
          <p>
            {tr(
              'Click the plot to add a point. Drag a marker to move it. Unsurveyed corners use the site slope. The dashed outline shows the current floor.',
            )}
          </p>
        </div>
        <div className="terrainForm">
          <div className="row">
            <h4>
              {tr('Survey points')} · {spots.length}
            </h4>
            <button title={tr('Add centre point')} onClick={() => add(b.c)}>
              <MapPinPlus />
            </button>
            <button
              title={tr('Remove point')}
              disabled={!current}
              onClick={() => save({ spots: spots.filter((_, j) => j !== index) })}
            >
              <Trash2 />
            </button>
          </div>
          {current ? (
            <>
              <select
                aria-label={tr('Selected point')}
                value={index}
                onChange={(e) => pick(Number(e.target.value))}
              >
                {spots.map((q, j) => (
                  <option key={j} value={j}>
                    {j + 1} · {height(q[0])}, {height(q[1])}{' '}
                    {mesh.active.includes(q) ? '' : tr('Outside plot')}
                  </option>
                ))}
              </select>
              {['Point X', 'Point Y', 'Spot height'].map((name, k) => (
                <Input
                  key={name + index}
                  name={name}
                  value={current[k]}
                  unit={units}
                  onChange={(v) => field(k, v)}
                />
              ))}
            </>
          ) : (
            <p>
              {tr('Add heights in plan or import a local survey. The slope sets the initial surface.')}
            </p>
          )}
          {mesh.active.length < spots.length && (
            <p role="status">
              {tr('{count} outside points are inactive.', { count: spots.length - mesh.active.length })}
            </p>
          )}
          <div className="row">
            <input
              hidden
              type="file"
              accept=".csv,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void load(f)
                e.target.value = ''
              }}
              ref={file}
            />
            <button onClick={() => file.current?.click()}>
              <Upload />
              {tr('Import CSV')}
            </button>
            <button
              disabled={!spots.length}
              onClick={() => download(surveyCSV(spots), p.name + '-survey.csv', 'text/csv')}
            >
              <Download />
              {tr('Export CSV')}
            </button>
          </div>
          <p>
            {tr(
              'CSV replaces the draft points. Use x,y,z in metres, X right, Y down and Z up. Up to 256 rows.',
            )}
          </p>
          <hr />
          <Input
            name="Contour interval"
            value={site.contourInterval ?? inc}
            unit={units}
            onChange={(v) => save({ contourInterval: v })}
          />
          {site.contourInterval && inc > site.contourInterval && (
            <p>
              {tr('Displayed interval')} · {height(inc)}
            </p>
          )}
          <Input
            name="Level target"
            value={target}
            unit={units}
            onChange={(v) => save({ gradeTarget: v })}
          />
          <button
            className="wide"
            onClick={() => {
              save({ gradeTarget: report.balance })
              compare(true)
            }}
          >
            {tr('Balance cut and fill')} · {height(report.balance)}
          </button>
          <p>
            {tr(
              'Whole plot to a level plane, before building excavation. The target only estimates volumes. Excludes soil expansion and retaining work.',
            )}
          </p>
        </div>
      </div>
      {error && (
        <p className="terrainError" role="alert">
          {error}
        </p>
      )}
      <div className="terrainFoot">
        <button disabled={!spots.length} onClick={() => save({ spots: undefined }, 0)}>
          {tr('Return to slope')}
        </button>
        {landscape.size > 0 && (
          <label className="row">
            <input type="checkbox" checked={align} onChange={(ev) => ground(ev.target.checked)} />
            {tr('Link outdoor trees and rocks ({count})', { count: landscape.size })}
          </label>
        )}
        <button
          className="primary"
          onClick={() => {
            const levels = !align
              ? p.levels
              : p.levels.map((l) => ({
                  ...l,
                  entities: l.entities.map((e) => (landscape.has(e.id) ? { ...e, gradeOffset: 0 } : e)),
                }))
            if ((!align && site === p.site) || commit({ ...p, site, levels })) set({ dialog: null })
          }}
        >
          <Check />
          {tr('Apply terrain')}
        </button>
      </div>
    </div>
  )
}
