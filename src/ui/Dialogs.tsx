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
        Import .habitat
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
          New project
        </button>
        <OpenFile />
      </div>
      <div className="libraryFilter">
        <input
          type="search"
          aria-label="Search projects"
          value={query}
          placeholder="Search local projects…"
          onChange={(e) => filter(e.target.value)}
        />
        <button className={archived ? 'active' : ''} onClick={() => toggle(!archived)}>
          <Archive />
          Archive
        </button>
      </div>
      <h4>{archived ? 'Archived projects' : 'On this device'}</h4>
      {!visible?.length && (
        <p>
          {!items
            ? 'Reading local library…'
            : query
              ? 'No matching project.'
              : archived
                ? 'The archive is empty.'
                : 'Your saved designs will appear here.'}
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
                <small>{new Date(modified).toLocaleString()}</small>
              </button>
              <button
                title="Duplicate project"
                onClick={() => start({ ...project, id: uid(), name: project.name + ' copy' })}
              >
                <Copy />
              </button>
              <button
                className="archiveProject"
                title={archived ? 'Restore project' : 'Archive project'}
                onClick={() => move(entry)}
              >
                {archived ? <ArchiveRestore /> : <Archive />}
              </button>
            </div>
          )
        })}
      </div>
      <h4>Start from an example</h4>
      <div className="files">
        {samples.map((make, j) => (
          <div key={j}>
            <button onClick={() => start(make())}>
              <ProjectPreview p={examples[j]} />
              <strong>{titles[j]}</strong>
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
function NewProject() {
  const [template, select] = useState('Empty plot'),
    [opts, settings] = useState<Generator>(initial)
  const change = (key: string, v: unknown) => settings({ ...opts, [key]: v })
  const design = useMemo(
    () =>
      template === 'Empty plot' ? null : generate({ ...opts, form: template as Generator['form'] }),
    [template, opts],
  )
  const [name, rename] = useState('Untitled project'),
    [w, width] = useState(30),
    [d, depth] = useState(24)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (design) start({ ...design, name: name === 'Untitled project' ? design.name : name }, 0, '3D')
        else {
          const p = blank(name)
          start({ ...p, site: { ...p.site, w, d } })
        }
      }}
    >
      <label className="stack">
        Project name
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
        {['Empty plot', 'Pavilion', 'Gallery'].map((v) => (
          <button
            key={v}
            type="button"
            className={template === v ? 'active' : ''}
            onClick={() => select(v)}
          >
            {v}
          </button>
        ))}
      </div>
      {design ? (
        <>
          <div className="generated">
            <ProjectPreview p={design} />
            <span>
              {fmt(metrics(design).net, 'm', 2, 1)} · {design.levels[0].entities.length} elements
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
            Plot width (m)
            <input type="number" min="1" max="1000" value={w} onChange={(e) => width(+e.target.value)} />
          </label>
          <label className="stack">
            Plot depth (m)
            <input type="number" min="1" max="1000" value={d} onChange={(e) => depth(+e.target.value)} />
          </label>
        </>
      )}
      <button className="wide primary" type="submit">
        Create project <ArrowUpRight />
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
  useEffect(refresh, [p.id])
  return (
    <>
      <button
        className="wide"
        onClick={() => start({ ...p, id: uid(), name: p.name + ' copy' }, 0, 'Plan', true)}
      >
        <Copy />
        Save as a copy
      </button>
      <h4>Create a snapshot</h4>
      <div className="row">
        <input placeholder="Version name" value={label} onChange={(e) => name(e.target.value)} />
        <button
          className="primary"
          onClick={async () => {
            try {
              await snapshot(p, label || 'Version ' + (entries.length + 1))
              name('')
              refresh()
            } catch (err) {
              notify(err)
            }
          }}
        >
          <Save /> Save
        </button>
      </div>
      <p>Open any snapshot as a separate project.</p>
      {entries.map((x) => (
        <button
          key={x.id}
          className="listButton"
          onClick={() => start({ ...x.project, id: uid(), name: x.label })}
        >
          {x.label}
          <small>{new Date(x.modified).toLocaleString()}</small>
        </button>
      ))}
    </>
  )
}
function Exports() {
  const { p, mode } = get()
  return (
    <>
      <p>Save a portable backup with all levels, finishes and viewpoints.</p>
      <button
        className="wide primary"
        onClick={() => download(serialize(p), p.name + '.habitat', 'application/json')}
      >
        <FileJson /> Habitat project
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
          PNG · 3000 px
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
        3D model · GLB
      </button>
      <button
        className="wide"
        onClick={() => download(dxf(p, get().i), p.name + '.dxf', 'application/dxf')}
      >
        Level DXF · metres
      </button>
      <button className="wide" onClick={() => download(schedules(p), p.name + '.csv', 'text/csv')}>
        Schedules CSV
      </button>
      <button
        className="wide"
        onClick={() => {
          switchMode('Sheets')
          close()
        }}
      >
        <SquareDashed />
        Drawings & print
      </button>
      <button className="wide" onClick={() => set({ dialog: 'versions' })}>
        <History />
        Versions & copies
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
                title="Delete level"
                onClick={() => {
                  if (confirm('Remove ' + l.name + ' and its contents? You can undo this.'))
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
        Add above selected level
      </button>
      <button className="wide" onClick={() => insert('copy')}>
        <Copy />
        Duplicate selected level
      </button>
      <button className="wide" onClick={() => insert('below')}>
        <Plus />
        Add basement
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
      <p>Changes apply to every use of {m.name} in this project.</p>
      <Input name="Name" value={m.name} onChange={(v) => setM('name', v)} />
      <label className="field">
        <span>Color</span>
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
            materials: { ...p.materials, [id]: { ...m, name: m.name + ' copy' } },
            levels: p.levels.map((l) => ({
              ...l,
              entities: l.entities.map((e) => (sel.includes(e.id) ? { ...e, mat: id } : e)),
            })),
          })
        }}
      >
        Duplicate & assign to selection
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
        {count} editable windows · {fmt(width, p.units)} each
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
        Insert windows
      </button>
    </>
  )
}
export function Help() {
  return (
    <div className="guide">
      <p>Start with a room. Then try a wall through the middle and watch the floor areas change.</p>
      <h4>01 · Draft a plan</h4>
      <p>
        Press B and click two corners. For exact dimensions, click once, type 6,4 and press Enter. W
        chains walls. Hold Shift for 45° increments or Alt for free placement. Esc ends a tool.
      </p>
      <h4>02 · Shape the space</h4>
      <p>
        D places a door. N places a window. Click a wall first to create repeated windows. Select any
        object to adjust dimensions and finishes. Drag wall endpoints to resize connected rooms.
      </p>
      <h4>03 · Explore</h4>
      <p>
        Press 2 to orbit. Right-drag to pan. Select an object and drag again to move it. Toggle the roof
        to see inside, then compare solstices under Study. In Walk, drag to look and use WASD.
      </p>
      <h4>04 · Keep a copy</h4>
      <p>
        Projects save in this browser. Export a .habitat file before clearing site data or switching
        devices. Sheets produces dimensioned drawings.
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
            <span>{v}</span>
            <kbd>{k}</kbd>
          </div>
        ))}
      </div>
    </div>
  )
}
function Command() {
  const [q, filter] = useState('')
  const list: [string, () => unknown][] = [
    ...tools.map(([id, name]) => [name, () => choose(id)] as [string, () => void]),
    ['Projects', () => set({ dialog: 'projects' })],
    ['Export', () => set({ dialog: 'export' })],
    ['Versions', () => set({ dialog: 'versions' })],
    ['3D', () => switchMode('3D')],
    ['Plan', () => switchMode('Plan')],
    ['Sheets', () => switchMode('Sheets')],
    ['Toggle theme', () => set({ dark: !get().dark })],
    ['Guide', () => set({ dialog: 'help' })],
  ]
  const results = list.filter(([name]) => name.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <input
        className="search"
        placeholder="Search actions…"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            close()
            results[0][1]()
          }
        }}
        value={q}
        onChange={(e) => filter(e.target.value)}
      />
      {results.map(([name, fn]) => (
        <button
          key={name}
          className="listButton"
          onClick={() => {
            close()
            fn()
          }}
        >
          {name}
          <ArrowUpRight />
        </button>
      ))}
    </>
  )
}
const dialogs = {
  projects: ['Projects', Projects],
  new: ['New project', NewProject],
  help: ['Studio guide', Help],
  versions: ['Versions', Versions],
  export: ['Export', Exports],
  level: ['Manage levels', Levels],
  material: ['Material editor', Material],
  command: ['Commands', Command],
  facade: ['Window array', Facade],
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
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="dialogTitle">
          <h2>{title}</h2>
          <button title="Close" onClick={close}>
            <X />
          </button>
        </div>
        <Component />
        {toast && <p role="status">{toast}</p>}
      </div>
    </dialog>
  )
}
