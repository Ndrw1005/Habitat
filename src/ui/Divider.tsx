import { tr } from '../locale'
import { useState } from 'react'
import { clamp } from '../model/geometry'
export function Divider({ side }: { side: 'left' | 'right' }) {
  const left = side === 'left',
    key = 'habitat-' + side + '-width',
    base = left ? 224 : 260,
    min = left ? 208 : 250,
    max = 400
  const [width, resize] = useState(() => {
    try {
      return clamp(Number(localStorage.getItem(key)) || base, min, max)
    } catch {
      return base
    }
  })
  const apply = (w: number) => {
    const next = clamp(Math.round(w), min, max)
    resize(next)
  }
  const save = () => {
    try {
      localStorage.setItem(key, String(width))
    } catch {}
  }
  return (
    <div
      className="divider"
      role="separator"
      tabIndex={0}
      aria-label={left ? tr('Tool panel width') : tr('Property panel width')}
      ref={(el) => {
        el?.parentElement?.style.setProperty('--panel', width + 'px')
      }}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      title={tr('Drag to resize · Double-click to reset')}
      onDoubleClick={() => {
        apply(base)
        try {
          localStorage.removeItem(key)
        } catch {}
      }}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          apply(left ? e.clientX : window.innerWidth - e.clientX)
      }}
      onLostPointerCapture={save}
      onBlur={save}
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return
        e.preventDefault()
        e.stopPropagation()
        apply(e.key === 'Home' ? base : width + ((e.key === 'ArrowLeft') === left ? -10 : 10))
      }}
    />
  )
}
