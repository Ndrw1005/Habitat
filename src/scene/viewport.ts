import { displayBudget, type Quality } from './quality'
import { boundsOf, framing } from './framing'
import { boundary, gradeAt, surfaceMesh } from '../model/site'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Handles } from './handles'
import { skyTexture } from './environment'
import { walkStep, guidedWalk, walkSeconds } from '../model/walk'
import { build, dispose, type Ref } from './build'
import { solar } from '../model/analysis'
import { elevation, type View, type P } from '../model/schema'
import { clamp, rot, sub } from '../model/geometry'
import { type State, set, select, commit, notify } from '../store'
import { shift, replaceLevel } from '../model/operations'
export let active: Viewport | undefined
export class Viewport {
  canvas: HTMLCanvasElement
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  skyMap!: T.Texture
  camera: T.PerspectiveCamera | T.OrthographicCamera = new T.PerspectiveCamera()
  controls: OrbitControls
  model = new T.Group()
  sky = new T.HemisphereLight()
  sun = new T.DirectionalLight()
  ground = new T.Mesh(new T.PlaneGeometry(1200, 1200), new T.ShadowMaterial({ opacity: 0.14 }))
  handles?: Handles
  observer: ResizeObserver
  w = 1
  h = 1
  span = 25
  settings: State
  hero: boolean
  next = 0
  software = false
  time = 0
  keys = new Set<string>()
  down?: { x: number; y: number; hit?: Ref; drag?: P }
  yaw = 0
  pitch = 0
  walkZ = 0
  travel?: ReturnType<typeof guidedWalk>
  traveled = 0
  firstWalkFrame = false
  stick: P = [0, 0]
  constructor(canvas: HTMLCanvasElement, s: State, hero = false) {
    this.canvas = canvas
    this.hero = hero
    this.settings = s
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    const r = this.renderer
    const gl = r.getContext()
    // Decide locally once per view. Do not retain renderer identifiers.
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    this.software =
      !!info &&
      /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      )
    this.configureDisplay(s.quality)
    r.shadowMap.enabled = true
    r.shadowMap.autoUpdate = false
    r.shadowMap.type = T.PCFShadowMap
    r.toneMapping = T.ACESFilmicToneMapping
    this.sun.castShadow = true
    this.sun.shadow.normalBias = 0.018
    this.sun.shadow.bias = -0.00018
    this.sun.shadow.radius = 2.4
    this.ground.rotation.x = -Math.PI / 2
    this.ground.receiveShadow = true
    this.scene.add(this.sky, this.sun, this.ground, this.sun.target)
    this.controls = this.orbit()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    canvas.addEventListener('pointerdown', this.pointer, true)
    canvas.addEventListener('pointermove', this.pointer, true)
    canvas.addEventListener('pointerup', this.pointer, true)
    canvas.addEventListener('pointercancel', this.pointer, true)
    if (!hero) {
      active = this
      this.handles = new Handles(this)
      window.addEventListener('keydown', this.key)
      window.addEventListener('keyup', this.key)
      window.addEventListener('blur', this.blur)
      document.addEventListener('visibilitychange', this.resetWalkClock)
    }
    this.resize()
    this.update(s, true)
  }
  orbit() {
    const c = new OrbitControls(this.camera, this.canvas)
    c.maxPolarAngle = Math.PI * 0.499
    c.minDistance = 0.4
    c.maxDistance = 2500
    c.minZoom = 0.05
    c.maxZoom = 40
    c.enablePan = !this.hero
    c.enableZoom = !this.hero
    c.addEventListener('change', this.request)
    return c
  }
  configureDisplay(mode: Quality) {
    // Detached sheet and progressive export canvases always use full detail.
    const { ratio, shadow } = displayBudget(
      this.canvas.isConnected ? mode : 'Full',
      this.software,
      window.devicePixelRatio || 1,
    )
    const map = this.sun.shadow
    if (map.mapSize.x !== shadow) {
      map.dispose()
      map.map = null
      map.mapPass = null
      map.mapSize.setScalar(shadow)
      this.renderer.shadowMap.needsUpdate = true
    }
    this.renderer.setPixelRatio(ratio)
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    this.w = w
    this.h = h
    this.renderer.setSize(w, h, false)
    this.projection()
    this.request()
  }
  projection() {
    const cam = this.camera,
      aspect = this.w / this.h
    if (cam instanceof T.PerspectiveCamera) {
      cam.aspect = aspect
      cam.fov = this.settings.fov
    } else {
      const y = Math.max(this.span / aspect, this.span * 0.74) / 2
      cam.top = y
      cam.bottom = -y
      cam.left = -y * aspect
      cam.right = y * aspect
    }
    cam.updateProjectionMatrix()
  }
  frame(selection = false) {
    const { p, sel } = this.settings
    const ids = new Set(sel)
    const landscape = new Set(
      p.levels.flatMap((l) =>
        l.entities
          .filter((e) => e.type === 'item' && ['tree', 'pine', 'stone', 'path'].includes(e.kind))
          .map((e) => e.id),
      ),
    )
    const box = boundsOf(this.model, (ref) =>
      selection ? ids.has(ref.id) : !ref.terrain && !landscape.has(ref.id),
    )
    if (box.isEmpty())
      return notify(
        selection ? 'Select visible objects to frame.' : 'Add or reveal part of the building first.',
      )
    const camera = this.camera
    const aim = camera.position.clone().sub(this.controls.target)
    const { center, back, distance, span } = framing(box, aim, this.w / this.h, this.settings.fov)
    this.span = span
    this.controls.target.copy(center)
    camera.position
      .copy(center)
      .addScaledVector(
        back,
        camera instanceof T.PerspectiveCamera ? distance : Math.max(2, box.min.distanceTo(box.max)),
      )
    camera.zoom = 1
    this.projection()
    this.controls.update()
    this.request()
  }
  home() {
    const box = new T.Box3().setFromObject(this.model)
    if (box.isEmpty()) box.setFromCenterAndSize(new T.Vector3(), new T.Vector3(12, 3, 10))
    const c = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3())
    this.span =
      Math.max(
        size.x * 0.95 + size.z * 0.53,
        (size.y * 0.86 + (size.z * 0.8 + size.x * 0.45) * (this.hero ? 0.38 : 0.56)) / 0.74,
        4,
      ) * (this.hero ? 1 : 1.1)
    this.controls.target.copy(c)
    this.camera.position
      .copy(c)
      .add(
        new T.Vector3(this.hero ? 0.54 : 0.72, this.hero ? 0.49 : 0.92, 1)
          .normalize()
          .multiplyScalar(this.span * (this.camera instanceof T.PerspectiveCamera ? 1.05 : 1.5)),
      )
    this.camera.zoom = 1
    this.projection()
    this.controls.update()
    this.request()
  }
  update(s: State, first = false) {
    const prev = this.settings
    this.settings = s
    const { p, walking } = s
    if (prev.quality !== s.quality) this.configureDisplay(s.quality)
    if (
      first ||
      prev.p.levels !== p.levels ||
      prev.p.materials !== p.materials ||
      prev.p.site !== p.site ||
      prev.p.base !== p.base ||
      prev.walking !== s.walking ||
      (s.isolated && prev.i !== s.i) ||
      prev.sel !== s.sel ||
      prev.roof !== s.roof ||
      prev.isolated !== s.isolated ||
      prev.hidden !== s.hidden ||
      prev.explode !== s.explode ||
      prev.style !== s.style
    ) {
      const next = build(p, s)
      this.scene.remove(this.model)
      dispose(this.model)
      this.model = next
      this.scene.add(next)
    }
    this.renderer.shadowMap.needsUpdate = true
    const { vector, altitude } = solar(p),
      clear = p.sun.sky === 'Clear',
      studio = p.sun.sky === 'Studio',
      brightness = studio ? 1 : clamp((altitude + 7) / 32, 0.08, 1)
    if (
      first ||
      prev.p.sun.sky !== p.sun.sky ||
      (!studio &&
        (prev.p.sun.day !== p.sun.day ||
          prev.p.sun.time !== p.sun.time ||
          prev.p.site.north !== p.site.north ||
          prev.p.site.latitude !== p.site.latitude))
    ) {
      this.skyMap?.dispose()
      this.skyMap = skyTexture(p.sun.sky, vector, altitude)
      this.scene.environment = this.skyMap
    }
    const span = Math.max(20, p.site.w, p.site.d)
    this.sky.color.set(studio ? '#fafafa' : altitude < 0 ? '#9eb8ed' : '#fffcf7')
    this.sky.groundColor.set('#d8c5ad')
    this.sky.intensity = (clear ? 1.42 : 2.2) * brightness
    this.scene.environmentIntensity = 0.62
    this.scene.background =
      walking || (!s.ortho && !this.hero && p.sun.sky !== 'Studio') ? this.skyMap : null
    this.scene.backgroundIntensity = 1
    this.scene.backgroundBlurriness = studio ? 0.11 : 0.015
    this.sun.position.fromArray(studio ? [-0.6, 1, 0.6] : vector).multiplyScalar(span * 1.8)
    this.sun.intensity = studio ? 1.95 : Math.max(0, Math.min(1, altitude / 22)) * (clear ? 2.9 : 0.55)
    this.sun.color
      .set('#fff1d7')
      .lerp(new T.Color('#ffa35e'), clear ? clamp((24 - altitude) / 20, 0, 1) : 0)
    this.sun.castShadow = this.sun.intensity > 0
    Object.assign(this.sun.shadow.camera, {
      left: -span * 0.82,
      right: span * 0.82,
      top: span * 0.82,
      bottom: -span * 0.82,
      near: 0.1,
      far: span * 4,
    })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.ground.position.y = Math.min(
      p.base,
      p.site.spots?.length ? surfaceMesh(p.site).low - 0.35 : p.base,
      ...boundary(p.site).map((pt) => gradeAt(p.site, pt) - 0.35),
    )
    this.ground.visible = !s.isolated
    this.renderer.toneMappingExposure = p.sun.exposure
    this.renderer.clippingPlanes = s.cut === null ? [] : [new T.Plane(new T.Vector3(0, 0, -1), s.cut)]
    if (
      first ||
      prev.ortho !== s.ortho ||
      prev.walking !== walking ||
      (walking && !!s.walkPath && s.walkPath !== prev.walkPath) ||
      (!!s.view && s.view !== prev.view)
    ) {
      this.controls.dispose()
      this.camera =
        s.ortho && !walking && !s.view
          ? new T.OrthographicCamera(-1, 1, 1, -1, 0.02, 5000)
          : new T.PerspectiveCamera(s.fov, 1, 0.035, 5000)
      this.controls = this.orbit()
      this.controls.enabled = !walking
      this.home()
      if (walking) {
        this.walkZ = s.walkPath?.[0]?.z ?? elevation(p, s.i)
        const [x, y] = s.walkPath?.[0]?.p ?? [
          p.site.center?.[0] ?? 0,
          (p.site.center?.[1] ?? 0) + p.site.d * 0.43,
        ]
        this.camera.position.set(x, this.walkZ + s.eye, y)
        this.travel = s.walkPath && s.walkPath.length > 1 ? guidedWalk(s.walkPath) : undefined
        this.traveled = 0
        this.firstWalkFrame = true
        this.stick = [0, 0]
        this.yaw = this.travel?.pose(0).yaw ?? 0
        this.pitch = 0
        this.keys.clear()
        this.time = performance.now()
      } else if (s.view) {
        this.camera.position.fromArray(s.view.eye)
        this.controls.target.fromArray(s.view.target)
        this.controls.update()
      }
    } else if (s.fit !== prev.fit && s.sel.length && !walking) {
      this.frame(true)
    } else if (
      s.fit !== prev.fit ||
      prev.p.id !== p.id ||
      s.isolated !== prev.isolated ||
      s.explode !== prev.explode ||
      (s.isolated && s.i !== prev.i)
    )
      this.home()
    this.projection()
    this.request()
  }
  request = () => {
    if (!this.next) this.next = requestAnimationFrame(this.draw)
  }
  resetWalkClock = () => {
    this.time = performance.now()
    if (this.settings.walking && !document.hidden) this.request()
  }
  draw = (now: number) => {
    this.next = 0
    if (this.settings.walking) {
      this.walk(walkSeconds(document.hidden || this.firstWalkFrame ? 0 : now - this.time, !!this.travel))
      this.firstWalkFrame = false
      this.time = now
      if (this.keys.size || this.travel || this.stick[0] || this.stick[1]) this.request()
      const marker = this.canvas.parentElement?.querySelector('[data-walk-pin]')
      marker?.setAttribute(
        'transform',
        `translate(${this.camera.position.x} ${this.camera.position.z}) rotate(${(-this.yaw * 180) / Math.PI})`,
      )
    }
    this.renderer.render(this.scene, this.camera)
    this.handles?.draw()
  }
  key = (e: KeyboardEvent) => {
    if (
      !this.settings.walking ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return
    const k = e.key.toLowerCase()
    if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) return
    if (e.type === 'keyup') this.keys.delete(k)
    else {
      this.stopTravel()
      if (!this.keys.size) this.time = performance.now()
      this.keys.add(k)
    }
    this.request()
  }
  stopTravel() {
    if (!this.travel) return
    this.travel = undefined
    set({ walkPath: undefined })
  }
  drive(v: P) {
    this.stopTravel()
    if (!this.stick[0] && !this.stick[1]) this.time = performance.now()
    this.stick = v
    this.request()
  }
  blur = () => {
    this.keys.clear()
    this.stick = [0, 0]
  }
  walk(dt: number) {
    const c = this.camera,
      { p, i, eye } = this.settings,
      down = (k: string) => (this.keys.has(k) ? 1 : 0)
    if (this.travel) {
      this.traveled = Math.min(this.travel.total, this.traveled + 1.4 * dt)
      const {
        p: [x, y],
        yaw,
        z,
        i: floor,
      } = this.travel.pose(this.traveled)
      this.walkZ = z
      if (floor !== i) set({ i: floor })
      c.position.set(x, this.walkZ + eye, y)
      const diff = yaw - this.yaw
      this.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 8))
      c.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
      if (this.traveled === this.travel.total) this.stopTravel()
      return
    }
    this.yaw += (down('arrowleft') - down('arrowright')) * dt * 1.52
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    const delta = rot(
      [
        (down('d') - down('a') + this.stick[0]) * dt * 3,
        (down('s') - down('w') + down('arrowdown') - down('arrowup') + this.stick[1]) * dt * 3,
      ],
      -this.yaw,
    )
    if (delta[0] || delta[1]) {
      const next = walkStep(p, { i, p: [c.position.x, c.position.z], z: this.walkZ }, delta, eye)
      c.position.x = next.p[0]
      c.position.z = next.p[1]
      this.walkZ = next.z
      if (next.i !== i) set({ i: next.i })
    }
    c.position.y = this.walkZ + eye
  }
  ray(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect(),
      ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
      this.camera,
    )
    return ray
  }
  point(e: PointerEvent, z: number): P | undefined {
    const v = this.ray(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -z), new T.Vector3())
    if (v) return [v.x, v.z]
  }
  pointer = (e: PointerEvent) => {
    if (this.hero) return
    const s = this.settings
    if (e.type === 'pointerdown' && e.button === 0) {
      const d: NonNullable<typeof this.down> = { x: e.clientX, y: e.clientY }
      if (!s.walking) {
        const hit = this.ray(e)
          .intersectObject(this.model, true)
          .find((x) => s.cut == null || x.point.z <= s.cut)
        if (hit) {
          const data = hit.object.userData
          const ref: Ref = hit.instanceId != null ? data.refs[hit.instanceId] : data
          if (ref.id) {
            d.hit = ref
            const entity = s.p.levels[ref.index]?.entities.find((v) => v.id === ref.id)
            const constrained =
              (entity?.type === 'roof' && entity.follow) || (entity?.type === 'item' && entity.stairCut)
            if (s.sel.includes(ref.id) && !e.shiftKey && !constrained) {
              d.drag = this.point(e, elevation(s.p, ref.index) + (s.explode ? ref.index * 3.5 : 0))
              this.controls.enabled = false
            }
          }
        }
      }
      this.down = d
      this.canvas.setPointerCapture(e.pointerId)
    } else if (this.down) {
      const d = this.down,
        delta = Math.hypot(d.x - e.clientX, d.y - e.clientY)
      if (e.type === 'pointermove') {
        if (s.walking) {
          this.stopTravel()
          this.yaw -= (e.clientX - d.x) * 0.005
          this.pitch = clamp(this.pitch - (e.clientY - d.y) * 0.005, -1.48, 1.48)
          d.x = e.clientX
          d.y = e.clientY
          this.request()
        }
        return
      }
      this.down = undefined
      this.controls.enabled = !s.walking
      if (s.walking || e.type === 'pointercancel') return
      if (delta < 5) {
        if (d.hit) {
          const { index, id } = d.hit
          set({ i: index })
          select(e.shiftKey && index === s.i ? [...s.sel, id] : [id])
        } else select([])
      } else if (d.drag && d.hit) {
        const i = d.hit.index,
          q = this.point(e, elevation(s.p, i) + (s.explode ? i * 3.5 : 0))
        if (q) {
          const delta = sub(q, d.drag).map((v) => (s.snap ? Math.round(v / s.grid) * s.grid : v)) as P
          commit(replaceLevel(s.p, i, shift(s.p.levels[i], s.sel, delta)))
        }
      }
    }
  }
  align(direction: 'Front' | 'Side' | 'Above' | 'Angle') {
    this.home()
    const c = this.controls.target
    const distance = this.camera.position.distanceTo(c)
    const vector =
      direction === 'Above'
        ? new T.Vector3(0, 1, 0.0001)
        : direction === 'Front'
          ? new T.Vector3(0, 0.025, 1)
          : direction === 'Side'
            ? new T.Vector3(1, 0.025, 0)
            : new T.Vector3(-0.9, 0.72, 1)
    this.camera.position.copy(c).addScaledVector(vector.normalize(), distance)
    this.controls.update()
    this.request()
  }
  view(name: string): View {
    return {
      name,
      eye: this.camera.position.toArray(),
      target: this.settings.walking
        ? this.camera
            .getWorldDirection(new T.Vector3())
            .multiplyScalar(3)
            .add(this.camera.position)
            .toArray()
        : this.controls.target.toArray(),
      fov: this.settings.fov,
    }
  }
  async png() {
    const r = this.renderer,
      ratio = r.getPixelRatio(),
      bg = this.scene.background
    try {
      r.setPixelRatio(1)
      r.setSize(3000, Math.round((3000 * this.h) / this.w), false)
      if (!bg) this.scene.background = new T.Color(this.settings.dark ? '#252825' : '#eaeae5')
      r.render(this.scene, this.camera)
      return await new Promise<Blob>((resolve, reject) =>
        this.canvas.toBlob((b) => (b ? resolve(b) : reject(Error('PNG failed')))),
      )
    } finally {
      r.setPixelRatio(ratio)
      r.setSize(this.w, this.h, false)
      this.scene.background = bg
      this.request()
    }
  }
  destroy() {
    if (active === this) active = undefined
    this.handles?.destroy()
    this.observer.disconnect()
    this.controls.dispose()
    cancelAnimationFrame(this.next)
    dispose(this.scene)
    this.sun.shadow.dispose()
    this.skyMap.dispose()
    this.renderer.dispose()
    for (const event of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
      this.canvas.removeEventListener(event, this.pointer as EventListener, true)
    window.removeEventListener('keydown', this.key)
    window.removeEventListener('keyup', this.key)
    window.removeEventListener('blur', this.blur)
    document.removeEventListener('visibilitychange', this.resetWalkClock)
  }
}
