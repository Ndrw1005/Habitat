import { tr, language } from '../locale'
import { bounds, footprint } from '../model/geometry'
import { pointstr } from './Drawing'
import { boundary } from '../model/site'
import { useLayoutEffect, useRef, useState } from 'react'
import { Scan, Focus, Building2, Footprints, Box, Layers3, Camera, House } from 'lucide-react'
import { useStore, set, notify, startWalk } from '../store'
import type { Project, P } from '../model/schema'
import { Viewport } from '../scene/viewport'
import { Drawing } from './Drawing'
import { download } from '../io/download'
export function Model({ hero, draft }: { hero?: Project; draft?: Project }) {
  const s = useStore(),
    canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<Viewport>(undefined),
    [error, fail] = useState(false)
  const locale = language()
  const options = hero
    ? { ...useStore.getInitialState(), quality: s.quality, p: hero }
    : draft
      ? { ...s, p: draft }
      : s
  useLayoutEffect(() => {
    try {
      view.current = new Viewport(canvas.current!, options, !!hero)
    } catch (err) {
      console.error(err)
      fail(true)
    }
    return () => view.current?.destroy()
  }, [])
  useLayoutEffect(() => {
    view.current?.update(options)
  }, [options, locale])
  if (error)
    return (
      <div className="fallback">
        <svg width="100%" height="90%" viewBox="-16 -13 32 26">
          <Drawing p={options.p} l={options.p.levels[options.i]} />
        </svg>
        {tr('WebGL unavailable · Plan view')}
      </div>
    )
  return (
    <>
      <canvas ref={canvas} className="webgl" aria-label={tr('Interactive 3D model')} />
      {!hero && (
        <>
          <div className="viewbar">
            {!s.walking && (
              <>
                <button
                  title={s.sel.length ? tr('Fit whole site') : tr('Fit model (F)')}
                  onClick={() => view.current?.home()}
                >
                  <Scan />
                </button>
                <button title={tr('Frame building')} onClick={() => view.current?.frame()}>
                  <Building2 />
                </button>
                {s.sel.length > 0 && (
                  <button title={tr('Frame selection (F)')} onClick={() => view.current?.frame(true)}>
                    <Focus />
                  </button>
                )}
                <button
                  title={tr('Toggle orthographic')}
                  className={s.ortho ? 'active' : ''}
                  onClick={() => set({ ortho: !s.ortho, view: undefined })}
                >
                  <Box />
                </button>
                <button
                  title={tr('Show roofs')}
                  className={s.roof ? 'active' : ''}
                  onClick={() => set({ roof: !s.roof })}
                >
                  <House />
                </button>
                <button
                  title={tr('Isolate level')}
                  className={s.isolated ? 'active' : ''}
                  onClick={() => set({ isolated: !s.isolated })}
                >
                  <Layers3 />
                </button>
                <i />
              </>
            )}
            <button
              className={s.walking ? 'active' : ''}
              onClick={() => (s.walking ? set({ walking: false, walkPath: undefined }) : startWalk())}
            >
              <Footprints />
              {s.walking ? tr('Exit walk') : tr('Walk')}
            </button>
            <button
              title={tr('Save image')}
              onClick={async () => {
                try {
                  download(await view.current!.png(), s.p.name + '.png')
                } catch (e) {
                  notify(e)
                }
              }}
            >
              <Camera />
            </button>
          </div>
          {s.walking && (
            <>
              <WalkMap />
              <div className="precision">
                {s.walkPath && s.walkPath.length > 1
                  ? tr('Following route · Drag to take control')
                  : matchMedia('(pointer:coarse)').matches
                    ? tr('Drag pad to move · Swipe to look')
                    : tr('W A S D to move · Drag to look · Esc to exit')}
              </div>
              <div
                className="joystick"
                aria-label={tr('Movement pad')}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const el = e.currentTarget
                  if (!el.hasPointerCapture(e.pointerId)) return
                  const b = el.getBoundingClientRect(),
                    x = e.clientX - b.x - b.width / 2,
                    y = e.clientY - b.y - b.height / 2,
                    r = Math.max(40, Math.hypot(x, y))
                  el.style.setProperty('--joy-x', (x / r) * 30 + 'px')
                  el.style.setProperty('--joy-y', (y / r) * 30 + 'px')
                  view.current?.drive([x / r, y / r])
                }}
                onLostPointerCapture={(e) => {
                  e.currentTarget.style.cssText = ''
                  view.current?.drive([0, 0])
                }}
              >
                <i />
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}

function WalkMap() {
  const { p, i, walkPath } = useStore()
  const runs: P[][] = []
  walkPath?.forEach((node, k) => {
    if (node.i !== i) return
    if (!k || walkPath[k - 1].i !== i) runs.push([])
    runs.at(-1)!.push(node.p)
  })
  const l = p.levels[i],
    b = bounds([...boundary(p.site), ...l.entities.flatMap((e) => footprint(e, l))])
  const f = Math.max(b.w, b.d) / 145
  return (
    <svg
      className="walkMap"
      data-walk-level={i}
      aria-label={tr('Walking position')}
      viewBox={[b.x - 2 * f, b.y - 2 * f, b.w + 4 * f, b.d + 4 * f].join(' ')}
    >
      <Drawing p={p} l={l} labels={false} hidden={['Roofs', 'Notes']} site />
      {runs.map((run, k) => (
        <polyline key={k} points={pointstr(run)} stroke="#137a66" strokeWidth={2 * f} fill="none" />
      ))}
      <g data-walk-pin="">
        <g transform={`scale(${f})`}>
          <path d="M0 -9L6 5L0 3L-6 5Z" fill="#ed5120" stroke="#fff" strokeWidth="1.4" />
        </g>
      </g>
    </svg>
  )
}
