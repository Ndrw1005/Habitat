import { tr } from '../locale'
import { interior } from '../model/analysis'
import { path } from './Drawing'
import { round } from '../model/schema'
import { useEffect, useState } from 'react'
import { get, set, commit, useStore } from '../store'
import { solar } from '../model/analysis'
import { solarPath, type floorExposure } from '../model/daylight'
import { rad } from '../model/geometry'
import { accent } from './Drawing'
export function SunPath() {
  const { p, exposureMap, mode } = get(),
    sun = solar(p)
  const pos = (d: number) =>
    solarPath(p, d)
      .map(({ x, y }) => [x * 62, y * 62].join(','))
      .join(' ')
  return (
    <div className="sunDiagram">
      <svg
        viewBox="-105 -78 210 156"
        fontSize={9}
        fill="currentColor"
        textAnchor="middle"
        aria-label={tr('Sun path in plan coordinates')}
      >
        {[21, 42, 62].map((r) => (
          <circle key={r} r={r} fill="none" stroke="currentColor" opacity=".17" />
        ))}
        <path d="M-62 0H62M0 -62V62" stroke="currentColor" opacity=".2" />
        {['N', 'E', 'S', 'W'].map((k, j) => {
          const a = (p.site.north + j * 90) * rad
          return (
            <text key={k} x={Math.sin(a) * 71} y={-Math.cos(a) * 71 + 3}>
              {k}
            </text>
          )
        })}
        {[172, 355].map((d) => (
          <polyline
            key={d}
            points={pos(d)}
            fill="none"
            stroke="currentColor"
            opacity=".32"
            strokeDasharray="2 3"
          />
        ))}
        <polyline points={pos(p.sun.day)} fill="none" stroke={accent} strokeWidth="1.7" />
        {solarPath(p)
          .filter((a) => a.t % 2 === 0)
          .map(({ t, x, y }) => (
            <g
              key={t}
              onClick={() => commit({ ...p, sun: { ...p.sun, time: t } })}
              style={{ cursor: 'pointer' }}
            >
              <circle cx={x * 62} cy={y * 62} r={2} fill={accent} />
              <title>{t} h</title>
              <circle cx={x * 62} cy={y * 62} r={6} fill="transparent" />
            </g>
          ))}
        {sun.altitude > 0 && (
          <circle cx={sun.vector[0] * 62} cy={sun.vector[2] * 62} r={4.5} fill={accent} stroke="white" />
        )}
      </svg>
      <p>{tr('Plan north · Dotted solstices · Pick a time on the sun path.')}</p>
      <button
        className={'wide ' + (exposureMap && mode === 'Plan' ? 'active' : '')}
        onClick={() =>
          set({
            mode: 'Plan',
            walking: false,
            tool: 'select',
            exposureMap: !(exposureMap && mode === 'Plan'),
          })
        }
      >
        {exposureMap && mode === 'Plan' ? tr('Hide sunlight map') : tr('Map direct sun on plan')}
      </button>
      <p>
        {tr(
          'Hourly sun through clear glazing and skylights. Includes upper floors, roofs and fins. A top story without a roof gets a flat ceiling. Excludes terrain, trees, furnishings and weather.',
        )}
      </p>
      <button className="wide" onClick={() => set({ dialog: 'orientation' })}>
        {tr('Compare orientations')}
      </button>
    </div>
  )
}
export function useExposure() {
  const { p, i, exposureMap } = useStore()
  const [data, load] = useState<ReturnType<typeof floorExposure> | null>()
  useEffect(() => {
    if (!exposureMap) return
    const worker = new Worker(new URL('../scene/daylight.worker.ts', import.meta.url), {
      type: 'module',
    })
    load(undefined)
    worker.onmessage = (e) => {
      load(e.data)
      worker.terminate()
    }
    worker.onerror = () => {
      load(null)
      worker.terminate()
    }
    worker.postMessage({ p, i })
    return () => worker.terminate()
  }, [p.levels, i, p.site, p.sun.day, exposureMap])
  return data
}
export function DaylightMap({ data }: { data: ReturnType<typeof useExposure> }) {
  const { p, i } = get()
  const rooms = interior(p.levels[i])
  const colors = ['#435870', '#4d8293', '#82b7aa', '#e2cf80', '#e69b4e', '#e76630', '#af361b']
  return (
    <g pointerEvents="none" data-testid="sunlight">
      <defs>
        <clipPath id="sun-floor">
          {rooms.map((r, j) => (
            <path key={j} d={path(r.poly)} clipRule="evenodd" />
          ))}
        </clipPath>
      </defs>
      <g clipPath="url(#sun-floor)">
        {data?.cells.map(({ x, y, hours }, j) => (
          <rect
            key={j}
            x={x - data.step / 2}
            y={y - data.step / 2}
            width={data.step}
            height={data.step}
            fill={colors[Math.min(6, hours)]}
            opacity=".78"
          />
        ))}
      </g>
    </g>
  )
}
type Comparison = { north: number; results: { mean: number; lit: number; day: number }[] }
export function Orientation() {
  const { p, i } = get()
  const [rows, load] = useState<Comparison[]>([]),
    [failed, error] = useState(false)
  const [index, pick] = useState(0)
  useEffect(() => {
    const worker = new Worker(new URL('../scene/daylight.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = (e) => {
      if (!e.data) {
        error(true)
        worker.terminate()
        return
      }
      load((prior) => [...prior, e.data])
    }
    worker.onerror = () => {
      error(true)
      worker.terminate()
    }
    worker.postMessage({ p, i, compare: true })
    return () => worker.terminate()
  }, [p, i])
  if (!interior(p.levels[i]).length)
    return <p>{tr('Enclose a room on this level to compare its sunlight.')}</p>
  const selected = rows[index]
  return (
    <>
      <p>
        {tr('Mean daily hours of direct sun across the interior floor of')} {p.levels[i].name}
        {tr('. Each option rotates true north clockwise in plan. The building stays in place.')}
      </p>
      <div className="orient heading">
        <span>{tr('North')}</span>
        <span>{tr('Mar 22')}</span>
        <span>{tr('Jun 21')}</span>
        <span>{tr('Dec 21')}</span>
      </div>
      {rows.map(({ north, results }, j) => (
        <button
          key={j}
          className={'orient ' + (j === index ? 'active' : '')}
          aria-pressed={j === index}
          onClick={() => pick(j)}
        >
          <span>
            {round(north, 1)}°{!j ? ' •' : ''}
          </span>
          {results.map((r) => (
            <span
              key={r.day}
              title={tr('{n}% with at least one sunlit sample', { n: Math.round(r.lit * 100) })}
            >
              {r.mean.toFixed(2)} h<i style={{ width: Math.min(100, r.mean * 16) + '%' }} />
            </span>
          ))}
        </button>
      ))}
      {failed ? (
        <p>{tr('Could not calculate this comparison.')}</p>
      ) : rows.length < 8 ? (
        <p role="status">
          {tr('Projecting shadows ·')} {rows.length} {tr('of 8')}
        </p>
      ) : null}
      {selected && (
        <p>
          {selected.results.map((r) => Math.round(r.lit * 100) + '%').join(' / ')}{' '}
          {tr(
            'of floor samples receive direct sun at least once on these dates. Bars saturate at 6.25 h. Trees, terrain and weather are excluded.',
          )}
        </p>
      )}
      <button
        className="wide primary"
        disabled={!index || !selected}
        onClick={() => {
          if (commit({ ...p, site: { ...p.site, north: selected.north } })) set({ dialog: null })
        }}
      >
        {tr('Apply orientation')}
        {index ? ' · ' + round(selected.north, 1) + '°' : ''}
      </button>
    </>
  )
}
