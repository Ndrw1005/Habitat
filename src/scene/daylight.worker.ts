import { floorExposure } from '../model/daylight'
self.onmessage = (e) => {
  const { p, i } = e.data
  try {
    self.postMessage(floorExposure(p, p.levels[i]))
  } catch {
    self.postMessage(null)
  }
}
