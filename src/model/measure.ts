type Display = 'm' | 'ft'
type Value = { n: number; length: boolean }
const scale: Record<string, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  ft: 0.3048,
  in: 0.0254,
  "'": 0.3048,
  '"': 0.0254,
}
const suffix = /^(mm|cm|m|ft|in|'|")/
const decimal = /^(?:\d+(?:\.\d*)?|\.\d+)/

// A bare term can multiply a length. In a sum or at the root, a bare
// result is interpreted in project units. A length times a length would
// be an area and must never enter a distance field.
export function measure(source: string, units: Display, current?: number): number | undefined {
  if (!source || source.length > 128) return
  let rest = source
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[−﹣]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[″”]/g, '"')
    .replace(/′′/g, '"')
    .replace(/[′’]/g, "'")
    .replaceAll('公釐', 'mm')
    .replaceAll('毫米', 'mm')
    .replaceAll('公分', 'cm')
    .replaceAll('公尺', 'm')
    .replaceAll('英尺', 'ft')
    .replaceAll('英吋', 'in')
  const relative = rest.match(/^([+*/-])=/)?.[1]
  if (relative) {
    if (current === undefined) return
    rest = rest.slice(2).trimStart()
  }
  const metres = ({ n, length }: Value) => (length ? n : n * scale[units])
  function take(token: string) {
    if (!rest.startsWith(token)) return false
    rest = rest.slice(token.length).trimStart()
    return true
  }
  function literal(): Value & { inches?: boolean } {
    const token = rest.match(decimal)?.[0]
    if (!token) throw Error()
    take(token)
    let n = Number(token)
    const fraction = rest.match(/^\/\s*(\d+)\s*(?=in|")/)
    if (fraction) {
      take(fraction[0])
      n /= Number(fraction[1])
    }
    const mixed = rest.match(/^(\d+)\s*\/\s*(\d+)\s*(?=in|")/)
    if (mixed) {
      take(mixed[0])
      n += Number(mixed[1]) / Number(mixed[2])
    }
    const unit = rest.match(suffix)?.[1]
    if (!unit) return { n, length: false }
    take(unit)
    n *= scale[unit]
    // Feet and inches form one signed literal, as in −5' 6 1/2".
    if (scale[unit] === scale.ft && decimal.test(rest)) {
      const inches = literal()
      if (!inches.length || !inches.inches) throw Error()
      n += inches.n
    }
    return { n, length: true, inches: scale[unit] === scale.in }
  }
  function atom(): Value {
    if (take('-')) {
      const v = atom()
      return { ...v, n: -v.n }
    }
    if (take('+')) return atom()
    if (take('(')) {
      const v = sum()
      if (!take(')')) throw Error()
      return v
    }
    return literal()
  }
  function product() {
    let a = atom()
    while (rest.startsWith('*') || rest.startsWith('/')) {
      const op = rest[0]
      take(op)
      const b = atom()
      if (b.length && (op === '/' || a.length)) throw Error()
      a = { n: op === '*' ? a.n * b.n : a.n / b.n, length: a.length || b.length }
    }
    return a
  }
  function sum() {
    let a = product()
    while (rest.startsWith('+') || rest.startsWith('-')) {
      const sign = rest[0] === '+' ? 1 : -1
      take(rest[0])
      const b = product()
      const length = a.length || b.length
      a = { length, n: length ? metres(a) + sign * metres(b) : a.n + sign * b.n }
    }
    return a
  }
  try {
    const amount = sum()
    if (rest) return
    let n = metres(amount)
    if (relative && current !== undefined) {
      if (relative === '+' || relative === '-') n = current + (relative === '+' ? n : -n)
      else if (amount.length) return
      else n = relative === '*' ? current * amount.n : current / amount.n
    }
    if (Number.isFinite(n) && Math.abs(n) <= 10000) return Number(n.toFixed(9))
  } catch {
    return
  }
}
