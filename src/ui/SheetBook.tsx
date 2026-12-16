import { ArrowUp, ArrowDown, Copy, Plus, Trash2, Files, LayoutGrid, AlertTriangle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { tr } from '../locale'
import { fitText } from '../locale/typography'
import { directions } from '../model/drawings'
import { type Project, type Sheet, type TitleBlock, uid } from '../model/schema'
import { missingFrame } from '../model/boards'
import { reorderBook, sheetLevel } from '../model/documentation'
import { commit, get, notify } from '../store'
import { Viewport } from '../scene/viewport'

export function figureKey(sheet: Sheet) {
  if (sheet.kind !== 'Portfolio' && sheet.kind !== 'Axonometric') return ''
  return JSON.stringify([sheet.roof, sheet.exploded, sheet.kind === 'Portfolio' ? sheet.camera : null])
}
// The project stores camera parameters. Generate each distinct image only once per scene.
export function useSheetImages(p: Project, sheets: Sheet[]) {
  const keys = [...new Set(sheets.map(figureKey).filter(Boolean))]
  const [rendered, setRendered] = useState(new Map<string, string>())
  const cache = useMemo(() => new Map<string, string>(), [p.levels, p.site, p.sun, p.base, p.materials])
  const request = JSON.stringify(keys)
  useEffect(() => {
    const s = get()
    for (const key of keys) {
      if (cache.has(key)) continue
      const spec = sheets.find((v) => figureKey(v) === key)!
      const saved = spec.kind === 'Portfolio' ? spec.camera : undefined
      const canvas = document.createElement('canvas')
      canvas.width = 1320
      canvas.height = 800
      let view: Viewport | undefined
      try {
        view = new Viewport(
          canvas,
          {
            ...s,
            view: saved,
            fov: saved?.fov ?? s.fov,
            walking: false,
            sel: [],
            ortho: !saved,
            isolated: false,
            explode: spec.exploded,
            cut: null,
            hidden: [],
            roof: spec.roof,
          },
          true,
        )
        view.w = 1320
        view.h = 800
        view.renderer.setPixelRatio(1)
        view.renderer.setSize(1320, 800, false)
        if (!saved) view.home()
        else view.projection()
        view.draw(performance.now())
        cache.set(key, canvas.toDataURL('image/png'))
      } catch {
        cache.set(key, '')
        notify('3D image unavailable. Plan retained.')
      } finally {
        if (view) {
          view.destroy()
          view.renderer.forceContextLoss()
        }
      }
    }
    for (const k of cache.keys()) if (!keys.includes(k) && cache.size > 6) cache.delete(k)
    setRendered(new Map(cache))
  }, [cache, request])
  return rendered
}
export function sheetName(p: Project, s: Sheet) {
  return (
    s.title ||
    (s.kind === 'Schedule'
      ? tr(s.group)
      : s.kind === 'Elevation' || s.kind === 'Section'
        ? tr(directions[s.dir]) + ' · ' + tr(s.kind)
        : s.kind === 'Portfolio' || s.kind === 'Axonometric'
          ? tr(s.kind)
          : tr(s.kind) + ' · ' + (p.levels.find((l) => l.id === s.level)?.name ?? tr('Missing level')))
  )
}
export function SheetBook({
  p,
  active,
  settings,
  select,
  starts,
}: {
  p: Project
  active?: string
  settings: Sheet
  select: (id?: string) => void
  starts: number[]
}) {
  const list = p.sheets ?? []
  const index = list.findIndex((item) => item.id === active)
  const current = list[index]
  function update(sheets: Sheet[], next?: string) {
    if (commit({ ...get().p, sheets })) select(next)
  }
  function add() {
    const entry = {
      ...settings,
      frames: settings.kind === 'Presentation board' ? settings.frames : undefined,
      id: uid(),
      description: settings.kind === 'Portfolio' ? (settings.description ?? p.description) : undefined,
    }
    const sheets = list.slice()
    sheets.splice(current ? index + 1 : list.length, 0, entry)
    update(sheets, entry.id)
  }
  return (
    <>
      {!!list.length && (
        <div className="bookTabs">
          <button className={!current ? 'active' : ''} onClick={() => select()}>
            <LayoutGrid />
            {tr('Templates')}
          </button>
          <button className={current ? 'active' : ''} onClick={() => select(current?.id ?? list[0].id)}>
            <Files />
            {tr('Saved sheets')} · {list.length}
          </button>
        </div>
      )}
      {current && (
        <section>
          <div className="bookList">
            {list.map((item, j) => (
              <button
                className={'bookItem ' + (item === current ? 'active' : '')}
                aria-pressed={item === current}
                key={item.id}
                onClick={() => select(item.id)}
              >
                <small>A · {String(starts[j]).padStart(2, '0')}</small>
                <span>{sheetName(p, item)}</span>
                {(sheetLevel(p, item) < 0 || missingFrame(p, item)) && (
                  <AlertTriangle aria-label={tr('Missing level')} />
                )}
              </button>
            ))}
          </div>
          <div className="row bookActions">
            <button
              title={tr('Move sheet up')}
              disabled={!index}
              onClick={() => update(reorderBook(list, current.id, -1), active)}
            >
              <ArrowUp />
            </button>
            <button
              title={tr('Move sheet down')}
              disabled={index + 1 === list.length}
              onClick={() => update(reorderBook(list, current.id, 1), active)}
            >
              <ArrowDown />
            </button>
            <button title={tr('Duplicate sheet')} disabled={list.length >= 100} onClick={add}>
              <Copy />
            </button>
            <button
              title={tr('Delete sheet')}
              onClick={() =>
                update(
                  list.filter((v) => v !== current),
                  (list[index + 1] ?? list[index - 1])?.id,
                )
              }
            >
              <Trash2 />
            </button>
          </div>
          <button className="wide" onClick={() => select()}>
            <Plus />
            {tr('Add another sheet')}
          </button>
        </section>
      )}
      {!current && (
        <button className="wide saveToBook" disabled={list.length >= 100} onClick={add}>
          <Plus />
          {tr('Save to drawing set')}
        </button>
      )}
    </>
  )
}
const fields: [keyof TitleBlock, string, number][] = [
  ['studio', 'Studio name', 30],
  ['author', 'Drawn by', 30],
  ['code', 'Project code', 16],
  ['revision', 'Revision', 12],
  ['date', 'Issue date', 16],
]
const empty: TitleBlock = { studio: '', author: '', code: '', revision: '', date: '' }
export function BlockEditor({ p }: { p: Project }) {
  const block = p.titleBlock ?? empty
  return (
    <section>
      <details className="blockEditor">
        <summary>{tr('Title block')}</summary>
        {fields.map(([key, label, length]) => (
          <label className="field" key={key}>
            <span>{tr(label)}</span>
            <input
              value={block[key]}
              maxLength={length}
              onChange={(e) => commit({ ...p, titleBlock: { ...block, [key]: e.target.value } })}
            />
          </label>
        ))}
        <p>{tr('Applies to every sheet in this project.')}</p>
      </details>
    </section>
  )
}
export function BlockStamp({ p }: { p: Project }) {
  const b = p.titleBlock
  if (!b || !Object.values(b).some(Boolean)) return null
  const text = [b.studio, b.author].filter(Boolean).join('   /   ')
  const issue = [b.code, b.revision && tr('Rev. {n}', { n: b.revision }), b.date]
    .filter(Boolean)
    .join('   /   ')
  return (
    <g data-title-block="" fontSize="13">
      <path d="M510 828V872" stroke="#d3d6ce" />
      <text x={532} y={844} fontWeight="600">
        {fitText(text, 50)}
      </text>
      <text x={532} y={864} fill="#626761">
        {fitText(issue, 50)}
      </text>
    </g>
  )
}
