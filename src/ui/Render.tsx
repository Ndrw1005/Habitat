import { tr } from '../locale'
import { useState, useRef, useEffect } from 'react'
import { Image } from 'lucide-react'
import { active } from '../scene/viewport'
import { notify } from '../store'
import { download } from '../io/download'
import { Pick, Range } from './Sidebars'
export function Render() {
  const [size, resize] = useState('3000'),
    [passes, samples] = useState('12'),
    [softness, soften] = useState(0.35)
  const [progress, report] = useState<number | null>(null)
  const job = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => job.current?.abort(), [])
  const save = async () => {
    if (!active || job.current) return
    const controller = new AbortController()
    job.current = controller
    const view = active
    report(0)
    try {
      const { presentation } = await import('../scene/print')
      const blob = await presentation(
        view,
        { size: Number(size), passes: Number(passes), softness },
        controller.signal,
        report,
      )
      if (!controller.signal.aborted) download(blob, view.settings.p.name + ' presentation.png')
    } catch (error) {
      if (!controller.signal.aborted) notify(error)
    } finally {
      job.current = undefined
      report(null)
    }
  }
  return (
    <>
      <p>
        {tr(
          'Render the current camera with subpixel sampling and soft shadows. Selection highlights are omitted. Keep the tab visible during rendering.',
        )}
      </p>
      <fieldset className="renderSettings" disabled={progress !== null}>
        <Pick name="Long edge (px)" value={size} values={['1600', '3000', '4096']} onChange={resize} />
        <Pick name="Samples" value={passes} values={['4', '12', '24']} onChange={samples} />
        <Range
          name="Sun radius"
          min={0}
          max={2}
          step={0.05}
          unit="°"
          value={softness}
          onChange={soften}
        />
      </fieldset>
      {progress === null ? (
        <button className="wide primary" onClick={save}>
          <Image />
          {tr('Render PNG')}
        </button>
      ) : (
        <>
          <progress aria-label={tr('Image progress')} max="1" value={progress} />
          <button className="wide" onClick={() => job.current?.abort()}>
            {tr('Cancel render ·')} {Math.round(progress * 100)}%
          </button>
        </>
      )}
    </>
  )
}
