import { Lesson } from './ui/Lesson'
import { createRoot } from 'react-dom/client'
import { useState, useEffect, useMemo } from 'react'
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
import { Plan } from './ui/Plan'
import { Model } from './ui/Model'
import { Sheets } from './ui/Sheets'
import { Dialogs, ProjectPreview } from './ui/Dialogs'
import './style.css'
function Brand() {
  return (
    <button
      className="brand"
      aria-label="Habitat home"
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
  start(samples[0]())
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
          <a href="#collection">Examples</a>
          <button onClick={() => set({ dialog: 'projects' })}>My projects</button>
          <button onClick={() => set({ dialog: 'help' })}>Guide</button>
        </div>
        <button className="open" onClick={openStudio}>
          Open studio <ArrowUpRight />
        </button>
      </nav>
      <div className="hero">
        <div className="intro">
          <div className="eyebrow">
            <i />
            Architectural design studio
          </div>
          <h1>
            Architecture
            <br />
            <em>in your hands.</em>
          </h1>
          <p>Draw plans, shape buildings and explore your spaces in 3D. All in your browser.</p>
          <div className="cta">
            <button className="primary" onClick={() => set({ dialog: 'new' })}>
              <Plus /> New project
            </button>
            <button onClick={() => start(p, 0, '3D')}>
              Explore model <ArrowRight />
            </button>
          </div>
        </div>
        <div className="heroModel">
          <Model hero={p} />
        </div>
        <div className="heroHint">
          <Rotate3D /> Drag to orbit
        </div>
        <div className="caption">
          <div className="counter">
            0{idx + 1} <span>/ 0{samples.length}</span>
          </div>
          <div>
            <strong>{p.name}</strong>
            <small>
              {metrics(p).net.toFixed(0)} m² &nbsp; · &nbsp; {p.levels.length}{' '}
              {p.levels.length === 1 ? 'level' : 'levels'}
            </small>
          </div>
          <div className="arrows">
            <button title="Previous example" onClick={() => next(-1)}>
              <ArrowLeft />
            </button>
            <button title="Next example" onClick={() => next(1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
      <div className="collection" id="collection">
        <div className="eyebrow">
          <i />
          Project collection
        </div>
        <h2>Open a working design.</h2>
        <div className="gallery">
          {samples.map((make, j) => (
            <button key={j} onClick={() => start(make())}>
              <div>
                <ProjectPreview p={collection[j]} />
              </div>
              <strong>
                {titles[j]}
                <ArrowUpRight />
              </strong>
              <span>{collection[j].description}</span>
            </button>
          ))}
        </div>
      </div>
      <footer>
        <Brand />
        <span>Local-first · Your work stays on this device</span>
        <button onClick={() => set({ dialog: 'help' })}>
          Studio guide <ArrowUpRight />
        </button>
      </footer>
    </main>
  )
}
function Studio() {
  const s = useStore(),
    { mode, tool, p } = s,
    show = mode !== 'Sheets' && !s.focus
  return (
    <main className="studio">
      <header>
        <Brand />
        <i />
        <button className="filename" title="Open projects" onClick={() => set({ dialog: 'projects' })}>
          <span>{p.name}</span>
          <ChevronDown />
        </button>
        <button
          title={s.status + ' · Save now'}
          className="status"
          onClick={() =>
            s.status === 'Save failed'
              ? set({ dialog: 'versions' })
              : persist().then((v) => v && notify('Saved locally'))
          }
        >
          {s.status === 'Save failed' ? <AlertCircle /> : <Check />}
          <span>{s.status}</span>
        </button>
        <div className="modes">
          {(
            [
              ['Plan', SquareDashed],
              ['3D', Box],
              ['Sheets', Newspaper],
            ] as const
          ).map(([name, Icon]) => (
            <button
              onClick={() => switchMode(name)}
              key={name}
              className={mode === name ? 'selected' : ''}
            >
              <Icon />
              {name}
            </button>
          ))}
        </div>
        <div className="actions">
          <button title="Undo" disabled={!s.past.length} onClick={() => history()}>
            <Undo2 />
          </button>
          <button title="Redo" disabled={!s.future.length} onClick={() => history(true)}>
            <Redo2 />
          </button>
          <i />
          <button title="Versions" onClick={() => set({ dialog: 'versions' })}>
            <History />
          </button>
          <button title="Commands" onClick={() => set({ dialog: 'command' })}>
            <Command />
          </button>
          <button title="Export" className="primary" onClick={() => set({ dialog: 'export' })}>
            <Download />
            <span>Export</span>
          </button>
        </div>
      </header>
      <div className="work">
        {show && s.showLeft && <Left />}
        <div className="central">
          {show || s.focus ? (
            <div className="overbar">
              <button
                title="Toggle tools"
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
              <button title="Levels" onClick={() => set({ dialog: 'level' })}>
                {p.levels[s.i].name}
                <ChevronDown />
              </button>
              <div className="spacer" />
              <button title="Focus mode" onClick={() => set({ focus: !s.focus })}>
                {s.focus ? <Minimize /> : <Maximize />}
              </button>
              <button
                title="Toggle properties"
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
          {mode === 'Plan' ? <Plan /> : mode === '3D' ? <Model /> : <Sheets />}
        </div>
        {show && s.showRight && <Right />}
      </div>
      <div className="bottom">
        <button title="Projects" onClick={() => set({ dialog: 'projects' })}>
          <FolderOpen />
          Projects
        </button>
        <i />
        <span>
          {mode === 'Plan'
            ? hints[tool] || 'Click to place · R rotates · Shift repeats'
            : mode === '3D'
              ? 'Drag to orbit · Right-drag to pan · Select, then drag to move'
              : 'Drawings generated from current project'}
        </span>
        <div className="spacer" />
        <button onClick={() => set({ dark: !s.dark })} title="Toggle theme">
          {s.dark ? <Sun /> : <Moon />}
        </button>
        <button title="Guide" onClick={() => set({ dialog: 'help' })}>
          <CircleHelp /> Guide
        </button>
      </div>
    </main>
  )
}
function App() {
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
      <Dialogs />
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline cache unavailable'))
}
