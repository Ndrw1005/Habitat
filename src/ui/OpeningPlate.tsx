import { tr } from '../locale'
import { materialName } from '../locale/names'
import { fitText } from '../locale/typography'
import { openings, walls, type Project, fmt } from '../model/schema'
import { straightGap } from '../model/motion'
import { openingMarks } from '../model/marks'
import { OpeningDetail } from './OpeningDetail'

export function OpeningPlate({ p, group, page }: { p: Project; group: string; page: number }) {
  const marks = openingMarks(p)
  const parts = p.levels
    .flatMap((l) => {
      const wall = new Map(walls(l).map((w) => [w.id, w]))
      return openings(l)
        .filter((o) => (group === 'Doors' ? o.type === 'door' : o.type === 'window'))
        .map((o) => ({ l, o, t: wall.get(o.host)!.t }))
    })
    .slice(page * 6, page * 6 + 6)
  const m = (n: number) => fmt(n, p.units)
  return (
    <g>
      <text x="45" y="127" fontSize="13" fontWeight="bold" letterSpacing="1.3">
        {tr(group).toUpperCase()}
      </text>
      <text x="1215" y="127" fontSize="13" fill="#5c655e" textAnchor="end">
        {tr('Closed elevation · Plan as drawn · Diagrams at individual scales')}
      </text>
      {!parts.length && (
        <text textAnchor="middle" x="630" y="420" fontSize="20">
          {tr('No matching openings.')}
        </text>
      )}
      {parts.map(({ l, o, t }, i) => {
        const mark = marks.get(o.id)!
        return (
          <g
            key={o.id}
            data-register={mark}
            transform={`translate(${45 + (i % 3) * 396} ${145 + Math.floor(i / 3) * 331})`}
          >
            <path d="M0 0H378" stroke="#2f413a" strokeWidth="1.35" />
            <text x="0" y="25" fontWeight="bold" fontSize={mark.length > 8 ? 14 : 19}>
              {mark}
            </text>
            <text x="378" y="24" fontSize="14" textAnchor="end">
              {fitText(l.name, 20)}
            </text>
            <rect x="0" y="37" width="378" height="205" fill="#f6f6f2" />
            <g transform="translate(25 44)">
              <OpeningDetail p={p} t={t} o={o} print />
            </g>
            <text y="263" fontSize="15" fontWeight="bold">
              {tr(o.style)}
            </text>
            <text y="263" x="378" textAnchor="end" fontSize="15">
              {m(o.w)} × {m(o.h)}
            </text>
            <text y="286" fontSize="13" fill="#505951">
              {fitText(materialName(o.mat, p.materials[o.mat]), 25)}
            </text>
            <text y="286" x="378" textAnchor="end" fontSize="13" fill="#505951">
              {tr('Sill')} {m(o.z)}
            </text>
            <text y="307" fontSize="13" fill="#505951">
              {tr('Head height')} {m(o.z + o.h)}
            </text>
            <text y="307" x="378" textAnchor="end" fontSize="13" fill="#505951">
              {o.type === 'door'
                ? tr('Full gap') + ' ' + m(straightGap(o, t, 1).width)
                : fmt(o.w * o.h, p.units, 2)}
            </text>
          </g>
        )
      })}
    </g>
  )
}
