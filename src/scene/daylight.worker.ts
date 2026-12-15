import { exposureStudy } from '../model/daylight'
self.onmessage = (e) => {
  const { p, i, compare } = e.data
  try {
    const study = exposureStudy(p, p.levels[i])
    if (!compare) {
      self.postMessage(study(p.sun.day))
      return
    }
    for (let j = 0; j < 8; j++) {
      const north = (p.site.north + 45 * j) % 360
      const results = [81, 172, 355].map((day) => {
        const { mean, lit } = study(day, north)
        return { mean, lit, day }
      })
      self.postMessage({ north, results })
    }
  } catch {
    self.postMessage(null)
  }
}
