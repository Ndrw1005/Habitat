import { useState, useMemo } from 'react'
import { Check, LocateFixed, Download } from 'lucide-react'
import { register, automatic, setMarks } from '../model/marks'
import { fmt, openings, walls, type Project } from '../model/schema'
import { straightGap } from '../model/motion'
import { materialName } from '../locale/names'
import { tr } from '../locale'
import { commit, level, select, set, switchMode, useStore } from '../store'
import { schedules } from '../io/exchange'
import { download } from '../io/download'
import { OpeningDetail } from './OpeningDetail'

function members(p: Project) {
  const entries = new Map(register(p).rows.map((q) => [q.id, q]))
  return p.levels.flatMap((l, i) => {
    const hosts = new Map(walls(l).map((w) => [w.id, w]))
    return openings(l).map((o) => {
      const entry = entries.get(o.id)!
      const auto = automatic(o.type, entry.serial)
      const mark = entry.mark || auto
      const t = hosts.get(o.host)!.t
      return {
        o,
        auto,
        mark,
        t,
        i,
        l,
        family: p.openingTypes?.find((t) => t.id === o.typeId)?.name ?? '',
        finish: materialName(o.mat, p.materials[o.mat]),
        serial: entry.serial,
      }
    })
  })
}
type Member = ReturnType<typeof members>[number]
function MarkEditor({
  item,
  save,
  blocked,
}: {
  item: Member
  save: (s: string) => void
  blocked: boolean
}) {
  const [text, update] = useState(item.mark)
  return (
    <>
      <label className="field">
        <span>{tr('Drawing mark')}</span>
        <input
          value={text}
          maxLength={12}
          disabled={blocked}
          onChange={(e) => update(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) save(text)
          }}
        />
      </label>
      <div className="row">
        <button disabled={blocked || item.auto === item.mark} onClick={() => save('')}>
          {tr('Restore {mark}', { mark: item.auto })}
        </button>
        <button className="primary" disabled={blocked || text === item.mark} onClick={() => save(text)}>
          <Check />
          {tr('Save mark')}
        </button>
      </div>
    </>
  )
}
export function OpeningRegister() {
  const { p, sel, locked, hidden } = useStore()
  const all = useMemo(() => members(p), [p])
  const [q, search] = useState('')
  const [story, floor] = useState('')
  const [kind, filter] = useState('')
  const [order, sort] = useState('model')
  const [id, pick] = useState(sel[0] || '')
  const [feedback, report] = useState('')
  const [batch, toggle] = useState(false)
  const [prefix, edit] = useState('A-')
  const [start, number] = useState('1')
  const items = all.filter(
    (v) =>
      (!story || v.l.id === story) &&
      (!kind || v.o.type === kind) &&
      [v.mark, v.l.name, v.o.name, v.family, v.finish, tr(v.o.style), tr(v.o.type)].some((s) =>
        s.toLowerCase().includes(q.toLowerCase().trim()),
      ),
  )
  if (order === 'mark') items.sort((a, b) => a.mark.localeCompare(b.mark, undefined, { numeric: true }))
  if (order === 'size') items.sort((a, b) => a.o.w - b.o.w || a.o.h - b.o.h)
  const current = items.find((v) => v.o.id === id) || items[0]
  const blocked = locked.includes('Openings')
  const codes = items.map((_, j) => prefix + String(Number(start) + j).padStart(2, '0'))
  const dim = (x: number) => fmt(x, p.units)
  function apply(changes: Map<string, string>) {
    try {
      const next = setMarks(p, changes)
      if (commit(next)) {
        report('')
        toggle(false)
        if (q) search('')
      }
    } catch (e) {
      report(tr((e as Error).message))
    }
  }
  function focus(row: Member) {
    set({
      dialog: null,
      focus: false,
      showRight: true,
      hidden: hidden.filter((l) => !['Walls', 'Openings'].includes(l)),
      ...(window.innerWidth < 990 ? { showLeft: false } : {}),
    })
    switchMode('Plan')
    level(row.i)
    select([row.o.id])
  }
  const o = current?.o
  return (
    <div className="registerPane">
      <div className="registerTools">
        <input
          type="search"
          placeholder={tr('Search mark, name or finish')}
          value={q}
          onChange={(e) => {
            search(e.target.value)
            report('')
          }}
        />
        <select value={story} aria-label={tr('Filter level')} onChange={(e) => floor(e.target.value)}>
          <option value="">{tr('All levels')}</option>
          {p.levels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <select aria-label={tr('Filter category')} value={kind} onChange={(e) => filter(e.target.value)}>
          <option value="">{tr('Openings')}</option>
          <option value="door">{tr('Doors')}</option>
          <option value="window">{tr('Windows')}</option>
        </select>
        <select aria-label={tr('Register order')} value={order} onChange={(e) => sort(e.target.value)}>
          <option value="model">{tr('Model order')}</option>
          <option value="mark">{tr('Drawing mark')}</option>
          <option value="size">{tr('Width')}</option>
        </select>
      </div>
      <div className="registerGrid">
        <div className="registerIndex">
          <div className="registerCaption">
            <span>
              {items.length} / {all.length} · {dimArea(items, p)}
            </span>
            <button
              aria-pressed={batch}
              disabled={blocked || !items.length}
              onClick={() => {
                toggle(!batch)
                report('')
              }}
            >
              {tr('Number visible rows')}
            </button>
          </div>
          {batch && (
            <div className="batchEditor">
              <label>
                {tr('Prefix')}
                <input
                  aria-label={tr('Prefix')}
                  maxLength={10}
                  value={prefix}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <label>
                {tr('Start at')}
                <input
                  type="number"
                  min="0"
                  max="999999"
                  value={start}
                  onChange={(e) => number(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={blocked || !items.length || !/^\d{1,6}$/.test(start)}
                onClick={() => apply(new Map(items.map((v, j) => [v.o.id, codes[j]])))}
              >
                {tr('Apply {count} marks', { count: items.length })}
              </button>
            </div>
          )}
          <div className="registerRows">
            {!items.length && (
              <p>{tr(all.length ? 'No matching openings.' : 'Place a door or window to begin.')}</p>
            )}
            {items.map((v, j) => (
              <button
                key={v.o.id}
                data-opening-mark={v.mark}
                aria-pressed={v === current}
                onClick={() => {
                  pick(v.o.id)
                  report('')
                }}
              >
                <span>
                  <b>{v.mark}</b>
                  {batch && <small>{codes[j]}</small>}
                </span>
                <span>
                  {v.o.name}
                  <small>{v.family ? v.l.name + ' · ' + v.family : v.l.name}</small>
                </span>
                <span>
                  {tr(v.o.style)}
                  <small>{v.finish}</small>
                </span>
                <span>
                  {dim(v.o.w)} × {dim(v.o.h)}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="registerDetail">
          {current && o && (
            <>
              <div className="registerCaption">
                <strong>{current.mark}</strong>
                <button disabled={blocked} onClick={() => focus(current)}>
                  <LocateFixed />
                  {tr('Locate in plan')}
                </button>
              </div>
              {current.family && (
                <div className="field">
                  <span>{tr('Opening type')}</span>
                  <b>{current.family}</b>
                </div>
              )}
              <OpeningDetail o={o} p={p} t={current.t} />
              <div className="field">
                <span>{tr('Sill')}</span>
                <b>{dim(o.z)}</b>
              </div>
              <div className="field">
                <span>{tr('Head height')}</span>
                <b>{dim(o.z + o.h)}</b>
              </div>
              {o.type === 'door' && (
                <div className="field">
                  <span>{tr('At full travel')}</span>
                  <b>{dim(straightGap(o, current.t, 1).width)}</b>
                </div>
              )}
              {!batch && (
                <MarkEditor
                  key={o.id + ':' + current.mark}
                  item={current}
                  save={(s) => {
                    pick(o.id)
                    apply(new Map([[o.id, s]]))
                  }}
                  blocked={blocked}
                />
              )}
              <p>
                {tr(
                  blocked
                    ? 'Unlock Openings to select or rename them.'
                    : batch
                      ? 'Numbers follow the current filters and order. Preview the new marks in orange before applying.'
                      : 'Automatic marks stay with each opening. Use a unique mark of up to 12 characters. Clear the field to restore the automatic mark.',
                )}
              </p>
            </>
          )}
        </div>
      </div>
      {feedback && (
        <p className="registerAlert" role="alert">
          {feedback}
        </p>
      )}
      <div className="registerFoot">
        <span>{tr('Saved marks appear on floor plans, schedules and DXF.')}</span>
        <button
          className="primary"
          disabled={!items.length}
          onClick={() =>
            download(
              schedules(p, new Set(items.map((v) => v.o.id))),
              p.name + '-openings.csv',
              'text/csv',
            )
          }
        >
          <Download />
          {tr('Export visible rows')}
        </button>
      </div>
    </div>
  )
}
function dimArea(items: Member[], p: Project) {
  return fmt(
    items.reduce((n, v) => n + v.o.w * v.o.h, 0),
    p.units,
    2,
  )
}
