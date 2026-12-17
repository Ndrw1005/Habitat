import { useState, useLayoutEffect, useEffect, useMemo, useRef, useDeferredValue } from 'react'
import { Columns2, Rows2 } from 'lucide-react'
import { tr } from '../locale'
import { type Level, type Project, type P, fmt, round } from '../model/schema'
import { bounds, clamp, rot, footprint } from '../model/geometry'
import { directions, type Face } from '../model/drawings'
import { layer, select, set, useStore } from '../store'
import { path } from './Drawing'
import { Plan } from './Plan'
import { Model } from './Model'

const options = ['3D', 'Elevation', 'Section', 'Model and section'] as const
type Kind = (typeof options)[number]
type Layout = { kind: Kind; stack: boolean; ratio: number }
const storageKey = 'habitatStudioLayout'
function preferences(): Layout {
  const defaults: Layout = { kind: '3D', stack: false, ratio: 0.5 }
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (options.includes(s?.kind) && typeof s.stack === 'boolean' && Number.isFinite(s.ratio))
      return { kind: s.kind, stack: s.stack, ratio: clamp(s.ratio, 0.28, 0.72) }
  } catch {
    /* Private window */
  }
  return defaults
}

type Drawing = { faces: Face[]; soil: P[][]; fallback: boolean }
function Vertical({ p, dir, cut }: { p: Project; dir: number; cut?: number }) {
  const { sel, hidden, i } = useStore()
  const worker = useRef<Worker>(undefined),
    serial = useRef(0),
    sent = useRef<Project>(undefined)
  const [drawing, show] = useState<Drawing>(),
    [error, fail] = useState(false),
    [busy, wait] = useState(true)
  useEffect(() => {
    const w = new Worker(new URL('../scene/drawing.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      if (serial.current !== data.id) return
      show(data.error ? undefined : data)
      fail(!!data.error)
      wait(false)
    }
    w.onerror = () => {
      fail(true)
      wait(false)
    }
    return () => {
      w.terminate()
      sent.current = undefined
    }
  }, [])
  useEffect(() => {
    const id = ++serial.current
    wait(true)
    const timer = window.setTimeout(() => {
      worker.current?.postMessage({ project: p === sent.current ? undefined : p, dir, cut, id })
      sent.current = p
    }, 40)
    return () => window.clearTimeout(timer)
  }, [p, dir, cut])
  const items = useMemo(
    () => new Map(p.levels.flatMap((l, j) => l.entities.map((e) => [e.id, { e, j }] as const))),
    [p],
  )
  const extent = useMemo(() => {
    const b = bounds(drawing?.faces.flatMap((f) => f.points) ?? [])
    const pad = Math.max(1, b.w * 0.055, b.d * 0.055)
    return [b.x - pad, b.y - pad, b.w + 2 * pad, b.d + 2 * pad].join(' ')
  }, [drawing])
  const [zoom, setZoom] = useState(1),
    [pan, move] = useState<P>([0, 0])
  const drag = useRef<{ x: number; y: number; origin: P }>(undefined)
  const reset = () => {
    setZoom(1)
    move([0, 0])
  }
  useEffect(reset, [dir, p.id])
  return (
    <div className="verticalPane" aria-busy={busy}>
      {drawing && (
        <svg
          viewBox={extent}
          aria-label={tr('Projected drawing')}
          data-testid="vertical-view"
          onWheel={(e) => setZoom((v) => clamp(v * Math.exp(-0.002 * e.deltaY), 0.5, 10))}
          onDoubleClick={reset}
          onPointerDown={(e) => {
            if (e.button === 1 || (e.button === 0 && !(e.target as Element).closest('[data-entity]'))) {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, y: e.clientY, origin: pan }
            }
          }}
          onPointerMove={(e) => {
            const a = drag.current
            if (!a) return
            const scale = e.currentTarget.getScreenCTM()?.a ?? 1
            move([a.origin[0] + (e.clientX - a.x) / scale, a.origin[1] + (e.clientY - a.y) / scale])
          }}
          onLostPointerCapture={() => (drag.current = undefined)}
          onClick={(ev) => {
            const id = (ev.target as Element).closest('[data-entity]')?.getAttribute('data-entity')
            if (!id || busy) return
            const source = items.get(id)
            if (!source || hidden.includes(layer(source.e))) return
            set({ i: source.j, tool: 'select' })
            select(ev.shiftKey && i === source.j ? [...sel, id] : [id])
          }}
        >
          <g
            transform={
              'translate(' +
              pan.join(' ') +
              ') translate(' +
              extentCenter(extent) +
              ') scale(' +
              zoom +
              ') translate(' +
              extentCenter(extent, -1) +
              ')'
            }
          >
            {drawing.soil.map((ring, j) => (
              <path key={j} d={path([ring])} fill="#d6cbb7" />
            ))}
            {drawing.faces.map((f, j) => {
              const picked = f.entity && sel.includes(f.entity)
              const glass = p.materials[f.mat]?.opacity < 0.9
              return (
                <path
                  key={j}
                  d={path([f.points, ...(f.holes ?? [])])}
                  data-entity={f.entity}
                  fillRule="evenodd"
                  vectorEffect="non-scaling-stroke"
                  stroke={picked ? '#d14317' : f.cut ? '#242924' : '#595952'}
                  strokeWidth={picked ? 1.7 : f.cut ? 1.25 : 0.62}
                  fill={
                    picked
                      ? '#ff8356'
                      : f.cut
                        ? '#3e413d'
                        : glass
                          ? '#bbcfd2'
                          : (p.materials[f.mat]?.color ?? '#dddcd7')
                  }
                />
              )
            })}
          </g>
        </svg>
      )}
      <div className="projectionInfo">
        <span>
          {tr(
            error
              ? 'View unavailable for this cut.'
              : busy
                ? 'Computing drawing…'
                : drawing?.fallback
                  ? 'Simplified visibility'
                  : 'Select a face to edit its source.',
          )}
        </span>
        <button onClick={reset}>{tr('Fit project')}</button>
      </div>
    </div>
  )
}
function extentCenter(extent: string, sign = 1) {
  const [x, y, w, h] = extent.split(' ').map(Number)
  return [sign * (x + w / 2), sign * (y + h / 2)].join(' ')
}

export function Workspace() {
  const { mode, p, i, right } = useStore()
  const [layout, layoutTo] = useState(preferences)
  const [dir, orient] = useState(0),
    [position, place] = useState<number>()
  const [preview, show] = useState<Level>()
  const host = useRef<HTMLDivElement>(null)
  const [narrow, resize] = useState(false)
  const split = mode === 'Split'
  const { kind, ratio } = layout
  const stack = narrow || layout.stack
  const vertical = split && kind !== '3D'
  const cutOn = vertical && kind !== 'Elevation'
  const model = mode === '3D' || (split && (kind === '3D' || kind === 'Model and section'))
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => resize(e.contentRect.width < 685))
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (right === 'view' && split && !model) layoutTo((l) => ({ ...l, kind: '3D' }))
  }, [right, split])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(layout))
    } catch {
      /* Private mode */
    }
  }, [layout])
  useEffect(() => {
    if (!split) show(undefined)
  }, [split])
  const staged = useMemo(
    () =>
      split && preview?.id === p.levels[i].id
        ? { ...p, levels: p.levels.map((l, j) => (j === i ? preview : l)) }
        : undefined,
    [preview, split, p, i],
  )
  const draft = useDeferredValue(staged)
  const ext = useMemo(() => {
    if (!cutOn) return { min: -1, max: 1 }
    const ps = p.levels.flatMap((l) =>
      l.entities
        .filter((e) => e.type === 'wall' || e.type === 'roof' || e.type === 'item')
        .flatMap((e) => footprint(e, l)),
    )
    const b = bounds(ps.map((pt) => rot(pt, (-dir * Math.PI) / 2)))
    return { min: Math.floor(b.y) - 1, max: Math.ceil(b.y + b.d) + 1 }
  }, [p, dir, cutOn])
  const cut = clamp(position ?? round((ext.min + ext.max) * 0.5, 2), ext.min, ext.max)
  const change = (n: number) => layoutTo((l) => ({ ...l, ratio: clamp(n, 0.28, 0.72) }))
  const triple = split && kind === 'Model and section'
  return (
    <div
      ref={host}
      className={
        'workViews' + (split ? ' divided' : '') + (stack ? ' stacked' : '') + (triple ? ' triple' : '')
      }
    >
      {split && (
        <div className="viewOptions">
          <select
            aria-label={tr('Companion view')}
            value={kind}
            onChange={(e) => {
              layoutTo({ ...layout, kind: e.target.value as Kind })
              if (right === 'view') set({ right: 'inspect' })
            }}
          >
            {options.map((k) => (
              <option key={k} value={k}>
                {tr(k)}
              </option>
            ))}
          </select>
          {vertical && (
            <select
              aria-label={tr('Viewing direction')}
              value={dir}
              onChange={(e) => {
                orient(Number(e.target.value))
                place(undefined)
              }}
            >
              {directions.map((k, j) => (
                <option key={k} value={j}>
                  {tr(k)}
                </option>
              ))}
            </select>
          )}
          {cutOn && (
            <label className="planeSlider">
              <input
                type="range"
                aria-label={tr('Section position')}
                step={0.01}
                {...ext}
                value={cut}
                onChange={(e) => place(Number(e.target.value))}
              />
              <span>{fmt(cut, p.units)}</span>
            </label>
          )}
          {!narrow && (
            <button
              title={tr(stack ? 'Place side by side' : 'Stack views')}
              onClick={() => layoutTo({ ...layout, stack: !layout.stack })}
            >
              {stack ? <Columns2 /> : <Rows2 />}
            </button>
          )}
        </div>
      )}
      <div
        className="paneBody"
        style={
          split
            ? {
                [stack ? 'gridTemplateRows' : 'gridTemplateColumns']:
                  'minmax(0,' + ratio + 'fr) 7px minmax(0,' + (1 - ratio) + 'fr)',
              }
            : {}
        }
      >
        {mode !== '3D' && (
          <div className="planPane">
            <Plan
              onPreview={split ? show : undefined}
              section={cutOn ? { dir, cut, move: place } : undefined}
            />
          </div>
        )}
        {split && (
          <div
            className="paneGrip"
            role="separator"
            tabIndex={0}
            aria-label={tr('Resize views')}
            aria-orientation={stack ? 'horizontal' : 'vertical'}
            aria-valuemin={28}
            aria-valuemax={72}
            aria-valuenow={Math.round(ratio * 100)}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const b = e.currentTarget.parentElement!.getBoundingClientRect()
              change(stack ? (e.clientY - b.top) / b.height : (e.clientX - b.left) / b.width)
            }}
            onKeyDown={(e) => {
              if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
                return
              e.preventDefault()
              e.stopPropagation()
              change(
                e.key === 'Home'
                  ? 0.28
                  : e.key === 'End'
                    ? 0.72
                    : ratio + (['ArrowUp', 'ArrowLeft'].includes(e.key) ? -0.03 : 0.03),
              )
            }}
            onDoubleClick={() => change(0.5)}
          />
        )}
        {(model || vertical) && (
          <div className="companionPane" key="companion">
            {model && (
              <div className="modelPane">
                <Model draft={draft} />
              </div>
            )}
            {vertical && <Vertical p={draft ?? p} dir={dir} cut={cutOn ? cut : undefined} />}
          </div>
        )}
      </div>
    </div>
  )
}
