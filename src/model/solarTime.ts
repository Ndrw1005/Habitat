import { solar } from './analysis'
import type { Project } from './schema'

// Solar time is symmetric around local solar noon in Habitat's day model.
// Return no event on dates when this altitude is never crossed.
export function eveningAt(p: Project, altitude: number) {
  const noon = solar(p, 12).altitude
  const midnight = solar(p, 24).altitude
  if (noon - midnight < 1e-7 || altitude > noon || altitude < midnight) return undefined
  let a = 12,
    b = 24
  for (let i = 0; i < 25; i++) {
    const t = (a + b) / 2
    if (solar(p, t).altitude > altitude) a = t
    else b = t
  }
  return Math.round((a + b) * 30) / 60
}

export function solarClock(hours: number) {
  const minutes = Math.round(hours * 60)
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

export function lightPresets(p: Project) {
  const sunset = eveningAt(p, 0)
  return [
    { name: 'Sunrise', time: sunset === undefined ? undefined : 24 - sunset, exposure: 1.5 },
    { name: 'Morning', time: 8, exposure: 1 },
    { name: 'Noon', time: 12, exposure: 1 },
    { name: 'Late afternoon', time: 16.5, exposure: 1 },
    { name: 'Golden hour', time: eveningAt(p, 6), exposure: 1.3 },
    { name: 'Sunset', time: sunset, exposure: 1.5 },
    { name: 'Dusk', time: eveningAt(p, -5), exposure: 1.65 },
    { name: 'Night', time: 21, exposure: 1.45 },
  ]
}
