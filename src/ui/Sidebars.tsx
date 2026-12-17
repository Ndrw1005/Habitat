import { tr, isComposing, matchesLabel, isChinese } from '../locale'
import { unplacedRooms } from '../model/roomLinks'
import { roomName, materialName } from '../locale/names'
import { qualityOptions } from '../scene/quality'
import { wallSolids } from '../model/geometry'
import { jointCount, branchCount } from '../model/junctions'
import { FinishChip } from './Finish'
import { ceiling, maxCeilingHeight } from '../model/ceilings'
import { linkedCut, makeCut } from '../model/links'
import { Divider } from './Divider'
import { openingMarks } from '../model/documentation'
import { dock, dockable } from '../model/layout'
import { volumeOf, conduction, envelope } from '../model/envelope'
import { flights, stairLayout } from '../model/stairs'
import { gradeAt } from '../model/site'
import { Tour } from './Tour'
import { lightPresets, solarClock } from '../model/solarTime'
import { SunPath } from './SunPath'
import { useState, type ReactNode } from 'react'
import {
  Pentagon,
  Spline,
  MousePointer2,
  Hand,
  BrickWall,
  SquareDashed,
  DoorOpen,
  PanelsTopLeft,
  House,
  Type,
  MoveHorizontal,
  Armchair,
  Layers,
  PenTool,
  Plus,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  ChevronDown,
  ChartNoAxesCombined,
  Settings2,
  Sun,
  RotateCw,
  Columns2,
  ArrowUpRight,
  Group,
  Ungroup,
  Split,
  Merge,
  SquareStack,
} from 'lucide-react'
import {
  useStore,
  set,
  get,
  select,
  choose,
  level,
  layers,
  layer,
  erase,
  duplicate,
  commit,
  update,
  rotate,
  patch,
  notify,
  addEntities,
  type Tool,
  type Layer,
} from '../store'
import { catalog, makeItem, objectName } from '../model/catalog'
import {
  fmt,
  elevation,
  round,
  uid,
  kinds,
  roofTypes,
  doorStyles,
  windowStyles,
  wallHeight,
  walls,
  type Entity,
  type Kind,
  type P,
  type Level,
  type Project,
  type Item,
} from '../model/schema'
import { chooseStyle, glazed, operable } from '../model/openings'
import { dualPitch } from '../model/geometry'
import { roofOver } from '../model/roofLinks'
import { RoofProfile } from './RoofProfile'
import { HeadroomProfile } from './StairStudy'
import { TravelReadout } from './TravelStudy'
import { doorModes } from '../model/motion'
import { MeasureInput } from './MeasureInput'
import { OpeningDetail } from './OpeningDetail'
import { angle, rad, length, add, rot, sub, geometry, footprint } from '../model/geometry'
import { metrics, issues, solar, interior, sunHours } from '../model/analysis'
import {
  split,
  merge,
  changed,
  shift,
  outlineProperties,
  replaceLevel,
  remove,
} from '../model/operations'
import { active } from '../scene/viewport'
import { Symbol2D } from './Drawing'
export const tools = [
  ['select', 'Select', MousePointer2, 'V'],
  ['pan', 'Pan', Hand, 'H'],
  ['wall', 'Wall', BrickWall, 'W'],
  ['room', 'Room', SquareDashed, 'B'],
  ['door', 'Door', DoorOpen, 'D'],
  ['window', 'Window', PanelsTopLeft, 'N'],
  ['roof', 'Roof', House, ''],
  ['stair', 'Stair', SquareStack, ''],
  ['arc', 'Arc wall', Spline, 'A'],
  ['mass', 'Polygon', Pentagon, 'P'],
  ['dimension', 'Measure', MoveHorizontal, 'M'],
  ['note', 'Text', Type, ''],
] as const
export const hints: Partial<Record<Tool, string>> = {
  route: 'Pick two floor points · Green is reachable · Rust is disconnected · Esc exits',
  arc: 'Click start, a point on the arc, then end · Creates editable straight segments',
  mass: 'Click corners · Enter closes polygon · Backspace removes last point',
  select: 'Select or drag · Shift adds · Space pans · Scroll zooms',
  pan: 'Drag to pan · Scroll to zoom',
  room: 'Pick opposite corners · Type width,depth after first click',
  wall: 'Click points · Shift locks angles · Type length · Esc finishes',
  door: 'Click on a wall to insert a door',
  window: 'Click on a wall to insert a window',
  roof: 'Pick two corners of the roof footprint',
  dimension: 'Pick two points to place a dimension',
  note: 'Click to place text · Edit it in the inspector',
}
export function Section({
  name,
  children,
  action,
  closed = false,
}: {
  name: string
  children: ReactNode
  action?: ReactNode
  closed?: boolean
}) {
  const [hide, toggle] = useState(closed)
  return (
    <section>
      <div className="sectionTitle">
        <button aria-expanded={!hide} onClick={() => toggle(!hide)}>
          <ChevronDown className={hide ? 'fold' : ''} />
          {tr(name)}
        </button>
        {action}
      </div>
      {!hide && children}
    </section>
  )
}
function StairCheck({ p, i, e }: { p: Project; i: number; e: Item }) {
  const show = useStore((s) => s.inspectHeadroom)
  const target = useStore((s) => s.headroomTarget)
  return (
    <>
      <Check
        name="Check headroom"
        value={show}
        onChange={(v) => set({ inspectHeadroom: v, mode: 'Plan' })}
      />
      {show && (
        <>
          <Input
            name="Headroom target"
            unit={p.units}
            value={target}
            onChange={(v) => {
              if (v > 0 && v <= 12) set({ headroomTarget: v })
            }}
          />
          <HeadroomProfile p={p} i={i} e={e} />
        </>
      )}
    </>
  )
}
export function Input({
  name,
  value,
  onChange,
  unit = '',
  step = 0.1,
  min,
  max,
}: {
  name: string
  value: number | string
  onChange: (v: any) => void
  unit?: string
  step?: number
  min?: number
  max?: number
}) {
  if (typeof value === 'number' && (unit === 'm' || unit === 'ft'))
    return <MeasureInput key={name + unit + value} {...{ name, unit, value, step, onChange }} />
  const factor = unit === 'ft' ? 1 / 0.3048 : 1
  const display = typeof value === 'string' ? value : round(value * factor)
  return (
    <label className="field">
      <span>{tr(name)}</span>
      <span className="entry">
        <input
          key={display}
          aria-label={tr(name)}
          type={typeof value === 'number' ? 'number' : 'text'}
          defaultValue={display}
          min={min}
          max={max}
          step={step}
          onKeyDown={(e) => {
            if (isComposing(e.nativeEvent)) return
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.currentTarget.value = String(display)
              e.currentTarget.blur()
              e.stopPropagation()
            }
          }}
          onBlur={(e) => {
            const el = e.currentTarget,
              v = el.value.trim()
            if (v && v !== String(display)) onChange(typeof value === 'number' ? Number(v) / factor : v)
            el.value = String(display)
          }}
        />
        {unit}
      </span>
    </label>
  )
}
export function Pick({
  name,
  value,
  values,
  onChange,
}: {
  name: string
  value: string
  values: readonly string[]
  onChange: (v: any) => void
}) {
  return (
    <label className="field">
      <span>{tr(name)}</span>
      <select aria-label={tr(name)} value={value} onChange={(e) => onChange(e.target.value)}>
        {values.map((v) => (
          <option key={v} value={v}>
            {tr(v)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Check({
  name,
  value,
  onChange,
}: {
  name: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="field">
      <span>{tr(name)}</span>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}
export function Range({
  name,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = '',
}: {
  name: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
  step?: number
  unit?: string
}) {
  return (
    <label className="range">
      <span>
        {tr(name)}
        <b>
          {round(value, 2)}
          {unit}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}
function Levels() {
  const { i, p } = get()
  return (
    <Section
      name="Levels"
      action={
        <button title={tr('Manage levels')} onClick={() => set({ dialog: 'level' })}>
          <Plus />
        </button>
      }
    >
      <div className="levels">
        {p.levels
          .map((l, j) => (
            <button key={l.id} onClick={() => level(j)} className={i === j ? 'active' : ''}>
              <Layers />
              <span>{l.name}</span>
              <small>{fmt(elevation(p, j), p.units, 1, 1)}</small>
            </button>
          ))
          .reverse()}
      </div>
    </Section>
  )
}
function Library() {
  const [query, search] = useState('')
  const { p, tool } = get()
  return (
    <>
      <input
        placeholder={tr('Search objects…')}
        aria-label={tr('Search objects')}
        className="search"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {[
        ['Construction', 0, 8],
        ['Furniture', 8, 16],
        ['Fixtures', 16, 24],
        ['Landscape & more', 24, kinds.length],
      ].map(([label, a, b]) => {
        const list = kinds
          .slice(+a, +b)
          .filter(
            (k) =>
              matchesLabel(catalog[k][0], query) ||
              matchesLabel(objectName(catalog[k][0]), query) ||
              k.includes(query.trim().toLowerCase()),
          )
        return !list.length ? null : (
          <Section name={String(label)} key={label}>
            <div className="library">
              {list.map((k) => {
                const e = makeItem(k, [0, 0]),
                  size = Math.max(e.w, e.d) * 1.25
                return (
                  <button
                    key={k}
                    className={k === tool ? 'active' : ''}
                    onClick={() => choose(k)}
                    title={fmt(e.w, p.units) + ' × ' + fmt(e.d, p.units)}
                  >
                    <svg viewBox={[-size / 2, -size / 2, size, size].join(' ')}>
                      <Symbol2D e={e} color={p.materials[e.mat]?.color} />
                    </svg>
                    {e.name}
                  </button>
                )
              })}
            </div>
          </Section>
        )
      })}
    </>
  )
}
function LayersPanel() {
  const { p, i, hidden, locked, underlay, labels, sel } = get()
  function toggle(k: Layer, items: Layer[]) {
    return items.includes(k) ? items.filter((x) => x !== k) : [...items, k]
  }
  return (
    <>
      <Section name="Visibility">
        {layers.map((k) => (
          <div className="row layer" key={k}>
            <span>{tr(k)}</span>
            <button
              title={tr('Lock') + ' ' + tr(k)}
              onClick={() => set({ locked: toggle(k, locked), sel: [] })}
            >
              {locked.includes(k) ? <Lock /> : <LockOpen />}
            </button>
            <button
              title={tr('Toggle') + ' ' + tr(k)}
              onClick={() => set({ hidden: toggle(k, hidden), sel: [] })}
            >
              {hidden.includes(k) ? <EyeOff /> : <Eye />}
            </button>
          </div>
        ))}
        <button className="wide" onClick={() => set({ dialog: 'guides' })}>
          {tr('Layout grid')}
          <ArrowUpRight />
        </button>
        {p.guides && (
          <Check
            name="Show grid axes"
            value={get().showGuides}
            onChange={(showGuides) => set({ showGuides })}
          />
        )}
        <Check name="Room labels" value={labels} onChange={(labels) => set({ labels })} />
        {i > 0 && (
          <Check name="Trace level below" value={underlay} onChange={(underlay) => set({ underlay })} />
        )}
      </Section>
      <Section name="Objects">
        {p.levels[i].entities.map((e) => (
          <button
            className={'listButton ' + (sel.includes(e.id) ? 'active' : '')}
            key={e.id}
            disabled={locked.includes(layer(e)) || hidden.includes(layer(e))}
            onClick={() => select([e.id])}
          >
            {e.name}
            <small>{tr(e.type)}</small>
          </button>
        ))}
      </Section>
    </>
  )
}
export function Left() {
  const { left, tool } = useStore()
  return (
    <aside className="left">
      <Divider side="left" />
      <div className="tabs">
        {(
          [
            ['design', 'Build', PenTool],
            ['library', 'Library', Armchair],
            ['layers', 'Layers', Layers],
          ] as const
        ).map(([id, label, Icon]) => (
          <button key={id} onClick={() => set({ left: id })} className={left === id ? 'on' : ''}>
            <Icon />
            {tr(label)}
          </button>
        ))}
      </div>
      <div className="scroll">
        <Levels />
        {left === 'design' ? (
          <>
            <Section name="Tools">
              <div className="tools">
                {tools.map(([id, label, Icon, key]) => (
                  <button
                    key={id}
                    title={tr(label) + (key ? ' (' + key + ')' : '')}
                    className={tool === id ? 'active' : ''}
                    onClick={() => choose(id)}
                  >
                    <Icon />
                    {tr(label)}
                    <kbd>{key}</kbd>
                  </button>
                ))}
              </div>
            </Section>
            <Section name="Quick add">
              <div className="tools">
                {(['column', 'deck', 'tree', 'sofa'] as Kind[]).map((id) => (
                  <button key={id} className={tool === id ? 'active' : ''} onClick={() => choose(id)}>
                    <Plus />
                    {objectName(catalog[id][0])}
                  </button>
                ))}
              </div>
              <button className="wide" onClick={() => set({ left: 'library' })}>
                {tr('Browse library')} <ArrowUpRight />
              </button>
            </Section>
          </>
        ) : left === 'library' ? (
          <Library />
        ) : (
          <LayersPanel />
        )}
      </div>
    </aside>
  )
}
function TypesLink({ name }: { name?: string }) {
  return (
    <button className="wide" onClick={() => set({ dialog: 'types' })}>
      {tr('Opening types')}
      {name && <b className="typeName">{name}</b>}
      <ArrowUpRight />
    </button>
  )
}
function RegisterLink({ mark }: { mark?: string }) {
  return (
    <button className="wide" onClick={() => set({ dialog: 'register' })}>
      {mark && <b>{mark}</b>}
      {tr('Opening register')}
      <ArrowUpRight />
    </button>
  )
}
function ProgramLink() {
  return (
    <button className="wide" onClick={() => set({ dialog: 'program' })}>
      <ChartNoAxesCombined />
      {tr('Room program')}
      <ArrowUpRight />
    </button>
  )
}
function Properties() {
  const s = get(),
    { p, i, sel } = s,
    l = p.levels[i],
    es = l.entities.filter((e) => sel.includes(e.id)),
    e = es[0],
    u = p.units
  const change = (prop: string, v: unknown) => patch({ ...e, [prop]: v } as Entity)
  function num(label: string, k: string, unit: string = u) {
    return (
      <Input name={label} value={Number((e as any)[k])} unit={unit} onChange={(v) => change(k, v)} />
    )
  }
  const cover = (all: boolean) => {
    try {
      addEntities([roofOver(walls(l).filter((w) => all || sel.includes(w.id)))])
    } catch (err) {
      notify(err)
    }
  }
  const m = metrics(p)
  if (!e)
    return (
      <>
        <Section name="Project">
          <Input name="Name" value={p.name} onChange={(v) => commit({ ...p, name: v })} />
          <Pick
            name="Units"
            values={['Metres', 'Feet']}
            value={u === 'ft' ? 'Feet' : 'Metres'}
            onChange={(v) => commit({ ...p, units: v === 'Metres' ? 'm' : 'ft' })}
          />
          <div className="stats">
            <span>
              <small>{tr('Net area')}</small>
              {fmt(m.net, u, 2, 1)}
            </span>
            <span>
              <small>{tr('Rooms')}</small>
              {p.levels.reduce((v, q) => v + interior(q).length, 0)}
            </span>
          </div>
        </Section>
        <Section
          name="Current level"
          action={
            <button title={tr('Manage levels')} onClick={() => set({ dialog: 'level' })}>
              <Layers />
            </button>
          }
        >
          <Input name="Level" value={l.name} onChange={(v) => update({ ...l, name: v })} />
          <Input name="Height" value={l.height} unit={u} onChange={(v) => update({ ...l, height: v })} />
          <Input name="Slab" value={l.slab} unit={u} onChange={(v) => update({ ...l, slab: v })} />
          {walls(l).length >= 2 && (
            <button className="wide" onClick={() => cover(true)}>
              <House />
              {tr('Roof over walls')}
            </button>
          )}
          <Check
            name="Miter wall corners"
            value={!!l.miter}
            onChange={(miter) => update({ ...l, miter })}
          />
          {l.miter && (
            <Check
              name="Fit branch walls"
              value={!!l.fitBranches}
              onChange={(fitBranches) => update({ ...l, fitBranches })}
            />
          )}
          {l.miter && l.fitBranches && (
            <p className="jointHint">{tr('Branch junctions fitted · {n}', { n: branchCount(l) })}</p>
          )}
          {l.miter && (
            <p className="jointHint">
              {jointCount(l)}{' '}
              {tr(
                'fitted wall joints. Short returns, nearby openings and changes in height can keep square ends.',
              )}
            </p>
          )}
          <Check
            name="Resolve wall overlaps"
            value={!!l.resolveOverlaps}
            onChange={(resolveOverlaps) => update({ ...l, resolveOverlaps })}
          />
          {l.resolveOverlaps && (
            <p className="jointHint" data-testid="resolved-walls">
              {tr('Net wall solids · {total} · overlap removed · {removed}', {
                total: fmt(wallSolids(l).volume, u, 3, 3),
                removed: fmt(wallSolids(l).saved, u, 3, 3),
              })}
              <br />
              {tr('Taller walls take priority, then thicker walls. Check fully covered walls in Study.')}
            </p>
          )}
          <Input name="Base datum" value={p.base} unit={u} onChange={(v) => commit({ ...p, base: v })} />
        </Section>
        <Section name="Site">
          <button className="wide" onClick={() => set({ dialog: 'terrain' })}>
            {tr('Terrain study')}
            <ArrowUpRight />
          </button>
          {(
            [
              ['Width', 'w', u],
              ['Depth', 'd', u],
              ['Slope', 'slope', '°'],
              ['North', 'north', '°'],
              ['Latitude', 'latitude', '°'],
            ] as const
          ).map(([name, k, unit]) => (
            <Input
              key={k}
              name={name}
              value={p.site[k]}
              unit={unit}
              onChange={(v) => commit({ ...p, site: { ...p.site, [k]: v } })}
            />
          ))}
          <Input
            name="Slope turn"
            unit="°"
            value={p.site.aspect || 0}
            onChange={(v) => commit({ ...p, site: { ...p.site, aspect: v } })}
          />
          <div className="field">
            <span>{tr('Plot area')}</span>
            <b>{fmt(m.site, u, 2, 1)}</b>
          </div>
          {p.site.boundary && (
            <button
              className="wide"
              onClick={() =>
                commit({ ...p, site: { ...p.site, boundary: undefined, center: undefined } })
              }
            >
              {tr('Reset rectangular plot')}
            </button>
          )}
          <label className="field">
            <span>{tr('Ground')}</span>
            <select
              value={p.site.mat}
              onChange={(e) => commit({ ...p, site: { ...p.site, mat: e.target.value } })}
            >
              {Object.entries(p.materials).map(([id, m]) => (
                <option key={id} value={id}>
                  {materialName(id, m)}
                </option>
              ))}
            </select>
          </label>
        </Section>
        <Section name="Rooms">
          <ProgramLink />
          <RegisterLink />
          <TypesLink />
          {unplacedRooms(l).map((r) => (
            <button
              key={r.id}
              className="listButton short"
              onClick={() => {
                select([r.id])
                set({ dialog: 'program' })
              }}
            >
              {tr('Place room label · {name}', { name: r.name })}
            </button>
          ))}
          {geometry(l).rooms.map((r, j) => (
            <button
              className="listButton"
              key={j}
              onClick={() =>
                r.tag
                  ? select([r.tag.id])
                  : addEntities([
                      {
                        id: uid(),
                        type: 'room',
                        name: roomName(r),
                        mat: r.mat,
                        p: r.p,
                        usage: 'Interior',
                      },
                    ])
              }
            >
              {roomName(r)}
              <small>{fmt(r.area, u, 2, 1)}</small>
            </button>
          ))}
        </Section>
      </>
    )
  const r = geometry(l).rooms.find((r) => r.tag?.id === e.id)
  const allItems = es.every((e) => e.type === 'item')
  const cut = e.type === 'item' && e.kind === 'stair' ? linkedCut(p, i, e.id) : undefined
  const attached = e.type === 'item' && e.stairCut
  const align = (axis: number, distribute = false) => {
    const sorted = (es as Item[]).slice().sort((a, b) => a.p[axis] - b.p[axis])
    const first = sorted[0].p[axis],
      last = sorted.at(-1)!.p[axis]
    update(
      changed(
        l,
        sorted.map((q, j) => {
          const p = [...q.p] as P
          p[axis] = distribute ? first + ((last - first) * j) / (sorted.length - 1) : (first + last) / 2
          return { ...q, p }
        }),
      ),
    )
  }
  return (
    <>
      <Section
        name={es.length > 1 ? tr('{count} selected', { count: es.length }) : e.type}
        action={
          <div className="row">
            {!attached && es.every((e) => 'r' in e) && (
              <button title={tr('Rotate (R)')} onClick={rotate}>
                <RotateCw />
              </button>
            )}
            <button title={tr('Duplicate')} onClick={duplicate}>
              <Copy />
            </button>
            <button title={tr('Delete')} onClick={erase}>
              <Trash2 />
            </button>
          </div>
        }
      >
        {allItems && (
          <>
            <button className="wide" onClick={() => set({ dialog: 'pattern' })}>
              <Columns2 />
              {tr('Repeat objects')}
            </button>
            {es.length === 1 && e.type === 'item' && dockable.has(e.kind) && (
              <button
                className="wide"
                onClick={() => {
                  const next = dock(e, walls(l))
                  if (next) patch(next)
                  else notify('No wall is long enough for this object.')
                }}
              >
                {tr('Align to nearest wall')}
              </button>
            )}
          </>
        )}
        {es.length === 1 ? (
          <>
            <Input
              name={e.type === 'note' ? 'Text' : 'Name'}
              value={e.name}
              onChange={(v) => change('name', v)}
            />
            {e.type === 'wall' && (
              <>
                <Input
                  name="Length"
                  value={length(e)}
                  unit={u}
                  onChange={(v) =>
                    update(shift(l, sel, sub(add(e.a, rot([v, 0], angle(e.a, e.b))), e.b), 'b'))
                  }
                />
                <Input
                  name="Angle"
                  value={angle(e.a, e.b) / rad}
                  unit="°"
                  onChange={(v) =>
                    update(shift(l, sel, sub(add(e.a, rot([length(e), 0], v * rad)), e.b), 'b'))
                  }
                />
                {num('Thickness', 't')}
                <label className="field">
                  <span>{tr('Right face')}</span>
                  <select
                    value={e.back || ''}
                    onChange={(ev) => change('back', ev.target.value || undefined)}
                  >
                    <option value="">{tr('Same finish')}</option>
                    {Object.entries(p.materials).map(([id, v]) => (
                      <option key={id} value={id}>
                        {materialName(id, v)}
                      </option>
                    ))}
                  </select>
                </label>
                <Check name="Match level" value={!e.h} onChange={(v) => change('h', v ? 0 : l.height)} />
                {!!e.h && num('Height', 'h')}
                <button className="wide" onClick={() => update(split(l, e))}>
                  <Split />
                  {tr('Split at midpoint')}
                </button>
                <button className="wide" onClick={() => set({ dialog: 'facade' })}>
                  <Columns2 />
                  {tr('Window array')}
                </button>
              </>
            )}
            {'host' in e && (
              <>
                <Pick
                  name="Style"
                  values={e.type === 'door' ? doorStyles : windowStyles}
                  value={e.style}
                  onChange={(v) =>
                    patch(
                      chooseStyle(
                        e,
                        v,
                        wallHeight(
                          l,
                          walls(l).find((w) => w.id === e.host)!,
                        ),
                      ),
                    )
                  }
                />
                <TypesLink name={p.openingTypes?.find((t) => t.id === e.typeId)?.name} />
                <RegisterLink mark={openingMarks(p).get(e.id)} />
                <OpeningDetail o={e} p={p} t={walls(l).find((w) => w.id === e.host)!.t} />
                {operable(e) && (
                  <Range
                    name="Open fraction"
                    value={Math.round((e.open ?? 0) * 100)}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => change('open', v / 100)}
                  />
                )}
                <TravelReadout p={p} l={l} o={e} />
                {(glazed(e) || e.shade) && (
                  <button className="wide" onClick={() => set({ dialog: 'shading' })}>
                    {tr('Sunshade study')}
                    {e.shade && <b>{fmt(e.shade.depth, u)}</b>}
                    <ArrowUpRight />
                  </button>
                )}
                {e.style === 'folding' && (
                  <Pick
                    name="Folding panels"
                    values={['2', '4', '6', '8']}
                    value={String(e.panels ?? 4)}
                    onChange={(v) => change('panels', +v)}
                  />
                )}
                {e.style === 'bay' && (
                  <Input
                    name="Bay projection"
                    unit={u}
                    value={e.bayDepth ?? 0.6}
                    onChange={(v) => change('bayDepth', v)}
                  />
                )}
                {glazed(e) && (
                  <label className="field">
                    <span>{tr('Glass finish')}</span>
                    <select
                      value={e.glazing ?? 'glass'}
                      onChange={(v) => change('glazing', v.target.value)}
                    >
                      {Object.entries(p.materials)
                        .filter(
                          ([id, m]) =>
                            id === 'glass' ||
                            id === 'smoke' ||
                            id === e.glazing ||
                            (m.opacity < 1 && m.texture === 'plain'),
                        )
                        .map(([id, m]) => (
                          <option key={id} value={id}>
                            {materialName(id, m)}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {num('Width', 'w')}
                {num('Height', 'h')}
                {num('Sill', 'z')}
                {num('Frame', 'frame')}
                <Input
                  name="From start"
                  unit={u}
                  value={length(walls(l).find((w) => w.id === e.host)!) * e.u}
                  onChange={(v) => change('u', v / length(walls(l).find((w) => w.id === e.host)!))}
                />
                {((operable(e) && e.style !== 'pocket') || e.style === 'bay') && (
                  <Check
                    name={
                      e.style === 'bay'
                        ? 'Flip projection'
                        : e.style === 'sliding'
                          ? 'Swap tracks'
                          : 'Flip swing'
                    }
                    value={e.flip}
                    onChange={(v) => change('flip', v)}
                  />
                )}
                {operable(e) && !['double', 'casement'].includes(e.style) && (
                  <Check
                    name={['sliding', 'pocket'].includes(e.style) ? 'Reverse slide' : 'Reverse hinge'}
                    value={e.reverse}
                    onChange={(v) => change('reverse', v)}
                  />
                )}
              </>
            )}
            {e.type === 'item' && e.stairCut && (
              <>
                <p>
                  {tr('Follows the stair on')} {p.levels[i - 1].name}
                  {tr('. Detach to edit its shape independently.')}
                </p>
                <Input
                  name="Edge gap"
                  value={e.stairCut.gap}
                  unit={u}
                  onChange={(gap) => change('stairCut', { ...e.stairCut, gap })}
                />
                <button
                  className="wide"
                  onClick={() => {
                    level(i - 1)
                    select([e.stairCut!.stair])
                  }}
                >
                  {tr('Select stair below')}
                </button>
                <button className="wide" onClick={() => change('stairCut', undefined)}>
                  {tr('Detach opening')}
                </button>
              </>
            )}
            {'r' in e && !attached && (
              <>
                {e.type === 'roof' && e.follow ? (
                  <>
                    <p>
                      {tr('Following {count} wall axes', { count: e.follow.length })} · {fmt(e.w, u)} ×{' '}
                      {fmt(e.d, u)}
                    </p>
                    <button className="wide" onClick={() => select(e.follow!)}>
                      {tr('Select linked walls')}
                    </button>
                    <button className="wide" onClick={() => change('follow', undefined)}>
                      {tr('Detach roof')}
                    </button>
                  </>
                ) : (
                  <>
                    {num('Width', 'w')}
                    {num('Depth', 'd')}
                    {e.type === 'roof' && walls(l).length >= 2 && (
                      <button
                        className="wide"
                        onClick={() =>
                          change(
                            'follow',
                            walls(l).map((v) => v.id),
                          )
                        }
                      >
                        {tr('Link to current walls')}
                      </button>
                    )}
                  </>
                )}
                {e.type === 'item' && e.kind === 'stair' && (
                  <Check
                    name="Follow level height"
                    value={!!e.matchLevel}
                    onChange={(v) => change('matchLevel', v)}
                  />
                )}
                {e.type === 'item' && e.matchLevel ? (
                  <div className="field">
                    <span>{tr('Height')}</span>
                    <b>{fmt(e.h, u)}</b>
                  </div>
                ) : (
                  num(e.type === 'roof' ? 'Thickness' : 'Height', 'h')
                )}
                {e.type === 'item' && e.gradeOffset !== undefined
                  ? num('Terrain offset', 'gradeOffset')
                  : num(
                      e.type === 'roof'
                        ? 'Above level'
                        : isChinese()
                          ? 'Height above level'
                          : 'Elevation',
                      'z',
                    )}
                {num('Rotation', 'r', '°')}
                {e.type === 'roof' ? (
                  <>
                    <Pick
                      name="Profile"
                      value={e.shape}
                      values={roofTypes}
                      onChange={(shape) => {
                        if (
                          (shape === 'mansard' || shape === 'gambrel') &&
                          !dualPitch(e) &&
                          e.upperPitch === undefined
                        )
                          patch({
                            ...e,
                            shape,
                            pitch: 60,
                            upperPitch: Math.min(e.pitch, 30),
                            breakRatio: 0.35,
                          })
                        else change('shape', shape)
                      }}
                    />
                    {num('Overhang', 'over')}
                    {e.shape !== 'flat' && num(dualPitch(e) ? 'Lower pitch' : 'Pitch', 'pitch', '°')}
                    {dualPitch(e) && (
                      <>
                        <Input
                          name="Upper pitch"
                          unit="°"
                          value={e.upperPitch ?? 15}
                          onChange={(v) => change('upperPitch', v)}
                        />
                        <Input
                          name="Break position"
                          unit="%"
                          min={5}
                          max={95}
                          step={1}
                          value={(e.breakRatio ?? 0.35) * 100}
                          onChange={(v) => change('breakRatio', v / 100)}
                        />
                      </>
                    )}
                    <RoofProfile e={e} units={u} />
                    <Check
                      name="Skylight"
                      value={!!e.skylight}
                      onChange={(v) =>
                        change(
                          'skylight',
                          v
                            ? { w: Math.min(2, e.w * 0.45), d: Math.min(1.4, e.d * 0.4), x: 0, y: 0 }
                            : undefined,
                        )
                      }
                    />
                    {e.skylight &&
                      (['w', 'd', 'x', 'y'] as const).map((key, j) => (
                        <Input
                          key={key}
                          name={['Light width', 'Light depth', 'Offset X', 'Offset Y'][j]}
                          unit={u}
                          value={e.skylight![key]}
                          onChange={(v) => change('skylight', { ...e.skylight, [key]: v })}
                        />
                      ))}
                  </>
                ) : (
                  <>
                    {['stair', 'pergola', 'screen', 'rail', 'shelf', 'sofa', 'island'].includes(
                      e.kind,
                    ) && num('Count', 'count', '')}
                    {e.kind === 'lamp' && num('Intensity', 'light', 'lm')}
                    {e.kind === 'mass' && (
                      <button
                        className="wide"
                        onClick={() => {
                          try {
                            const shape = outlineProperties(footprint(e, l))
                            const site = {
                              ...p.site,
                              boundary: shape.outline,
                              w: shape.w,
                              d: shape.d,
                              center: shape.p,
                            }
                            if (commit(replaceLevel({ ...p, site }, i, remove(l, [e.id])), []))
                              notify('Polygon converted to site boundary')
                          } catch (err) {
                            notify(err)
                          }
                        }}
                      >
                        {tr('Convert to plot boundary')}
                      </button>
                    )}
                    {e.kind !== 'stair' && e.kind !== 'void' && (
                      <Check
                        name="Follow terrain"
                        value={e.gradeOffset !== undefined}
                        onChange={(on) => change('gradeOffset', on ? 0 : undefined)}
                      />
                    )}
                    {e.gradeOffset === undefined && (
                      <button
                        className="wide"
                        onClick={() => change('z', round(gradeAt(p.site, e.p) - elevation(p, i)))}
                      >
                        {tr('Set base to terrain')}
                      </button>
                    )}
                    {e.kind === 'stair' && (
                      <>
                        <Pick
                          name="Layout"
                          value={e.flight || 'Straight'}
                          values={flights}
                          onChange={(flight) => {
                            const [w, d] =
                              flight === 'L-shaped'
                                ? [3.6, 3.6]
                                : flight === 'U-shaped'
                                  ? [2.4, 3.6]
                                  : flight === 'Spiral'
                                    ? [2.5, 2.5]
                                    : [1.15, 4.5]
                            patch({ ...e, w, d, flight, count: Math.max(6, e.count) })
                          }}
                        />
                        {(e.flight === 'L-shaped' || e.flight === 'U-shaped') && (
                          <Input
                            name="Flight width"
                            value={stairLayout(e).width}
                            unit={u}
                            onChange={(v) => change('flightWidth', v)}
                          />
                        )}
                        <Check
                          name="Handrail"
                          value={e.rails !== false}
                          onChange={(v) => change('rails', v)}
                        />
                        <p>
                          {tr('Rise')} {fmt(e.h / e.count, u)} {tr('· Min. run')}{' '}
                          {fmt(stairLayout(e).run, u)}
                        </p>
                        <StairCheck p={p} i={i} e={e} />
                        {p.levels[i + 1] &&
                          (cut ? (
                            <>
                              <p>
                                {tr(
                                  'The linked opening follows this stair. Deleting the stair closes its opening.',
                                )}
                              </p>
                              <button
                                className="wide"
                                onClick={() => {
                                  level(i + 1)
                                  select([cut.id])
                                }}
                              >
                                {tr('Select opening above')}
                              </button>
                            </>
                          ) : (
                            <button className="wide" onClick={() => commit(makeCut(p, i, e))}>
                              {tr('Cut slab above')}
                            </button>
                          ))}
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {e.type === 'room' && (
              <>
                <Pick
                  name="Use"
                  value={e.usage}
                  values={['Interior', 'Outside', 'Void']}
                  onChange={(usage) =>
                    patch({ ...e, usage, ceiling: usage === 'Interior' ? e.ceiling : undefined })
                  }
                />
                <ProgramLink />
                {r ? (
                  <>
                    <Check
                      name="Follow boundary edits"
                      value={e.follow !== false}
                      onChange={(follow) => patch({ ...e, follow })}
                    />
                    {e.usage === 'Interior' && e.function && (
                      <p>
                        {tr('Function')} · {tr(e.function)}
                        {e.target ? ' · ' + tr('Target area') + ' ' + fmt(e.target, u, 2) : ''}
                      </p>
                    )}
                    <p>
                      {tr('Area')} {fmt(r.area, u, 2)}
                      <br />
                      {tr('Perimeter')} {fmt(r.perimeter, u)}
                      <br />
                      {tr('Volume')} {fmt(volumeOf(p, l, r), u, 3)}
                    </p>
                    {e.usage === 'Interior' && (
                      <>
                        <Check
                          name="Suspended ceiling"
                          value={!!e.ceiling}
                          onChange={(v) =>
                            change(
                              'ceiling',
                              v
                                ? { height: Math.min(2.7, maxCeilingHeight(p, i)), mat: 'lime' }
                                : undefined,
                            )
                          }
                        />
                        {e.ceiling && (
                          <>
                            <Input
                              name="Clear height"
                              value={e.ceiling.height}
                              unit={u}
                              onChange={(height) => change('ceiling', { ...e.ceiling, height })}
                            />
                            <label className="field">
                              <span>{tr('Ceiling finish')}</span>
                              <select
                                value={e.ceiling.mat}
                                onChange={(ev) =>
                                  change('ceiling', { ...e.ceiling, mat: ev.target.value })
                                }
                              >
                                {Object.entries(p.materials).map(([id, m]) => (
                                  <option key={id} value={id}>
                                    {materialName(id, m)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <p>
                              {tr('Ceiling area')} {fmt(ceiling(p, l, r)!.area, u, 2)}
                              {tr('. Openings above are left clear. Hide roofs to see inside.')}
                            </p>
                          </>
                        )}
                      </>
                    )}
                    {e.usage === 'Interior' && (
                      <button className="wide" onClick={() => set({ dialog: 'arrange' })}>
                        <Armchair />
                        {tr('Suggest furniture')}
                      </button>
                    )}
                  </>
                ) : (
                  <p>{tr('Room marker outside enclosure')}</p>
                )}
              </>
            )}
          </>
        ) : (
          <>
            {es.every((v) => v.type === 'wall') && (
              <button className="wide" onClick={() => cover(false)}>
                <House />
                {tr('Roof over selection')}
              </button>
            )}
            {es.length === 2 && e.type === 'wall' && es[1].type === 'wall' && (
              <button
                className="wide"
                onClick={() => {
                  try {
                    update(merge(l, e, es[1] as typeof e), [e.id])
                  } catch (err) {
                    notify(err)
                  }
                }}
              >
                <Merge />
                {tr('Merge walls')}
              </button>
            )}
            {allItems && (
              <>
                <div className="row">
                  <button
                    className="wide"
                    onClick={() => {
                      const group = uid()
                      update(
                        changed(
                          l,
                          es.map((e) => ({ ...e, group })),
                        ),
                      )
                    }}
                  >
                    <Group />
                    {tr('Group')}
                  </button>
                  <button
                    className="wide"
                    onClick={() =>
                      update(
                        changed(
                          l,
                          es.map((e) => ({ ...e, group: undefined })),
                        ),
                      )
                    }
                  >
                    <Ungroup />
                    {tr('Ungroup')}
                  </button>
                </div>
                {[0, 1].map((a) => (
                  <div key={a} className="row">
                    <button className="wide" onClick={() => align(a)}>
                      {tr('Align')} {a ? 'Y' : 'X'}
                    </button>
                    <button className="wide" onClick={() => align(a, true)}>
                      {tr('Space')} {a ? 'Y' : 'X'}
                    </button>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </Section>
      {!attached && !(e.type === 'roof' && e.follow) && es.length === 1 && ('p' in e || 'a' in e) && (
        <Section name="Position" closed={e.type === 'room'}>
          {('p' in e ? ['p'] : ['a', 'b']).map((key) => (
            <div key={key}>
              {[0, 1].map((j) => {
                const point: P = (e as any)[key]
                return (
                  <Input
                    key={j}
                    name={(key === 'p' ? '' : key.toUpperCase() + ' ') + (j ? 'Y' : 'X')}
                    value={point[j]}
                    unit={u}
                    onChange={(v) => {
                      const delta: P = [0, 0]
                      delta[j] = v - point[j]
                      update(shift(l, sel, delta, key === 'p' ? undefined : (key as 'a' | 'b')))
                    }}
                  />
                )
              })}
            </div>
          ))}
        </Section>
      )}
      {!attached && e.type !== 'dimension' && e.type !== 'note' && (
        <Section
          name={e.type === 'room' ? 'Floor finish' : 'Material'}
          action={
            <button title={tr('Edit material')} onClick={() => set({ dialog: 'material' })}>
              <Settings2 />
            </button>
          }
        >
          <div className="swatches">
            {Object.entries(p.materials).map(([id, m]) => (
              <button
                aria-label={materialName(id, m)}
                title={materialName(id, m)}
                className={e.mat === id ? 'chosen' : ''}
                key={id}
                style={{ backgroundColor: m.color }}
                onClick={() =>
                  update(
                    changed(
                      l,
                      es.map((e) => ({ ...e, mat: id })),
                    ),
                  )
                }
              >
                <FinishChip surface={m} />
              </button>
            ))}
          </div>
          <button className="listButton" onClick={() => set({ dialog: 'material' })}>
            {materialName(e.mat, p.materials[e.mat])}
            <ArrowUpRight />
          </button>
        </Section>
      )}
    </>
  )
}
function Light() {
  const { p } = get(),
    { altitude, azimuth } = solar(p),
    sun = (v: Partial<Project['sun']>) => commit({ ...p, sun: { ...p.sun, ...v } })
  const day = new Date(Date.UTC(2025, 0, p.sun.day))
  const presets = lightPresets(p)
  const timeLabel = solarClock(p.sun.time)
  return (
    <Section name="Sun & sky">
      <Pick
        name="Sky"
        values={['Clear', 'Overcast', 'Studio']}
        value={p.sun.sky}
        onChange={(v) => sun({ sky: v })}
      />
      <label className="field">
        <span>{tr('Date')}</span>
        <input
          type="date"
          value={day.toISOString().slice(0, 10)}
          min="2025-01-01"
          max="2025-12-31"
          onChange={(e) =>
            e.target.value &&
            sun({ day: 1 + (Date.parse(e.target.value) - Date.UTC(2025, 0, 1)) / 86400000 })
          }
        />
      </label>
      <label className="range">
        <span>
          {tr('Solar time')}
          <b>{timeLabel}</b>
        </span>
        <input
          type="range"
          aria-label={tr('Solar time')}
          aria-valuetext={timeLabel}
          min={0}
          max={1440}
          step={1}
          value={Math.round(p.sun.time * 60)}
          onChange={(e) => sun({ time: Number(e.currentTarget.value) / 60 })}
        />
      </label>
      <div className="row seasons">
        {[81, 172, 266, 355].map((day, j) => (
          <button
            key={day}
            className={day === p.sun.day ? 'active' : ''}
            onClick={() => sun({ day, sky: 'Clear' })}
          >
            {tr(['Mar', 'Jun', 'Sep', 'Dec'][j])}
          </button>
        ))}
      </div>
      <p>
        {tr('Altitude')} {round(altitude, 1)}
        {tr('° · Azimuth')} {round(azimuth, 1)}°
      </p>
      <label className="field">
        <span>{tr('Lighting')}</span>
        <select
          value=""
          onChange={(e) => {
            const preset = presets.find(({ name }) => name === e.target.value)
            if (preset?.time !== undefined)
              sun({ time: preset.time, sky: 'Clear', exposure: preset.exposure })
          }}
        >
          <option value="">{tr('Time presets')}</option>
          {presets.map(({ name, time }) => (
            <option key={name} disabled={time === undefined} value={name}>
              {tr(name)} · {time === undefined ? tr('No crossing') : solarClock(time)}
            </option>
          ))}
        </select>
      </label>
      <Range
        name="Exposure"
        min={0.2}
        max={2.2}
        value={p.sun.exposure}
        step={0.05}
        onChange={(exposure) => sun({ exposure })}
      />
    </Section>
  )
}
function Envelope() {
  const { p } = get()
  const [uWall, wall] = useState(0.45),
    [uGlass, glass] = useState(2.4),
    [delta, temperature] = useState(12)
  const values = envelope(p),
    m = conduction(values, uWall, uGlass, delta)
  return (
    <>
      <div className="field">
        <span>{tr('Exterior faces')}</span>
        <b>{fmt(m.total, p.units, 2, 1)}</b>
      </div>
      <div className="field">
        <span>{tr('Glass / facade')}</span>
        <b>{round(m.ratio * 100, 1)}%</b>
      </div>
      {values.map((side, i) => (
        <div key={i} className="facadeMetric">
          <span>{['N', 'E', 'S', 'W'][i]}</span>
          <div>
            <i style={{ width: (100 * side.glazed) / (side.area || 1) + '%' }} />
          </div>
          <b>{fmt(side.glazed, p.units, 2, 1)}</b>
        </div>
      ))}
      <p>
        {tr(
          'Glazing by orientation, including glazed doors. Based on rough openings and room boundaries.',
        )}
      </p>
      <h4>{tr('Heat flow scenario')}</h4>
      <Range name="Wall U" min={0.1} max={4} step={0.05} unit=" W/m²K" value={uWall} onChange={wall} />
      <Range
        name="Glazing U"
        min={0.3}
        max={6}
        step={0.1}
        unit=" W/m²K"
        value={uGlass}
        onChange={glass}
      />
      <Range name="Temperature gap" min={0} max={45} unit=" K" value={delta} onChange={temperature} />
      <div className="field">
        <span>{tr('Opaque')}</span>
        <b>{round(m.opaquePower, 0)} W</b>
      </div>
      <div className="field">
        <span>{tr('Glazing')}</span>
        <b>{round(m.glazingPower, 0)} W</b>
      </div>
      <div className="field">
        <span>{tr('Wall total')}</span>
        <b>{round((m.opaquePower + m.glazingPower) / 1000, 2)} kW</b>
      </div>
      <p>
        {tr(
          'Illustrative U values × facade area × temperature gap. Vertical walls only, including below-grade faces. Excludes air leaks, sun, roofs and thermal bridges. Unsuitable for equipment sizing.',
        )}
      </p>
    </>
  )
}
function Analysis() {
  const s = get(),
    { p, i } = s,
    l = p.levels[i],
    m = metrics(p),
    warnings = issues(p),
    a = (v: number) => fmt(v, p.units, 2, 1)
  const windows = openingsForStudy(l, p)
  return (
    <>
      <Section name="Building totals">
        <ProgramLink />
        <RegisterLink />
        {Object.entries({
          'Gross slab': a(m.gross),
          'Net area': a(m.net),
          Footprint: a(m.footprint),
          'Room volume': fmt(m.volume, p.units, 3, 1),
          'Site coverage': round(100 * m.coverage, 1) + '%',
          'Floor area ratio': round(m.far, 2),
          'Window area': a(m.glazing),
          'Windows / walls': round(m.wwr * 100, 1) + '%',
        }).map(([k, v]) => (
          <div className="field" key={k}>
            <span>{tr(k)}</span>
            <b>{v}</b>
          </div>
        ))}
        <p>{tr('All levels and walls, including partitions. Concept estimates only.')}</p>
      </Section>
      <Section name="Circulation">
        <button className="wide" onClick={() => set({ dialog: 'sight' })}>
          {tr('Seat sightlines')}
          <ArrowUpRight />
        </button>
        <button className="wide" onClick={() => set({ dialog: 'routes' })}>
          {tr('Building routes')}
          <ArrowUpRight />
        </button>
        <Range
          name="Clear width"
          value={s.passage}
          min={0.4}
          max={1.8}
          step={0.05}
          unit=" m"
          onChange={(passage) => set({ passage })}
        />
        <Pick
          name="Door positions"
          values={doorModes}
          value={s.doorPosition}
          onChange={(doorPosition) => set({ doorPosition })}
        />
        <Check
          name="Include furniture"
          value={s.furniture}
          onChange={(furniture) => set({ furniture })}
        />
        <button
          className="wide"
          onClick={() =>
            set({
              mode: 'Plan',
              tool: s.tool === 'route' ? 'select' : 'route',
              waypoints: [],
              exposureMap: false,
              sel: [],
              walking: false,
            })
          }
        >
          {s.tool === 'route' ? tr('Close route study') : tr('Test clear paths')}
        </button>
        <p>
          {tr(
            'Pick A and B on green floor. Rust marks disconnected areas. Clear frames ignores leaves. As drawn uses current travel. Fully open checks maximum travel. Single level, 1.95 m at walls. Approximate grid, no code check.',
          )}
        </p>
      </Section>
      <Section name={tr('Checks ·') + ' ' + warnings.length}>
        {warnings.length ? (
          warnings.map((w, j) => (
            <button
              key={j}
              className="listButton"
              onClick={() => {
                level(w.index)
                select([w.id])
              }}
            >
              {tr(w.text)}
              <ArrowUpRight />
            </button>
          ))
        ) : (
          <p>{tr('No flagged overlaps, free wall ends or stair conflicts. No code review.')}</p>
        )}
      </Section>
      <Light />
      <Section name="Sun path">
        <SunPath />
      </Section>
      <Section name="Facade study">
        <Envelope />
      </Section>
      <Section name="Window sunlight">
        <p>{tr('Estimated hours at opening center, both sides. Same-level wall shading only.')}</p>
        {windows.map(([id, label]) => (
          <button className="listButton" key={id} onClick={() => select([id])}>
            {tr(label)}
          </button>
        ))}
      </Section>
      <Section name="Surface quantities">
        {[...m.quantities].map(([key, v]) => (
          <div key={key} className="field">
            <span>{materialName(key, p.materials[key])}</span>
            <b>{a(v)}</b>
          </div>
        ))}
        <p>
          {tr(
            'Room floors, ceiling linings and both wall faces less openings. Excludes end caps and reveals.',
          )}
        </p>
      </Section>
    </>
  )
}
function openingsForStudy(l: Level, p: Project) {
  const marks = openingMarks(p)
  return [...sunHours(p, l, p.sun.day)].map(([id, n]) => [id, marks.get(id) + ' · ' + n + ' h'])
}
function Views() {
  const s = get(),
    { p } = s
  return (
    <>
      <Section name="Model">
        <Pick
          name="Style"
          values={['Materials', 'Clay', 'Wireframe']}
          value={s.style}
          onChange={(style) => set({ style })}
        />
        <Pick
          name="Display quality"
          values={qualityOptions}
          value={s.quality}
          onChange={(quality) => {
            set({ quality })
            try {
              localStorage.setItem('habitatDisplay', quality)
            } catch {
              /* Private session */
            }
          }}
        />
        <Check name="Show roofs" value={s.roof} onChange={(roof) => set({ roof })} />
        <Check name="Isolate level" value={s.isolated} onChange={(isolated) => set({ isolated })} />
        <Check name="Explode levels" value={s.explode} onChange={(explode) => set({ explode })} />
        <Check name="Section cut" value={s.cut !== null} onChange={(v) => set({ cut: v ? 0 : null })} />
        {s.cut !== null && (
          <Range
            name="Cut Y"
            value={s.cut}
            min={-p.site.d / 2}
            max={p.site.d / 2}
            step={0.1}
            unit=" m"
            onChange={(cut) => set({ cut })}
          />
        )}
      </Section>
      <Light />
      <Section name="Camera">
        {!s.walking && (
          <div className="row seasons">
            {(['Front', 'Side', 'Above', 'Angle'] as const).map((k) => (
              <button key={k} onClick={() => active?.align(k)}>
                {tr(k === 'Angle' && isChinese() ? 'View angle' : k)}
              </button>
            ))}
          </div>
        )}
        <Check
          name="Orthographic"
          value={s.ortho}
          onChange={(ortho) => set({ ortho, view: undefined })}
        />
        <Range
          name="Field of view"
          value={s.fov}
          min={20}
          max={100}
          unit="°"
          onChange={(fov) => set({ fov })}
        />
        <Range
          name="Eye height"
          value={s.eye}
          min={0.5}
          max={2.3}
          step={0.01}
          unit=" m"
          onChange={(eye) => set({ eye })}
        />
        {(!s.ortho || s.walking) && (
          <button
            className="wide"
            onClick={() =>
              active &&
              commit({
                ...p,
                views: [...p.views, active.view(tr('View {n}', { n: p.views.length + 1 }))],
              })
            }
          >
            {tr('Save perspective')}
          </button>
        )}
        {!s.walking && <Tour />}
        {p.views.map((v, i) => (
          <div className="row" key={i}>
            <button
              className="listButton"
              onClick={() => set({ ortho: false, walking: false, fov: v.fov, view: v })}
            >
              {v.name}
            </button>
            <button
              title={tr('Delete camera')}
              onClick={() => commit({ ...p, views: p.views.filter((_, j) => j !== i) })}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </Section>
    </>
  )
}
export function Right() {
  const { right } = useStore()
  return (
    <aside className="right">
      <Divider side="right" />
      <div className="tabs">
        {(
          [
            ['inspect', 'Inspect', Settings2],
            ['analysis', 'Study', ChartNoAxesCombined],
            ['view', 'Scene', Sun],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            aria-pressed={right === id}
            className={right === id ? 'on' : ''}
            onClick={() =>
              set({
                right: id,
                ...(id === 'view'
                  ? { mode: get().mode === 'Split' ? 'Split' : '3D', tool: 'select' }
                  : {}),
              })
            }
          >
            <Icon />
            {tr(label)}
          </button>
        ))}
      </div>
      <div className="scroll" key={right + get().sel[0]}>
        {right === 'analysis' ? <Analysis /> : right === 'view' ? <Views /> : <Properties />}
      </div>
    </aside>
  )
}
