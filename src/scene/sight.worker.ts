import { prepareSight } from '../model/sightlines'
let run: ReturnType<typeof prepareSight>
self.onmessage = ({ data: { id, level, options, selected } }) => {
  try {
    if (level) run = prepareSight(level)
    if (!options) return
    self.postMessage({ id, study: run(options, selected) })
  } catch {
    self.postMessage({ id, error: true })
  }
}
