import { z } from 'zod'
import {
  openingType,
  surface,
  uid,
  openings,
  windowStyles,
  doorStyles,
  type Opening,
  type OpeningType,
  type Project,
} from './schema'

const parameters = ['w', 'h', 'z', 'frame', 'mat', 'glazing', 'style', 'panels', 'bayDepth'] as const
type Key = (typeof parameters)[number]
export const labels: Record<Key, string> = {
  w: 'Width',
  h: 'Height',
  z: 'Sill',
  frame: 'Frame',
  mat: 'Material',
  glazing: 'Glass finish',
  style: 'Style',
  panels: 'Folding panels',
  bayDepth: 'Bay projection',
}
export const typeIn = (p: Project, id?: string) =>
  id ? p.openingTypes?.find((t) => t.id === id) : undefined
export const instances = (p: Project, id: string) =>
  p.levels.flatMap((l) => openings(l).filter((o) => o.typeId === id))
export function overrides(o: Opening, t: OpeningType) {
  return parameters.filter((key) => o[key] !== t[key])
}

export function validateTypes(p: Project) {
  const types = new Map<string, OpeningType>()
  for (const t of p.openingTypes ?? []) {
    const styles: readonly string[] = t.type === 'door' ? doorStyles : windowStyles
    if (types.has(t.id) || !styles.includes(t.style) || t.frame * 2 >= Math.min(t.w, t.h))
      throw Error('Invalid opening type.')
    if (!Object.hasOwn(p.materials, t.mat) || (t.glazing && !Object.hasOwn(p.materials, t.glazing)))
      throw Error('Missing material.')
    types.set(t.id, t)
  }
  for (const l of p.levels)
    for (const o of openings(l)) {
      if (o.typeId && types.get(o.typeId)?.type !== o.type) throw Error('Invalid opening type.')
    }
}

// Existing files keep concrete parameters. Edits to a placed opening are
// detectable per-field overrides and still work with older readers.
export function applyType(o: Opening, t: OpeningType): Opening {
  if (o.type !== t.type) throw Error('Invalid opening type.')
  return {
    ...o,
    typeId: t.id,
    w: t.w,
    h: t.h,
    z: t.z,
    frame: t.frame,
    mat: t.mat,
    glazing: t.glazing,
    style: t.style,
    panels: t.panels,
    bayDepth: t.bayDepth,
  }
}
export function makeType(source: Opening | OpeningType, name: string): OpeningType {
  return openingType.parse({ ...source, id: uid(), name })
}
export function reviseType(p: Project, revised: OpeningType, force = false): Project {
  const old = typeIn(p, revised.id)
  if (!old || old.type !== revised.type) throw Error('Invalid opening type.')
  return {
    ...p,
    openingTypes: p.openingTypes!.map((t) => (t === old ? revised : t)),
    levels: p.levels.map((l) => {
      if (!openings(l).some((o) => o.typeId === old.id)) return l
      return {
        ...l,
        entities: l.entities.map((o) => {
          if (!('host' in o) || o.typeId !== old.id) return o
          const next = applyType(o, revised)
          if (!force) {
            const keep = overrides(o, old)
            // Keep the style-specific mechanism together.
            if (keep.includes('style')) keep.push('bayDepth', 'panels')
            for (const key of keep) Object.assign(next, { [key]: o[key] })
          }
          return next
        }),
      }
    }),
  }
}
export function addType(p: Project, t: OpeningType, o?: Opening): Project {
  return {
    ...p,
    openingTypes: [...(p.openingTypes ?? []), t],
    levels: o
      ? p.levels.map((l) =>
          l.entities.includes(o)
            ? { ...l, entities: l.entities.map((e) => (e === o ? applyType(o, t) : e)) }
            : l,
        )
      : p.levels,
  }
}

const packet = z.object({
  format: z.literal('Habitat opening 1'),
  definition: openingType,
  materials: z.record(z.string(), surface),
})
export function exportType(p: Project, t: OpeningType) {
  const definition = t.glazing || !p.materials.glass ? t : { ...t, glazing: 'glass' }
  const ids = definition.glazing ? [t.mat, definition.glazing] : [t.mat]
  return JSON.stringify(
    {
      format: 'Habitat opening 1',
      definition,
      materials: Object.fromEntries(ids.map((k) => [k, p.materials[k]])),
    },
    null,
    2,
  )
}
export function importType(p: Project, raw: unknown) {
  const data = packet.safeParse(raw)
  if (!data.success) throw Error('Invalid opening type.')
  const { definition, materials: incoming } = data.data
  const materials = { ...p.materials }
  const imported = new Map<string, string>()
  function material(key: string) {
    const saved = imported.get(key)
    if (saved) return saved
    if (!Object.hasOwn(incoming, key)) throw Error('Missing material.')
    const existing = Object.keys(materials).find(
      (k) => JSON.stringify(surface.parse(materials[k])) === JSON.stringify(incoming[key]),
    )
    const id = existing ?? uid()
    materials[id] = incoming[key]
    imported.set(key, id)
    return id
  }
  const t = makeType(
    {
      ...definition,
      mat: material(definition.mat),
      glazing: definition.glazing && material(definition.glazing),
    },
    definition.name,
  )
  const project = addType({ ...p, materials }, t)
  validateTypes(project)
  return { project, t }
}
