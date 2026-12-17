import { useEffect, useState, useRef } from 'react'
import { ArrowUpRight, Copy, Download, Upload } from 'lucide-react'
import { useStore, get, choose, commit, notify, patch, set } from '../store'
import { type OpeningType, openings, fmt, windowStyles, doorStyles } from '../model/schema'
import {
  addType,
  makeType,
  applyType,
  typeIn,
  exportType,
  importType,
  instances,
  labels,
  overrides,
  reviseType,
} from '../model/openingTypes'
import { tr } from '../locale'
import { materialName } from '../locale/names'
import { makeOpening } from '../model/catalog'
import { download } from '../io/download'
import { MeasureInput } from './MeasureInput'
import { OpeningDetail } from './OpeningDetail'

export function TypeLibrary() {
  const { p, i, sel, locked } = useStore()
  const types = p.openingTypes ?? []
  const selected = sel.length === 1 ? openings(p.levels[i]).find((o) => o.id === sel[0]) : undefined
  const original = typeIn(p, selected?.typeId)
  const [id, show] = useState(original?.id ?? types[0]?.id)
  const current = typeIn(p, id)
  const [editing, mark] = useState<string>()
  const [name, rename] = useState(selected?.name ?? '')
  const file = useRef<HTMLInputElement>(null)
  const blocked = locked.includes('Openings')
  const deltas = selected && original ? overrides(selected, original) : []
  const close = () => set({ dialog: null })
  const counts = new Map<string, number>()
  for (const l of p.levels)
    for (const o of openings(l)) if (o.typeId) counts.set(o.typeId, (counts.get(o.typeId) ?? 0) + 1)
  async function load(f: File) {
    try {
      if (f.size > 128000) throw Error()
      const data = JSON.parse(await f.text())
      if (p !== get().p || get().dialog !== 'types') return
      const { project, t } = importType(p, data)
      if (commit(project)) show(t.id)
    } catch {
      notify('Invalid opening type.')
    }
  }
  return (
    <div className="typeLibrary">
      <div className="typeCatalog">
        {selected && (
          <div className="typeSource">
            <strong>{tr('Selected opening')}</strong>
            <p>
              {original?.name ?? tr('Independent')}
              {deltas.length > 0 &&
                ' · ' + tr('Overrides') + ' · ' + deltas.map((k) => tr(labels[k])).join(', ')}
            </p>
            <input
              aria-label={tr('New type name')}
              maxLength={150}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
            <button
              className="wide"
              disabled={!name.trim() || blocked}
              onClick={() => {
                const t = makeType(selected, name)
                if (commit(addType(p, t, selected))) show(t.id)
              }}
            >
              {tr('Create type from selection')}
            </button>
            {original && (
              <button disabled={blocked} onClick={() => patch({ ...selected, typeId: undefined })}>
                {tr('Detach instance')}
              </button>
            )}
          </div>
        )}
        <div className="typeList">
          {types.map((t) => (
            <button
              key={t.id}
              aria-pressed={current === t}
              className="listButton"
              onClick={() => show(t.id)}
            >
              <span>
                {t.name}
                <small>
                  {tr(t.type)} · {fmt(t.w, p.units)} × {fmt(t.h, p.units)}
                </small>
              </span>
              <b>{counts.get(t.id) ?? 0}</b>
            </button>
          ))}
        </div>
        <input
          ref={file}
          hidden
          type="file"
          accept=".json,.habtype"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void load(f)
          }}
        />
        <button onClick={() => file.current?.click()}>
          <Upload />
          {tr('Import type')}
        </button>
      </div>
      <div className="typeDetail">
        {blocked && <p>{tr('Unlock the layer to edit it.')}</p>}
        {current ? (
          <>
            <TypeEditor key={current.id} t={current} blocked={blocked} mark={mark} />
            <fieldset className="typeActions" disabled={editing === current.id}>
              {selected && selected.type === current.type && (
                <button
                  disabled={blocked}
                  onClick={() => {
                    if (patch(applyType(selected, current))) close()
                  }}
                >
                  {tr(original === current ? 'Reset instance' : 'Apply to selection')}
                </button>
              )}
              <button
                disabled={blocked}
                onClick={() => {
                  close()
                  choose(current.type, current.id)
                }}
              >
                {tr('Place on wall')}
                <ArrowUpRight />
              </button>
              <button
                onClick={() => {
                  const t = makeType(current, tr('{name} copy', { name: current.name.slice(0, 120) }))
                  if (commit(addType(p, t))) show(t.id)
                }}
              >
                <Copy />
                {tr('Duplicate type')}
              </button>
              <button
                onClick={() =>
                  download(exportType(p, current), current.name + '.habtype', 'application/json')
                }
              >
                <Download />
                {tr('Export type')}
              </button>
              {!counts.has(current.id) && (
                <button
                  onClick={() => {
                    const rest = types.filter((t) => t !== current)
                    if (commit({ ...p, openingTypes: rest })) show(rest[0]?.id)
                  }}
                >
                  {tr('Delete unused type')}
                </button>
              )}
            </fieldset>
          </>
        ) : (
          <p>
            {tr(
              'Select a window or door to define a type. You can also import a type from another project.',
            )}
          </p>
        )}
      </div>
    </div>
  )
}

function TypeEditor({
  t,
  blocked,
  mark,
}: {
  t: OpeningType
  blocked: boolean
  mark: (id?: string) => void
}) {
  const { p } = useStore()
  const [draft, setDraft] = useState(t)
  const edit: typeof setDraft = (value) => {
    mark(t.id)
    setDraft(value)
  }
  useEffect(() => {
    mark(undefined)
  }, [t.id])
  const [force, replace] = useState(false)
  const uses = instances(p, t.id)
  const modified = uses.filter((o) => overrides(o, t).length)
  const preview = applyType(makeOpening('preview', 0.5, draft.type), draft)
  const invalid =
    !draft.name.trim() ||
    Math.min(draft.w, draft.h) <= draft.frame * 2 ||
    draft.frame < 0.01 ||
    draft.frame > 0.3 ||
    (draft.bayDepth !== undefined && (draft.bayDepth < 0.15 || draft.bayDepth > 2.5)) ||
    draft.z < 0
  return (
    <>
      {!invalid && <OpeningDetail p={p} o={preview} t={0.2} />}
      <label className="field">
        <span>{tr('Type name')}</span>
        <input
          maxLength={150}
          value={draft.name}
          onChange={(e) => edit({ ...draft, name: e.target.value })}
        />
      </label>
      <label className="field">
        <span>{tr('Style')}</span>
        <select
          value={draft.style}
          onChange={(e) => edit({ ...draft, style: e.target.value as OpeningType['style'] })}
        >
          {(t.type === 'door' ? doorStyles : windowStyles).map((s) => (
            <option key={s} value={s}>
              {tr(s)}
            </option>
          ))}
        </select>
      </label>
      {(['w', 'h', 'z', 'frame'] as const).map((k) => (
        <MeasureInput
          key={k}
          name={labels[k]}
          value={draft[k]}
          step={0.01}
          unit={p.units}
          onChange={(v) => edit((prev) => ({ ...prev, [k]: v }))}
        />
      ))}
      {draft.style === 'bay' && (
        <MeasureInput
          name="Bay projection"
          value={draft.bayDepth ?? 0.6}
          step={0.05}
          unit={p.units}
          onChange={(v) => edit((prev) => ({ ...prev, bayDepth: v }))}
        />
      )}
      {draft.style === 'folding' && (
        <label className="field">
          <span>{tr('Folding panels')}</span>
          <select
            value={draft.panels ?? 4}
            onChange={(e) => edit({ ...draft, panels: Number(e.target.value) as OpeningType['panels'] })}
          >
            {[2, 4, 6, 8].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      {(['mat', 'glazing'] as const).map((k) => (
        <label key={k} className="field">
          <span>{tr(labels[k])}</span>
          <select value={draft[k] ?? 'glass'} onChange={(e) => edit({ ...draft, [k]: e.target.value })}>
            {Object.entries(p.materials)
              .filter(([id, m]) => k === 'mat' || id === draft[k] || m.opacity < 1)
              .map(([id, m]) => (
                <option key={id} value={id}>
                  {materialName(id, m)}
                </option>
              ))}
          </select>
        </label>
      ))}
      {invalid && <p role="alert">{tr('Check the type name, frame and dimensions.')}</p>}
      {modified.length > 0 && (
        <label className="field">
          <span>
            {tr(
              modified.length === 1
                ? 'Replace overrides on one instance'
                : 'Replace overrides on {n} instances',
              { n: modified.length },
            )}
          </span>
          <input type="checkbox" checked={force} onChange={(e) => replace(e.target.checked)} />
        </label>
      )}
      <button
        className="primary wide"
        disabled={blocked || invalid}
        onClick={() => {
          if (commit(reviseType(p, { ...draft, name: draft.name.trim() }, force))) {
            replace(false)
            mark(undefined)
            setDraft({ ...draft, name: draft.name.trim() })
            set({ toast: '' })
          }
        }}
      >
        {tr(uses.length === 1 ? 'Update type · one instance' : 'Update type · {n} instances', {
          n: uses.length,
        })}
      </button>
      <p>{tr('Update the type before placing or exporting. Changes apply across all levels.')}</p>
    </>
  )
}
