import { useMemo, useState } from 'react'
import { Columns2 } from 'lucide-react'
import { tr } from '../locale'
import { materialName } from '../locale/names'
import { commit, notify, set, useStore } from '../store'
import { type Project, type Wall, type Opening, windowStyles, round, fmt } from '../model/schema'
import { assembly, partRing } from '../model/openings'
import { bounds } from '../model/geometry'
import {
  facadeHosts,
  initialArray,
  facadeProposal,
  insertRows,
  rhythms,
  type ArrayRow,
  type ArraySettings,
} from '../model/facade'
import { Check, Input, Pick, Range } from './Sidebars'

function Aperture({ o, row, p, fresh }: { o: Opening; row: ArrayRow; p: Project; fresh: boolean }) {
  const x = (row.reverse ? 1 - o.u : o.u) * row.span
  return (
    <g
      transform={
        'translate(' + x + ' ' + (row.limit - o.z) + ') scale(' + (row.reverse ? -1 : 1) + ' -1)'
      }
    >
      <rect x={-o.w / 2} width={o.w} height={o.h} fill="white" />
      {assembly({ ...o, open: 0, shade: undefined }, row.wall.t).map((part, i) => {
        const b = bounds(partRing(part))
        return (
          <rect
            key={i}
            x={b.x}
            y={part.base}
            width={b.w}
            height={part.h}
            fill={
              part.role === 'glass'
                ? fresh
                  ? '#8fcec1'
                  : '#cbd4d8'
                : (p.materials[part.mat]?.color ?? '#5b6263')
            }
          />
        )
      })}
      {fresh && (
        <rect
          x={-o.w / 2}
          width={o.w}
          height={o.h}
          fill="none"
          stroke="#157861"
          vectorEffect="non-scaling-stroke"
          strokeWidth={1.7}
        />
      )}
    </g>
  )
}
function Elevation({ row, p, toggle }: { row: ArrayRow; p: Project; toggle: (id: string) => void }) {
  const { span, limit, reverse } = row
  return (
    <div className="bayRow">
      <div>
        <b>{row.level.name}</b>{' '}
        <span>
          {fmt(span, p.units)} × {fmt(limit, p.units)} · {tr('{n} new', { n: row.added.length })}
        </span>
      </div>
      <svg
        viewBox={'0 0 ' + span + ' ' + limit}
        role="img"
        aria-label={tr('Window layout on {name}', { name: row.level.name })}
      >
        <rect width={span} height={limit} fill={p.materials[row.wall.mat].color} opacity=".23" />
        {row.obstacles.map(({ a, b, bottom, top }, i) => (
          <rect
            key={i}
            x={reverse ? span - b : a}
            y={limit - top}
            width={b - a}
            height={top - bottom}
            fill="#444a45"
            opacity=".5"
          />
        ))}
        {row.existing.map((o) => (
          <Aperture key={o.id} {...{ o, row, p }} fresh={false} />
        ))}
        {row.cells.map(({ problem, x, space, o, key, muted }) => (
          <g key={key}>
            <line
              x1={x - space / 2}
              x2={x - space / 2}
              y1="0"
              y2={limit}
              stroke="#86887e"
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
              strokeWidth=".8"
            />
            {!problem && !muted && <Aperture {...{ o, row, p }} fresh />}
            {!problem && muted && (
              <rect
                x={x - o.w / 2}
                y={limit - o.z - o.h}
                width={o.w}
                height={o.h}
                stroke="#676c67"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
                strokeWidth={1.4}
                fill="none"
              />
            )}
            <rect
              x={x - space / 2}
              width={space}
              height={limit}
              fill={problem ? '#db6f3a' : 'transparent'}
              opacity=".13"
              cursor={problem ? 'default' : 'pointer'}
              onClick={() => {
                if (!problem) toggle(key)
              }}
            >
              <title>{problem ? tr(problem) : fmt(o.w, p.units)}</title>
            </rect>
          </g>
        ))}
      </svg>
      <div className="baySwitches">
        {row.cells.map(({ key, problem, muted, o }, j) => (
          <button
            key={key}
            aria-label={tr('{name} · Bay {n}', { name: row.level.name, n: j + 1 })}
            aria-pressed={!muted && !problem}
            title={problem ? tr(problem) : fmt(o.w, p.units)}
            disabled={!!problem}
            onClick={() => toggle(key)}
          >
            {j + 1}
          </button>
        ))}
      </div>
      {row.cells.some((c) => c.problem) && (
        <small>
          {[...new Set(row.cells.map((c) => c.problem).filter(Boolean))].map((k) => tr(k!)).join(' · ')}
        </small>
      )}
    </div>
  )
}
export function Facade() {
  const { p, i, sel } = useStore()
  const w = p.levels[i].entities.find((e) => e.id === sel[0])
  return w?.type === 'wall' ? <ArrayPanel p={p} i={i} wall={w} /> : null
}
function ArrayPanel({ p, i, wall }: { p: Project; i: number; wall: Wall }) {
  const { locked, hidden } = useStore()
  const [s, configure] = useState(() => initialArray(p, i, wall))
  const definitions = p.openingTypes?.filter((t) => t.type === 'window') ?? []
  const [excluded, exclude] = useState(new Set<string>())
  const update = (patch: Partial<ArraySettings>) => configure({ ...s, ...patch })
  const hosts = useMemo(() => facadeHosts(p, i, wall), [p, i, wall])
  const rows = useMemo(() => facadeProposal(hosts, s, excluded), [hosts, s, excluded])
  const added = rows.flatMap((r) => r.added)
  const tooMany = rows.some((r) => r.level.entities.length + r.added.length > 5000)
  const surface = rows.reduce((sum, r) => sum + r.limit * r.span, 0)
  const ratio = rows.reduce((sum, r) => sum + r.windowArea, 0) / surface
  const toggle = (id: string) => {
    const next = new Set(excluded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    exclude(next)
  }
  function apply() {
    if (locked.includes('Openings') || locked.includes('Walls'))
      return notify('Unlock the layer to edit it.')
    const selection = rows.find((r) => r.source)!.added.map((o) => o.id)
    if (commit(insertRows(p, rows), selection.length ? selection : [wall.id]))
      set({ dialog: null, right: 'inspect', hidden: hidden.filter((x) => x !== 'Openings') })
  }
  function style(v: ArraySettings['style']) {
    const h = rows.find((r) => r.source)!.limit
    if (v === 'clerestory') {
      const height = round(Math.min(h * 0.32, 0.62))
      update({ style: v, height, sill: round(h - height - Math.min(0.2, h * 0.1)) })
    } else if (s.style === 'clerestory') {
      const { height, sill } = initialArray(p, i, wall)
      update({ height, sill, style: v })
    } else update({ style: v })
  }
  const u = p.units
  const materials = Object.entries(p.materials).map(([id, m]) => (
    <option key={id} value={id}>
      {materialName(id, m)}
    </option>
  ))
  const valid = added.length && !tooMany
  return (
    <div className="bayLayout">
      <div className="bayPreview">
        <div className="baySummary">
          <div>
            <b data-testid="array-total">{added.length}</b>
            {tr('New windows')}
          </div>
          <div>
            <b>
              {fmt(
                added.reduce((sum, o) => sum + o.w * o.h, 0),
                u,
                2,
              )}
            </b>
            {tr('Added area')}
          </div>
          <div>
            <b>{round(100 * ratio, 1)}%</b>
            {tr('Window / wall area')}
          </div>
        </div>
        <div className="bayStack">
          {[...rows].reverse().map((r) => (
            <Elevation key={r.wall.id} row={r} p={p} toggle={toggle} />
          ))}
        </div>
        <p>
          {tr(
            'Select a bay to omit or restore it. Green windows are new. Orange bays are unavailable. Area uses rough openings across the walls shown.',
          )}
        </p>
      </div>
      <div>
        {definitions.length > 0 && (
          <label className="field">
            <span>{tr('Opening type')}</span>
            <select
              value={s.definition?.id ?? ''}
              onChange={(e) => update({ definition: definitions.find((t) => t.id === e.target.value) })}
            >
              <option value="">{tr('Independent')}</option>
              {definitions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <Pick
          name="Bay pattern"
          value={s.rhythm}
          values={rhythms}
          onChange={(rhythm) => update({ rhythm })}
        />
        <Range
          name="Windows"
          value={s.count}
          min={1}
          max={20}
          onChange={(count) => {
            exclude(new Set())
            update({ count })
          }}
        />
        {!s.definition && (
          <Range
            name="Bay glazing fraction"
            value={s.ratio}
            min={0.15}
            max={0.92}
            step={0.01}
            onChange={(ratio) => update({ ratio })}
          />
        )}
        <Range
          name="Minimum pier"
          value={s.gap}
          min={0.06}
          max={1}
          step={0.02}
          unit=" m"
          onChange={(gap) => update({ gap })}
        />
        {s.definition ? (
          <p>
            {tr(s.definition.style)} · {fmt(s.definition.w, u)} × {fmt(s.definition.h, u)} · {tr('Sill')}{' '}
            {fmt(s.definition.z, u)}
          </p>
        ) : (
          <>
            <Pick name="Window style" value={s.style} values={windowStyles} onChange={style} />
            <Input
              name="Sill height"
              value={s.sill}
              unit={u}
              onChange={(sill) => Number.isFinite(sill) && update({ sill })}
            />
            <Input
              name="Window height"
              value={s.height}
              unit={u}
              onChange={(height) => Number.isFinite(height) && update({ height })}
            />
            <label className="field">
              <span>{tr('Frame finish')}</span>
              <select value={s.mat} onChange={(e) => update({ mat: e.target.value })}>
                {materials}
              </select>
            </label>
            <label className="field">
              <span>{tr('Glazing')}</span>
              <select
                value={s.glazing ?? ''}
                onChange={(e) => update({ glazing: e.target.value || undefined })}
              >
                <option value="">{tr('Default')}</option>
                {materials}
              </select>
            </label>
          </>
        )}
        {['bay', 'casement'].includes(s.definition?.style ?? s.style) && (
          <Check name="Flip projection" value={s.flip} onChange={(flip) => update({ flip })} />
        )}
        {hosts.length > 1 ? (
          <Check name="Align matching levels" value={s.stack} onChange={(stack) => update({ stack })} />
        ) : (
          <p>{tr('No matching wall on another level.')}</p>
        )}
        {tooMany && <p role="alert">{tr('A level would exceed 5,000 objects.')}</p>}
        <button disabled={!valid} className="wide primary" onClick={apply}>
          <Columns2 />
          {tr('Insert windows')}
        </button>
        <p>
          {tr(
            'Check projections and opening travel after insertion. Windows stay individually editable.',
          )}
        </p>
      </div>
    </div>
  )
}
