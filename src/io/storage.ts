import { tr } from '../locale'
import { openDB, type DBSchema } from 'idb'
import { uid, type Project } from '../model/schema'
import { decode } from '../model/operations'
export type RecordData = {
  id: string
  modified: number
  rev: number
  project: Project
  archived?: boolean
}
export type Snapshot = { id: string; modified: number; project: Project; label: string }
interface StudioDB extends DBSchema {
  projects: { key: string; value: RecordData }
  snapshots: { key: string; value: Snapshot }
}
function connect() {
  return openDB<StudioDB>('habitat-local', 1, {
    upgrade(db) {
      db.createObjectStore('projects', { keyPath: 'id' })
      db.createObjectStore('snapshots', { keyPath: 'id' })
    },
  })
}
let connection: ReturnType<typeof connect> | undefined
const db = () => (connection ??= connect())
export async function save(project: Project, expected: number) {
  const tx = (await db()).transaction(['projects', 'snapshots'], 'readwrite')
  const records = tx.objectStore('projects'),
    versions = tx.objectStore('snapshots')
  const last = await records.get(project.id)
  if ((last?.rev ?? 0) !== expected)
    throw Error('Newer copy in another tab. Save as a copy to keep both versions.')
  const entry = { project, modified: Date.now(), id: project.id, rev: expected + 1 }
  // Retain a bounded recovery ring, independently of user-named versions.
  if (last) {
    const bucket = Math.floor(Date.now() / 180000)
    const id = 'recovery-' + project.id + '-' + (bucket % 4)
    const prior = await versions.get(id)
    if (!prior || Math.floor(prior.modified / 180000) !== bucket)
      await versions.put({
        project: last.project,
        id,
        modified: Date.now(),
        label: tr('Automatic recovery'),
      })
  }
  await records.put(entry)
  await tx.done
  return entry
}
export async function allProjects() {
  return (await (await db()).getAll('projects')).sort((a, b) => b.modified - a.modified)
}
export async function snapshots(id: string) {
  return (await (await db()).getAll('snapshots'))
    .filter((e) => e.project.id === id)
    .sort((a, b) => b.modified - a.modified)
}
export async function snapshot(project: Project, label: string) {
  await (await db()).put('snapshots', { project, id: uid(), modified: Date.now(), label })
}
export async function readProject(id: string) {
  const x = await (await db()).get('projects', id)
  if (x) x.project = decode(x.project)
  return x
}
export const serialize = (p: Project) => JSON.stringify(p, null, 2)
export const importProject = (s: string) => ({ ...decode(JSON.parse(s)), id: uid() })

export async function archive(id: string, expected: number, archived: boolean) {
  const tx = (await db()).transaction('projects', 'readwrite')
  const item = await tx.store.get(id)
  if (!item || item.rev !== expected) throw Error('Project changed. Reopen the library and try again.')
  await tx.store.put({ ...item, archived, rev: item.rev + 1 })
  await tx.done
}

// Capture projects and history from one consistent read transaction. Each file is independent
// of the browser profile or site where it was created.
export async function libraryBackup() {
  const tx = (await db()).transaction(['projects', 'snapshots'], 'readonly')
  const [projects, history] = await Promise.all([
    tx.objectStore('projects').getAll(),
    tx.objectStore('snapshots').getAll(),
  ])
  await tx.done
  return {
    format: 'habitat-library' as const,
    version: 1 as const,
    created: Date.now(),
    projects: projects
      .sort((a, b) => b.modified - a.modified)
      .map(({ project, modified, archived }) => ({
        project,
        modified,
        archived: !!archived,
        versions: history
          .filter((v) => v.project.id === project.id)
          .map((v) => ({
            label: v.label,
            modified: v.modified,
            project: v.project,
            slot: v.id.startsWith('recovery-' + project.id + '-') ? Number(v.id.slice(-1)) : null,
          })),
      })),
  }
}
export type Library = Awaited<ReturnType<typeof libraryBackup>>

export async function restoreCopies(bundle: Library) {
  const projects: RecordData[] = [],
    versions: Snapshot[] = []
  for (const record of bundle.projects) {
    const id = uid()
    projects.push({
      id,
      project: { ...record.project, id },
      rev: 1,
      modified: record.modified,
      archived: record.archived,
    })
    for (const v of record.versions)
      versions.push({
        id: v.slot === null ? uid() : 'recovery-' + id + '-' + v.slot,
        label: v.label,
        modified: v.modified,
        project: { ...v.project, id },
      })
  }
  const tx = (await db()).transaction(['projects', 'snapshots'], 'readwrite')
  // add, never put. A key collision or quota failure aborts the entire transfer.
  await Promise.all([
    tx.done,
    ...projects.map((row) => tx.objectStore('projects').add(row)),
    ...versions.map((row) => tx.objectStore('snapshots').add(row)),
  ])
  return projects.map((row) => row.id)
}
