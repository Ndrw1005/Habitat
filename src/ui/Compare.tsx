import { tr, isChinese } from '../locale'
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
          <svg role="img" aria-label={tr('{name} plan', { name: title })} viewBox={viewBox}>
            <Drawing p={project} l={level} labels={false} sel={selected} />
          </svg>
        ) : (
          <div className="emptyLevel">{tr('No matching level')}</div>
        )}
        <small>
          {level
            ? tr('{name} · {elevation} elevation · {height} high', {
                name: level.name,
                elevation: fmt(elevation(project, project.levels.indexOf(level)), p.units),
                height: fmt(level.height, p.units),
              })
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
          {tr('Versions')}
        </button>
        <div className="spacer" />
        <button className="primary" onClick={() => start({ ...before, id: uid(), name: version.label })}>
          <Copy />
          {tr('Open snapshot as copy')}
        </button>
      </div>
      <div className="compareControls">
        <select
          aria-label={tr('Compare level')}
          value={selected}
          onChange={(e) => select(e.target.value)}
        >
          {levels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={highlight} onChange={(e) => toggle(e.target.checked)} />
          {tr('Highlight edits')}
        </label>
      </div>
      <div className="comparePlans">
        {plan(before, left, version.label, true)}
        {plan(p, right, tr('Current design'), false)}
      </div>
      <div className="changes">
        {added.length} {tr('added ·')} {edited.length} {tr('edited ·')} {removed.length} {tr('removed')}
        <span>{tr('Objects on this level')}</span>
      </div>
      <table aria-label={tr('Whole project comparison')}>
        <thead>
          <tr>
            <th>{tr('Whole project')}</th>
            <th>{tr('Snapshot')}</th>
            <th>{tr('Current')}</th>
            <th>{tr('Change')}</th>
          </tr>
        </thead>
        <tbody>
          {metricsRows.map((row) => (
            <tr key={tr(row.label)}>
              <th>{tr(row.label)}</th>
              <td>{row.previous}</td>
              <td>{row.current}</td>
              <td>{row.delta}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!!fields.length && (
        <p>
          {tr('Other changes include {fields}.', {
            fields: fields.map((k) => tr(k)).join(isChinese() ? '、' : ', '),
          })}
        </p>
      )}
    </div>
  )
}
