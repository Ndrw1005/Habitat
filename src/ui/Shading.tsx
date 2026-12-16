import { useState, useMemo, useEffect } from 'react'
import { Check as Tick, Download, Trash2 } from 'lucide-react'
import { tr, isChinese } from '../locale'
import { materialName } from '../locale/names'
import {
  fmt,
  openings,
  walls,
  type Opening,
  type Shade,
  type Wall,
  type Project,
  type Level,
} from '../model/schema'
import {
  cols,
  rows,
  evaluateShade,
  suggestedSide,
  facing,
  sunTable,
  type Season,
} from '../model/shading'
import { solar } from '../model/analysis'
import { openingMarks } from '../model/marks'
import { useStore, set, patch } from '../store'
import { download } from '../io/download'
import { Input, Range, Check } from './Sidebars'
const date = (day: number) =>
  new Date(Date.UTC(2025, 0, day)).toLocaleDateString(isChinese() ? 'zh-TW' : 'en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
const hour = (t: number) => String(Math.floor(t)).padStart(2, '0') + ':' + (t % 1 === 0.25 ? '15' : '45')
type Results = ReturnType<typeof evaluateShade>
function SunMap({ sample, o }: { o: Opening; sample: Results[number]['times'][number] }) {
  const width = o.w - 2 * o.frame
  const height = o.h - (o.type === 'door' ? 1 : 2) * o.frame
  const cells = ['', '', '']
  sample.grid.forEach((v, j) => {
    cells[v] += 'M' + (j % cols) + ' ' + (rows - 1 - Math.floor(j / cols)) + 'h1v1h-1Z'
  })
  return (
    <svg
      className="sunGrid"
      data-testid="sun-grid"
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
    >
      {cells.map((d, j) => (
        <path
          transform={`scale(${width / cols} ${height / rows})`}
          key={j}
          d={d}
          fill={['#495853', '#97bbb7', '#ffbe62'][j]}
        />
      ))}
    </svg>
  )
}
function ShadeProfile({ o, t, s }: { o: Opening; t: number; s: Shade }) {
  const scale = Math.min(170 / (o.h + s.gap + 0.6), 175 / (t + s.depth + 0.1))
  const top = 190 - scale * o.h
  return (
    <svg className="shadeSection" viewBox="0 0 238 210" aria-label={tr('Canopy section')}>
      <defs>
        <pattern
          id="hatchShade"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line stroke="#94938d" strokeWidth="1" y2="6" />
        </pattern>
      </defs>
      <g transform={s.reverse ? 'translate(238 0) scale(-1 1)' : undefined}>
        <rect x={28} y={top} width={t * scale} height={190 - top} fill="#c9dcd9" />
        <path d={`M28 ${top}h${t * scale}v${190 - top}H28z`} stroke="#586b68" fill="none" />
        <rect
          x={28}
          y={9}
          width={t * scale}
          height={Math.max(0, top - 9)}
          fill="url(#hatchShade)"
          stroke="#586b68"
        />
        <rect x={28} y={190} width={t * scale} height={15} fill="url(#hatchShade)" stroke="#586b68" />
        <rect
          x={28 + t * scale}
          y={top - scale * (s.gap + 0.08)}
          width={s.depth * scale}
          height={scale * 0.08}
          fill="#d86337"
        />
        {s.fins && (
          <rect
            x={28 + t * scale}
            y={top - scale * s.gap}
            width={s.depth * scale}
            height={(s.gap + o.h) * scale}
            fill="#d86337"
            opacity=".22"
            stroke="#bd4e26"
            strokeDasharray="4 3"
          />
        )}
        <path
          d={`M${28 + (s.depth + t) * scale} ${top - scale * s.gap}V195`}
          stroke="#9d9c95"
          strokeDasharray="4 4"
        />
      </g>
    </svg>
  )
}
function Study({ o, w, l, p, i }: { o: Opening; w: Wall; l: Level; p: Project; i: number }) {
  const side = suggestedSide(l, w, o)
  const [shade, edit] = useState<Shade>(
    o.shade ?? { depth: 0.85, gap: 0.1, extra: 0.24, mat: 'coal', reverse: side.reverse, fins: false },
  )
  const [incoming, beam] = useState(800)
  const [factor, transmit] = useState(0.5)
  const [study, show] = useState<Season[] | null>()
  const [season, choose] = useState(0)
  const [cursor, time] = useState<number>()
  const reverse = shade.reverse
  const mark = openingMarks(p).get(o.id)!
  useEffect(() => {
    show(undefined)
    time(undefined)
    const worker = new Worker(new URL('../scene/shading.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      show(e.data)
      worker.terminate()
    }
    worker.onerror = () => {
      show(null)
      worker.terminate()
    }
    worker.postMessage({ p, i, id: o.id, reverse })
    return () => worker.terminate()
  }, [p, i, o.id, reverse])
  const data = useMemo(
    () => (study ? evaluateShade(study, o, w.t, shade, incoming, factor) : []),
    [study, o, w.t, shade, incoming, factor],
  )
  const chosen = data[season] ?? data[0]
  const peak =
    chosen?.times.reduce((m, v, j) => (v.unshaded > chosen.times[m].unshaded ? j : m), 24) ?? 24
  const j = cursor ?? peak
  const result = chosen?.times[j]
  const max = Math.max(0.001, ...(chosen?.times.map((v) => v.unshaded) ?? []))
  const orientation = facing(p, w, reverse)
  const percent = (f: number) => Math.round(f * 100) + '%'
  const shadeChange = (v: Partial<Shade>) => edit({ ...shade, ...v })
  function save(value?: Shade) {
    if (patch({ ...o, shade: value })) set({ dialog: null })
  }
  return (
    <div className="shadeStudy">
      <div className="shadeIntro">
        <strong>
          {mark} · {tr(o.style)}
        </strong>
        <span>
          {l.name}　/　{fmt(o.w, p.units)} × {fmt(o.h, p.units)}
        </span>
        <b>
          {tr('Facing')} {orientation.toFixed(1)}°
        </b>
      </div>
      <div className="shadeLayout">
        <div>
          {!study ? (
            <p role="status">
              {tr(study === null ? 'Unable to project shadows.' : 'Projecting shadows…')}
            </p>
          ) : (
            chosen &&
            result && (
              <>
                <div className="shadeDays">
                  {data.map((v, k) => (
                    <button
                      key={k}
                      aria-pressed={k === season}
                      onClick={() => {
                        choose(k)
                        time(undefined)
                      }}
                    >
                      <span>{date(v.day)}</span>
                      <b>{v.after.toFixed(2)} kWh</b>
                    </button>
                  ))}
                </div>
                <div className="shadeMetrics" data-testid="shade-totals">
                  <span>
                    {tr('Without shade')}
                    <b>{chosen.before.toFixed(2)} kWh</b>
                  </span>
                  <span>
                    {tr('With shade')}
                    <b>{chosen.after.toFixed(2)} kWh</b>
                  </span>
                  <span>
                    {tr('Reduction')}
                    <b>{chosen.before > 0 ? percent(1 - chosen.after / chosen.before) : '—'}</b>
                  </span>
                </div>
                <div className="shadePreview">
                  <div>
                    <SunMap o={o} sample={result} />
                    <small>
                      {tr('Sunlit aperture')} · {percent(result.lit)}
                    </small>
                  </div>
                  <div>
                    <ShadeProfile o={o} t={w.t} s={shade} />
                    <small>{tr('Canopy section')}</small>
                  </div>
                </div>
                <div className="shadeLegend">
                  <span>
                    <i />
                    {tr('Existing shadow')}
                  </span>
                  <span>
                    <i />
                    {tr('New shadow')}
                  </span>
                  <span>
                    <i />
                    {tr('Direct sun')}
                  </span>
                </div>
                <div className="shadeSummary">
                  <b>
                    {hour(result.time)}　{tr('Solar time')}
                  </b>
                  <span>
                    {tr('Altitude')} {solar(p, result.time, chosen.day).altitude.toFixed(1)}°　{' '}
                    {result.shaded.toFixed(2)} kW
                  </span>
                </div>
                <div
                  className="solarHistogram"
                  onPointerMove={(e) => {
                    if (e.buttons === 1) {
                      const b = e.currentTarget.getBoundingClientRect()
                      time(Math.min(47, Math.max(0, Math.floor((48 * (e.clientX - b.left)) / b.width))))
                    }
                  }}
                >
                  {chosen.times.map((v, k) => (
                    <button
                      key={k}
                      aria-label={hour(v.time)}
                      title={hour(v.time)}
                      onClick={() => time(k)}
                      aria-pressed={j === k}
                      tabIndex={j === k ? 0 : -1}
                      onKeyDown={(e) => {
                        if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
                          e.preventDefault()
                          const n = (48 + j + (e.key === 'ArrowRight' ? 1 : -1)) % 48
                          time(n)
                          ;(e.currentTarget.parentElement?.children[n] as HTMLElement).focus()
                        }
                      }}
                    >
                      <i style={{ height: (100 * v.unshaded) / max + '%' }} />
                      <i style={{ height: (100 * v.shaded) / max + '%' }} />
                    </button>
                  ))}
                </div>
                <div className="shadeHours">
                  {[0, 6, 12, 18, 24].map((n) => (
                    <small key={n}>{n}</small>
                  ))}
                </div>
                <p>
                  {tr(
                    'Select a half hour. Gold shows estimated direct gain. Green shows the portion blocked by this proposal. All other geometry stays in both cases.',
                  )}
                </p>
                {chosen.before < 0.0001 && (
                  <p role="status">
                    {tr('No direct gain in this case. Check the side, date and obstructions.')}
                  </p>
                )}
              </>
            )
          )}
        </div>
        <div className="shadeForm">
          <Check name="Reverse side" value={reverse} onChange={(reverse) => shadeChange({ reverse })} />
          {side.ambiguous && <p>{tr('Both sides look alike in plan. Check the facing direction.')}</p>}
          <Range
            name="Projection"
            unit={p.units}
            value={shade.depth * (p.units === 'ft' ? 1 / 0.3048 : 1)}
            min={0.05 * (p.units === 'ft' ? 1 / 0.3048 : 1)}
            max={5 * (p.units === 'ft' ? 1 / 0.3048 : 1)}
            step={p.units === 'ft' ? 0.05 / 0.3048 : 0.05}
            onChange={(v) =>
              shadeChange({
                depth: Math.min(
                  5,
                  Math.max(0.05, Math.round(100 * v * (p.units === 'ft' ? 0.3048 : 1)) / 100),
                ),
              })
            }
          />
          <Input
            name="Above opening"
            value={shade.gap}
            unit={p.units}
            onChange={(gap) => shadeChange({ gap: Math.min(3, Math.max(0, gap)) })}
          />
          <Input
            name="Side extension"
            value={shade.extra}
            unit={p.units}
            onChange={(extra) => shadeChange({ extra: Math.min(3, Math.max(0, extra)) })}
          />
          <Check name="Vertical fins" value={shade.fins} onChange={(fins) => shadeChange({ fins })} />
          <label className="field">
            <span>{tr('Shade finish')}</span>
            <select
              aria-label={tr('Shade finish')}
              value={shade.mat}
              onChange={(e) => shadeChange({ mat: e.target.value })}
            >
              {Object.entries(p.materials)
                .filter(([, m]) => m.opacity === 1)
                .map(([k, m]) => (
                  <option key={k} value={k}>
                    {materialName(k, m)}
                  </option>
                ))}
            </select>
          </label>
          <h4>{tr('Direct gain assumptions')}</h4>
          <Range
            name="Normal beam"
            value={incoming}
            unit=" W/m²"
            min={0}
            max={1200}
            step={25}
            onChange={beam}
          />
          <Range name="Gain factor" min={0} max={1} step={0.01} value={factor} onChange={transmit} />
          <p>
            {tr(
              'Constant beam × incidence × sunlit area × gain factor. Half-hour samples at the closed wall opening. Includes terrain and modeled shade. Excludes trees, weather, diffuse light and reflections. For design comparisons only.',
            )}
          </p>
          <p>
            {tr('Check clearances to moving panels, projecting bays, roofs and floors before applying.')}
          </p>
        </div>
      </div>
      <div className="terrainFoot">
        <button
          disabled={!data.length}
          onClick={() =>
            download(sunTable(data, incoming, factor), p.name + '-' + mark + '-sun.csv', 'text/csv')
          }
        >
          <Download />
          {tr('Export study CSV')}
        </button>
        {o.shade && (
          <button onClick={() => save()}>
            <Trash2 />
            {tr('Remove shade')}
          </button>
        )}
        <button className="primary" onClick={() => save(shade)}>
          <Tick />
          {tr('Apply sunshade')}
        </button>
      </div>
    </div>
  )
}
export function Shading() {
  const { p, i, sel } = useStore(),
    l = p.levels[i]
  const o = openings(l).find((v) => v.id === sel[0])
  const w = walls(l).find((v) => v.id === o?.host)
  return o && w ? <Study o={o} w={w} l={l} i={i} p={p} /> : <p>{tr('Select a door or window.')}</p>
}
