import { checkSpots, type Spot } from '../model/site'
import { tr } from '../locale'

export function surveyCSV(spots: Spot[]) {
  return ['x,y,z', ...spots.map((v) => v.join(','))].join('\r\n') + '\r\n'
}
// An intentionally narrow local survey format. Never send coordinates
// off-device, infer a geographic reference or silently convert feet.
export function readSurvey(data: string) {
  const rows = data.replace(/^\uFEFF/, '').split(/\r?\n/)
  const spots: Spot[] = []
  let first = true
  for (const [i, line] of rows.entries()) {
    if (!line.trim()) continue
    const cols = line
      .trim()
      .split(/[,;\t]/)
      .map((v) => v.trim())
    if (first && cols.join(',').toLowerCase() === 'x,y,z') {
      first = false
      continue
    }
    first = false
    if (cols.length !== 3 || cols.some((v) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(v)))
      throw Error(tr('Line {n} needs three numbers in metres.', { n: i + 1 }))
    spots.push(cols.map(Number) as Spot)
  }
  if (!spots.length) throw Error('The file contains no survey points.')
  checkSpots(spots)
  return spots
}
