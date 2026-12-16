import { tr } from '../locale'
import type { Opening, Project } from '../model/schema'
import { assembly, partRing, leaves } from '../model/openings'
import { bounds } from '../model/geometry'
import { pointstr } from './Drawing'

export function OpeningDetail({
  o,
  t,
  p,
  print = false,
}: {
  o: Opening
  t: number
  p: Project
  print?: boolean
}) {
  const parts = assembly({ ...o, shade: undefined }, t)
    .map((v) => ({ ...v, box: bounds(partRing(v)) }))
    .sort((a, b) => a.box.y + a.box.d - (b.box.y + b.box.d))
  const elevation = print
    ? assembly({ ...o, open: 0, shade: undefined }, t)
        .map((v) => ({ ...v, box: bounds(partRing(v)) }))
        .sort((a, b) => a.box.y + a.box.d - (b.box.y + b.box.d))
    : parts
  const spans = leaves(o, t)
  const b = bounds([
    ...parts.flatMap((v) => partRing(v)),
    ...spans.flatMap((s) => [s.a, s.b]),
    [-o.w / 2, -t / 2],
    [o.w / 2, t / 2],
  ])
  const top = o.h + 0.35 - b.y
  return (
    <svg
      className={print ? undefined : 'openingDetail'}
      width={print ? 328 : undefined}
      height={print ? 191 : undefined}
      aria-label={tr('Opening detail')}
      viewBox={[b.x - 0.22, -0.16, b.w + 0.44, o.h + b.d + 0.75].join(' ')}
    >
      {elevation.map((v, i) => (
        <rect
          key={i}
          x={v.box.x}
          y={o.h - v.base - v.h}
          width={v.box.w}
          height={v.h}
          fill={p.materials[v.mat]?.color || '#96845c'}
          stroke="#3c4642"
          vectorEffect="non-scaling-stroke"
          strokeWidth={0.55}
        />
      ))}
      <g transform={'translate(0 ' + top + ')'}>
        {[-1, 1].map((k) => (
          <rect
            key={k}
            x={k === 1 ? o.w / 2 : -o.w / 2 - 0.18}
            y={-t / 2}
            width={0.18}
            height={t}
            fill="#464b44"
          />
        ))}
        {parts
          .filter((v) => v.role !== 'cap' && v.role !== 'handle' && v.h > o.h * 0.2)
          .map((v, i) => (
            <polygon
              key={i}
              points={pointstr(partRing(v))}
              fill={p.materials[v.mat]?.color || '#b6ced8'}
              stroke="#495350"
              strokeWidth={0.6}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        {spans.map(({ a, b }, i) => (
          <polyline
            key={i}
            fill="none"
            points={pointstr([a, b])}
            stroke="#dc5428"
            vectorEffect="non-scaling-stroke"
            strokeWidth="1.5"
          />
        ))}
      </g>
    </svg>
  )
}
