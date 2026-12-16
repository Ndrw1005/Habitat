import { useState } from 'react'
import { Copy, Trash2, Plus, ArrowDown, ArrowUp, Eye, PenLine } from 'lucide-react'
import { tr } from '../locale'
import { materialName } from '../locale/names'
import { frameTypes, uid, type BoardFrame, type Project, type Sheet } from '../model/schema'
import {
  boardLayouts,
  layout,
  frameFor,
  usesLevel,
  frameLevel,
  place,
  replaceFrame,
  type BoardLayout,
} from '../model/boards'
import { directions } from '../model/drawings'
import { boardText, frameCaption } from './Board'
import { Pick, Check, Range } from './Sidebars'

function Dimension({
  label,
  value,
  apply,
  metres = false,
}: {
  label: string
  metres?: boolean
  value: number
  apply: (n: number) => void
}) {
  const [text, set] = useState<string>()
  return (
    <label>
      <span>{tr(label)}</span>
      <input
        type="number"
        min={metres ? -25000 : 0}
        step={metres ? 0.1 : 'any'}
        value={text ?? (metres ? value : +(value / 3).toFixed(2))}
        onChange={(e) => set(e.target.value)}
        onBlur={() => {
          if (text && Number.isFinite(Number(text))) apply(Number(text) * (metres ? 1 : 3))
          set(undefined)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </label>
  )
}
type Props = {
  p: Project
  s: Sheet
  active?: string
  edit: boolean
  choose: (id: string) => void
  setEdit: (edit: boolean) => void
  apply: (frames: BoardFrame[]) => void
}
export function BoardTools({ p, s, active, edit, choose, setEdit, apply }: Props) {
  const frames = s.frames ?? []
  const [selected, select] = useState<BoardLayout>('Studio review')
  const [kind, setKind] = useState<BoardFrame['kind']>('Floor plan')
  const f = frames.find((v) => v.id === active) ?? frames[0]
  const j = frames.indexOf(f)
  const camera = f?.camera
    ? p.views.findIndex((v) => JSON.stringify(v) === JSON.stringify(f.camera))
    : -1
  function update(patch: Partial<BoardFrame>) {
    apply(replaceFrame(frames, { ...f, ...patch }))
  }
  function add(copy = false) {
    if (frames.length >= 30) return
    const d = (frames.length % 8) * 18
    const v = copy
      ? place({ ...f, id: uid() }, { x: f.x + 18, y: f.y + 18 })
      : frameFor(
          p,
          kind,
          {
            x: 147 + d,
            y: 207 + d,
            w: kind === 'Material sample' ? 189 : 435,
            h: kind === 'Text block' ? 153 : 273,
          },
          frames.filter((v) => v.kind === kind).length,
        )
    apply([...frames, v])
    setEdit(true)
    choose(v.id)
  }
  function reorder(delta: number) {
    const list = frames.slice()
    list.splice(j + delta, 0, ...list.splice(j, 1))
    apply(list)
  }
  const overflow = frames.filter((v) => v.kind === 'Text block' && boardText(v).overflow)
  return (
    <div className="boardInspector">
      <section>
        <div className="row boardHeading">
          <h3>{tr('Board layout')}</h3>
          <button className={edit ? 'active' : ''} onClick={() => setEdit(!edit)}>
            {edit ? <Eye /> : <PenLine />}
            {tr(edit ? 'Preview' : 'Edit layout')}
          </button>
        </div>
        {overflow.map((v) => (
          <button
            key={v.id}
            className="boardWarning"
            onClick={() => {
              choose(v.id)
              setEdit(true)
            }}
          >
            {tr('Text overflows figure {n}. Enlarge the frame or reduce type size.', {
              n: frames.indexOf(v) + 1,
            })}
          </button>
        ))}
        <Pick name="Layout" values={boardLayouts} value={selected} onChange={select} />
        <button
          className="wide"
          onClick={() => {
            const next = layout(p, selected)
            apply(next)
            choose(next[0]?.id ?? '')
            setEdit(true)
          }}
        >
          {tr('Replace layout')}
        </button>
        <div className="boardAdd">
          <select
            aria-label={tr('New figure')}
            value={kind}
            onChange={(e) => setKind(e.target.value as BoardFrame['kind'])}
          >
            {frameTypes.map((item) => (
              <option key={item} value={item}>
                {tr(item)}
              </option>
            ))}
          </select>
          <button disabled={frames.length >= 30} title={tr('Add figure')} onClick={() => add()}>
            <Plus />
          </button>
        </div>
      </section>
      {!!f && (
        <section>
          <select
            className="figurePicker"
            aria-label={tr('Selected figure')}
            value={f.id}
            onChange={(e) => {
              choose(e.target.value)
              setEdit(true)
            }}
          >
            {frames.map((v, k) => (
              <option key={v.id} value={v.id}>
                {String(k + 1).padStart(2, '0')}　{frameCaption(p, s, v) || tr(v.kind)}
              </option>
            ))}
          </select>
          <div className="row bookActions">
            <button title={tr('Earlier figure')} disabled={j < 1} onClick={() => reorder(-1)}>
              <ArrowUp />
            </button>
            <button
              title={tr('Later figure')}
              disabled={j >= frames.length - 1}
              onClick={() => reorder(1)}
            >
              <ArrowDown />
            </button>
            <button
              title={tr('Duplicate figure')}
              disabled={frames.length >= 30}
              onClick={() => add(true)}
            >
              <Copy />
            </button>
            <button
              title={tr('Remove figure')}
              onClick={() => {
                apply(frames.filter((v) => v !== f))
                choose((frames[j + 1] ?? frames[j - 1])?.id ?? '')
              }}
            >
              <Trash2 />
            </button>
          </div>
          <h3>{tr(f.kind)}</h3>
          <Check
            name="Show caption"
            value={f.caption !== ''}
            onChange={(v) => update({ caption: v ? undefined : '' })}
          />
          {f.caption !== '' && (
            <label className="field">
              <span>{tr('Caption')}</span>
              <input
                value={frameCaption(p, s, f)}
                maxLength={76}
                onChange={(e) => update({ caption: e.target.value || undefined })}
              />
            </label>
          )}
          {usesLevel(f) && (
            <label className="field">
              <span>{tr('Level')}</span>
              <select
                aria-label={tr('Figure level')}
                value={f.level ?? ''}
                onChange={(e) => update({ level: e.target.value || undefined })}
              >
                {frameLevel(p, f, 0) < 0 && (
                  <option value={f.level} disabled>
                    {tr('Missing level')}
                  </option>
                )}
                <option value="">{tr('Sheet level')}</option>
                {p.levels.map((l) => (
                  <option value={l.id} key={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {f.kind === 'Model view' && (
            <>
              <label className="field">
                <span>{tr('Camera')}</span>
                <select
                  value={f.camera && camera < 0 ? -2 : camera}
                  onChange={(e) => update({ camera: p.views[+e.target.value] })}
                >
                  {f.camera && camera < 0 && (
                    <option value={-2} disabled>
                      {f.camera.name}
                    </option>
                  )}
                  <option value={-1}>{tr('Axonometric')}</option>
                  {p.views.map((v, k) => (
                    <option value={k} key={k}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <Check
                name="Explode levels"
                value={!!f.exploded}
                onChange={(exploded) => update({ exploded })}
              />
              <Check name="Show roofs" value={f.roof ?? true} onChange={(roof) => update({ roof })} />
            </>
          )}
          {f.kind === 'Floor plan' && (
            <Check
              name="Opening marks"
              value={f.labels ?? false}
              onChange={(labels) => update({ labels })}
            />
          )}
          {(f.kind === 'Elevation' || f.kind === 'Section') && (
            <Pick
              name="View"
              values={directions}
              value={directions[f.dir ?? s.dir]}
              onChange={(dir) => update({ dir: directions.indexOf(dir), cut: 0 })}
            />
          )}
          {f.kind === 'Section' && (
            <div className="boardCut">
              <Dimension
                key={f.id}
                label={tr('Cut offset') + ' (m)'}
                value={f.cut ?? s.cut}
                metres
                apply={(cut) => update({ cut: Math.max(-25000, Math.min(25000, cut)) })}
              />
            </div>
          )}
          {f.kind === 'Material sample' && (
            <label className="field">
              <span>{tr('Finish')}</span>
              <select value={f.mat ?? ''} onChange={(e) => update({ mat: e.target.value })}>
                {Object.entries(p.materials).map(([id, m]) => (
                  <option key={id} value={id}>
                    {materialName(id, m)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {f.kind === 'Text block' && (
            <>
              <textarea
                rows={5}
                maxLength={1400}
                aria-label={tr('Board text')}
                value={f.text ?? ''}
                onChange={(e) => update({ text: e.target.value })}
              />
              <Range
                name="Type size"
                min={10}
                max={48}
                value={f.size ?? 17}
                onChange={(size) => update({ size })}
              />
            </>
          )}
        </section>
      )}
      {!!f && (
        <section>
          <h3>{tr('Position and size')} · mm</h3>
          <div className="boardNumbers" key={f.id}>
            {(['x', 'y', 'w', 'h'] as const).map((prop, j) => (
              <Dimension
                key={prop}
                label={['Left', 'Top', 'Width', 'Height'][j]}
                value={f[prop]}
                apply={(n) => update(place(f, { [prop]: n }))}
              />
            ))}
          </div>
          <p>
            {tr(
              'Drag to align. Pull the corner to resize. Hold Alt for free movement. Arrow keys move 1 mm, Shift moves 5 mm.',
            )}
          </p>
        </section>
      )}
    </div>
  )
}
