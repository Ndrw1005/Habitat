import { tr } from '../locale'
import { type Project, type Opening, openings } from './schema'

type Register = NonNullable<Project['register']>
type Row = Register['rows'][number]
const list = (p: Project) => p.levels.flatMap((l) => openings(l))
export const automatic = (type: Opening['type'], serial: number) =>
  (type === 'window' ? 'W' : 'D') + String(serial).padStart(2, '0')
const clean = (v: string) => v.trim().normalize('NFKC').toUpperCase()

// Legacy projects have exactly the original enumeration until a change
// requires an explicit identity. Printed aliases never replace model IDs.
export function register(p: Project): Register {
  if (p.register) return p.register
  const r: Register = { door: 0, window: 0, rows: [] }
  for (const e of list(p)) r.rows.push({ id: e.id, serial: ++r[e.type] })
  return r
}
export function openingMarks(p: Project) {
  const rows = new Map(register(p).rows.map((q) => [q.id, q]))
  return new Map(
    list(p).map((e) => {
      const q = rows.get(e.id)!
      return [e.id, q.mark ?? automatic(e.type, q.serial)]
    }),
  )
}

export function checkMarks(p: Project) {
  if (!p.register) return
  const model = list(p)
  const rows = new Map(p.register.rows.map((q) => [q.id, q]))
  const invalid = () => Error('Opening register does not match the project.')
  if (rows.size !== model.length || rows.size !== p.register.rows.length) throw invalid()
  const reserved = new Map<string, string>()
  for (const e of model) {
    const q = rows.get(e.id)
    if (!q || q.serial > p.register[e.type]) throw invalid()
    const code = automatic(e.type, q.serial)
    if (reserved.has(code)) throw invalid()
    reserved.set(code, q.id)
  }
  for (const q of p.register.rows) {
    if (q.mark === undefined) continue
    if (q.mark !== clean(q.mark) || !/^([\p{L}0-9])[\p{L}0-9_.-]{0,11}$/u.test(q.mark))
      throw Error(
        'Use up to 12 letters, digits, dots, hyphens or underscores. Start with a letter or digit.',
      )
    if (reserved.has(q.mark) && reserved.get(q.mark) !== q.id)
      throw Error(tr('Mark {mark} is already used or reserved.', { mark: q.mark }))
    reserved.set(q.mark, q.id)
  }
}

export function setMarks(p: Project, changes: Map<string, string>) {
  const source = register(p)
  const types = new Map(list(p).map((o) => [o.id, o.type]))
  const rows = source.rows.map((q) => {
    const value = changes.get(q.id)
    if (value === undefined) return q
    const code = clean(value)
    const row: Row = { id: q.id, serial: q.serial }
    if (code && code !== automatic(types.get(q.id)!, q.serial)) row.mark = code
    return row
  })
  const result = { ...p, register: { ...source, rows } }
  checkMarks(result)
  return result
}

export function retainMarks(before: Project, next: Project) {
  if (next.register !== before.register || before.levels === next.levels) return next
  const old = list(before),
    current = list(next)
  if (
    old.length === current.length &&
    old.every((e, i) => e.id === current[i].id && e.type === current[i].type)
  )
    return next
  const source = register(before)
  const sameType = new Map(old.map((e) => [e.id, e.type]))
  const prior = new Map(source.rows.map((q) => [q.id, q]))
  const used = new Set(source.rows.map((q) => q.mark))
  const updated: Register = { ...source, rows: [] }
  for (const e of current) {
    const q = prior.get(e.id)
    if (q && sameType.get(e.id) === e.type) updated.rows.push(q)
    else {
      let serial = ++updated[e.type]
      while (used.has(automatic(e.type, serial))) serial = ++updated[e.type]
      updated.rows.push({ id: e.id, serial })
    }
  }
  return { ...next, register: updated }
}
