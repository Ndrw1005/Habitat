import { useState, useMemo, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, Crosshair, Camera, Download, RotateCcw, Save } from 'lucide-react'
import { tr } from '../locale'
import { commit, useStore, set } from '../store'
import { type Level, type Item, type P, type Project, fmt, round, elevation } from '../model/schema'
import {
  type SightOptions,
  type Study,
  chairs,
  defaultSight,
  seatView,
  sightCSV,
} from '../model/sightlines'
import { dist, clamp, bounds, footprint, lerp } from '../model/geometry'
import { download } from '../io/download'
import { Check, Input, Range } from './Sidebars'

import { SightReport, HeightChart, labels, colors, outputReport } from './SightReport'
const model = colors[2],
  focus = '#3454bb'
const seatLabel = (seat: Item, index: number) => seat.name.trim() || tr('Chair {n}', { n: index + 1 })
function useStudy(level: Level, options: SightOptions, selected: number) {
  const count = useRef(0)
  const worker = useRef<Worker>(undefined)
  const [study, result] = useState<Study>()
  const [pending, wait] = useState(true),
    [error, fail] = useState(false)
  useEffect(() => {
    const w = new Worker(new URL('../scene/sight.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      if (data.id !== count.current) return
      result(data.study)
      fail(!!data.error)
      wait(false)
    }
    w.onerror = () => {
      fail(true)
      wait(false)
    }
    w.postMessage({ level })
    return () => w.terminate()
  }, [level])
  useEffect(() => {
    const id = ++count.current
    wait(true)
    const timer = window.setTimeout(() => worker.current?.postMessage({ id, options, selected }), 55)
    return () => window.clearTimeout(timer)
  }, [level, options, selected])
  return { study, pending, error }
}

type DiagramProps = {
  level: Level
  seats: Item[]
  options: SightOptions
  study?: Study
  selected: number
  units: Project['units']
}
function SeatMap({
  level,
  options,
  seats,
  study,
  selected,
  choose,
  targeting,
  mark,
}: DiagramProps & { targeting: boolean; mark: (p: P) => void; choose: (n: number) => void }) {
  const { target } = options
  const context = useMemo(() => {
    const parts = level.entities.filter(
      (e) =>
        e.type === 'wall' ||
        (e.type === 'item' && ['block', 'deck', 'column', 'mass', 'screen', 'desk'].includes(e.kind)),
    )
    const outlines = parts.map((e) => ({ e, ring: footprint(e, level) }))
    return { outlines, all: [...outlines.flatMap((x) => x.ring), ...seats.map((s) => s.p)] }
  }, [level, seats])
  const b = bounds([...context.all, target])
  const size = Math.max(3, b.w, b.d),
    margin = 0.055 * size
  const paths = ['', '', '']
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i],
      hit = study?.seats[i]?.hit
    const k = hit ? (hit.person ? 1 : 2) : 0
    const r = Math.min(s.w, s.d) * 0.39
    paths[k] +=
      'M' +
      s.p.join(' ') +
      'm-' +
      r +
      ' 0a' +
      r +
      ' ' +
      r +
      ' 0 1 0 ' +
      2 * r +
      ' 0a' +
      r +
      ' ' +
      r +
      ' 0 1 0 -' +
      2 * r +
      ' 0'
  }
  const source = seats[selected].p
  const hit = study?.seats[selected]?.hit
  const cut = hit ? lerp(source, target, hit.t) : target
  const line = (a: P, b: P, c: string, dashed = false) => (
    <line
      x1={a[0]}
      y1={a[1]}
      x2={b[0]}
      y2={b[1]}
      stroke={c}
      strokeWidth={2.1}
      vectorEffect="non-scaling-stroke"
      strokeDasharray={dashed ? '4 3' : undefined}
    />
  )
  const pin = Math.max(0.18, size * 0.012)
  return (
    <svg
      className="sightPlan"
      data-testid="seat-map"
      role="img"
      aria-label={tr('Sightline plan')}
      viewBox={[b.x - margin, b.y - margin, b.w + 2 * margin, b.d + 2 * margin].join(' ')}
      style={{ cursor: targeting ? 'crosshair' : 'pointer' }}
      onClick={(e) => {
        const matrix = e.currentTarget.getScreenCTM()
        if (!matrix) return
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
        const p: P = [round(clamp(pt.x, -10000, 10000)), round(clamp(pt.y, -10000, 10000))]
        if (targeting) mark(p)
        else {
          let best = 0
          for (let i = 1; i < seats.length; i++)
            if (dist(p, seats[i].p) < dist(p, seats[best].p)) best = i
          choose(best)
        }
      }}
    >
      {context.outlines.map(({ e, ring }) => (
        <polygon
          key={e.id}
          points={ring.join(' ')}
          fill={
            e.type === 'wall'
              ? '#535950'
              : e.type === 'item' && e.kind === 'deck'
                ? '#e4dfd2'
                : '#c4c5ba'
          }
          stroke="#989989"
          strokeWidth=".5"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {paths.map((d, i) => (
        <path key={i} fill={study ? colors[i] : '#b6b8b4'} d={d} />
      ))}
      {line(source, target, 'white')}
      {hit && line(cut, target, model, true)}
      {line(source, cut, focus)}
      {hit && (
        <circle
          cx={cut[0]}
          cy={cut[1]}
          r={pin * 0.65}
          fill={model}
          stroke="white"
          strokeWidth={pin * 0.2}
        />
      )}
      <circle
        cx={source[0]}
        cy={source[1]}
        r={pin}
        fill={focus}
        stroke="white"
        strokeWidth={pin * 0.23}
      />
      <g
        transform={'translate(' + target.join(' ') + ') scale(' + pin + ')'}
        fill="white"
        stroke="#202722"
        strokeWidth={0.22}
      >
        <circle r={1.08} />
        <path d="M-1.6 0H1.6M0 -1.6V1.6" />
      </g>
    </svg>
  )
}

function Profile({ options, seats, study, selected, units }: DiagramProps) {
  const seat = seats[selected],
    origin = seat.z + options.eye
  const h = Math.max(2.4, origin + 0.6, options.height + 0.4),
    bottom = Math.min(0, seat.z - 0.12)
  const y = (z: number) => 132 - ((clamp(z, bottom, h) - bottom) / (h - bottom)) * 112
  const x = (s: number) => 46 + 540 * s
  const hit = study?.seats[selected]?.hit
  const t = hit?.t ?? 1,
    at = y(origin + (options.height - origin) * t)
  return (
    <svg className="sightProfile" viewBox="0 0 622 162" aria-label={tr('Sightline section')} role="img">
      {[0, 0.5, 1].map((f) => (
        <line
          key={f}
          x1={x(0)}
          x2={x(1)}
          y1={20 + 112 * f}
          y2={20 + 112 * f}
          stroke="#deded6"
          strokeDasharray={f === 1 ? '' : '3 3'}
        />
      ))}
      {study?.profile.map(({ from, to, top, bottom, person, id }, i) => (
        <rect
          key={i}
          x={x(from)}
          width={Math.max(1, x(to) - x(from))}
          y={y(top)}
          height={y(bottom) - y(top)}
          rx={person ? 2 : 0}
          fill={id === hit?.id && person === hit.person ? model : person ? '#dbac71' : '#bdbfb5'}
        />
      ))}
      <path d={'M46 ' + y(origin) + ' L' + x(t) + ' ' + at} stroke={focus} strokeWidth="2" />
      {hit && (
        <>
          <path
            d={'M' + x(t) + ' ' + at + ' L586 ' + y(options.height)}
            stroke={model}
            strokeDasharray="4 3"
            strokeWidth="1.7"
          />
          <circle cx={x(t)} cy={at} r={4} stroke="white" fill={model} />
        </>
      )}
      <circle cx={46} cy={y(origin)} r={4.5} fill={focus} stroke="white" />
      <circle cx={586} cy={y(options.height)} r={4.5} fill="#202722" stroke="white" />
      <g fill="#434942" fontSize={12} fontWeight="600">
        <text x={8} y={13}>
          {tr('Eye')} · {fmt(origin, units)}
        </text>
        <text x={615} y={13} textAnchor="end">
          {tr('Target')} · {fmt(options.height, units)}
        </text>
        <text x={311} y={151} textAnchor="middle">
          {tr('Horizontal run')} · {fmt(dist(seat.p, options.target), units)}
        </text>
      </g>
    </svg>
  )
}

export function Sightlines() {
  const { p, i } = useStore()
  const [floor, pick] = useState(i)
  const l = p.levels[floor]
  const seats = useMemo(() => chairs(l), [l])
  return (
    <>
      <div className="sightTop">
        <select
          aria-label={tr('Level')}
          value={floor}
          onChange={(e) => pick(Number(e.currentTarget.value))}
        >
          {p.levels.map((level, i) => (
            <option key={level.id} value={i}>
              {level.name}
            </option>
          ))}
        </select>
        <span>{tr('{n} seats', { n: seats.length })}</span>
      </div>
      {seats.length ? (
        <StudyPanel key={l.id} seats={seats} level={l} floor={floor} />
      ) : (
        <p>{tr('Place chairs on this level or try the Assembly hall template to compare views.')}</p>
      )}
    </>
  )
}

function StudyPanel({ level, seats, floor }: { level: Level; seats: Item[]; floor: number }) {
  const { p, sel } = useStore()
  const [options, change] = useState(() => level.sightline ?? defaultSight(level))
  const [selected, choose] = useState(() => {
    const pick = seats.findIndex((e) => sel.includes(e.id))
    return pick >= 0 ? pick : Math.floor(seats.length * 0.76)
  })
  const [targeting, aim] = useState(false)
  const { study, pending, error } = useStudy(level, options, selected)
  const update = (patch: Partial<SightOptions>) => change({ ...options, ...patch })
  const { units } = p
  const diagram = { level, seats, options, selected, study, units }
  const counts = [0, 0, 0]
  let empty = 0
  for (const row of study?.seats ?? []) {
    counts[row.hit ? (row.hit.person ? 1 : 2) : 0]++
    if (!row.empty) empty++
  }
  const seat = seats[selected],
    row = study?.seats[selected],
    hit = row?.hit
  const blocker = hit && level.entities.find((e) => e.id === hit.id)
  const ready = !!study && !error && !pending
  const best = study?.heights.reduce((a, b) => (a.count >= b.count ? a : b))
  const first = study?.heights[1],
    last = study?.heights.at(-1)
  const root = useRef<HTMLDivElement>(null)
  const status = hit
    ? tr(hit.person ? 'Audience at {name}' : 'Blocked by {name}', { name: blocker?.name ?? '—' })
    : tr('Clear view')
  const report = (png: boolean) =>
    outputReport(root.current!, p.name + ' ' + seatLabel(seat, selected) + ' sightlines', png)
  const saved = JSON.stringify(level.sightline) === JSON.stringify(options)
  const save = (camera: boolean) => {
    const updated = {
      ...p,
      levels: p.levels.map((l) => (l === level ? { ...l, sightline: options } : l)),
    }
    const v = seatView(
      seat,
      options,
      elevation(p, floor),
      tr('Seat · {seat}', { seat: seatLabel(seat, selected) }),
    )
    if (camera) updated.views = [...p.views, v]
    if (commit(updated, [], floor) && camera)
      set({
        dialog: null,
        view: v,
        fov: v.fov,
        right: 'view',
        mode: '3D',
        tool: 'select',
        ortho: false,
        walking: false,
        cut: null,
        isolated: false,
        explode: false,
      })
  }
  const advance = () => {
    if (!study) return
    for (let i = 1; i < seats.length; i++) {
      const index = (selected + i) % seats.length
      if (study.seats[index].hit) {
        choose(index)
        return
      }
    }
  }
  const offset = (direction: number) => choose((selected + seats.length + direction) % seats.length)
  const locate = (key: string) => {
    const query = key.trim().toUpperCase().replace(/[-–—]/g, '')
    const index = seats.findIndex(
      (e, i) => seatLabel(e, i).toUpperCase().replace(/[-–—]/g, '') === query,
    )
    if (index >= 0) choose(index)
    return index >= 0
  }
  return (
    <>
      <div ref={root} className="sightGrid" aria-busy={pending}>
        <div className="sightFigures">
          <div className="sightTotals">
            <strong data-testid="visible-seats">{study ? counts[0] + ' / ' + seats.length : '…'}</strong>
            <span>{tr('Clear view')}</span>
            <span>
              {tr('Empty room')} <b>{study ? empty : '…'}</b>
            </span>
          </div>
          <div className="sightMeter">
            {counts.map((c, k) => (
              <div key={k} style={{ width: (100 * c) / seats.length + '%', background: colors[k] }} />
            ))}
          </div>
          <div className="sightLegend">
            {labels.map((s, k) => (
              <span key={s}>
                <i style={{ background: colors[k] }} />
                {tr(s)} <b>{counts[k]}</b>
              </span>
            ))}
            <button
              className="jumpBlocked"
              disabled={!ready || counts[1] + counts[2] <= Number(!!hit)}
              onClick={advance}
            >
              {tr('Next blocked seat')} <ChevronRight />
            </button>
          </div>
          <SeatMap
            {...diagram}
            choose={choose}
            targeting={targeting}
            mark={(target) => {
              update({ target })
              aim(false)
            }}
          />
          <div className="sightCaption">
            <span>
              {tr(
                targeting
                  ? 'Click the plan to place the target.'
                  : 'Click the plan to inspect the nearest chair.',
              )}
            </span>
            <span>{tr('Vertical scale varies.')}</span>
          </div>
          <Profile {...diagram} />
          {study && (
            <SightReport
              {...{ p, floor, study, counts, empty, options, selected, status }}
              seat={seatLabel(seat, selected)}
            />
          )}
        </div>
        <div className="sightControls">
          <div className="sightChooser">
            <button title={tr('Previous seat')} onClick={() => offset(-1)}>
              <ChevronLeft />
            </button>
            <input
              key={selected}
              aria-label={tr('Seat name')}
              defaultValue={seatLabel(seat, selected)}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              onBlur={(e) => {
                locate(e.currentTarget.value)
                e.currentTarget.value = seatLabel(seat, selected)
              }}
            />
            <button title={tr('Next seat')} onClick={() => offset(1)}>
              <ChevronRight />
            </button>
          </div>
          <div className="sightResult" role="status">
            {error ? (
              tr('Could not calculate sightlines.')
            ) : !row ? (
              tr('Calculating…')
            ) : (
              <>
                <b>{status}</b>
                {hit && <span> · {fmt(hit.t * row.distance, units)}</span>}
                <div>
                  {tr('View distance')} {fmt(row.distance, units)} · {round(row.pitch, 1)}°
                </div>
              </>
            )}
          </div>
          <div className="sightActions">
            <button
              className={targeting ? 'active' : ''}
              aria-pressed={targeting}
              onClick={() => aim(!targeting)}
            >
              <Crosshair />
              {tr('Set target on plan')}
            </button>
            <button
              title={tr('Reset study')}
              onClick={() => {
                change(defaultSight(level))
                aim(false)
              }}
            >
              <RotateCcw />
            </button>
          </div>
          {(['Target X', 'Target Y'] as const).map((name, i) => (
            <Input
              key={name}
              name={name}
              unit={units}
              value={options.target[i]}
              onChange={(value: number) => {
                if (!Number.isFinite(value)) return
                const target: P = [...options.target]
                target[i] = clamp(value, -10000, 10000)
                update({ target })
              }}
            />
          ))}
          <Input
            name="Target height"
            unit={units}
            value={options.height}
            onChange={(height: number) =>
              Number.isFinite(height) && update({ height: clamp(height, 0, 100) })
            }
          />
          {best && study && last && first && (
            <div className="sightHeight">
              <div>
                <span>{tr('Clear seats by target height')}</span>
                <span>0–{seats.length}</span>
              </div>
              <label>
                <HeightChart {...{ study, units }} height={options.height} />
                <input
                  type="range"
                  aria-label={tr('Explore target heights')}
                  min={0}
                  max={last.height}
                  step={first.height}
                  value={Math.min(last.height, options.height)}
                  onChange={(e) => update({ height: Number(e.currentTarget.value) })}
                />
              </label>
              <button disabled={!ready} onClick={() => update({ height: best.height })}>
                {tr('Lowest height with most views')} · {fmt(best.height, units)} · {best.count}
              </button>
            </div>
          )}
          <Range
            name="Eye height"
            min={0.75}
            max={1.6}
            step={0.01}
            unit=" m"
            value={options.eye}
            onChange={(eye) => update({ eye })}
          />
          <Check
            name="Include audience"
            value={options.occupied}
            onChange={(occupied) => update({ occupied })}
          />
          {options.occupied && (
            <>
              <Range
                name="Above eye level"
                min={5}
                max={25}
                unit=" cm"
                value={options.crown * 100}
                onChange={(v) => update({ crown: v / 100 })}
              />
              <Range
                name="Audience radius"
                min={6}
                max={18}
                step={0.5}
                unit=" cm"
                value={options.radius * 100}
                onChange={(v) => update({ radius: v / 100 })}
              />
            </>
          )}
          <button
            className="wide primary"
            disabled={!ready || !row || row.distance < 0.01}
            onClick={() => save(true)}
          >
            <Camera />
            {tr('Save seat camera')}
          </button>
          <div className="sightActions">
            <button disabled={saved || !ready} onClick={() => save(false)}>
              <Save />
              {tr(saved ? 'Saved' : 'Save study')}
            </button>
            <button
              disabled={!ready}
              onClick={() =>
                study &&
                download(
                  sightCSV(level, options, study.seats),
                  p.name + ' sightlines.csv',
                  'text/csv;charset=utf-8',
                )
              }
            >
              <Download />
              {tr('Sightlines CSV')}
            </button>
          </div>
          <div className="sightActions">
            <button disabled={!ready} onClick={() => report(false)}>
              {tr('Report SVG')}
            </button>
            <button disabled={!ready} onClick={() => report(true)}>
              {tr('Report PNG')}
            </button>
          </div>
        </div>
      </div>
      <p className="sightNote">
        {tr(
          'One ray per chair on this level. Target height is above the floor, eye height above the chair base. Audience cylinders appear only in the study. Saving a camera also saves the study.',
        )}
      </p>
    </>
  )
}
