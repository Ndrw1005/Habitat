import { type Project, type Roof, type P, fmt } from '../model/schema'
import { roofFaces } from '../model/geometry'
import { roofHeight, roofPanels } from '../model/roofs'
import { tr } from '../locale'

// A true-scale section normal to the ridge, before the aperture is cut.
export function RoofProfile({ e, units }: { e: Roof; units: Project['units'] }) {
  const alongX = (e.shape === 'mansard' || e.shape === 'hip') && e.w < e.d
  const axis = alongX ? 0 : 1
  const run = (alongX ? e.w : e.d) / 2
  const span = run + e.over
  const stations = [
    ...new Set(
      roofFaces(e)
        .flat()
        .map((v) => v[axis])
        .concat([0, -run, run]),
    ),
  ].sort((a, b) => a - b)
  const points = stations.map((x): P => [x, roofHeight(e, alongX ? [x, 0] : [0, x])])
  const high = Math.max(...points.map((v) => v[1]))
  const s = Math.min(216 / (span * 2), 78 / (high + e.h))
  const strip = [...points.map(([x, y]) => [x, y + e.h]), ...points.slice().reverse()]
  const at = (x: number) => 110 + s * x
  const cover = roofPanels(e).reduce((n, q) => n + q.area, 0)
  return (
    <div className="roofProfile">
      <svg viewBox="0 0 220 106" role="img" aria-label={tr('Roof section')}>
        <path d="M0 86H220" stroke="#989890" strokeDasharray="3 3" />
        <path d={`M${at(-run)} 101V86H${at(run)}V101`} stroke="#96968e" strokeWidth="3" fill="none" />
        <polygon
          points={strip.map(([x, y]) => at(x) + ',' + (86 - y * s)).join(' ')}
          stroke="#324e49"
          fill="#587c74"
          strokeLinejoin="round"
        />
        {points
          .slice(1, -1)
          .map(
            ([x, y], j) =>
              x !== span &&
              x !== -span &&
              x !== run &&
              x !== -run && <circle key={j} cx={at(x)} cy={86 - (y + e.h) * s} r="2.5" fill="#db5e30" />,
          )}
      </svg>
      <div className="field">
        <span>{tr('Roof rise')}</span>
        <b>{fmt(high, units)}</b>
      </div>
      <div className="field">
        <span>{tr('Surface area')}</span>
        <b>{fmt(cover, units, 2)}</b>
      </div>
    </div>
  )
}
