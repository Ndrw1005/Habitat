import { tr } from '../locale'
import { type Level, type Opening, type Project, fmt, walls } from '../model/schema'
import { straightGap, travelStudy } from '../model/motion'
import { operable, toHost } from '../model/openings'
import { set, useStore, select } from '../store'
import { path, pointstr } from './Drawing'

export function TravelOverlay({ l, o }: { l: Level; o: Opening }) {
  const study = travelStudy(l, o)
  if (!study || study.failed) return null
  const host = walls(l).find((v) => v.id === o.host)!
  const world = toHost(host, o)
  const { span, width } = straightGap(o, host.t)
  return (
    <g pointerEvents="none" data-testid="travel-overlay">
      {study.travel.map((poly, j) => (
        <path
          key={j}
          d={path(poly)}
          fillRule="evenodd"
          fill="#338cab"
          fillOpacity=".2"
          stroke="#2a7696"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {study.conflicts.flatMap((v) =>
        v.area.map((poly, j) => (
          <path
            key={v.id + j}
            data-hit={v.id}
            d={path(poly)}
            fillRule="evenodd"
            fill="#de562b"
            fillOpacity=".68"
            stroke="#af3e17"
            strokeWidth="1.2"
            vectorEffect="non-scaling-stroke"
          />
        )),
      )}
      {width > 0 && o.type === 'door' && (
        <polyline
          points={pointstr([world([span[0], 0]), world([span[1], 0])])}
          stroke="#088764"
          strokeWidth="4"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </g>
  )
}
export function TravelReadout({ p, l, o }: { p: Project; l: Level; o: Opening }) {
  const show = useStore((s) => s.inspectTravel)
  if (!operable(o)) return null
  const wall = walls(l).find((v) => v.id === o.host)!
  const study = show ? travelStudy(l, o) : undefined
  return (
    <div className="travelStudy">
      {o.type === 'door' && (
        <>
          <div className="field">
            <span>{tr('Straight gap')}</span>
            <b data-testid="straight-gap">{fmt(straightGap(o, wall.t).width, p.units)}</b>
          </div>
          <div className="field">
            <span>{tr('At full travel')}</span>
            <b>{fmt(straightGap(o, wall.t, 1).width, p.units)}</b>
          </div>
        </>
      )}
      <label className="field">
        <span>{tr('Check panel travel')}</span>
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => set({ inspectTravel: e.target.checked, mode: 'Plan' })}
        />
      </label>
      {study &&
        (study.failed ? (
          <p>{tr('Travel check unavailable')}</p>
        ) : (
          <>
            <p>
              {tr(
                'Blue shows full travel. Orange marks overlaps. Green marks the current straight gap through a door.',
              )}
            </p>
            {study.conflicts.length ? (
              <div className="travelHits">
                {study.conflicts.map((v) => {
                  const item = l.entities.find((e) => e.id === v.id)!
                  return (
                    <button
                      className="wide"
                      key={v.id}
                      onClick={() => (v.id === o.id ? set({ dialog: 'shading' }) : select([v.id]))}
                    >
                      {tr('Overlap with {name}', { name: v.id === o.id ? tr('Sunshade') : item.name })}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p>{tr('No overlaps found in sampled travel.')}</p>
            )}
            <p>
              {tr(
                'Approximate plan study of panels, walls and objects at matching heights. Excludes handles and pocket cavities. No code check.',
              )}
            </p>
          </>
        ))}
    </div>
  )
}
