import { openDB, type DBSchema } from 'idb'
import { uid, type Project } from '../model/schema'
import { decode } from '../model/operations'
export type RecordData = { id: string; modified: number; rev: number; project: Project }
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
  const tx = (await db()).transaction('projects', 'readwrite')
  const last = await tx.store.get(project.id)
  if ((last?.rev ?? 0) !== expected)
    throw Error('Newer copy in another tab. Save as a copy to keep both versions.')
  const entry = { project, modified: Date.now(), id: project.id, rev: expected + 1 }
  await tx.store.put(entry)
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
