import { roofHeight } from '../model/roofs'
import { language, tr } from '../locale'
import * as T from 'three'
import {
  type Entity,
  type P,
  type Project,
  elevation,
  wallHeight,
  walls,
  round,
  fmt,
} from '../model/schema'
import { bounds, footprint, sub, unit, lerp, dot, dist, openingIssue } from '../model/geometry'
import { changed, replaceLevel, shift } from '../model/operations'
import { commit, get, notify, type State } from '../store'
import type { Viewport } from './viewport'
type Direction = [number, number, number]
type Axis = { dir: Direction; stroke: string; name: string }
const x: Axis = { dir: [1, 0, 0], stroke: '#d94c32', name: 'X' }
const y: Axis = { dir: [0, 0, 1], stroke: '#349065', name: 'Y' }
const z: Axis = { dir: [0, 1, 0], stroke: '#2178d0', name: 'Z' }
function handles(s: State, e: Entity) {
  const l = s.p.levels[s.i],
    base = elevation(s.p, s.i) + (s.explode ? s.i * 3.5 : 0)
  let center = bounds(footprint(e, l)).c,
    height = base,
    axes: Axis[] = []
  if (e.type === 'item' && e.stairCut) return { anchor: new T.Vector3(), axes: [] }
  if (e.type === 'wall') {
    center = lerp(e.a, e.b)
    height += wallHeight(l, e) / 2
    axes = [x, y]
  } else if ('host' in e) {
    const w = walls(l).find((w) => w.id === e.host)!
    const [u, v] = unit(sub(w.b, w.a))
    axes = [{ dir: [u, 0, v], name: 'Slide', stroke: '#d94c32' }, z]
    height += e.z + e.h / 2
  } else if ('r' in e) {
    height += e.z + e.h / 2 + (e.type === 'roof' ? l.height : 0)
    if (e.type === 'roof') height += roofHeight(e, [0, 0])
    axes = e.type === 'roof' && e.follow ? [z] : [x, y, z]
  }
  return { anchor: new T.Vector3(center[0], height, center[1]), axes }
}
function screen(v: T.Vector3, viewport: Viewport): P {
  const p = v.clone().project(viewport.camera)
  return [((p.x + 1) * viewport.w) / 2, ((1 - p.y) * viewport.h) / 2]
}
function translate(p: Project, i: number, e: Entity, axis: Axis, d: number) {
  const l = p.levels[i]
  if (axis.dir[1] && 'z' in e) {
    const v = { ...e, z: round(e.z + d) }
    if (v.type === 'item' && v.gradeOffset !== undefined) v.gradeOffset = round(v.gradeOffset + d)
    if ('host' in v) {
      const issue = openingIssue(l, v)
      if (issue || v.z < 0) throw Error(issue || 'Sill cannot be below floor level.')
    }
    return replaceLevel(p, i, changed(l, [v]))
  }
  return replaceLevel(p, i, shift(l, [e.id], [axis.dir[0] * d, axis.dir[2] * d]))
}
// Apply transient object transforms to existing GPU batches without mutating the project.
// The final transaction rebuilds the wall aperture and all joined geometry together.
function preview(view: Viewport, id: string) {
  const changes: ((delta: T.Vector3) => void)[] = []
  view.model.traverse((node) => {
    if (node instanceof T.InstancedMesh) {
      const refs: { id: string }[] = node.userData.refs
      refs.forEach((ref, j) => {
        if (ref.id !== id) return
        const initial = new T.Matrix4()
        node.getMatrixAt(j, initial)
        changes.push((delta) => {
          const t = new T.Matrix4().makeTranslation(delta.x, delta.y, delta.z)
          node.setMatrixAt(j, t.multiply(initial))
          node.instanceMatrix.needsUpdate = true
        })
      })
    } else if (node instanceof T.Mesh && node.userData.id === id) {
      const initial = node.position.clone()
      changes.push((delta) => node.position.copy(initial).add(delta))
    }
  })
  return (delta: T.Vector3) => {
    changes.forEach((change) => change(delta))
    view.request()
  }
}
export class Handles {
  view: Viewport
  container: HTMLDivElement
  signature = ''
  drag?: {
    axis: Axis
    e: Entity
    initial: P
    unit: P
    amount: number
    apply: ReturnType<typeof preview>
  }
  constructor(view: Viewport) {
    this.view = view
    this.container = document.createElement('div')
    this.container.className = 'handles'
    view.canvas.parentElement?.appendChild(this.container)
    this.container.addEventListener('pointermove', this.move)
    this.container.addEventListener('pointerup', this.end)
    this.container.addEventListener('pointercancel', this.cancel)
    window.addEventListener('keydown', this.escape, true)
  }
  draw() {
    const s = this.view.settings,
      l = s.p.levels[s.i],
      e = l.entities.find((e) => s.sel.includes(e.id))
    if (!e || s.sel.length !== 1 || s.walking || s.dialog) {
      this.container.hidden = true
      return
    }
    const { anchor, axes } = handles(s, e)
    if (!axes.length) {
      this.container.hidden = true
      return
    }
    if (this.drag) anchor.addScaledVector(new T.Vector3(...this.drag.axis.dir), this.drag.amount)
    const clip = anchor.clone().project(this.view.camera)
    this.container.hidden = clip.z > 1 || clip.z < -1
    const [a, b] = screen(anchor, this.view)
    this.container.style.transform = 'translate(' + a + 'px,' + b + 'px)'
    const key = language() + e.id + axes.map((q) => q.name).join()
    if (this.signature !== key) {
      this.signature = key
      this.container.replaceChildren()
      for (const axis of axes) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'axis'
        button.title = axis.name === 'Slide' ? tr('Move Slide') : tr('Move {axis}', { axis: axis.name })
        button.style.color = axis.stroke
        button.setAttribute('aria-label', button.title)
        button.onpointerdown = (ev) => {
          ev.preventDefault()
          ev.stopPropagation()
          const state = get(),
            obj = state.p.levels[state.i].entities.find((v) => v.id === e.id)
          if (!obj) return
          const info = handles(state, obj),
            actual = info.axes.find((o) => o.name === axis.name)!
          const projection = sub(
            screen(info.anchor.clone().add(new T.Vector3(...actual.dir)), this.view),
            screen(info.anchor, this.view),
          )
          this.drag = {
            e: obj,
            axis: actual,
            initial: [ev.clientX, ev.clientY],
            unit: projection,
            amount: 0,
            apply: preview(this.view, obj.id),
          }
          this.container.setPointerCapture(ev.pointerId)
        }
        button.onkeydown = (ev) => {
          if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(ev.key)) return
          ev.preventDefault()
          ev.stopPropagation()
          const state = get(),
            obj = state.p.levels[state.i].entities.find((v) => v.id === e.id)
          if (!obj) return
          const actual = handles(state, obj).axes.find((o) => o.name === axis.name)!
          const direction = ['ArrowRight', 'ArrowUp'].includes(ev.key) ? 1 : -1
          try {
            commit(translate(state.p, state.i, obj, actual, state.grid * direction))
          } catch (e) {
            notify(e)
          }
        }
        this.container.append(button)
      }
      const output = document.createElement('output')
      this.container.append(output)
    }
    axes.forEach(({ dir }, j) => {
      const end = screen(anchor.clone().add(new T.Vector3(...dir)), this.view)
      const button = this.container.children[j] as HTMLButtonElement
      button.hidden = dist(end, [a, b]) < 2
      button.style.transform = 'rotate(' + Math.atan2(end[1] - b, end[0] - a) + 'rad)'
    })
    const output = this.container.lastElementChild as HTMLOutputElement
    output.hidden = !this.drag
    if (this.drag) output.value = fmt(this.drag.amount, s.p.units)
  }
  move = (ev: PointerEvent) => {
    const d = this.drag
    if (!d) return
    const delta = dot(sub([ev.clientX, ev.clientY], d.initial), d.unit) / dot(d.unit, d.unit)
    const step = get().snap && !ev.altKey ? get().grid : 0.001
    d.amount = round(Math.round(delta / step) * step)
    d.apply(new T.Vector3(...d.axis.dir).multiplyScalar(d.amount))
  }
  end = () => {
    const d = this.drag
    this.cancel()
    if (!d?.amount) return
    const s = get()
    try {
      commit(translate(s.p, s.i, d.e, d.axis, d.amount))
    } catch (e) {
      notify(e)
    }
  }
  escape = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.drag) {
      e.stopImmediatePropagation()
      this.cancel()
    }
  }
  cancel = () => {
    if (this.drag) this.drag.apply(new T.Vector3())
    this.drag = undefined
  }
  destroy() {
    this.container.remove()
    window.removeEventListener('keydown', this.escape, true)
  }
}
