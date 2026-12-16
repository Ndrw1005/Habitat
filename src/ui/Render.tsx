import { tr } from '../locale'
import { useState, useRef, useEffect } from 'react'
import { Image, ChevronsLeftRight, Sun } from 'lucide-react'
import { active } from '../scene/viewport'
import { daylight, treatments, type Treatment } from '../scene/composition'
import { notify } from '../store'
import { download } from '../io/download'
import { Pick, Range } from './Sidebars'

const adjustments = [
  ['contact', 'Contact shadows', 0, 1.5, 0.05],
  ['radius', 'Contact radius', 0.1, 2.5, 0.05],
  ['warmth', 'Warmth', -1, 1, 0.05],
  ['saturation', 'Saturation', 0, 1.5, 0.02],
  ['contrast', 'Contrast', 0.75, 1.25, 0.01],
] as const
type Proof = { url: string; settings: string }

function Comparison({ proof }: { proof?: Proof }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [split, move] = useState(40)
  const [ratio, setRatio] = useState(1.5)
  useEffect(() => {
    if (!active || !canvas.current) return
    const { canvas: source, w, h, settings } = active
    setRatio(w / h)
    const c = canvas.current
    const scale = Math.min(1, 1440 / Math.max(source.width, source.height))
    c.width = Math.max(1, Math.round(source.width * scale))
    c.height = Math.max(1, Math.round(source.height * scale))
    const ctx = c.getContext('2d')!
    ctx.fillStyle = settings.dark ? '#252825' : '#eaeae5'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(source, 0, 0, c.width, c.height)
  }, [])
  return (
    <div className="proofMount">
      <div className="proof" style={{ aspectRatio: ratio, maxWidth: 54 * ratio + 'dvh' }}>
        <canvas ref={canvas} aria-label={tr('Viewport')} />
        {proof && (
          <img
            src={proof.url}
            alt={tr('Lighting preview')}
            style={{ clipPath: 'inset(0 0 0 ' + split + '%)' }}
          />
        )}
        {(!proof || split > 17) && <span>{tr('Viewport')}</span>}
        {proof && (
          <>
            {split < 83 && <span className="proofTag">{tr('Preview')}</span>}
            <div className="splitLine" style={{ left: split + '%' }}>
              <ChevronsLeftRight />
            </div>
            <input
              type="range"
              aria-label={tr('Compare preview')}
              min={0}
              max={100}
              value={split}
              onChange={(e) => move(Number(e.currentTarget.value))}
            />
          </>
        )}
      </div>
    </div>
  )
}

export function Render() {
  const [size, resize] = useState('3000'),
    [passes, samples] = useState('12'),
    [softness, soften] = useState(0.35),
    [treatment, adjust] = useState<Treatment>(daylight)
  const [proof, setProof] = useState<Proof>()
  const [progress, report] = useState<number | null>(null)
  const job = useRef<AbortController | undefined>(undefined)
  const settings = JSON.stringify([treatment, softness])
  const preset = Object.entries(treatments).find(
    ([, t]) => JSON.stringify(t) === JSON.stringify(treatment),
  )?.[0]
  useEffect(() => () => job.current?.abort(), [])
  useEffect(
    () => () => {
      if (proof) URL.revokeObjectURL(proof.url)
    },
    [proof],
  )
  const render = async (preview: boolean) => {
    if (!active || job.current) return
    const controller = new AbortController()
    job.current = controller
    const view = active
    report(0)
    try {
      const { presentation } = await import('../scene/print')
      if (controller.signal.aborted) return
      const blob = await presentation(
        view,
        {
          size: preview ? 800 : Number(size),
          passes: preview ? 4 : Number(passes),
          softness,
          treatment,
        },
        controller.signal,
        report,
      )
      if (controller.signal.aborted) return
      if (preview) setProof({ url: URL.createObjectURL(blob), settings })
      else download(blob, view.settings.p.name + ' presentation.png')
    } catch (error) {
      if (!controller.signal.aborted) notify(error)
    } finally {
      job.current = undefined
      report(null)
    }
  }
  return (
    <div className="renderLayout">
      <section>
        <Comparison proof={proof} />
        <div className="proofTools">
          <button disabled={progress !== null} onClick={() => render(true)}>
            <Sun />
            {tr('Preview lighting')}
          </button>
          <span role="status">
            {!proof
              ? tr('800 px · 4 samples')
              : proof.settings !== settings
                ? tr('Settings changed. Refresh the preview.')
                : tr('Drag to compare with the viewport.')}
          </span>
        </div>
        <p>
          {tr(
            'Contact shadows use surfaces visible to the camera. Only the presentation PNG uses these settings.',
          )}
        </p>
      </section>
      <div>
        <fieldset className="renderSettings" disabled={progress !== null}>
          <Pick
            name="Rendering style"
            value={preset ?? 'Custom'}
            values={preset ? Object.keys(treatments) : ['Custom', ...Object.keys(treatments)]}
            onChange={(key: keyof typeof treatments) => adjust(treatments[key])}
          />
          {adjustments.map(([key, name, min, max, step]) => (
            <Range
              key={key}
              name={name}
              min={min}
              max={max}
              step={step}
              unit={key === 'radius' ? ' m' : ''}
              value={treatment[key]}
              onChange={(value) => adjust({ ...treatment, [key]: value })}
            />
          ))}
          <Range
            name="Sun radius"
            min={0}
            max={2}
            step={0.05}
            unit="°"
            value={softness}
            onChange={soften}
          />
          <Pick name="Long edge (px)" value={size} values={['1600', '3000', '4096']} onChange={resize} />
          <Pick name="Samples" value={passes} values={['4', '12', '24']} onChange={samples} />
        </fieldset>
        {progress === null ? (
          <button className="wide primary" onClick={() => render(false)}>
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
        <p>{tr('Selection highlights are omitted. Keep the tab visible during rendering.')}</p>
      </div>
    </div>
  )
}
