import { useLayoutEffect, useRef, useState } from 'react'
import { Scan, Footprints, Box, Layers3, Camera, House } from 'lucide-react'
import { useStore, set, notify } from '../store'
import type { Project } from '../model/schema'
import { Viewport } from '../scene/viewport'
import { Drawing } from './Drawing'
import { download } from '../io/download'
export function Model({ hero }: { hero?: Project }) {
  const s = useStore(),
    canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<Viewport>(undefined),
    [error, fail] = useState(false)
  const options = hero ? { ...useStore.getInitialState(), p: hero } : s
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
  }, [options])
  if (error)
    return (
      <div className="fallback">
        <svg width="100%" height="90%" viewBox="-16 -13 32 26">
          <Drawing p={options.p} l={options.p.levels[options.i]} />
        </svg>
        WebGL unavailable · Plan view
      </div>
    )
  return (
    <>
      <canvas ref={canvas} className="webgl" aria-label="Interactive 3D model" />
      {!hero && (
        <>
          <div className="viewbar">
            {!s.walking && (
              <>
                <button title="Fit model (F)" onClick={() => view.current?.home()}>
                  <Scan />
                </button>
                <button
                  title="Toggle orthographic"
                  className={s.ortho ? 'active' : ''}
                  onClick={() => set({ ortho: !s.ortho, view: undefined })}
                >
                  <Box />
                </button>
                <button
                  title="Show roofs"
                  className={s.roof ? 'active' : ''}
                  onClick={() => set({ roof: !s.roof })}
                >
                  <House />
                </button>
                <button
                  title="Isolate level"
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
              onClick={() =>
                set({
                  walking: !s.walking,
                  view: undefined,
                  explode: false,
                  isolated: false,
                  cut: null,
                  sel: [],
                })
              }
            >
              <Footprints />
              {s.walking ? 'Exit walk' : 'Walk'}
            </button>
            <button
              title="Save image"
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
          {s.walking && <div className="precision">W A S D to move · Drag to look · Esc to exit</div>}
        </>
      )}
    </>
  )
}
