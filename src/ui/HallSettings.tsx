import { tr } from '../locale'
import { type HallOptions, smallHall, largeHall, seatCount } from '../model/hall'
import { type Project, type Item, type P, fmt } from '../model/schema'
import { metrics } from '../model/analysis'
import { bounds, footprint, geometry } from '../model/geometry'
import { Range, Pick } from './Sidebars'
import { pointstr } from './Drawing'

// A compact diagram avoids thousands of individual controls in the
// generator. All chairs become ordinary selectable objects on creation.
export function HallSettings({
  o,
  edit,
  p,
}: {
  o: HallOptions
  edit: (o: HallOptions) => void
  p: Project
}) {
  const l = p.levels[0]
  const b = bounds(geometry(l).slab.flat(2))
  const seats = l.entities.filter((e): e is Item => e.type === 'item' && e.kind === 'chair')
  const stage = l.entities.find((e) => e.type === 'item' && e.kind === 'deck')!
  const shape = (t: Item) => `M${t.p[0] - 0.265} ${t.p[1] - 0.26}h.53v.52h-.53z`
  const outline = (a: P, b: P) => `M${a}L${b}`
  const field = (
    k: 'rows' | 'banks' | 'seats' | 'pitch' | 'aisle' | 'rise',
    name: string,
    min: number,
    max: number,
    step = 1,
  ) => (
    <Range
      name={name}
      min={min}
      max={max}
      step={step}
      value={o[k]}
      unit={step === 1 ? '' : ' m'}
      onChange={(v) => edit({ ...o, [k]: v })}
    />
  )
  return (
    <>
      <div className="hallOptions">
        <button type="button" onClick={() => edit(smallHall)}>
          {tr('Recital hall')}
        </button>
        <button type="button" onClick={() => edit(largeHall)}>
          {tr('1,000-seat hall')}
        </button>
      </div>
      <div className="hallPreview">
        <svg
          viewBox={[b.x - 0.8, b.y - 0.8, b.w + 1.6, b.d + 1.6].join(' ')}
          aria-label={tr('Seating plan')}
        >
          <rect x={b.x} y={b.y} width={b.w} height={b.d} fill="#faf8f4" />
          <polygon points={pointstr(footprint(stage, l))} fill="#ba9871" />
          <path d={seats.map(shape).join('')} fill={p.materials[o.fabric].color} />
          <path
            d={l.entities.map((e) => (e.type === 'wall' ? outline(e.a, e.b) : '')).join('')}
            fill="none"
            stroke="#393d37"
            strokeWidth=".28"
          />
        </svg>
        <div>
          <strong data-testid="seat-count">{tr('{n} seats', { n: seatCount(o) })}</strong>
          <span>
            {fmt(metrics(p).net, 'm', 2, 1)} · {l.entities.length} {tr('elements')}
          </span>
          <span>
            {tr('Back row height')}　{fmt((o.rows - 1) * o.rise, 'm')}
          </span>
          <svg className="rakePreview" viewBox={`0 0 ${b.d} ${l.height + 1}`}>
            <path d={`M0 ${l.height}h${b.d}M0 .2h${b.d}`} stroke="#8b9087" strokeWidth=".11" />
            <rect x=".2" y={l.height - 0.78} width={b.d * 0.12} height=".78" fill="#ba9871" />
            {seats
              .filter((_, k) => k % (o.seats * o.banks) === 0)
              .map(({ p: [, y], id, z }) => (
                <g key={id} transform={`translate(${y - b.y} ${l.height - z})`}>
                  <rect x={-o.pitch / 2} width={o.pitch} height={z} fill="#bd9e7c" />
                  <path
                    d="M-.28 -.42h.56v-.5"
                    fill="none"
                    strokeWidth=".16"
                    stroke={p.materials[o.fabric].color}
                  />
                </g>
              ))}
          </svg>
        </div>
      </div>
      <div className="hallGrid">
        {field('banks', 'Seat blocks', 2, 6)}
        {field('seats', 'Seats across each block', 4, 19)}
        {field('rows', 'Rows', 4, 40)}
        {field('pitch', 'Row spacing', 0.9, 1.25, 0.01)}
        {field('aisle', 'Aisle width', 1.1, 2.4, 0.05)}
        {field('rise', 'Rise per row', 0, 0.12, 0.01)}
      </div>
      <Pick
        name="Finish"
        values={['Brick', 'Timber', 'Concrete']}
        value={o.finish}
        onChange={(finish) => edit({ ...o, finish })}
      />
      <Pick
        name="Upholstery"
        values={['Paprika', 'Midnight', 'Olive wool']}
        value={p.materials[o.fabric].name}
        onChange={(v) =>
          edit({ ...o, fabric: v === 'Paprika' ? 'rust' : v === 'Midnight' ? 'ink' : 'olive' })
        }
      />
      <p>
        {tr(
          'Chairs are numbered by row, block and seat. Check the three saved views and section. Raised decks are conceptual. Walk and floor routes assume a flat floor.',
        )}
      </p>
    </>
  )
}
