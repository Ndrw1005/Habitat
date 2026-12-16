import { useState, useEffect, useRef } from 'react'
import { ArrowUpRight, ArrowDownUp, Footprints, Download, MapPin } from 'lucide-react'
import { type BuildingRoute, type Stop, itinerary, routeCSV } from '../model/routes'
import { type RouteOptions } from '../model/stairRoutes'
import { type Project, type P, fmt } from '../model/schema'
import { doorModes } from '../model/motion'
import { bounds, geometry } from '../model/geometry'
import { interior } from '../model/analysis'
import { roomName } from '../locale/names'
import { tr } from '../locale'
import { set, useStore, startWalk } from '../store'
import { download } from '../io/download'
import { Drawing, pointstr } from './Drawing'
import { Pick, Range, Check } from './Sidebars'

type Place = Stop & { room?: number }
type Selection = [Place?, Place?]
function useNetwork(p: Project, options: RouteOptions, pair: Selection) {
  const worker = useRef<Worker>(undefined)
  const counter = useRef(0)
  const [result, show] = useState<BuildingRoute>()
  const [error, fail] = useState('')
  const [busy, loading] = useState(true)
  useEffect(() => {
    const w = new Worker(new URL('../scene/routes.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      if (data.id !== counter.current) return
      show(data.result)
      fail(data.error ?? '')
      loading(false)
    }
    w.onerror = () => {
      fail('Could not calculate routes.')
      loading(false)
    }
    return () => w.terminate()
  }, [p, options])
  const previous = useRef<Worker>(undefined)
  useEffect(() => {
    const w = worker.current!
    const init = previous.current !== w
    previous.current = w
    loading(true)
    w.postMessage({ id: ++counter.current, ...(init ? { p, options } : {}), from: pair[0], to: pair[1] })
  }, [p, options, pair])
  return { result, busy, error }
}

function RoutePlan({
  p,
  i,
  network,
  pair,
  place,
}: {
  p: Project
  i: number
  network: BuildingRoute
  pair: Selection
  place: (point: P) => void
}) {
  const l = p.levels[i],
    f = network.maps[i]
  const b = bounds(geometry(l).slab.flat(2))
  const scale = Math.min(680 / Math.max(1, b.w), 365 / Math.max(1, b.d))
  const colors = ['#194f49', '#b5461c']
  return (
    <svg
      aria-label={tr('Route map')}
      data-testid="network-plan"
      viewBox={`${b.c[0] - 366 / scale} ${b.c[1] - 206 / scale} ${732 / scale} ${412 / scale}`}
      onClick={(e) => {
        const m = e.currentTarget.getScreenCTM()
        if (!m) return
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
        place([pt.x, pt.y])
      }}
    >
      <g opacity=".72" pointerEvents="none">
        <Drawing p={p} l={l} hidden={['Notes', 'Roofs']} labels={false} size={13 / scale} />
      </g>
      <g
        transform={`translate(${f.x} ${f.y}) scale(${f.step})`}
        opacity=".46"
        shapeRendering="crispEdges"
      >
        <path d={f.paths[0]} fill="#c15c42" />
        <path d={f.paths[1]} fill="#449b86" />
      </g>
      {network.legs.map((leg, k) => {
        if (!leg.nodes.some((v) => v.i === i)) return null
        return (
          <g key={k} data-route-leg={k} strokeLinejoin="round" strokeLinecap="round" fill="none">
            <polyline
              points={pointstr(leg.nodes.map((v) => v.p))}
              stroke="#fff"
              strokeWidth={7 / scale}
            />
            <polyline
              points={pointstr(leg.nodes.map((v) => v.p))}
              stroke={leg.stair ? '#c65c26' : '#155249'}
              strokeDasharray={leg.stair ? `${5 / scale} ${6 / scale}` : undefined}
              strokeWidth={3.4 / scale}
            />
          </g>
        )
      })}
      {network.links.map((link, k) =>
        i === link.level || i === link.level + 1 ? (
          <g key={link.id} transform={`translate(${link.center}) scale(${1 / scale})`}>
            <rect
              x="-17"
              y="-10"
              width="34"
              height="20"
              rx="6"
              fill={link.issue ? '#a13e29' : '#394743'}
              stroke="white"
              strokeWidth="1.5"
            />
            <text fill="white" textAnchor="middle" y="4" fontSize={12}>
              {i === link.level ? '↑' : '↓'} {k + 1}
            </text>
          </g>
        ) : null,
      )}
      {pair.map(
        (q, j) =>
          q?.i === i && (
            <g key={j} transform={`translate(${q.p}) scale(${1 / scale})`}>
              <circle r={13} fill={colors[j]} stroke="#fff" strokeWidth={2} />
              <text fill="white" textAnchor="middle" y={4.5} fontSize={13} fontWeight={650}>
                {j ? 'B' : 'A'}
              </text>
            </g>
          ),
      )}
    </svg>
  )
}

export function BuildingRoutes() {
  const { p, i, passage, furniture, doorPosition, headroomTarget } = useStore()
  const [floor, view] = useState(i)
  const [options, update] = useState<RouteOptions>({
    width: passage,
    furniture,
    doors: doorPosition,
    headroom: Math.min(2.6, Math.max(1.5, headroomTarget)),
  })
  const [pair, choose] = useState<Selection>([])
  const [active, edit] = useState(0)
  const { busy, error, result } = useNetwork(p, options, pair)
  const initial = useRef(true)
  useEffect(() => {
    if (!initial.current || !result) return
    initial.current = false
    const places = result.rooms.flatMap((rooms, i) =>
      rooms.flatMap((p, room) => (p ? [{ i, room, p }] : [])),
    )
    const a = places.find((q) => q.i === i) || places[0]
    if (!a) return
    const farthest = places.reduce(
      (prev, q) => (Math.abs(q.i - a.i) > Math.abs(prev.i - a.i) ? q : prev),
      a,
    )
    const b = farthest !== a ? farthest : places.find((q) => q !== a)
    choose([a, b])
    view(a.i)
    edit(1)
  }, [result, i])
  const factor = p.units === 'ft' ? 1 / 0.3048 : 1
  const message =
    error ||
    (!result
      ? 'Calculating…'
      : !pair[0]
        ? 'Pick a start in green'
        : !result.validStart
          ? 'Start outside clear floor · Pick again'
          : !pair[1]
            ? 'Pick a destination'
            : !result.validEnd
              ? 'Destination outside clear floor'
              : !result.connected
                ? 'No clear connection · Pick again'
                : result.distance < 0.001
                  ? 'Choose two different points'
                  : '')
  const ready = result && !message && !busy
  function place(k: number, spot: Place) {
    const next = [...pair] as Selection
    next[k] = spot
    choose(next)
    edit(1 - k)
    view(spot.i)
  }
  const controls = (k: number) => {
    const stop = pair[k],
      name = k ? 'Destination B' : 'Start A'
    return (
      <div className="endpointChoice">
        <button
          title={tr(k ? 'Place B on map' : 'Place A on map')}
          aria-pressed={active === k}
          onClick={() => {
            edit(k)
            if (stop) view(stop.i)
          }}
        >
          {k ? 'B' : 'A'}
        </button>
        <select
          aria-label={tr(name)}
          value={stop?.room === undefined ? '' : stop.i + '-' + stop.room}
          onChange={(e) => {
            const [i, room] = e.target.value.split('-').map(Number)
            const point = result?.rooms[i][room]
            if (point) place(k, { i, room, p: point })
          }}
        >
          <option disabled value="">
            {stop
              ? p.levels[stop.i].name + ' · ' + stop.p.map((v) => fmt(v, p.units)).join(', ')
              : tr(name)}
          </option>
          {p.levels.map((level, i) => (
            <optgroup label={level.name} key={level.id}>
              {interior(level).map((room, j) => (
                <option key={j} value={i + '-' + j} disabled={!result?.rooms[i][j]}>
                  {level.name} · {roomName(room)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
    )
  }
  return (
    <div className="routeStudy">
      <div className="routeWorkspace">
        <div className="routeDetail">
          <div className="routeToggles">
            {controls(0)}
            <button
              title={tr('Reverse route')}
              onClick={() => {
                choose([pair[1], pair[0]])
                view(pair[1]?.i ?? floor)
              }}
            >
              <ArrowDownUp />
            </button>
            {controls(1)}
          </div>
          <div className="levelTabs">
            {p.levels.map((l, j) => (
              <button key={l.id} aria-pressed={j === floor} onClick={() => view(j)}>
                {l.name}
              </button>
            ))}
          </div>
          <div className="networkPlan" aria-busy={busy}>
            {result ? (
              <RoutePlan
                p={p}
                i={floor}
                network={result}
                pair={pair}
                place={(point) => place(active, { i: floor, p: point })}
              />
            ) : (
              <p>{tr(message)}</p>
            )}
          </div>
          <div className="routeLegend">
            <MapPin />
            {tr(active ? 'Click plan to place B' : 'Click plan to place A')}
            <span>{tr('Green from A · Rust disconnected')}</span>
          </div>
          <div className="routeReadout" role="status">
            {busy
              ? tr('Calculating…')
              : message
                ? tr(message)
                : result && (
                    <>
                      <span>
                        <b>{fmt(result.distance, p.units)}</b>
                        {tr('Route length')}
                      </span>
                      <span>
                        <b>{fmt(result.minimum, p.units)}</b>
                        {tr('Minimum width')}
                      </span>
                      <span>
                        <b>{result.legs.filter((v) => v.stair).length}</b>
                        {tr('Stair flights')}
                      </span>
                    </>
                  )}
          </div>
          {ready && (
            <div className="routeSteps">
              {result.legs.map((leg, k) => {
                const j = leg.nodes[0].i
                const name = leg.stair
                  ? tr('Stair') + ' ' + (result.links.findIndex((l) => l.id === leg.stair) + 1)
                  : p.levels[j].name
                return (
                  <button key={k} data-stair={leg.stair} onClick={() => view(j)}>
                    <span>{name}</span>
                    <strong>{fmt(leg.distance, p.units)}</strong>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <div className="routeSettings">
          <Range
            name="Clear width"
            min={0.4 * factor}
            max={1.8 * factor}
            step={0.05 * factor}
            unit={' ' + p.units}
            value={options.width * factor}
            onChange={(width) => update({ ...options, width: Number((width / factor).toFixed(3)) })}
          />
          <Range
            name="Stair headroom"
            min={1.5 * factor}
            max={2.6 * factor}
            step={0.05 * factor}
            unit={' ' + p.units}
            value={options.headroom * factor}
            onChange={(headroom) =>
              update({ ...options, headroom: Number((headroom / factor).toFixed(3)) })
            }
          />
          <Pick
            name="Door positions"
            values={doorModes}
            value={options.doors}
            onChange={(doors) => update({ ...options, doors })}
          />
          <Check
            name="Include furniture"
            value={options.furniture}
            onChange={(furniture) => update({ ...options, furniture })}
          />
          <h4>{tr('Stair connections')}</h4>
          {result && !result.links.length && <p>{tr('No stairs between levels.')}</p>}
          {result?.links.map((link, j) => (
            <button
              className="linkStatus"
              key={link.id}
              data-blocked={!!link.issue}
              onClick={() =>
                set({
                  dialog: null,
                  mode: 'Plan',
                  i: link.level,
                  sel: [link.id],
                  tool: 'select',
                  showRight: true,
                  right: 'inspect',
                  walking: false,
                  fit: useStore.getState().fit + 1,
                  headroomTarget: options.headroom,
                  inspectHeadroom: true,
                })
              }
            >
              <span>
                {j + 1}　{p.levels[link.level].name} → {p.levels[link.level + 1].name}
              </span>
              <b>{link.issue ? tr(link.issue) : tr('Connected') + ' · ' + fmt(link.width, p.units)}</b>
              <ArrowUpRight />
            </button>
          ))}
          <p>
            {tr(
              'Choose rooms or place A and B on the map. Room points use the clear cell nearest the room label when selected. Select a stair to inspect it.',
            )}
          </p>
          <p>
            {tr(
              'Approximate paths through frames with 1.95 m overhead clearance at walls. Checks tread headroom and supported approaches. Excludes turn radius, handrail clearance, spiral stairs and code compliance.',
            )}
          </p>
        </div>
      </div>
      <div className="terrainFoot">
        <button
          disabled={!ready}
          onClick={() =>
            result && download(routeCSV(result, options), p.name + '-route.csv', 'text/csv')
          }
        >
          <Download />
          {tr('Export route CSV')}
        </button>
        <button
          className="primary"
          disabled={!ready}
          onClick={() => result && startWalk(itinerary(result.legs))}
        >
          <Footprints />
          {tr('Walk route')}
        </button>
      </div>
    </div>
  )
}
