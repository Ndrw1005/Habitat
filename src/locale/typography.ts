// SVG sheets use fixed-width cells. Approximate CJK glyphs as two Latin columns,
// counting Unicode code points so truncation cannot split a surrogate pair.
function width(c: string) {
  return /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe4f\uff01-\uff60\u{10000}-\u{10ffff}]/u.test(
    c,
  )
    ? 2
    : 1
}
export function fitText(text: string, columns: number) {
  let out = ''
  for (const c of text) {
    columns -= width(c)
    if (columns < 0) break
    out += c
  }
  return out
}

export function wrapText(text: string, columns: number) {
  const result: string[] = []
  let line = '',
    used = 0
  const flush = () => {
    if (line.trimEnd()) result.push(line.trimEnd())
    line = ''
    used = 0
  }
  // Preserve Latin words when they fit. Han characters allow breaks without spaces.
  for (const token of text.match(/[a-zA-Z0-9.'’_-]+|\S|\s/gu) ?? []) {
    if (token === '\n') {
      flush()
      continue
    }
    if (!used && !token.trim()) continue
    if (token.length > 1 && token.length <= columns && used + token.length > columns) flush()
    for (const c of token) {
      const w = width(c)
      if (used + w > columns && !/[，。！、；：？」）]/.test(c)) flush()
      if (!used && !c.trim()) continue
      line += c
      used += w
    }
  }
  flush()
  return result
}
