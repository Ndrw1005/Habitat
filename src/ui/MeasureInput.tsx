import { useState } from 'react'
import { isComposing, tr } from '../locale'
import { notify } from '../store'
import { measure } from '../model/measure'
import { round } from '../model/schema'

export function MeasureInput({
  name,
  unit,
  value,
  step,
  onChange,
}: {
  name: string
  unit: 'm' | 'ft'
  value: number
  step: number
  onChange: (n: number) => void
}) {
  const factor = unit === 'ft' ? 0.3048 : 1
  const original = String(round(value / factor, 5))
  const [draft, edit] = useState<string>()
  const parsed = draft === undefined ? undefined : measure(draft, unit, value)
  const error = tr('Enter a distance such as 3m + 25cm or +=100mm.')
  const changed = draft !== undefined && draft !== original
  return (
    <label className="field measuredField">
      <span>{tr(name)}</span>
      <span className="entry">
        <input
          aria-label={tr(name)}
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={128}
          value={draft ?? original}
          onFocus={(e) => e.currentTarget.select()}
          title={error}
          aria-invalid={changed && parsed === undefined}
          onChange={(e) => edit(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (isComposing(e.nativeEvent)) return
            if (e.key === 'Escape') {
              e.stopPropagation()
              e.preventDefault()
              edit(undefined)
              // Mark this blur as cancellation, even before React flushes the draft.
              e.currentTarget.value = original
              e.currentTarget.blur()
            } else if (e.key === 'Enter') {
              e.preventDefault()
              if (changed && parsed === undefined) {
                e.currentTarget.select()
                return
              }
              e.currentTarget.blur()
            } else if (
              (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
              (!changed || parsed !== undefined)
            ) {
              e.preventDefault()
              const delta =
                step * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1) * (e.key === 'ArrowUp' ? 1 : -1)
              edit(String(round((parsed ?? value) / factor + delta, 6)))
            }
          }}
          onBlur={(e) => {
            const text = e.currentTarget.value.trim()
            edit(undefined)
            if (text === original || !text) return
            const n = measure(text, unit, value)
            if (n === undefined) notify(error)
            else if (n !== value) onChange(n)
          }}
        />
        {unit}
        {changed && (
          <output className="measurePreview" aria-live="polite">
            {parsed === undefined ? error : '= ' + round(parsed / factor, 6) + ' ' + unit}
          </output>
        )}
      </span>
    </label>
  )
}
