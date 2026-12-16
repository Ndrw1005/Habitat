import { type Project, fmt, round } from '../model/schema'
import { type Study, type SightOptions } from '../model/sightlines'
import { tr } from '../locale'
import { exportPNG, exportSVG } from '../io/sheetFiles'
import { notify } from '../store'
export const labels = ['Clear view', 'Audience', 'Model']
export const colors = ['#167565', '#cd8330', '#ac433b']
const ink = '#212922',
  dim = '#67716a',
  accent = '#3454bb'

export function HeightChart({
  study,
  height,
  units,
}: {
  study: Study
  height: number
  units: Project['units']
}) {
  const last = study.heights.at(-1)!.height
  const x = (h: number) => 10 + (380 * h) / last
  const y = (n: number) => 94 - (84 * n) / study.seats.length
  const path = study.heights.map(({ height, count }) => x(height) + ' ' + y(count)).join('L')
  return (
    <svg
      viewBox="0 0 400 116"
      className="heightChart"
      role="img"
      aria-label={tr('Clear seats by target height')}
    >
      {[10, 52, 94].map((v) => (
        <path key={v} d={'M10 ' + v + 'H390'} stroke="#b4bab1" strokeDasharray="2 3" />
      ))}
      <path d={'M10 94L' + path + 'V94Z'} fill="#167565" opacity=".14" />
      <path d={'M' + path} fill="none" stroke={colors[0]} strokeWidth={2.3} />
      {height <= last && (
        <line x1={x(height)} x2={x(height)} y1="6" y2="96" stroke={accent} strokeWidth={2.5} />
      )}
      <g fill={ink} fontSize={14} fontWeight="600">
        <text x="10" y="112">
          0
        </text>
        <text x="200" y="112" textAnchor="middle">
          {fmt(last / 2, units, 1, 1)}
        </text>
        <text x="390" y="112" textAnchor="end">
          {fmt(last, units, 1, 1)}
        </text>
      </g>
    </svg>
  )
}

// Keep one copy of the detailed chair paths in the interactive diagram.
// Copy the live SVG geometry into a self-contained A3 sheet only on request.
export async function outputReport(root: HTMLElement, name: string, png = false) {
  try {
    const svg = root.querySelector('.sightSheet')!.cloneNode(true) as SVGSVGElement
    for (const slot of svg.querySelectorAll('[data-figure]')) {
      const figure = root
        .querySelector('.' + slot.getAttribute('data-figure'))!
        .cloneNode(true) as SVGSVGElement
      figure.removeAttribute('style')
      figure.removeAttribute('class')
      for (const k of ['x', 'y', 'width', 'height']) figure.setAttribute(k, slot.getAttribute(k)!)
      slot.replaceWith(figure)
    }
    if (png) await exportPNG(svg, name)
    else exportSVG(svg, name)
  } catch {
    notify('Sheet export failed. Try a smaller set or export SVG.')
  }
}
export function SightReport({
  p,
  floor,
  seat,
  options,
  study,
  counts,
  empty,
  selected,
  status,
}: {
  p: Project
  floor: number
  seat: string
  options: SightOptions
  study: Study
  counts: number[]
  empty: number
  selected: number
  status: string
}) {
  const { units } = p,
    row = study.seats[selected]
  const brief = (name: string, limit = 33) =>
    name.length > limit ? name.slice(0, limit - 1) + '…' : name
  const length = (v: number) => fmt(v, units)
  const best = study.heights.reduce((a, b) => (b.count > a.count ? b : a))
  const rows = [
    [tr('Seat name'), brief(seat, 18)],
    [tr('View distance'), length(row.distance) + '  /  ' + round(row.pitch, 1) + '°'],
    [tr('Target X') + '  /  Y', options.target.map(length).join('  /  ')],
    [tr('Target height'), length(options.height)],
    [tr('Eye height'), length(options.eye)],
    [tr('Above eye level'), options.occupied ? round(100 * options.crown, 1) + ' cm' : '—'],
    [tr('Audience radius'), options.occupied ? round(100 * options.radius, 1) + ' cm' : '—'],
  ]
  return (
    <div hidden>
      <svg
        className="sightSheet"
        width="420mm"
        height="297mm"
        viewBox="0 0 1260 891"
        fontFamily="Arial, sans-serif"
        fontSize={16}
        fill={ink}
      >
        <rect width={1260} height={891} fill="white" />
        <text x={45} y={54} fontWeight="bold" fontSize={23}>
          Habitat
        </text>
        <text x={162} y={54} fontWeight="bold" fontSize={22}>
          {tr('Seat sightlines')}
        </text>
        <text x={1215} y={54} textAnchor="end">
          {brief(p.name, 35)} / {brief(p.levels[floor].name, 20)}
        </text>
        <path d="M45 78H1215M45 827H1215" stroke={ink} strokeWidth={1.4} />
        <rect x={45} y={102} width={696} height={465} fill="#f5f5f0" />
        <rect data-figure="sightPlan" x={48} y={104} width={690} height={461} />
        <text x={45} y={604} fontWeight="bold">
          {tr('Sightline section')} · {brief(seat, 18)}
        </text>
        <text x={741} y={604} textAnchor="end" fill={dim} fontSize={14}>
          {tr('Vertical scale varies.')}
        </text>
        <rect x={45} y={621} width={696} height={182} fill="#f5f5f0" />
        <rect data-figure="sightProfile" x={50} y={624} width={686} height={176} />
        <text x={785} y={136} fontWeight="bold" fontSize={35}>
          {counts[0]} / {study.seats.length}
        </text>
        <text x={1215} y={135} textAnchor="end" fill={dim}>
          {tr('Empty room')} · {empty}
        </text>
        {labels.map((label, i) => (
          <g key={label} transform={'translate(' + (785 + 145 * i) + ' 174)'}>
            <circle cx={5} cy={-5} r={5} fill={colors[i]} />
            <text x={17} fontSize={14}>
              {tr(label)} · {counts[i]}
            </text>
          </g>
        ))}
        <path d="M785 198H1215M785 498H1215" stroke="#c1c6be" />
        {rows.map(([k, v], i) => (
          <g key={k} transform={'translate(785 ' + (231 + 40 * i) + ')'}>
            <text fill={dim}>{k}</text>
            <text x={430} fontWeight="bold" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        <text x={785} y={535} fontWeight="bold" fill={row.hit ? colors[2] : colors[0]}>
          {brief(status, 26)}
          {row.hit ? '  ·  ' + length(row.distance * row.hit.t) : ''}
        </text>
        <text x={785} y={604} fontWeight="bold">
          {tr('Clear seats by target height')}
        </text>
        <text x={1215} y={604} textAnchor="end" fill={dim}>
          0–{study.seats.length}
        </text>
        <rect data-figure="heightChart" x={775} y={623} width={450} height={130} />
        <text x={785} y={792} fill={dim}>
          {tr('Lowest height with most views')} · {length(best.height)} /{' '}
          {tr('{n} seats', { n: best.count })}
        </text>
        <text x={45} y={856} fill={dim} fontSize={14}>
          {tr(
            'Single point on one level. Audience shown as cylinders when enabled. Heights relative to floor. Diagram not to scale.',
          )}
        </text>
        <text x={1215} y={856} textAnchor="end" fontWeight="bold">
          A3 / S–01
        </text>
      </svg>
    </div>
  )
}
