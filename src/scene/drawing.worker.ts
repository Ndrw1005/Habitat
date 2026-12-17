import { elevationView, projection, groundSection } from '../model/drawings'
import type { Project } from '../model/schema'

let p: Project
self.onmessage = ({ data: { id, project, dir, cut } }) => {
  try {
    if (project) p = project
    const { faces, fallback } = elevationView(p, dir, cut)
    const section = cut === undefined ? [] : projection(p, dir, cut)
    const soil = cut === undefined ? [] : groundSection(p, dir, cut).map((r) => r.band)
    self.postMessage({ id, faces: faces.concat(section), fallback, soil })
  } catch {
    self.postMessage({ id, error: true })
  }
}
