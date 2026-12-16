import { headroom, lowSteps, shortfall } from '../model/headroom'
import { eps } from '../model/geometry'
import { type Project, type Item, fmt } from '../model/schema'
import { useStore } from '../store'
import { tr } from '../locale'
import { path } from './Drawing'

type Props = { p: Project; i: number; e: Item }
export function HeadroomOverlay({ p, i, e }: Props) {
  const target = useStore((s) => s.headroomTarget)
  const steps = headroom(p, i, e)
  return (
    <g data-testid="headroom" pointerEvents="none">
      {steps.map((t) => (
        <path key={t.index} d={path([t.ring])} fill="#17897b" opacity=".19" />
      ))}
      {lowSteps(steps, target).map((t) => (
        <g key={t.index} data-low={t.index}>
          {t.hits
            .filter((h) => h.gap + eps < target)
            .flatMap((h, j) =>
              shortfall(h, t.height + target).map((ring, k) => (
                <path
                  key={j + '-' + k}
                  d={path(ring)}
                  fillRule="evenodd"
                  fill="#ed6229"
                  fillOpacity=".68"
                  stroke="#a23713"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              )),
            )}
        </g>
      ))}
    </g>
  )
}
export function HeadroomProfile({ p, i, e }: Props) {
  const target = useStore((s) => s.headroomTarget)
  const study = headroom(p, i, e)
  const low = lowSteps(study, target)
  const worst = study.filter((t) => t.nearest).sort((a, b) => a.nearest!.gap - b.nearest!.gap)[0]
  const hit = worst?.nearest
  const x = 220 / study.length,
    y = 88 / (e.h + target + 0.35)
  return (
    <div className="headroomProfile">
      <svg viewBox="0 0 220 92" aria-hidden="true">
        {study.map((t, j) => {
          const gap = t.nearest?.gap ?? Infinity,
            under = gap + eps < target
          const top = 90 - y * t.z
          return (
            <g key={t.index}>
              <rect x={j * x} width={x} y={top} height={90 - top} fill="#b3a28b" />
              <rect
                x={j * x}
                width={x}
                y={top - y * target}
                height={y * target}
                fill={under ? '#fae1d1' : '#d4ebe2'}
              />
              {under && (
                <rect
                  x={j * x}
                  width={x}
                  y={top - y * target}
                  height={(target - gap) * y}
                  fill="#d96331"
                />
              )}
              <path d={`M${j * x} ${top - y * target}h${x}`} stroke="#4a544d" strokeWidth="1" />
            </g>
          )
        })}
      </svg>
      <b role="status" data-testid="low-count">
        {tr('{count} of {total} below target', { count: low.length, total: study.length })}
      </b>
      {hit && (
        <p>
          {tr('Minimum {gap} at step {step}', { gap: fmt(hit.gap, p.units), step: worst.index })}
          <br />
          {tr(hit.face.kind === 'Slab' ? 'Floor slab' : hit.face.kind)} · {p.levels[hit.face.level].name}
        </p>
      )}
      <p>
        {tr(
          'Orange shows shortfalls at tread edges or centres. Checks slabs, ceilings, roofs, beams and other stairs. Excludes fittings. Design estimate only.',
        )}
      </p>
    </div>
  )
}
