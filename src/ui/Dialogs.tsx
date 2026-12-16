import { tr, language, isComposing, matchesLabel } from '../locale'
import { localTemplate, materialName } from '../locale/names'
import { OpeningRegister } from './OpeningRegister'
import { Sightlines } from './Sightlines'
import { BuildingRoutes } from './BuildingRoutes'
import { hall, smallHall } from '../model/hall'
import { HallSettings } from './HallSettings'
import { GridEditor } from './GridEditor'
import { Shading } from './Shading'
import { Terrain } from './Terrain'
import { Program } from './Program'
import { Compare } from './Compare'
import { Transfer } from './Transfer'
import { Render } from './Render'
import { Specimen } from './Finish'
import { lesson } from './Lesson'
import { Orientation } from './SunPath'
import { arrangements, repeatItems, settings, type Setting, type Pattern } from '../model/layout'
import { geometry } from '../model/geometry'
import { type Item, type Level } from '../model/schema'
import { Symbol2D } from './Drawing'
import { glb, dxf, schedules } from '../io/exchange'
import { useEffect, useRef, useState, useMemo } from 'react'
import {
  Archive,
  ArchiveRestore,
  X,
  Plus,
  Copy,
  Upload,
  Save,
  ArrowUpRight,
  Trash2,
  FileJson,
  Image,
  History,
  SquareDashed,
} from 'lucide-react'
import {
  get,
  set,
  useStore,
  notify,
  start,
  choose,
  commit,
  switchMode,
  level,
  addEntities,
} from '../store'
import { uid, type Project, fmt } from '../model/schema'
import { samples, titles } from '../model/examples'
import { initial, generate, type Generator } from '../model/generators'
import { metrics } from '../model/analysis'
import { blank, makeOpening } from '../model/catalog'
import {
  archive,
  allProjects,
  importProject,
  serialize,
  snapshot,
  snapshots,
  type Snapshot,
  type RecordData,
} from '../io/storage'
import { newLevel } from '../model/operations'
import { length, bounds, footprint } from '../model/geometry'
import { download } from '../io/download'
import { active } from '../scene/viewport'
import { Drawing } from './Drawing'
import { Input, Pick, Range, tools } from './Sidebars'
export const close = () => set({ dialog: null })
export function ProjectPreview({ p }: { p: Project }) {
  const l = p.levels[0],
    b = bounds(l.entities.flatMap((e) => footprint(e, l)))
  return (
    <svg viewBox={[b.x - 1, b.y - 1, b.w + 2, b.d + 2].join(' ')}>
      <Drawing p={p} l={l} labels={false} site />
    </svg>
  )
}
export function OpenFile() {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button className="wide" onClick={() => ref.current?.click()}>
        <Upload />
        {tr('Import .habitat')}
      </button>
      <input
        hidden
        ref={ref}
        type="file"
        accept=".habitat,.json"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try {
            if (f.size > 15e6) throw Error('File exceeds 15 MB.')
            await start(importProject(await f.text()))
          } catch (err) {
            notify(err)
          }
        }}
      />
    </>
  )
}
export function Projects() {
  const [items, load] = useState<RecordData[]>()
  const [query, filter] = useState(''),
    [archived, toggle] = useState(false)
  const visible = items?.filter(
    (entry) =>
      !!entry.archived === archived &&
      entry.project.name.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const examples = useMemo(() => samples.map((create) => create()), [])
  const move = async (entry: RecordData) => {
    try {
      const current = get().p.id === entry.id
      if (current && get().status !== 'Saved')
        throw Error('Finish saving before archiving this project.')
      await archive(entry.id, entry.rev, !archived)
      if (current) {
        try {
          localStorage.removeItem('habitatRecent')
        } catch {}
        set({ p: blank(), home: true, dialog: 'projects', past: [], future: [], sel: [], i: 0 })
      }
      load(await allProjects())
      notify(archived ? 'Project restored' : 'Project archived. Restore it in Archive.')
    } catch (err) {
      notify(err)
    }
  }
  useEffect(() => {
    allProjects().then(load).catch(notify)
  }, [])
  return (
    <>
      <div className="row">
        <button className="wide primary" onClick={() => set({ dialog: 'new' })}>
          <Plus />
          {tr('New project')}
        </button>
        <OpenFile />
      </div>
      <div className="libraryFilter">
        <input
          type="search"
          aria-label={tr('Search projects')}
          value={query}
          placeholder={tr('Search local projects…')}
          onChange={(e) => filter(e.target.value)}
        />
        <button className={archived ? 'active' : ''} onClick={() => toggle(!archived)}>
          <Archive />
          {tr('Archive')}
        </button>
      </div>
      <button className="wide" onClick={() => set({ dialog: 'transfer' })}>
        <Save />
        {tr('Transfer library')}
      </button>
      <h4>{archived ? tr('Archived projects') : tr('On this device')}</h4>
      {!visible?.length && (
        <p>
          {!items
            ? tr('Reading local library…')
            : query
              ? tr('No matching project.')
              : archived
                ? tr('The archive is empty.')
                : tr('Your saved designs will appear here.')}
        </p>
      )}
      <div className="files">
        {visible?.map((entry) => {
          const { project, rev, modified } = entry
          return (
            <div key={project.id}>
              <button onClick={() => (archived ? move(entry) : start(project, rev))}>
                <ProjectPreview p={project} />
                <strong>{project.name}</strong>
                <small>{new Date(modified).toLocaleString(language())}</small>
              </button>
              <button
                title={tr('Duplicate project')}
                onClick={() =>
                  start({ ...project, id: uid(), name: tr('{name} copy', { name: project.name }) })
                }
              >
                <Copy />
              </button>
              <button
                className="archiveProject"
                title={archived ? tr('Restore project') : tr('Archive project')}
                onClick={() => move(entry)}
              >
                {archived ? <ArchiveRestore /> : <Archive />}
              </button>
            </div>
          )
        })}
      </div>
      <h4>{tr('Start from an example')}</h4>
      <div className="files">
        {samples.map((make, j) => (
          <div key={j}>
            <button onClick={() => start(localTemplate(make()))}>
              <ProjectPreview p={examples[j]} />
              <strong>{tr(titles[j])}</strong>
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
function NewProject() {
  const [template, select] = useState('Empty plot'),
    [configuration, customize] = useState(smallHall),
    [opts, settings] = useState<Generator>(initial)
  const change = (key: string, v: unknown) => settings({ ...opts, [key]: v })
  const design = useMemo(
    () =>
      template === 'Empty plot'
        ? null
        : template === 'Assembly hall'
          ? localTemplate(hall(configuration))
          : localTemplate(generate({ ...opts, form: template as Generator['form'] })),
    [template, opts, configuration],
  )
  const [name, rename] = useState(tr('Untitled project')),
    [w, width] = useState(30),
    [d, depth] = useState(24)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (design)
          start({ ...design, name: name === tr('Untitled project') ? design.name : name }, 0, '3D')
        else {
          const p = blank(name)
          start({ ...p, site: { ...p.site, w, d } })
        }
      }}
    >
      <label className="stack">
        {tr('Project name')}
        <input
          autoFocus
          required
          maxLength={120}
          value={name}
          onChange={(e) => rename(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
      </label>
      <div className="templates">
        {['Empty plot', 'Pavilion', 'Gallery', 'Assembly hall'].map((v) => (
          <button
            key={v}
            type="button"
            className={template === v ? 'active' : ''}
            onClick={() => select(v)}
          >
            {tr(v)}
          </button>
        ))}
      </div>
      {design && template === 'Assembly hall' ? (
        <HallSettings p={design} o={configuration} edit={customize} />
      ) : design ? (
        <>
          <div className="generated">
            <ProjectPreview p={design} />
            <span>
              {fmt(metrics(design).net, 'm', 2, 1)} · {design.levels[0].entities.length} {tr('elements')}
            </span>
          </div>
          <Pick
            name="Finish"
            value={opts.finish}
            values={['Concrete', 'Timber', 'Brick']}
            onChange={(v) => change('finish', v)}
          />
          {template === 'Pavilion' && (
            <Pick
              name="Roof profile"
              values={['flat', 'hip', 'gable', 'shed', 'butterfly']}
              value={opts.profile}
              onChange={(v) => change('profile', v)}
            />
          )}
          <Range name="Bays" min={3} max={7} value={opts.bays} onChange={(v) => change('bays', v)} />
          <Range
            name="Bay width"
            min={3}
            max={5}
            step={0.1}
            value={opts.bay}
            unit=" m"
            onChange={(v) => change('bay', v)}
          />
          <Range
            name="Depth"
            min={5}
            max={12}
            step={0.25}
            value={opts.depth}
            unit=" m"
            onChange={(v) => change('depth', v)}
          />
          <Range
            name="Canopy"
            min={0.7}
            max={2.5}
            step={0.1}
            value={opts.shade}
            unit=" m"
            onChange={(v) => change('shade', v)}
          />
        </>
      ) : (
        <>
          <label className="stack">
            {tr('Plot width (m)')}
            <input type="number" min="1" max="1000" value={w} onChange={(e) => width(+e.target.value)} />
          </label>
          <label className="stack">
            {tr('Plot depth (m)')}
            <input type="number" min="1" max="1000" value={d} onChange={(e) => depth(+e.target.value)} />
          </label>
        </>
      )}
      <button className="wide primary" type="submit">
        {tr('Create project')} <ArrowUpRight />
      </button>
    </form>
  )
}
function Versions() {
  const { p } = get()
  const [entries, load] = useState<Snapshot[]>([]),
    [label, name] = useState('')
  const refresh = () => {
    snapshots(p.id).then(load).catch(notify)
  }
  const [comparison, compare] = useState<Snapshot>()
  useEffect(refresh, [p.id])
  if (comparison) return <Compare version={comparison} back={() => compare(undefined)} />
  return (
    <>
      <button
        className="wide"
        onClick={() =>
          start({ ...p, id: uid(), name: tr('{name} copy', { name: p.name }) }, 0, 'Plan', true)
        }
      >
        <Copy />
        {tr('Save as a copy')}
      </button>
      <h4>{tr('Create a snapshot')}</h4>
      <div className="row">
        <input placeholder={tr('Version name')} value={label} onChange={(e) => name(e.target.value)} />
        <button
          className="primary"
          onClick={async () => {
            try {
              await snapshot(p, label || tr('Version {n}', { n: entries.length + 1 }))
              name('')
              refresh()
            } catch (err) {
              notify(err)
            }
          }}
        >
          <Save /> {tr('Save')}
        </button>
      </div>
      <p>{tr('Compare a snapshot or open it as a separate project.')}</p>
      {entries.map((x) => (
        <div className="versionRow" key={x.id}>
          <button
            className="listButton"
            onClick={() => start({ ...x.project, id: uid(), name: x.label })}
          >
            {x.label}
            <small>{new Date(x.modified).toLocaleString(language())}</small>
          </button>
          <button aria-label={tr('Compare {name}', { name: x.label })} onClick={() => compare(x)}>
            {tr('Compare')}
          </button>
        </div>
      ))}
    </>
  )
}
function Exports() {
  const { p, mode } = get()
  return (
    <>
      <p>{tr('Save a portable backup with all levels, finishes and viewpoints.')}</p>
      <button
        className="wide primary"
        onClick={() => download(serialize(p), p.name + '.habitat', 'application/json')}
      >
        <FileJson /> {tr('Habitat project')}
      </button>
      {mode === '3D' && active && (
        <button
          className="wide"
          onClick={async () => {
            try {
              download(await active!.png(), p.name + '.png')
            } catch (e) {
              notify(e)
            }
          }}
        >
          <Image />
          {tr('PNG · 3000 px')}
        </button>
      )}
      {mode === '3D' && active && !get().walking && (
        <button className="wide" onClick={() => set({ dialog: 'render' })}>
          <Image />
          {tr('Presentation image')}
        </button>
      )}
      <button
        className="wide"
        onClick={async () => {
          try {
            download(await glb(p), p.name + '.glb')
          } catch (e) {
            notify(e)
          }
        }}
      >
        {tr('3D model · GLB')}
      </button>
      <button
        className="wide"
        onClick={() => download(dxf(p, get().i), p.name + '.dxf', 'application/dxf')}
      >
        {tr('Level DXF · metres')}
      </button>
      <button className="wide" onClick={() => download(schedules(p), p.name + '.csv', 'text/csv')}>
        {tr('Schedules CSV')}
      </button>
      <button
        className="wide"
        onClick={() => {
          switchMode('Sheets')
          close()
        }}
      >
        <SquareDashed />
        {tr('Drawings & print')}
      </button>
      <button className="wide" onClick={() => set({ dialog: 'versions' })}>
        <History />
        {tr('Versions & copies')}
      </button>
    </>
  )
}
function Levels() {
  const { p, i } = get()
  function insert(mode: 'copy' | 'above' | 'below') {
    const j = mode === 'below' ? 0 : i + 1
    if (commit(newLevel(p, i, mode), [], j)) {
      level(j)
      close()
    }
  }
  return (
    <>
      {p.levels
        .map((l, j) => (
          <div className="row" key={l.id}>
            <button className={'listButton ' + (i === j ? 'active' : '')} onClick={() => level(j)}>
              {l.name}
              <small>{fmt(l.height, p.units)}</small>
            </button>
            {p.levels.length > 1 && (
              <button
                title={tr('Delete level')}
                onClick={() => {
                  if (
                    confirm(tr('Remove {name} and its contents? You can undo this.', { name: l.name }))
                  )
                    commit(
                      {
                        ...p,
                        levels: p.levels.filter((q) => q !== l),
                        base: p.base + (j === 0 ? l.height : 0),
                      },
                      [],
                      0,
                    )
                }}
              >
                <Trash2 />
              </button>
            )}
          </div>
        ))
        .reverse()}
      <button className="wide" onClick={() => insert('above')}>
        <Plus />
        {tr('Add above selected level')}
      </button>
      <button className="wide" onClick={() => insert('copy')}>
        <Copy />
        {tr('Duplicate selected level')}
      </button>
      <button className="wide" onClick={() => insert('below')}>
        <Plus />
        {tr('Add basement')}
      </button>
    </>
  )
}
function Material() {
  const { p, i, sel } = get(),
    key = p.levels[i].entities.find((e) => sel.includes(e.id))!.mat,
    m = p.materials[key]
  const setM = (k: string, v: unknown) =>
    commit({ ...p, materials: { ...p.materials, [key]: { ...m, [k]: v } } })
  return (
    <>
      <Specimen surface={m} />
      <p>
        {tr('Changes apply to every use of {name} in this project.', { name: materialName(key, m) })}
      </p>
      <Input name="Name" value={materialName(key, m)} onChange={(v) => setM('name', v)} />
      <label className="field">
        <span>{tr('Color')}</span>
        <input type="color" value={m.color} onChange={(e) => setM('color', e.target.value)} />
      </label>
      <Pick
        name="Texture"
        values={[
          'plain',
          'wood',
          'concrete',
          'brick',
          'stone',
          'tile',
          'grass',
          'metal',
          'fabric',
          'water',
          'marble',
          'terrazzo',
          'gravel',
          'slate',
          'granite',
        ]}
        value={m.texture}
        onChange={(v) => setM('texture', v)}
      />
      <Input name="Tile size" unit="m" value={m.scale} onChange={(v) => setM('scale', v)} />
      <Input name="Rotation" unit="°" value={m.angle} onChange={(v) => setM('angle', v)} />
      {(['rough', 'metal', 'opacity'] as const).map((k, j) => (
        <Range
          key={k}
          name={['Roughness', 'Metallic', 'Opacity'][j]}
          value={m[k]}
          min={j === 2 ? 0.02 : 0}
          max={1}
          step={0.01}
          onChange={(v) => setM(k, v)}
        />
      ))}
      <button
        className="wide"
        onClick={() => {
          const id = uid()
          commit({
            ...p,
            materials: {
              ...p.materials,
              [id]: { ...m, name: tr('{name} copy', { name: materialName(key, m) }) },
            },
            levels: p.levels.map((l) => ({
              ...l,
              entities: l.entities.map((e) => (sel.includes(e.id) ? { ...e, mat: id } : e)),
            })),
          })
        }}
      >
        {tr('Duplicate & assign to selection')}
      </button>
    </>
  )
}
function LayoutPreview({ items, l, b }: { items: Item[]; l: Level; b: ReturnType<typeof bounds> }) {
  const { p } = get()
  return (
    <svg
      className="layoutPreview"
      aria-label={tr('Proposed layout')}
      viewBox={[b.x - 0.55, b.y - 0.55, b.w + 1.1, b.d + 1.1].join(' ')}
    >
      <g opacity=".62">
        <Drawing p={p} l={l} labels={false} hidden={['Roofs', 'Notes']} />
      </g>
      {items.map((e) => (
        <Symbol2D key={e.id} e={e} selected color={p.materials[e.mat]?.color || '#ffffff'} />
      ))}
    </svg>
  )
}
function ArrangeDialog() {
  const { p, i, sel } = get(),
    l = p.levels[i]
  const room = geometry(l).rooms.find((r) => r.tag && sel.includes(r.tag.id))
  const [setting, design] = useState<Setting>('Living'),
    [idx, change] = useState(0)
  const options = useMemo(() => (room ? arrangements(l, room, setting) : []), [l, room, setting])
  if (!room) return null
  const proposal = options[idx] || []
  return (
    <>
      <Pick
        name="Room layout"
        value={setting}
        values={settings}
        onChange={(v) => {
          design(v)
          change(0)
        }}
      />
      <LayoutPreview items={proposal} l={l} b={bounds(room.poly[0])} />
      {options.length > 1 && (
        <div className="row layoutPages">
          <button onClick={() => change((idx + options.length - 1) % options.length)}>
            {tr('Previous')}
          </button>
          <b>
            {idx + 1} / {options.length}
          </b>
          <button onClick={() => change((idx + 1) % options.length)}>{tr('Next')}</button>
        </div>
      )}
      <p>
        {proposal.length
          ? tr(
              'Fits the floor outline with a clear strip in front. Door approaches and existing objects are reserved. Check circulation and window access.',
            )
          : tr(
              'No clear fit found along the room edges. Try a different set or move existing furniture.',
            )}
      </p>
      <button
        className="wide primary"
        disabled={!proposal.length}
        onClick={() => {
          if (addEntities(proposal)) close()
        }}
      >
        {tr('Place furniture')}
      </button>
    </>
  )
}
function PatternDialog() {
  const { p, i, sel } = get(),
    l = p.levels[i]
  const source = l.entities.filter((e): e is Item => sel.includes(e.id) && e.type === 'item')
  const [opt, configure] = useState<Pattern>(() => {
    const b = bounds(source.flatMap((e) => footprint(e, l)))
    return { type: 'Grid', columns: 3, rows: 1, dx: b.w + 0.25, dy: b.d + 0.25, rotation: 0 }
  })
  const copies = useMemo(() => repeatItems(source, opt), [l, sel, opt])
  const grid = opt.type === 'Grid'
  const ok = (grid ? !!opt.dx && (opt.rows === 1 || !!opt.dy) : opt.dx > 0) && copies.length > 0
  return (
    <>
      <Pick
        name="Pattern"
        value={opt.type}
        values={['Grid', 'Radial']}
        onChange={(type) => configure({ ...opt, type })}
      />
      <LayoutPreview
        l={l}
        items={copies}
        b={bounds([...source, ...copies].flatMap((e) => footprint(e, l)))}
      />
      <Range
        name={grid ? 'Columns' : 'Positions'}
        min={2}
        max={24}
        value={opt.columns}
        onChange={(columns) => configure({ ...opt, columns })}
      />
      {grid && (
        <Range
          name="Rows"
          min={1}
          max={16}
          value={opt.rows}
          onChange={(rows) => configure({ ...opt, rows })}
        />
      )}
      <Input
        name={grid ? 'X spacing' : 'Radius'}
        value={opt.dx}
        unit={p.units}
        onChange={(dx) => configure({ ...opt, dx })}
      />
      {grid && opt.rows > 1 && (
        <Input
          name="Y spacing"
          value={opt.dy}
          unit={p.units}
          onChange={(dy) => configure({ ...opt, dy })}
        />
      )}
      <Input
        name={grid ? 'Grid angle' : 'Start angle'}
        value={opt.rotation}
        unit="°"
        onChange={(rotation) => configure({ ...opt, rotation })}
      />
      <p>
        {ok
          ? tr('Orange outlines show the new objects. The original stays in place.')
          : tr('Use nonzero spacing and a positive radius. Add up to 500 objects per step.')}
      </p>
      <button
        disabled={!ok}
        className="wide primary"
        onClick={() => {
          if (addEntities(copies)) close()
        }}
      >
        {tr('Add')} {copies.length} {copies.length === 1 ? tr('object') : tr('objects')}
      </button>
    </>
  )
}
function Facade() {
  const [count, n] = useState(3),
    [ratio, r] = useState(0.68)
  const { p, i, sel } = get(),
    w = p.levels[i].entities.find((e) => sel.includes(e.id))
  if (w?.type !== 'wall') return null
  const width = (length(w) / count) * ratio
  return (
    <>
      <Range name="Windows" value={count} min={1} max={20} onChange={n} />
      <Range name="Bay glazing fraction" value={ratio} min={0.15} max={0.92} step={0.01} onChange={r} />
      <p>
        {count} {tr('editable windows ·')} {fmt(width, p.units)} {tr('each')}
      </p>
      <button
        className="wide primary"
        onClick={() => {
          if (
            addEntities(
              Array.from({ length: count }, (_, j) =>
                makeOpening(w.id, (j + 0.5) / count, 'window', { w: width }),
              ),
            )
          )
            close()
        }}
      >
        {tr('Insert windows')}
      </button>
    </>
  )
}
export function Help() {
  return (
    <div className="guide">
      <button className="wide primary" onClick={lesson}>
        {tr('Start a guided project')}
        <ArrowUpRight />
      </button>
      <p>{tr('Design a garden studio in eight steps. The lesson opens a separate project.')}</p>
      <p>
        {tr('Start with a room. Then try a wall through the middle and watch the floor areas change.')}
      </p>
      <h4>{tr('01 · Draft a plan')}</h4>
      <p>
        {tr(
          'Press B and click two corners. For exact dimensions, click once, type 6,4 and press Enter. W chains walls. Hold Shift for 45° increments or Alt for free placement. Esc ends a tool.',
        )}
      </p>
      <h4>{tr('02 · Shape the space')}</h4>
      <p>
        {tr(
          'D places a door. N places a window. Click a wall first to create repeated windows. Select any object to adjust dimensions and finishes. Drag wall endpoints to resize connected rooms. Click a room to try furniture layouts or select an object to repeat it in a grid or circle.',
        )}
      </p>
      <h4>{tr('03 · Explore')}</h4>
      <p>
        {tr(
          'Press 2 to orbit. Right-drag to pan. Select an object and drag again to move it. Toggle the roof to see inside, then compare solstices under Study. In Walk, drag to look and use WASD.',
        )}
      </p>
      <h4>{tr('04 · Keep a copy')}</h4>
      <p>
        {tr(
          'Projects save in this browser. Export a .habitat file before clearing site data or switching devices. Sheets produces dimensioned drawings.',
        )}
      </p>
      <div className="keys">
        {[
          ['1 / 2 / 3', 'Plan / model / sheets'],
          ['⌘ or Ctrl + K', 'Command menu'],
          ['F', 'Fit plan or selection'],
          ['G', 'Snap'],
          ['R', 'Rotate'],
          ['Arrows', 'Nudge'],
          ['⌘ or Ctrl + D', 'Duplicate'],
          ['⌘ or Ctrl + Z', 'Undo'],
          ['Shift + click', 'Multi-select'],
          ['Space + drag', 'Pan plan'],
          ['\\', 'Focus mode'],
        ].map(([k, v]) => (
          <div className="field" key={k}>
            <span>{tr(v)}</span>
            <kbd>{tr(k)}</kbd>
          </div>
        ))}
      </div>
    </div>
  )
}
function Command() {
  const [q, filter] = useState(''),
    [idx, highlight] = useState(0)
  const list: [string, () => unknown][] = [
    ...tools.map(([id, name]) => [name, () => choose(id)] as [string, () => void]),
    ['Projects', () => set({ dialog: 'projects' })],
    ['Opening register', () => set({ dialog: 'register' })],
    ['Terrain study', () => set({ dialog: 'terrain' })],
    ['Room program', () => set({ dialog: 'program' })],
    ['Transfer library', () => set({ dialog: 'transfer' })],
    ['Export', () => set({ dialog: 'export' })],
    ['Versions', () => set({ dialog: 'versions' })],
    ['3D', () => switchMode('3D')],
    ['Plan', () => switchMode('Plan')],
    ['Sheets', () => switchMode('Sheets')],
    ['Toggle theme', () => set({ dark: !get().dark })],
    ['Guide', () => set({ dialog: 'help' })],
    ['Start a guided project', lesson],
    [
      'Study building',
      () => {
        switchMode('Plan')
        set({ right: 'analysis', showRight: true })
      },
    ],
    ['Seat sightlines', () => set({ dialog: 'sight' })],
    ['Building routes', () => set({ dialog: 'routes' })],
    ['Compare orientations', () => set({ dialog: 'orientation' })],
    [
      'Test clear paths',
      () => {
        switchMode('Plan')
        set({ tool: 'route', waypoints: [], right: 'analysis', showRight: true, exposureMap: false })
      },
    ],
  ]
  useEffect(() => {
    document.querySelector('dialog.command .listButton.active')?.scrollIntoView({ block: 'nearest' })
  }, [idx, q])
  const results = list.filter(([name]) => matchesLabel(name, q))
  return (
    <>
      <input
        className="search"
        placeholder={tr('Search actions…')}
        autoFocus
        onKeyDown={(e) => {
          if (isComposing(e.nativeEvent)) return
          if (results.length && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            highlight((idx + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
          }
          if (e.key === 'Enter' && results[idx]) {
            close()
            results[idx][1]()
          }
        }}
        value={q}
        onChange={(e) => {
          filter(e.target.value)
          highlight(0)
        }}
      />
      {!results.length && <p>{tr('No matching action. Search by tool or view name.')}</p>}
      {results.map(([name, fn], j) => (
        <button
          key={name}
          className={j === idx ? 'listButton active' : 'listButton'}
          onClick={() => {
            close()
            fn()
          }}
        >
          {tr(name)}
          <ArrowUpRight />
        </button>
      ))}
    </>
  )
}
const dialogs = {
  projects: ['Projects', Projects],
  transfer: ['Transfer library', Transfer],
  new: ['New project', NewProject],
  help: ['Studio guide', Help],
  versions: ['Versions', Versions],
  export: ['Export', Exports],
  level: ['Manage levels', Levels],
  material: ['Material editor', Material],
  command: ['Commands', Command],
  facade: ['Window array', Facade],
  pattern: ['Repeat objects', PatternDialog],
  orientation: ['Orientation study', Orientation],
  render: ['Presentation image', Render],
  register: ['Opening register', OpeningRegister],
  shading: ['Sunshade study', Shading],
  routes: ['Building routes', BuildingRoutes],
  sight: ['Seat sightlines', Sightlines],
  guides: ['Layout grid', GridEditor],
  terrain: ['Terrain study', Terrain],
  program: ['Room program', Program],
  arrange: ['Suggest furniture', ArrangeDialog],
} as const
export function Dialogs() {
  const { dialog, toast } = useStore()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (dialog) ref.current?.showModal()
    else ref.current?.close()
  }, [dialog])
  if (!dialog) return null
  const [title, Component] = dialogs[dialog]
  return (
    <dialog
      ref={ref}
      className={dialog}
      aria-label={tr(title)}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="dialogTitle">
          <h2>{tr(title)}</h2>
          <button title={tr('Close')} onClick={close}>
            <X />
          </button>
        </div>
        <Component />
        {toast && <p role="status">{tr(toast)}</p>}
      </div>
    </dialog>
  )
}
