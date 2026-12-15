import { useEffect, useRef, useState } from 'react'
import { Film, Play, Square, Video } from 'lucide-react'
import { active } from '../scene/viewport'
import { tour, videoMime } from '../scene/flight'
import { get, notify } from '../store'
export function Tour() {
  const [duration, time] = useState(8),
    [state, stage] = useState(''),
    stop = useRef<(() => void) | undefined>(undefined)
  const { views } = get().p
  useEffect(() => () => stop.current?.(), [])
  if (views.length < 2) return <p>Save two perspectives to create a camera path.</p>
  const play = (save: boolean) => {
    if (!active) return
    try {
      stage(save ? 'Recording' : 'Playing')
      stop.current = tour(active, duration, save, (error) => {
        stage('')
        if (error) notify(error)
      })
    } catch (e) {
      stage('')
      notify(e)
    }
  }
  return (
    <div className="tour">
      <h4>
        <Film /> Camera path
      </h4>
      <label className="field">
        <span>Duration</span>
        <select disabled={!!state} value={duration} onChange={(e) => time(+e.target.value)}>
          {[4, 8, 15, 30, 60].map((n) => (
            <option value={n} key={n}>
              {n} seconds
            </option>
          ))}
        </select>
      </label>
      {state ? (
        <button className="wide active" onClick={() => stop.current?.()}>
          <Square />
          {state} · Cancel
        </button>
      ) : (
        <div className="row">
          <button className="wide" onClick={() => play(false)}>
            <Play />
            Preview
          </button>
          {videoMime() && (
            <button className="wide" onClick={() => play(true)}>
              <Video />
              Video
            </button>
          )}
        </div>
      )}
      <p>Follows saved views in order. Keep the tab visible during export.</p>
    </div>
  )
}
