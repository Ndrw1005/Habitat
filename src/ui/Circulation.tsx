import { tr } from '../locale'
import { useMemo } from 'react'
import { type P, fmt } from '../model/schema'
import { circulation } from '../model/circulation'
import { useStore, set, startWalk } from '../store'
import { pointstr } from './Drawing'

export function useRoute() {
  const { p, i, tool, passage, furniture, waypoints, doorPosition } = useStore()
  const level = p.levels[i]
  return useMemo(
    () =>
      tool === 'route'
        ? circulation(level, passage, furniture, waypoints[0], waypoints[1], doorPosition)
        : undefined,
    [level, tool, passage, furniture, waypoints, doorPosition],
  )
}
type Route = NonNullable<ReturnType<typeof useRoute>>
export function PathMap({ r, points, scale }: { r: Route; points: P[]; scale: number }) {
  return (
    <g pointerEvents="none" data-testid="clearance">
      <g
        transform={`translate(${r.x} ${r.y}) scale(${r.step})`}
        opacity=".52"
        shapeRendering="crispEdges"
      >
        <path d={r.paths[0]} fill="#bb5942" />
        <path d={r.paths[1]} fill="#239078" />
      </g>
      {r.route.length > 0 && (
        <>
          <polyline points={pointstr(r.route)} stroke="#fff" strokeWidth={6 / scale} fill="none" />
          <polyline points={pointstr(r.route)} stroke="#16554d" strokeWidth={3 / scale} fill="none" />
        </>
      )}
      {points.map((p, j) => (
        <g key={j} transform={`translate(${p}) scale(${1 / scale})`}>
          <circle r="11" fill="#223733" stroke="#fff" strokeWidth="2" />
          <text fill="#fff" fontSize="12" textAnchor="middle" y="4">
            {j ? 'B' : 'A'}
          </text>
        </g>
      ))}
    </g>
  )
}
export function RouteInfo({ r }: { r: Route }) {
  const { p, waypoints, passage } = useStore()
  const message = !r.free
    ? 'No clear floor at this width'
    : !waypoints.length
      ? 'Pick a start in green'
      : !r.reachable
        ? 'Start outside clear floor · Pick again'
        : waypoints.length === 1
          ? 'Pick a destination'
          : r.route.length
            ? tr('{distance} route · {minimum} minimum', {
                distance: fmt(r.distance, p.units),
                minimum: fmt(r.clearance, p.units),
              })
            : 'No clear connection · Pick again'
  return (
    <div className="routeInfo" role="status">
      <strong>{tr(message)}</strong>
      <small>
        {tr('{width} wide · {grid} grid · One level', {
          width: fmt(passage, p.units),
          grid: fmt(r.step, p.units, 1, 3),
        })}
      </small>
      <div className="row">
        {r.distance > 0.05 && (
          <button className="primary" onClick={() => startWalk(r.route)}>
            {tr('Walk route')}
          </button>
        )}
        <button onClick={() => set({ tool: 'select', waypoints: [] })}>{tr('Done')}</button>
      </div>
    </div>
  )
}
