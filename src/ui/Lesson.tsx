import { tr } from '../locale'
import { useState } from 'react'
import { ChevronDown, X, ArrowRight } from 'lucide-react'
import { blank } from '../model/catalog'
import { interior } from '../model/analysis'
import { fmt, openings } from '../model/schema'
import { choose, set, start, switchMode, useStore, type Tool } from '../store'

export async function lesson() {
  const p = blank(tr('Garden studio'))
  p.site.w = 16
  p.site.d = 12
  p.description = tr(
    'A small garden studio for reading and quiet work. One window frames the garden and brings daylight to the desk.',
  )
  if (await start(p)) set({ guided: true, tool: 'room' })
}

export function Lesson() {
  const [folded, toggle] = useState(false)
  const { p, tool, mode, exposureMap } = useStore()
  const l = p.levels[0],
    room = interior(l)[0]
  const ready = [
    !!room,
    openings(l).some((o) => o.type === 'door'),
    openings(l).some((o) => o.type === 'window'),
    l.entities.some((e) => e.type === 'item'),
    l.entities.some((e) => e.type === 'roof'),
    exposureMap,
    mode === '3D',
  ]
  const progress = ready.findIndex((ok) => !ok)
  const area = room ? fmt(room.area, p.units, 2, 1) : ''
  const steps: [string, string, string, Tool?][] = [
    [
      'Enclose a studio',
      'Click the first corner near the upper left of the plot. Type 6,4 then Enter, or pick the opposite corner.',
      'Use room tool',
      'room',
    ],
    [
      'Make an entrance',
      'The clear floor measures {area} after wall thickness. Click the middle of the left wall for a door.',
      'Use door tool',
      'door',
    ],
    [
      'Frame the view',
      'Add a window in a long wall. Choose a place with room for a desk beside the opening.',
      'Use window tool',
      'window',
    ],
    [
      'Make space for work',
      'Place the desk near the light. R turns it. Leave a path from the entrance.',
      'Place desk',
      'desk',
    ],
    [
      'Shelter the room',
      'Click opposite outside corners to add a roof. Try a shed profile in Inspect.',
      'Draw roof',
      'roof',
    ],
    [
      'See the light',
      'Compare light near the window and at the back of the room. The map counts hours of direct sun.',
      'Map sunlight',
    ],
    [
      'Inspect the volume',
      'Inspect the design from above. In 3D, use the roof button to look inside.',
      'Explore in 3D',
    ],
    [
      'Present the design',
      'Your editable project has {area} of interior space. Open the portfolio to review its plan, elevation and model together.',
      'Finish in Sheets',
    ],
  ]
  const idx = progress === -1 ? 7 : progress
  const [name, details, action, next] = steps[idx]
  const proceed = () => {
    if (next) {
      choose(next)
      return
    }
    if (idx === 5) {
      switchMode('Plan')
      set({ exposureMap: true, right: 'analysis' })
      return
    }
    if (idx === 6) {
      switchMode('3D')
      return
    }
    set({ guided: false, exposureMap: false })
    switchMode('Sheets')
  }
  return (
    <section className="lesson" aria-label={tr('Garden studio lesson')}>
      <div className="row">
        <button className="lessonTitle" aria-expanded={!folded} onClick={() => toggle(!folded)}>
          <small>{idx + 1} / 8</small>
          <strong aria-live="polite">{tr(name)}</strong>
          <ChevronDown />
        </button>
        <button title={tr('End lesson')} onClick={() => set({ guided: false })}>
          <X />
        </button>
      </div>
      {!folded && (
        <>
          <p>{tr(details, { area })}</p>
          {next && tool === next ? (
            <small>{tr('Tool active · Click in plan')}</small>
          ) : (
            <button onClick={proceed} className="lessonAction">
              {tr(action)}
              <ArrowRight />
            </button>
          )}
        </>
      )}
    </section>
  )
}
