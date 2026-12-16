import { baseline } from '../model/shading'
self.onmessage = ({ data }) => {
  try {
    self.postMessage(baseline(data.p, data.i, data.id, data.reverse))
  } catch {
    self.postMessage(null)
  }
}
