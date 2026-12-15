import * as T from 'three'
import type { View } from '../model/schema'
import type { Viewport } from './viewport'
import { download } from '../io/download'
import { clamp } from '../model/geometry'

function curve(views: View[], key: 'eye' | 'target') {
  return new T.CatmullRomCurve3(
    views.map((v) => new T.Vector3(...v[key])),
    false,
    'centripetal',
  )
}
export function cameraPath(views: View[]) {
  if (views.length < 2) throw Error('Save at least two camera positions.')
  const eyes = curve(views, 'eye'),
    targets = curve(views, 'target')
  return (t: number) => {
    const fraction = clamp(t, 0, 1),
      u = fraction * fraction * (3 - 2 * fraction)
    const k = u * (views.length - 1),
      i = Math.min(views.length - 2, Math.floor(k))
    return {
      eye: eyes.getPoint(u),
      target: targets.getPoint(u),
      fov: T.MathUtils.lerp(views[i].fov, views[i + 1].fov, k - i),
    }
  }
}
export function videoMime() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return
  return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/mp4'].find((type) =>
    MediaRecorder.isTypeSupported(type),
  )
}
export function tour(
  view: Viewport,
  seconds: number,
  record: boolean,
  complete: (error?: string) => void,
) {
  const path = cameraPath(view.settings.p.views),
    r = view.renderer
  const cam = new T.PerspectiveCamera(55, view.w / view.h, 0.035, 5000)
  const name = view.settings.p.name,
    background = view.scene.background
  const chunks: Blob[] = []
  let recorder: MediaRecorder | undefined, stream: MediaStream | undefined
  let next = 0,
    finished = false,
    exportFile = false
  function stop(success = false, message?: string) {
    if (finished) return
    finished = true
    cancelAnimationFrame(next)
    exportFile = success
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    stream?.getTracks().forEach((t) => t.stop())
    view.controls.enabled = !view.settings.walking
    view.scene.background = background
    view.request()
    complete(message)
  }
  if (record) {
    const mime = videoMime()
    if (!mime) throw Error('This browser does not support canvas recording.')
    try {
      stream = view.canvas.captureStream(30)
      recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 })
      recorder.ondataavailable = (ev) => {
        if (ev.data.size) chunks.push(ev.data)
      }
      recorder.onerror = () => stop(false, 'Unable to encode video.')
      recorder.onstop = () => {
        if (exportFile && chunks.length)
          download(
            new Blob(chunks, { type: mime }),
            name + (mime.startsWith('video/mp4') ? '.mp4' : '.webm'),
          )
      }
      recorder.start()
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop())
      throw e
    }
  }
  view.controls.enabled = false
  view.scene.background = new T.Color(view.settings.dark ? '#252825' : '#eaeae5')
  const start = performance.now()
  const draw = (t: number) => {
    if (finished) return
    const u = (t - start) / (seconds * 1000)
    const { eye, target, fov } = path(u)
    cam.position.copy(eye)
    cam.lookAt(target)
    cam.fov = fov
    cam.aspect = view.w / view.h
    cam.updateProjectionMatrix()
    r.render(view.scene, cam)
    if (u < 1) next = requestAnimationFrame(draw)
    else stop(true)
  }
  next = requestAnimationFrame(draw)
  return () => stop()
}
