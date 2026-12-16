import { prepareRoutes } from '../model/routes'
let study: ReturnType<typeof prepareRoutes>
self.onmessage = ({ data: { p, options, from, to, id } }) => {
  try {
    if (p) study = prepareRoutes(p, options)
    self.postMessage({ id, result: study(from, to) })
  } catch (e) {
    self.postMessage({
      id,
      error:
        e instanceof Error && e.message === 'Route study is too large'
          ? e.message
          : 'Could not calculate routes.',
    })
  }
}
