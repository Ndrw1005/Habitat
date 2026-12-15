import { useMemo, useState } from 'react'
import { ArrowLeft, Copy } from 'lucide-react'
import type { Snapshot } from '../io/storage'
import { type Level, type Project, fmt, uid, elevation } from '../model/schema'
import { compareProjects, compareLevels } from '../model/compare'
import { get, start } from '../store'
import { Drawing } from './Drawing'

export function Compare({ version, back }: { version: Snapshot; back: () => void }) {
  const { p, i } = get()
  const before = version.project
  const { metricsRows, levels, fields } = useMemo(() => compareProjects(before, p), [before, p])
  const [selected, select] = useState(p.levels[i].id)
  const [highlight, toggle] = useState(true)
  const { left, right } = levels.find((l) => l.id === selected) ?? levels[0]
  const { added, edited, removed, viewBox } = useMemo(() => compareLevels(left, right), [left, right])
  function plan(project: Project, level: Level | undefined, title: string, prior: boolean) {
    const selected = highlight ? [...edited, ...(prior ? removed : added)].map((e) => e.id) : []
    return (
      <figure>
        <figcaption>{title}</figcaption>
        {level ? (
          <svg role="img" aria-label={title + ' plan'} viewBox={viewBox}>
            <Drawing p={project} l={level} labels={false} sel={selected} />
          </svg>
        ) : (
          <div className="emptyLevel">No matching level</div>
        )}
        <small>
          {level
            ? level.name +
              ' · ' +
              fmt(elevation(project, project.levels.indexOf(level)), p.units) +
              ' elevation · ' +
              fmt(level.height, p.units) +
              ' high'
            : '—'}
        </small>
      </figure>
    )
  }
  return (
    <div className="comparison">
      <div className="row">
        <button onClick={back}>
          <ArrowLeft />
          Versions
        </button>
        <div className="spacer" />
        <button className="primary" onClick={() => start({ ...before, id: uid(), name: version.label })}>
          <Copy />
          Open snapshot as copy
        </button>
      </div>
      <div className="compareControls">
        <select aria-label="Compare level" value={selected} onChange={(e) => select(e.target.value)}>
          {levels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={highlight} onChange={(e) => toggle(e.target.checked)} />
          Highlight edits
        </label>
      </div>
      <div className="comparePlans">
        {plan(before, left, version.label, true)}
        {plan(p, right, 'Current design', false)}
      </div>
      <div className="changes">
        {added.length} added · {edited.length} edited · {removed.length} removed
        <span>Objects on this level</span>
      </div>
      <table aria-label="Whole project comparison">
        <thead>
          <tr>
            <th>Whole project</th>
            <th>Snapshot</th>
            <th>Current</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {metricsRows.map((row) => (
            <tr key={row.label}>
              <th>{row.label}</th>
              <td>{row.previous}</td>
              <td>{row.current}</td>
              <td>{row.delta}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!!fields.length && <p>Other changes include {fields.join(', ')}.</p>}
    </div>
  )
}
