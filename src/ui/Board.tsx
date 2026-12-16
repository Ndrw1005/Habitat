import { useState, useRef, useMemo, type ReactNode, type PointerEvent } from 'react'
import { tr } from '../locale'
import { fitText, wrapText } from '../locale/typography'
import { materialName } from '../locale/names'
import { fmt, type BoardFrame, type Project, type Sheet, type Surface } from '../model/schema'
import { directions } from '../model/drawings'
import { interior, metrics } from '../model/analysis'
import { paletteByUse, areaSummary } from '../model/program'
import { sample } from '../scene/materials'
import { figureKey } from './SheetBook'
import { frameLevel, dragFrame, shot, type Alignment } from '../model/boards'

const accent = '#d9572b'
const dim = '#646c63'
type Resolve = (frame: BoardFrame, i: number, h: number) => ReactNode
type Props = {
  p: Project
  i: number
  s: Sheet
  renders: Map<string, string>
  drawing: Resolve
  active?: string
  edit: boolean
  choose: (id: string) => void
  update: (f: BoardFrame) => void
}
export function frameCaption(p: Project, s: Sheet, f: BoardFrame) {
  if (f.caption !== undefined) return f.caption
  switch (f.kind) {
    case 'Text block':
      return tr('Design intent')
    case 'Material sample':
      return f.mat && Object.hasOwn(p.materials, f.mat)
        ? materialName(f.mat, p.materials[f.mat])
        : tr('Material sample')
    case 'Model view':
      return f.camera?.name ?? tr(f.exploded ? 'Exploded axonometric' : 'Axonometric')
    case 'Elevation':
    case 'Section':
      return tr(f.kind) + ' · ' + tr(directions[f.dir ?? s.dir])
  }
  return tr(f.kind)
}

const chips = new WeakMap<Surface, string>()
function swatch(m: Surface) {
  const prior = chips.get(m)
  if (prior) return prior
  const img = document.createElement('canvas')
  img.width = img.height = 320
  const ctx = img.getContext('2d')!
  ctx.translate(160, 160)
  ctx.rotate((-m.angle * Math.PI) / 180)
  ctx.drawImage(sample(m), -228, -228, 456, 456)
  const url = img.toDataURL('image/jpeg', 0.93)
  chips.set(m, url)
  return url
}
const measuring = document.createElement('canvas').getContext('2d')
function shortCaption(caption: string, width: number) {
  const room = width - 32
  if (!measuring) return { label: fitText(caption, Math.floor(room / 8)), size: 13.5 }
  measuring.font = '600 13.5px Arial, PingFang TC, sans-serif'
  const size = Math.min(13.5, (13.5 * room) / (measuring.measureText(caption).width || 1))
  if (size >= 11) return { label: caption, size }
  const chars = Array.from(caption)
  while (chars.length && (measuring.measureText(chars.join('') + '…').width * 11) / 13.5 > room)
    chars.pop()
  return { label: chars.join('') + '…', size: 11 }
}
export function boardText(f: BoardFrame) {
  const size = f.size ?? 17
  const height = f.h - (f.caption === '' ? 0 : 33)
  const lines = wrapText(f.text ?? '', Math.floor(f.w / (size * 0.54)))
  const max = Math.max(0, Math.floor((height / size - 1) / 1.38) + 1)
  return { size, max, overflow: lines.length > max, lines }
}
function Figure({
  p,
  i,
  s,
  drawing,
  renders,
  f,
  index,
}: Pick<Props, 'p' | 'i' | 's' | 'renders' | 'drawing'> & { f: BoardFrame; index: number }) {
  const { w, h } = f
  const caption = frameCaption(p, s, f),
    title = shortCaption(caption, w)
  const height = caption ? h - 33 : h
  const level = frameLevel(p, f, i)
  const missing = (message: string) => (
    <text x={w / 2} y={height / 2 + 4} fontSize={13} textAnchor="middle" fill={accent}>
      {tr(message)}
    </text>
  )
  const content = () => {
    if (level < 0) return missing('Missing level')
    if (f.kind === 'Material sample') {
      const m = f.mat && Object.hasOwn(p.materials, f.mat) ? p.materials[f.mat] : undefined
      if (!m) return missing('Choose material')
      return (
        <>
          <rect width={w} height={height} fill={m.color} />
          {m.texture !== 'plain' && (
            <image width={w} height={height} href={swatch(m)} preserveAspectRatio="xMidYMid slice" />
          )}
          <rect width={w} height={height} fill="none" stroke="#333" strokeOpacity=".15" />
        </>
      )
    }
    if (f.kind === 'Model view') {
      const img = renders.get(figureKey(shot(s, f)))
      return img ? (
        <>
          <rect width={w} height={height} fill="#f4f4ef" />
          <image width={w} height={height} href={img} />
        </>
      ) : (
        missing('WebGL required for axonometric views')
      )
    }
    if (f.kind === 'Text block') {
      const { size, max, lines } = boardText(f)
      return (
        <g fontSize={size} fontFamily="Georgia, PingFang TC, serif">
          {lines.slice(0, max).map((line, j) => (
            <text key={j} y={size * (1 + j * 1.38)}>
              {j === max - 1 && lines.length > max ? Array.from(line).slice(0, -1).join('') + '…' : line}
            </text>
          ))}
        </g>
      )
    }
    if (f.kind === 'Key figures') {
      const m = metrics(p)
      const rows = [
        [tr('Net area'), fmt(m.net, p.units, 2, 1)],
        [tr('Footprint'), fmt(m.footprint, p.units, 2, 1)],
        [tr('Levels'), String(p.levels.length)],
      ]
      return (
        <svg width={w} height={height} viewBox="0 0 420 75" preserveAspectRatio="xMinYMid meet">
          {rows.map(([key, val], j) => (
            <g key={j} transform={'translate(' + j * 148 + ' 0)'}>
              <text y="23" fontSize="14" fill={dim}>
                {key}
              </text>
              <text y="55" fontSize="24" letterSpacing="-.55">
                {val}
              </text>
            </g>
          ))}
        </svg>
      )
    }
    if (f.kind === 'Room legend') {
      const groups = areaSummary(interior(p.levels[level])).groups
      return (
        <svg
          width={w}
          height={height}
          viewBox={'0 0 235 ' + Math.max(36, groups.size * 32)}
          preserveAspectRatio="xMinYMin meet"
        >
          {[...groups].map(([key, val], j) => (
            <g key={key} transform={'translate(0 ' + (j * 32 + 3) + ')'} fontSize="14">
              <rect width={18} height={18} fill={paletteByUse[key]} />
              <text x={26} y={15}>
                {tr(key)}
              </text>
              <text x={232} y={15} textAnchor="end">
                {fmt(val, p.units, 2, 1)}
              </text>
            </g>
          ))}
        </svg>
      )
    }
    return drawing(f, level, height)
  }
  return (
    <g data-figure={f.kind}>
      {caption && (
        <>
          <path stroke="#c8cbc3" d={'M0 1 H' + w} />
          <text y={21} fontSize={12.5} fill={accent} letterSpacing=".9">
            {String(index + 1).padStart(2, '0')}
          </text>
          <text x={29} y={21} fontSize={title.size} fontWeight="600">
            {title.label}
          </text>
        </>
      )}
      <svg y={h - height} width={w} height={height} overflow="hidden">
        {content()}
      </svg>
    </g>
  )
}

export function Board({ p, i, s, drawing, renders, active, edit, choose, update }: Props) {
  const frames = s.frames ?? []
  const drag = useRef<{
    start: DOMPoint
    f: BoardFrame
    resize: boolean
    ptr: number
    current?: BoardFrame
  }>(undefined)
  const [preview, show] = useState<Alignment>()
  const position = (e: PointerEvent<SVGGElement>) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
  function clear() {
    drag.current = undefined
    show(undefined)
  }
  function move(e: PointerEvent<SVGGElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.ptr) return
    const pos = position(e)
    const result = dragFrame(d.f, frames, [pos.x - d.start.x, pos.y - d.start.y], d.resize, !e.altKey)
    d.current = result.frame
    show(result)
  }
  const items = useMemo(
    () => frames.map((f, index) => <Figure key={f.id} {...{ p, i, s, drawing, renders, f, index }} />),
    [p, i, s, drawing, renders, frames],
  )
  return (
    <g data-board="">
      {frames.map((f, index) => {
        const a = preview?.frame.id === f.id ? preview.frame : f
        return (
          <g
            key={f.id}
            transform={'translate(' + a.x + ' ' + a.y + ') scale(' + a.w / f.w + ' ' + a.h / f.h + ')'}
          >
            {items[index]}
          </g>
        )
      })}
      {edit && (
        <g
          data-paper-controls=""
          style={{ touchAction: 'none' }}
          onPointerMove={move}
          onPointerCancel={clear}
          onLostPointerCapture={clear}
          onPointerUp={(e) => {
            const d = drag.current
            if (!d || e.pointerId !== d.ptr) return
            if (
              d.current &&
              ['x', 'y', 'w', 'h'].some(
                (k) => d.current![k as keyof BoardFrame] !== d.f[k as keyof BoardFrame],
              )
            )
              update(d.current)
            clear()
          }}
          onPointerDown={(e) => {
            const target = e.target as SVGElement
            const f = frames.find((v) => v.id === target.dataset.frame)
            if (!f || e.button !== 0) return
            e.preventDefault()
            choose(f.id)
            e.currentTarget.focus({ preventScroll: true })
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { start: position(e), f, resize: !!target.dataset.resize, ptr: e.pointerId }
          }}
          tabIndex={0}
          role="group"
          aria-label={tr('Arrange figures')}
          onKeyDown={(e) => {
            const f = frames.find((v) => v.id === active)
            if (!f) return
            if (e.key === 'Escape') {
              clear()
              e.stopPropagation()
              return
            }
            if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.stopPropagation()
            e.preventDefault()
            const step = e.shiftKey ? 15 : 3
            const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
            const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0
            update(dragFrame(f, frames, [dx, dy], e.altKey, false).frame)
          }}
        >
          {frames.map((f) => {
            const a = preview?.frame.id === f.id ? preview.frame : f
            const on = active === f.id
            return (
              <rect
                key={f.id}
                data-frame={f.id}
                aria-label={tr(f.kind)}
                x={a.x}
                y={a.y}
                width={a.w}
                height={a.h}
                fill="transparent"
                stroke={on ? accent : '#90968c'}
                strokeWidth={on ? 1.4 : 0.65}
                strokeOpacity={on ? 1 : 0.55}
                strokeDasharray={on ? undefined : '4 5'}
                vectorEffect="non-scaling-stroke"
                style={{ cursor: 'move', touchAction: 'none' }}
              />
            )
          })}
          {frames
            .filter((f) => f.id === active)
            .map((f) => {
              const a = preview?.frame.id === f.id ? preview.frame : f
              return (
                <rect
                  key={f.id}
                  data-frame={f.id}
                  data-resize="true"
                  x={a.x + a.w - 10}
                  y={a.y + a.h - 10}
                  width={20}
                  height={20}
                  rx={4}
                  stroke="#fff"
                  strokeWidth="2"
                  fill={accent}
                  style={{ cursor: 'nwse-resize', touchAction: 'none' }}
                />
              )
            })}
          {preview?.guideX !== undefined && (
            <path d={'M' + preview.guideX + ' 105v702'} stroke="#098bbd" strokeWidth={1.5} />
          )}
          {preview?.guideY !== undefined && (
            <path d={'M30 ' + preview.guideY + 'h1200'} stroke="#098bbd" strokeWidth={1.5} />
          )}
        </g>
      )}
    </g>
  )
}
