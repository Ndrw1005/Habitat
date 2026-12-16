import { tr } from '../locale'
import { useEffect, useRef, useState } from 'react'
import { Download, Upload, ArrowLeft } from 'lucide-react'
import { libraryBackup, restoreCopies, type Library } from '../io/storage'
import { parseLibrary } from '../io/library'
import { get, set, notify, persist } from '../store'
import { download } from '../io/download'

export function Transfer() {
  const [current, load] = useState<Library>(),
    [incoming, preview] = useState<Library>()
  const [selected, choose] = useState<string[]>([]),
    [busy, wait] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const records = incoming ?? current
  const chosen = records?.projects.filter((r) => selected.includes(r.project.id)) ?? []
  function show(data: Library, restore: boolean) {
    if (restore) {
      set({ toast: '' })
      preview(data)
    } else {
      preview(undefined)
      load(data)
    }
    choose(data.projects.map((r) => r.project.id))
  }
  useEffect(() => {
    let disposed = false
    const refresh = async () => {
      if (get().status === 'Saving…') await persist()
      const data = await libraryBackup()
      if (!disposed) show(data, false)
    }
    refresh().catch(notify)
    return () => {
      disposed = true
    }
  }, [])
  async function transfer() {
    if (!records || !chosen.length || busy) return
    const data = { ...records, projects: chosen }
    wait(true)
    try {
      if (incoming) {
        await restoreCopies(data)
        set({ dialog: 'projects' })
        notify(
          tr(
            chosen.length === 1
              ? 'Restored {n} project as an independent copy.'
              : 'Restored {n} projects as independent copies.',
            { n: chosen.length },
          ),
        )
      } else {
        const payload = new Blob([JSON.stringify(data)], { type: 'application/json' })
        if (payload.size > 100e6) throw Error('Back up fewer projects at once to stay below 100 MB.')
        download(payload, 'Habitat ' + new Date().toISOString().slice(0, 10) + '.habitat-library')
      }
    } catch (e) {
      notify(e)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <button onClick={() => (incoming && current ? show(current, false) : set({ dialog: 'projects' }))}>
        <ArrowLeft />
        {incoming ? tr('Cancel import') : tr('Projects')}
      </button>
      <p>
        {incoming
          ? tr(
              'Review this backup. Each selected project will be added as a new copy. Existing work stays unchanged.',
            )
          : tr(
              'Move projects between devices or from a local preview to the public studio. The file includes named snapshots, automatic recovery and archive status. It stays on your device.',
            )}
      </p>
      {get().status === 'Save failed' && !incoming && (
        <p role="alert">
          {tr('Unsaved edits are missing from this backup. Save as a copy in Versions first.')}
        </p>
      )}
      {!incoming && (
        <button className="wide" disabled={busy || !current} onClick={() => picker.current?.click()}>
          <Upload />
          {tr('Open library backup')}
        </button>
      )}
      <input
        hidden
        disabled={busy || !current}
        type="file"
        accept=".habitat-library,.json"
        ref={picker}
        onChange={async (e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (!file) return
          wait(true)
          try {
            if (file.size > 100e6) throw Error('Library backups support files up to 100 MB.')
            show(parseLibrary(await file.text()), true)
          } catch (err) {
            notify(err)
          } finally {
            wait(false)
          }
        }}
      />
      {!!records?.projects.length ? (
        <>
          <div className="row transferHeading">
            <h4>{incoming ? tr('Import preview') : tr('Local projects')}</h4>
            <button
              onClick={() => choose(selected.length ? [] : records.projects.map((r) => r.project.id))}
            >
              {selected.length ? tr('Select none') : tr('Select all')}
            </button>
          </div>
          <div className="transferList">
            {records.projects.map(({ project, versions, archived }) => (
              <label key={project.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(project.id)}
                  onChange={(ev) =>
                    choose(
                      ev.target.checked
                        ? [...selected, project.id]
                        : selected.filter((id) => id !== project.id),
                    )
                  }
                />
                <span>
                  {project.name}
                  <small>
                    {project.levels.length} {project.levels.length === 1 ? tr('level') : tr('levels')} ·{' '}
                    {versions.length} {tr('saved versions')}
                    {archived ? ' · ' + tr('Archived') : ''}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <button className="wide primary" disabled={busy || !chosen.length} onClick={transfer}>
            <Download />
            {incoming ? tr('Restore') : tr('Back up')}{' '}
            {tr(chosen.length === 1 ? '{n} project' : '{n} projects', { n: chosen.length })}
          </button>
        </>
      ) : (
        <p>{current ? tr('Your local library is empty.') : tr('Reading saved projects…')}</p>
      )}
    </>
  )
}
