import { tr } from '../locale'
import { z } from 'zod'
import { decode } from '../model/operations'
import { geometry } from '../model/geometry'
import type { Library } from './storage'

const timestamp = z.number().int().nonnegative().max(8640000000000000)
const file = z.object({
  format: z.literal('habitat-library'),
  version: z.literal(1),
  created: timestamp,
  projects: z
    .array(
      z.object({
        project: z.unknown(),
        modified: timestamp,
        archived: z.boolean(),
        versions: z.array(
          z.object({
            label: z.string(),
            modified: timestamp,
            project: z.unknown(),
            slot: z.number().int().min(0).max(3).nullable(),
          }),
        ),
      }),
    )
    .min(1),
})

export function parseLibrary(text: string): Library {
  let content: unknown
  try {
    content = JSON.parse(text)
  } catch {
    throw Error('Unable to read the library file. Check the backup and try again.')
  }
  const parsed = file.safeParse(content)
  if (!parsed.success)
    throw Error('Choose a Habitat library backup. Single .habitat files open in Projects.')
  const ids = new Set<string>()
  function model(raw: unknown) {
    const p = decode(raw)
    p.levels.forEach(geometry)
    return p
  }
  return {
    ...parsed.data,
    projects: parsed.data.projects.map((record, index) => {
      try {
        const project = model(record.project)
        if (ids.has(project.id)) throw Error('Duplicate project.')
        ids.add(project.id)
        const slots = new Set<number>()
        return {
          ...record,
          project,
          versions: record.versions.map((v) => {
            const earlier = model(v.project)
            if (earlier.id !== project.id) throw Error('Version belongs to a different project.')
            if (v.slot !== null) {
              if (slots.has(v.slot)) throw Error('Repeated recovery slot.')
              slots.add(v.slot)
            }
            return { ...v, project: earlier }
          }),
        }
      } catch (err) {
        throw Error(
          tr('Project {n} · {error}', {
            n: index + 1,
            error: tr(err instanceof Error ? err.message : 'Invalid record.'),
          }),
        )
      }
    }),
  }
}
