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
        aria-label="Sun path in plan coordinates"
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
      <p>Plan north · Dotted solstices · Pick a time on the sun path.</p>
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
        {exposureMap && mode === 'Plan' ? 'Hide sunlight map' : 'Map direct sun on plan'}
      </button>
      <p>
        Hourly rays through glazing. Assumes a flat ceiling and same-level walls. Excludes overhangs,
        furniture, weather and nearby buildings.
      </p>
    </div>
  )
}
export function DaylightMap() {
  const { p, i } = useStore()
  const [data, load] = useState<ReturnType<typeof floorExposure> | null>()
  useEffect(() => {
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
  }, [p.levels, i, p.site, p.sun.day])
  const colors = ['#435870', '#4d8293', '#82b7aa', '#e2cf80', '#e69b4e', '#e76630', '#af361b']
  return (
    <g pointerEvents="none" data-testid="sunlight">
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
  )
}
