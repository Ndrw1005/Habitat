import type { Walker } from './model/walk'
import { elevation } from './model/schema'
import type { DoorMode } from './model/motion'
import { isComposing } from './locale'
import { savedQuality, type Quality } from './scene/quality'
import { resolveLinks } from './model/links'
import { turn } from './model/layout'
import { create } from 'zustand'
import { blank, catalog } from './model/catalog'
import { type Entity, type Project, type Level, type Kind, type P, type View } from './model/schema'
import { decode, replaceLevel, remove, subset, cloneSet, shift, changed } from './model/operations'
import { save } from './io/storage'
import { geometry } from './model/geometry'
export type Tool =
  | 'route'
  | 'select'
  | 'pan'
  | 'room'
  | 'wall'
  | 'window'
  | 'door'
  | 'roof'
  | 'dimension'
  | 'note'
  | 'arc'
  | Kind
export type Mode = 'Plan' | '3D' | 'Sheets' | 'Split'
export type Panel = 'design' | 'library' | 'layers' | 'inspect' | 'analysis' | 'view'
export type Layer = 'Walls' | 'Openings' | 'Roofs' | 'Rooms' | 'Objects' | 'Notes' | 'Site'
export const layers: Layer[] = ['Walls', 'Openings', 'Roofs', 'Rooms', 'Objects', 'Notes', 'Site']
export const layer = (e: Entity): Layer =>
  e.type === 'wall'
    ? 'Walls'
    : 'host' in e
      ? 'Openings'
      : e.type === 'room'
        ? 'Rooms'
        : e.type === 'roof'
          ? 'Roofs'
          : e.type === 'item'
            ? 'Objects'
            : 'Notes'
export type Dialog =
  | 'projects'
  | 'transfer'
  | 'help'
  | 'export'
  | 'command'
  | 'versions'
  | 'level'
  | 'material'
  | 'new'
  | 'facade'
  | 'register'
  | 'types'
  | 'routes'
  | 'sight'
  | 'shading'
  | 'guides'
  | 'terrain'
  | 'program'
  | 'arrange'
  | 'pattern'
  | 'orientation'
  | 'render'
  | null
export type State = {
  p: Project
  i: number
  sel: string[]
  placingType?: string
  tool: Tool
  mode: Mode
  left: Panel
  right: Panel
  dialog: Dialog
  past: Project[]
  future: Project[]
  guided: boolean
  home: boolean
  status: string
  toast: string
  clipboard: Entity[]
  hidden: Layer[]
  locked: Layer[]
  snap: boolean
  grid: number
  showGuides: boolean
  underlay: boolean
  fit: number
  roof: boolean
  isolated: boolean
  explode: boolean
  ortho: boolean
  cut: number | null
  quality: Quality
  style: 'Materials' | 'Clay' | 'Wireframe'
  dark: boolean
  focus: boolean
  walkPath?: Walker[]
  walking: boolean
  eye: number
  fov: number
  view?: View
  rotate: number
  doorPosition: DoorMode
  inspectTravel: boolean
  inspectHeadroom: boolean
  headroomTarget: number
  passage: number
  furniture: boolean
  waypoints: P[]
  exposureMap: boolean
  showLeft: boolean
  showRight: boolean
  labels: boolean
}
export const useStore = create<State>(() => ({
  p: blank(),
  i: 0,
  sel: [],
  tool: 'select',
  mode: 'Plan',
  left: 'design',
  right: 'inspect',
  dialog: null,
  past: [],
  future: [],
  guided: false,
  home: true,
  status: 'Saved',
  toast: '',
  clipboard: [],
  hidden: [],
  locked: [],
  snap: true,
  grid: 0.1,
  showGuides: true,
  underlay: false,
  fit: 0,
  roof: true,
  isolated: false,
  explode: false,
  ortho: true,
  cut: null,
  style: 'Materials',
  quality: savedQuality(),
  dark: false,
  focus: false,
  walkPath: undefined,
  walking: false,
  eye: 1.62,
  fov: 55,
  rotate: 0,
  doorPosition: 'Clear frames',
  inspectTravel: false,
  inspectHeadroom: false,
  headroomTarget: 2,
  passage: 0.75,
  furniture: true,
  waypoints: [],
  exposureMap: false,
  showLeft: true,
  showRight: true,
  labels: true,
}))
export const get = useStore.getState,
  set = useStore.setState
export const current = () => get().p.levels[get().i]
let timer: ReturnType<typeof setTimeout>
export function notify(msg: unknown) {
  clearTimeout(timer)
  set({ toast: msg instanceof Error ? msg.message : String(msg) })
  timer = setTimeout(() => set({ toast: '' }), 4300)
}
let rev = 0,
  stored: Project | undefined,
  queue: Promise<boolean> = Promise.resolve(true)
export function persist() {
  const p = get().p
  queue = queue.then(async () => {
    if (get().p.id !== p.id) return true
    if (stored === p) {
      if (get().p === p) set({ status: 'Saved' })
      return true
    }
    try {
      const entry = await save(p, rev)
      rev = entry.rev
      stored = p
      if (get().p === p) {
        set({ status: 'Saved' })
        try {
          localStorage.setItem('habitatRecent', p.id)
        } catch {}
      }
      return true
    } catch (err) {
      set({ status: 'Save failed' })
      notify(err)
      return false
    }
  })
  return queue
}
export async function start(p: Project, revision = 0, mode: Mode = 'Plan', asCopy = false) {
  if (get().status !== 'Saved' && !(await persist()) && !asCopy) return false
  try {
    p = decode(p)
    p.levels.forEach(geometry)
  } catch (e) {
    notify(e)
    return false
  }
  const s = useStore.getInitialState()
  rev = revision
  stored = revision ? p : undefined
  set({
    ...s,
    placingType: undefined,
    p,
    mode,
    right: mode === '3D' ? 'view' : 'inspect',
    home: false,
    dark: get().dark,
    quality: get().quality,
    fit: get().fit + 1,
    status: revision ? 'Saved' : 'Saving…',
    showLeft: window.innerWidth > 720,
    showRight: window.innerWidth > 980,
  })
  if (!revision) await persist()
  else
    try {
      localStorage.setItem('habitatRecent', p.id)
    } catch {}
  return true
}
export function commit(project: Project, sel = get().sel, i = get().i) {
  try {
    const p = resolveLinks(get().p, project)
    decode(p)
    // Keep unchanged levels referentially stable for the geometry cache.
    for (const l of p.levels) geometry(l)
    i = Math.max(0, Math.min(i, p.levels.length - 1))
    set((s) => ({ past: [...s.past.slice(-79), s.p], future: [], sel, i, p, status: 'Saving…' }))
    void persist()
    if (
      p !== project &&
      p.levels.some(
        (l, index) =>
          l !== project.levels[index] &&
          l.entities.some((e, j) => {
            const initial = project.levels[index].entities[j]
            return e.type === 'room' && e.unplaced && initial?.type === 'room' && !initial.unplaced
          }),
      )
    )
      notify('Room label needs placement. Review it in Room program.')
    else if (
      p !== project &&
      p.levels.some(
        (l, i) =>
          l !== project.levels[i] &&
          l.entities.some(
            (e) =>
              e.type === 'roof' &&
              !e.follow &&
              project.levels[i].entities.some((t) => t.id === e.id && t.type === 'roof' && t.follow),
          ),
      )
    )
      notify('Roof detached. The remaining walls cannot support its footprint.')
    return true
  } catch (e) {
    notify(e)
    return false
  }
}
export const update = (l: Level, sel?: string[]) => commit(replaceLevel(get().p, get().i, l), sel)
export function history(redo = false) {
  const { p, past, future, i, sel } = get(),
    target = (redo ? future : past).at(-1)
  if (!target) return
  const next = Math.min(i, target.levels.length - 1)
  const floor = target.levels[next]
  const remaining = new Set(
    floor.entities
      .filter((e) => e.type !== 'room' || geometry(floor).rooms.some((r) => r.tag?.id === e.id))
      .map((e) => e.id),
  )
  set({
    p: target,
    past: redo ? [...past, p] : past.slice(0, -1),
    future: redo ? future.slice(0, -1) : [...future, p],
    sel: sel.filter((id) => remaining.has(id)),
    status: 'Saving…',
    i: next,
  })
  void persist()
}
export function patch(e: Entity) {
  return update(changed(current(), [e]))
}
export function addEntities(es: Entity[]) {
  if (!es.length) return
  if (es.some((e) => get().locked.includes(layer(e)))) return notify('Unlock the layer to edit it.')
  if (
    update(
      { ...current(), entities: [...current().entities, ...es] },
      es.map((e) => e.id),
    )
  ) {
    set({ hidden: get().hidden.filter((a) => !es.some((e) => layer(e) === a)), right: 'inspect' })
    return true
  }
}
export function select(ids: string[]) {
  const l = current(),
    groups = new Set(
      l.entities.flatMap((e) => (ids.includes(e.id) && e.type === 'item' && e.group ? [e.group] : [])),
    )
  const sel = l.entities
    .filter(
      (e) =>
        !get().locked.includes(layer(e)) &&
        (ids.includes(e.id) || (e.type === 'item' && e.group && groups.has(e.group))),
    )
    .map((e) => e.id)
  set({ sel, ...(sel.length ? { right: 'inspect' as const } : {}) })
}
export function erase() {
  const ids = get().sel
  if (ids.length) update(remove(current(), ids), [])
}
export function copy() {
  set({ clipboard: subset(current(), get().sel) })
}
export function paste() {
  const es = cloneSet(get().clipboard, [0.5, 0.5])
  for (const e of es)
    if ('host' in e && !es.some((w) => w.id === e.host)) {
      const w = current().entities.find((w) => w.id === e.host)
      if (w?.type === 'wall') {
        const t = (e.w + 0.12) / Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1])
        e.u += e.u + t > 0.96 ? -t : t
      }
    }
  if (addEntities(es)) set({ clipboard: es })
}
export function duplicate() {
  copy()
  paste()
}
export function choose(tool: Tool, placingType?: string) {
  set({
    placingType,
    tool,
    sel: [],
    rotate: 0,
    walking: false,
    mode: get().mode === 'Split' ? 'Split' : 'Plan',
    right: 'inspect',
    ...(window.innerWidth < 721 ? { showLeft: false, showRight: false } : {}),
  })
}
export function switchMode(mode: Mode) {
  const last = get()
  const linked =
    (mode === 'Split' || last.mode === 'Split') && mode !== 'Sheets' && last.mode !== 'Sheets'
  set({
    mode,
    tool: 'select',
    walking: false,
    view: linked ? last.view : undefined,
    right: mode === '3D' && !(linked && last.sel.length) ? 'view' : 'inspect',
    sel: linked ? last.sel : [],
  })
}
export function level(i: number) {
  set({ i, sel: [], waypoints: [], tool: 'select', walking: false, fit: get().fit + 1, view: undefined })
}
export function rotate() {
  const { sel, tool } = get()
  if (tool in catalog) {
    set({ rotate: (get().rotate + 90) % 360 })
    return
  }
  const es = current().entities.filter((e) => sel.includes(e.id))
  if (es.length && es.every((e) => 'r' in e)) update(changed(current(), turn(es, 90)))
}
export function keyboard(e: KeyboardEvent) {
  if (isComposing(e)) return
  const s = get(),
    key = e.key.toLowerCase(),
    mod = e.metaKey || e.ctrlKey
  if (key === 'escape') {
    set({
      dialog: null,
      ...(!s.dialog ? { tool: 'select', sel: [], walking: false, focus: false } : {}),
    })
    return
  }
  if (
    s.home ||
    s.dialog ||
    s.walking ||
    (e.target instanceof HTMLInputElement &&
      !(
        mod &&
        (key === 'z' || key === 'y') &&
        ['checkbox', 'radio', 'range'].includes(e.target.type)
      )) ||
    e.target instanceof HTMLTextAreaElement ||
    e.target instanceof HTMLSelectElement ||
    e.altKey
  )
    return
  const action: Record<string, () => unknown> = mod
    ? {
        z: () => history(e.shiftKey),
        y: () => history(true),
        c: copy,
        v: paste,
        d: duplicate,
        s: () => persist().then((ok) => ok && notify('Saved on this device')),
        k: () => set({ dialog: 'command' }),
        a: () =>
          select(
            current()
              .entities.filter((e) => !s.hidden.includes(layer(e)))
              .map((e) => e.id),
          ),
      }
    : {
        v: () => choose('select'),
        w: () => choose('wall'),
        a: () => choose('arc'),
        p: () => choose('mass'),
        b: () => choose('room'),
        d: () => choose('door'),
        n: () => choose('window'),
        m: () => choose('dimension'),
        h: () => choose('pan'),
        r: rotate,
        delete: erase,
        backspace: erase,
        '1': () => switchMode('Plan'),
        '2': () => switchMode('3D'),
        '3': () => switchMode('Sheets'),
        '4': () => switchMode('Split'),
        f: () => set({ fit: s.fit + 1 }),
        g: () => set({ snap: !s.snap }),
        '?': () => set({ dialog: 'help' }),
        '\\': () => set({ focus: !s.focus }),
      }
  const arrows: Record<string, P> = {
    arrowup: [0, -1],
    arrowdown: [0, 1],
    arrowleft: [-1, 0],
    arrowright: [1, 0],
  }
  if (action[key]) {
    e.preventDefault()
    action[key]()
  } else if (arrows[key] && s.sel.length) {
    e.preventDefault()
    update(shift(current(), s.sel, arrows[key].map((x) => x * (e.shiftKey ? 1 : s.grid)) as P))
  }
}

export function startWalk(points?: P[] | Walker[]) {
  const { p, i } = get()
  const walkPath = points?.map((node): Walker =>
    Array.isArray(node) ? { p: node, i, z: elevation(p, i) } : node,
  )
  set({
    dialog: null,
    i: walkPath?.[0]?.i ?? i,
    mode: '3D',
    tool: 'select',
    right: 'view',
    walking: true,
    view: undefined,
    explode: false,
    isolated: false,
    cut: null,
    sel: [],
    walkPath,
  })
}
