import { tr, language, subscribeLanguage } from './locale'
import { localTemplate } from './locale/names'
import { LanguagePicker } from './ui/Language'
import { Release } from './ui/Release'
import { Lesson } from './ui/Lesson'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useMemo, useSyncExternalStore, useLayoutEffect } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Plus,
  ChevronDown,
  Undo2,
  Redo2,
  PanelLeft,
  PanelRight,
  Maximize,
  Minimize,
  Download,
  Check,
  Command,
  CircleHelp,
  Moon,
  Sun,
  Box,
  SquareDashed,
  Newspaper,
  Columns2,
  FolderOpen,
  History,
  Rotate3D,
  AlertCircle,
} from 'lucide-react'
import { set, get, useStore, keyboard, start, history, switchMode, persist, notify } from './store'
import { readProject } from './io/storage'
import { samples, titles } from './model/examples'
import { metrics } from './model/analysis'
import { Left, Right, hints } from './ui/Sidebars'
import { Workspace } from './ui/Workspace'
import { Model } from './ui/Model'
import { Sheets } from './ui/Sheets'
import { Dialogs, ProjectPreview } from './ui/Dialogs'
import './style.css'
function Brand() {
  return (
    <button
      className="brand"
      aria-label={tr('Habitat home')}
      onClick={() => {
        set({ home: true })
        window.scrollTo(0, 0)
      }}
    >
      <img src="./mark.svg" alt="" />
      Habitat
    </button>
  )
}
async function openStudio() {
  if (!get().home) return
  if (get().status === 'Save failed' || get().past.length) {
    set({ home: false })
    return
  }
  try {
    const id = localStorage.getItem('habitatRecent'),
      item = id && (await readProject(id))
    if (item && !item.archived) {
      start(item.project, item.rev)
      return
    }
  } catch (e) {
    notify(e)
  }
  start(localTemplate(samples[0]()))
}
function Home() {
  const [idx, change] = useState(0),
    p = useMemo(() => samples[idx](), [idx])
  const collection = useMemo(() => samples.map((make) => make()), [])
  const next = (n: number) => change((idx + n + samples.length) % samples.length)
  return (
    <main className="landing">
      <nav>
        <Brand />
        <div className="navlinks">
          <a href="#collection">{tr('Examples')}</a>
          <button onClick={() => set({ dialog: 'projects' })}>{tr('My projects')}</button>
          <button onClick={() => set({ dialog: 'help' })}>{tr('Guide')}</button>
        </div>
        <div className="entryActions">
          <LanguagePicker />
          <button className="open" onClick={openStudio}>
            {tr('Open studio')} <ArrowUpRight />
          </button>
        </div>
      </nav>
      <div className="hero">
        <div className="intro">
          <div className="eyebrow">
            <i />
            {tr('Architectural design studio')}
          </div>
          <h1>
            {tr('Architecture')}
            <br />
            <em>{tr('in your hands.')}</em>
          </h1>
          <p>{tr('Draw plans, shape buildings and explore your spaces in 3D. All in your browser.')}</p>
          <div className="cta">
            <button className="primary" onClick={() => set({ dialog: 'new' })}>
              <Plus /> {tr('New project')}
            </button>
            <button onClick={() => start(localTemplate(samples[idx]()), 0, '3D')}>
              {tr('Explore model')} <ArrowRight />
            </button>
          </div>
        </div>
        <div className="heroModel">
          <Model hero={p} />
        </div>
        <div className="heroHint">
          <Rotate3D /> {tr('Drag to orbit')}
        </div>
        <div className="caption">
          <div className="counter">
            0{idx + 1} <span>/ 0{samples.length}</span>
          </div>
          <div>
            <strong>{tr(p.name)}</strong>
            <small>
              {metrics(p).net.toFixed(0)} m² &nbsp; · &nbsp; {p.levels.length}{' '}
              {p.levels.length === 1 ? tr('level') : tr('levels')}
            </small>
          </div>
          <div className="arrows">
            <button title={tr('Previous example')} onClick={() => next(-1)}>
              <ArrowLeft />
            </button>
            <button title={tr('Next example')} onClick={() => next(1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
      <div className="collection" id="collection">
        <div className="eyebrow">
          <i />
          {tr('Project collection')}
        </div>
        <h2>{tr('Open a working design.')}</h2>
        <div className="gallery">
          {samples.map((make, j) => (
            <button key={j} onClick={() => start(localTemplate(make()))}>
              <div>
                <ProjectPreview p={collection[j]} />
              </div>
              <strong>
                {tr(titles[j])}
                <ArrowUpRight />
              </strong>
              <span>{tr(collection[j].description)}</span>
            </button>
          ))}
        </div>
      </div>
      <footer>
        <Brand />
        <span>{tr('Local-first · Your work stays on this device')}</span>
        <button onClick={() => set({ dialog: 'help' })}>
          {tr('Studio guide')} <ArrowUpRight />
        </button>
      </footer>
    </main>
  )
}
function Studio() {
  const s = useStore(),
    { mode, tool, p } = s,
    show = mode !== 'Sheets' && !s.focus
  useEffect(() => {
    const mobile = matchMedia('screen and (max-width: 720px)')
    const overlay = matchMedia('screen and (max-width: 980px)')
    const layout = () => ({ showLeft: get().showLeft, showRight: get().showRight })
    let desktop = overlay.matches ? { showLeft: true, showRight: true } : layout()
    let compact = overlay.matches
    const adapt = () => {
      if (!matchMedia('screen').matches) return
      if (!overlay.matches) {
        if (compact) set(desktop)
        compact = false
        return
      }
      if (!compact) desktop = layout()
      compact = true
      if (mobile.matches) set({ showLeft: false, showRight: false })
      else if (get().showLeft && get().showRight) set({ showRight: false })
    }
    mobile.addEventListener('change', adapt)
    overlay.addEventListener('change', adapt)
    return () => {
      mobile.removeEventListener('change', adapt)
      overlay.removeEventListener('change', adapt)
    }
  }, [])
  return (
    <main className="studio">
      <header>
        <Brand />
        <i />
        <button
          className="filename"
          title={tr('Open projects')}
          onClick={() => set({ dialog: 'projects' })}
        >
          <span>{p.name}</span>
          <ChevronDown />
        </button>
        <button
          title={tr(s.status) + ' ' + tr('· Save now')}
          className="status"
          onClick={() =>
            s.status === 'Save failed'
              ? set({ dialog: 'versions' })
              : persist().then((v) => v && notify('Saved locally'))
          }
        >
          {s.status === 'Save failed' ? <AlertCircle /> : <Check />}
          <span>{tr(s.status)}</span>
        </button>
        <div className="modes">
          {(
            [
              ['Plan', SquareDashed],
              ['3D', Box],
              ['Split', Columns2],
              ['Sheets', Newspaper],
            ] as const
          ).map(([name, Icon]) => (
            <button
              aria-pressed={mode === name}
              title={name === 'Split' ? tr('Linked views (4)') : undefined}
              onClick={() => switchMode(name)}
              key={name}
              className={mode === name ? 'selected' : ''}
            >
              <Icon />
              {tr(name)}
            </button>
          ))}
        </div>
        <div className="actions">
          <button title={tr('Undo')} disabled={!s.past.length} onClick={() => history()}>
            <Undo2 />
          </button>
          <button title={tr('Redo')} disabled={!s.future.length} onClick={() => history(true)}>
            <Redo2 />
          </button>
          <i />
          <button title={tr('Versions')} onClick={() => set({ dialog: 'versions' })}>
            <History />
          </button>
          <button title={tr('Commands')} onClick={() => set({ dialog: 'command' })}>
            <Command />
          </button>
          <button title={tr('Export')} className="primary" onClick={() => set({ dialog: 'export' })}>
            <Download />
            <span>{tr('Export')}</span>
          </button>
        </div>
      </header>
      <div className="work">
        {show && s.showLeft && <Left />}
        <div className="central">
          {show || s.focus ? (
            <div className="overbar">
              <button
                title={tr('Toggle tools')}
                onClick={() =>
                  set({
                    showLeft: !s.showLeft,
                    focus: false,
                    ...(innerWidth < 1000 ? { showRight: false } : {}),
                  })
                }
              >
                <PanelLeft />
              </button>
              <button title={tr('Levels')} onClick={() => set({ dialog: 'level' })}>
                {p.levels[s.i].name}
                <ChevronDown />
              </button>
              <div className="spacer" />
              <button title={tr('Focus mode')} onClick={() => set({ focus: !s.focus })}>
                {s.focus ? <Minimize /> : <Maximize />}
              </button>
              <button
                title={tr('Toggle properties')}
                onClick={() =>
                  set({
                    showRight: !s.showRight,
                    focus: false,
                    ...(innerWidth < 1000 ? { showLeft: false } : {}),
                  })
                }
              >
                <PanelRight />
              </button>
            </div>
          ) : null}
          {s.guided && mode !== 'Sheets' && <Lesson />}
          {mode === 'Sheets' ? <Sheets key={p.id} /> : <Workspace key={p.id} />}
        </div>
        {show && s.showRight && <Right />}
      </div>
      <div className="bottom">
        <button title={tr('Projects')} onClick={() => set({ dialog: 'projects' })}>
          <FolderOpen />
          {tr('Projects')}
        </button>
        <i />
        <span>
          {mode === 'Plan' || mode === 'Split'
            ? s.placingType && (tool === 'window' || tool === 'door')
              ? tr('Place {name} on a wall · Shift repeats', {
                  name: p.openingTypes?.find((t) => t.id === s.placingType)?.name ?? tr(tool),
                })
              : tr(hints[tool] || 'Click to place · R rotates · Shift repeats')
            : mode === '3D'
              ? tr('Drag to orbit · Right-drag to pan · Select, then drag to move')
              : tr('Drawings generated from current project')}
        </span>
        <div className="spacer" />
        <LanguagePicker />
        <button onClick={() => set({ dark: !s.dark })} title={tr('Toggle theme')}>
          {s.dark ? <Sun /> : <Moon />}
        </button>
        <button title={tr('Guide')} onClick={() => set({ dialog: 'help' })}>
          <CircleHelp /> {tr('Guide')}
        </button>
      </div>
    </main>
  )
}
function App() {
  const locale = useSyncExternalStore(subscribeLanguage, language)
  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.title = tr('Habitat — Architectural Studio')
  }, [locale])
  const { home, toast, dark } = useStore()
  useEffect(() => {
    const confirm = (e: BeforeUnloadEvent) => {
      if (get().status !== 'Saved') {
        e.preventDefault()
        e.returnValue = 'Unsaved edits'
      }
    }
    window.addEventListener('keydown', keyboard)
    window.addEventListener('beforeunload', confirm)
    return () => {
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('beforeunload', confirm)
    }
  }, [])
  return (
    <div className={dark && !home ? 'dark' : ''}>
      {home ? <Home /> : <Studio />}
      <Release />
      <Dialogs />
      {toast && (
        <div className="toast" role="status">
          {tr(toast)}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
