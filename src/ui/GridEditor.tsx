import { useState, useMemo } from 'react'
import { Check as Tick, Trash2, Scan } from 'lucide-react'
import { type ReferenceGrid, fmt } from '../model/schema'
import { bounds, footprint } from '../model/geometry'
import { bayString, parseBays, gridLines, gridColumns, fittedGrid } from '../model/guides'
import { replaceLevel } from '../model/operations'
import { tr } from '../locale'
import { commit, set, useStore } from '../store'
import { Input, Check } from './Sidebars'
import { Drawing } from './Drawing'
import { ReferenceAxes } from './ReferenceAxes'

export function GridEditor() {
  const { p, i, locked, hidden, fit } = useStore()
  const l = p.levels[i],
    u = p.units
  const [grid, change] = useState<ReferenceGrid>(() => p.guides ?? fittedGrid(l))
  const [cols, editCols] = useState(() => bayString(grid.x, u))
  const [rows, editRows] = useState(() => bayString(grid.y, u))
  const [place, toggle] = useState(false),
    [width, resize] = useState(0.24)
  const x = parseBays(cols, u),
    y = parseBays(rows, u)
  const preview = { ...grid, x: x ?? grid.x, y: y ?? grid.y }
  const { lines, xs, ys } = gridLines(preview)
  const existing = useMemo(
    () =>
      l.entities
        .filter((e) => e.type === 'wall' || (e.type === 'item' && e.kind === 'column'))
        .flatMap((e) => footprint(e, l)),
    [l],
  )
  const b = bounds([...existing, ...lines.flatMap((q) => [q.a, q.b])])
  const scale = Math.min(445 / b.w, 316 / b.d)
  const valid = !!x && !!y && lines.every((v) => [...v.a, ...v.b].every((n) => Math.abs(n) <= 10000))
  const columns = useMemo(
    () => (place ? gridColumns(l, preview, width) : []),
    [l, place, grid, cols, rows, width, u],
  )
  function save(remove = false) {
    const model = remove
      ? p
      : columns.length
        ? replaceLevel(p, i, { ...l, entities: [...l.entities, ...columns] })
        : p
    if (commit({ ...model, guides: remove ? undefined : preview }, []))
      set({
        dialog: null,
        fit: fit + 1,
        showGuides: true,
        hidden: !remove && columns.length ? hidden.filter((v) => v !== 'Objects') : hidden,
        mode: 'Plan',
        tool: 'select',
      })
  }
  function reset() {
    const model = fittedGrid(l)
    change(model)
    editCols(bayString(model.x, u))
    editRows(bayString(model.y, u))
  }
  return (
    <div>
      <div className="gridEditor">
        <div>
          <div className="axisSummary">
            <strong>{l.name}</strong>
            <span>
              {fmt(xs.at(-1)!, u)} × {fmt(ys.at(-1)!, u)}
            </span>
          </div>
          <svg role="img" aria-label={tr('Grid preview')} viewBox="0 0 522 394">
            <g transform={`translate(261 197) scale(${scale}) translate(${-b.c[0]} ${-b.c[1]})`}>
              <g opacity=".46">
                <Drawing p={p} l={l} hidden={['Roofs', 'Notes', 'Site']} labels={false} />
              </g>
              {columns.map((c) => (
                <rect
                  key={c.id}
                  x={-width / 2}
                  y={-width / 2}
                  transform={`translate(${c.p}) rotate(${grid.angle})`}
                  width={width}
                  height={width}
                  fill="#dd592d"
                  stroke="#bb5026"
                  strokeWidth={1 / scale}
                />
              ))}
              <ReferenceAxes grid={preview} scale={scale} />
            </g>
          </svg>
          <p>
            {tr(
              'The same axes appear on every level. Changes to axes leave existing walls and columns in place.',
            )}
          </p>
        </div>
        <div>
          <button className="wide" onClick={reset}>
            <Scan />
            {tr('Fit to wall axes')}
          </button>
          <Input
            name="A1 · X"
            unit={u}
            value={grid.origin[0]}
            onChange={(n) => change({ ...grid, origin: [n, grid.origin[1]] })}
          />
          <Input
            name="A1 · Y"
            unit={u}
            value={grid.origin[1]}
            onChange={(n) => change({ ...grid, origin: [grid.origin[0], n] })}
          />
          <Input
            name="Rotation"
            unit="°"
            value={grid.angle}
            onChange={(angle) => change({ ...grid, angle: angle % 360 })}
          />
          <label className="axisInput">
            {tr('Numbered bays')} · {u}
            <input
              aria-label={tr('Numbered bays')}
              maxLength={310}
              value={cols}
              onChange={(e) => editCols(e.target.value)}
              aria-invalid={!x}
            />
          </label>
          <label className="axisInput">
            {tr('Lettered bays')} · {u}
            <input
              aria-label={tr('Lettered bays')}
              maxLength={310}
              value={rows}
              onChange={(e) => editRows(e.target.value)}
              aria-invalid={!y}
            />
          </label>
          <p>
            {tr('Separate bays with commas. Use 3 × 4, 2.5 for three equal bays and a shorter end bay.')}
          </p>
          {!valid && (
            <p role="alert">
              {tr(
                'Use 1–19 bays per direction, each 0.1–500 m. Keep the grid within 10 km of the origin.',
              )}
            </p>
          )}
          {locked.includes('Objects') ? (
            <p>{tr('Unlock the layer to edit it.')}</p>
          ) : (
            <Check name="Add columns on this level" value={place} onChange={toggle} />
          )}
          {place && (
            <>
              <Input
                name="Column width"
                value={width}
                unit={u}
                onChange={(n) => resize(Math.max(0.05, Math.min(5, n)))}
              />
              <p>
                {tr('{n} independent columns. Existing centers are skipped. Review all overlaps.', {
                  n: columns.length,
                })}
              </p>
            </>
          )}
        </div>
      </div>
      <div className="terrainFoot">
        {p.guides && (
          <button onClick={() => save(true)}>
            <Trash2 />
            {tr('Remove grid')}
          </button>
        )}
        <button className="primary" disabled={!valid} onClick={() => save()}>
          <Tick />
          {tr('Apply grid')}
        </button>
      </div>
    </div>
  )
}
