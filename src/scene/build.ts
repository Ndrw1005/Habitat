import { assembly } from '../model/openings'
import { ceiling, lining } from '../model/ceilings'
import { roofPanels, roofEdges } from '../model/roofs'
import { stairLayout } from '../model/stairs'
import {
  terrain,
  terrainDepth,
  gradeDatum,
  slopeVector,
  terrainPatches,
  gradeAt,
  gradeKnots,
} from '../model/site'
import * as T from 'three'
import earcut from 'earcut'
import { type Polygon } from 'polygon-clipping'
import {
  elevation,
  walls,
  type Project,
  type Item,
  type P,
  type Opening,
  type Roof,
} from '../model/schema'
import { itemRing, angle, dot, geometry, lerp, rad, wallPrisms } from '../model/geometry'
import { layer, type State } from '../store'
import { random, texture } from './materials'
type V = [number, number, number]
type Options = Pick<State, 'i' | 'hidden' | 'roof' | 'isolated' | 'explode' | 'style' | 'sel'> & {
  walking?: boolean
}
export type Ref = { id: string; index: number; terrain?: boolean }
export function dispose(group: T.Object3D) {
  const materials = new Set<T.Material>()
  group.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      o.geometry.dispose()
      for (const m of [o.material].flat()) materials.add(m)
    }
    if (o instanceof T.InstancedMesh) o.dispose()
  })
  for (const m of materials) {
    if ('map' in m && m.map instanceof T.Texture) m.map.dispose()
    m.dispose()
  }
  group.clear()
}
// All world coordinates here use (plan x, height, plan y).
export function build(p: Project, s: Options) {
  const root = new T.Group(),
    materials = new Map<string, T.MeshStandardMaterial>(),
    rand = random(123)
  const batches = new Map<
    string,
    { g: T.BufferGeometry; m: T.Material; transforms: T.Matrix4[]; refs: Ref[] }
  >()
  let index = 0,
    ref: Ref = { id: '', index, terrain: true },
    matrix = new T.Matrix4(),
    selected = false
  const basic = new T.BoxGeometry(),
    ball = new T.IcosahedronGeometry(1, 1),
    leaf = new T.IcosahedronGeometry(1, 0),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    cone = new T.ConeGeometry(0.5, 1, 12)
  const colors: Record<string, string> = { bark: '#59442e', shadow: '#302f28', light: '#fff6cf' }
  function material(key: string) {
    const high = selected ? 'selected:' + key : key,
      k = high + (s.style === 'Clay' ? 'clay' : '')
    if (materials.has(k)) return materials.get(k)!
    const v = p.materials[key],
      clay = s.style === 'Clay' && (v?.opacity ?? 1) === 1
    const map = !clay && v && v.texture !== 'plain' ? texture(v) : null
    const color = clay ? '#e3dfd6' : map ? '#ffffff' : v?.color || colors[key] || key
    const mat = new T.MeshStandardMaterial({
      color,
      map,
      roughness: clay ? 0.9 : (v?.rough ?? 0.85),
      metalness: clay ? 0 : (v?.metal ?? 0),
      transparent: (v?.opacity ?? 1) < 1,
      opacity: v?.opacity ?? 1,
      side: T.DoubleSide,
      wireframe: s.style === 'Wireframe',
      depthWrite: (v?.opacity ?? 1) > 0.6,
      emissive: key === 'light' ? '#ffe4a3' : selected ? '#4d1c07' : '#000000',
    })
    mat.name = v?.name || key
    if (map) {
      // Project metre-scaled UVs along the local axes before rotation.
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <uv_vertex>',
          `
 #include <uv_vertex>
 #ifdef USE_INSTANCING
 vec3 sizes=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 panel=abs(normal.y)>.7?sizes.xz:abs(normal.x)>.7?sizes.zy:sizes.xy;
 vMapUv=(mapTransform*vec3(uv*panel,1)).xy;
 #endif`,
        )
      }
    }
    materials.set(k, mat)
    return mat
  }
  function origin(id: string, x: number, z: number, y: number, a = 0) {
    ref = { id, index }
    matrix = new T.Matrix4().makeRotationY(-a).setPosition(x, z, y)
    selected = s.sel.includes(id)
  }
  function instance(
    g: T.BufferGeometry,
    m: string,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rotation?: T.Quaternion,
  ) {
    if (Math.min(w, d, h) <= 0) return
    const mat = material(m),
      key = g.uuid + mat.uuid
    if (!batches.has(key)) batches.set(key, { g, m: mat, transforms: [], refs: [] })
    const b = batches.get(key)!
    b.transforms.push(
      new T.Matrix4()
        .compose(new T.Vector3(x, z, y), rotation || new T.Quaternion(), new T.Vector3(w, h, d))
        .premultiply(matrix),
    )
    b.refs.push(ref)
  }
  function cube(x: number, y: number, z: number, w: number, d: number, h: number, m: string) {
    instance(basic, m, x, y, z, w, d, h)
  }
  function branch(a: V, b: V, w: number, m: string) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)),
      len = v.length(),
      q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
    instance(cylinder, m, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, (a[1] + b[1]) / 2, w, w, len, q)
  }
  function triangles(v: number[], key: string, mapped?: number[]) {
    if (!v.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.computeVertexNormals()
    const uv = []
    if (!mapped) for (let i = 0; i < v.length; i += 3) uv.push(v[i], v[i + 2] + 0.2 * v[i + 1])
    g.setAttribute('uv', new T.Float32BufferAttribute(mapped ?? uv, 2))
    const mesh = new T.Mesh(g, material(key))
    mesh.applyMatrix4(matrix)
    mesh.userData = ref
    mesh.castShadow = !mesh.material.transparent
    mesh.receiveShadow = true
    if (selected) {
      const trace = new T.LineSegments(
        new T.EdgesGeometry(g, 20),
        new T.LineBasicMaterial({ color: '#ff743b', toneMapped: false }),
      )
      trace.raycast = () => {}
      mesh.add(trace)
    }
    root.add(mesh)
  }
  // One solid with independent finishes on the two long faces. Using the
  // same cut polygon as plan and sections avoids intersecting finish boxes.
  function cutWall(profile: P[], z: number, h: number, mat: string, back: string) {
    const bottom = profile.map(([x, y]): V => [x, z - h / 2, y])
    const top = profile.map(([x, y]): V => [x, z + h / 2, y])
    const body: number[] = [],
      uv: number[] = [],
      reverse: number[] = [],
      reverseUV: number[] = []
    for (let i = 0; i < profile.length; i++) {
      const j = (i + 1) % profile.length
      const longitudinal = profile[i][1] === profile[j][1]
      const side = longitudinal && profile[i][1] > 0 && mat !== back
      const vertices = side ? reverse : body,
        coords = side ? reverseUV : uv
      const u = (k: number) =>
        longitudinal
          ? (i === 0 ? 1 : -1) * profile[k][0]
          : Math.hypot(profile[i][0] - profile[k][0], profile[i][1] - profile[k][1])
      for (const v of [bottom[i], top[i], top[j], bottom[i], top[j], bottom[j]]) {
        vertices.push(...v)
        coords.push(u(v === bottom[i] || v === top[i] ? i : j), v[1])
      }
    }
    // Multiway seams can be concave at either end.
    const triangles2d = earcut(profile.flat())
    for (let i = 0; i < triangles2d.length; i += 3) {
      const a = triangles2d[i],
        b = triangles2d[i + 1],
        c = triangles2d[i + 2]
      for (const v of [top[a], top[c], top[b], bottom[a], bottom[b], bottom[c]]) {
        body.push(...v)
        uv.push(v[0], v[2])
      }
    }
    triangles(body, mat, uv)
    triangles(reverse, back, reverseUV)
  }
  function slab(
    poly: Polygon,
    z: number,
    h: number,
    key: string,
    slope: P | ((pt: P) => number) = [0, 0],
    batch?: number[],
  ) {
    // Clipping libraries close rings. Earcut closes them too, as does the
    // side-wall loop. Drop duplicate endpoints before building normals.
    poly = poly.map((r) =>
      r.length > 1 && r.at(-1)![0] === r[0][0] && r.at(-1)![1] === r[0][1] ? r.slice(0, -1) : r,
    )
    const vs: number[] = batch ?? [],
      holes: number[] = [],
      ps = poly.flatMap((ring, i) => {
        if (i) holes.push(poly.slice(0, i).reduce((n, r) => n + r.length, 0))
        return ring
      })
    const faces = earcut(ps.flat(), holes),
      v = (pt: P, base = 0) => [
        pt[0],
        z + (typeof slope === 'function' ? slope(pt) : dot(pt, slope)) - base,
        pt[1],
      ]
    for (let j = 0; j < faces.length; j += 3) {
      const [a, b, c] = faces.slice(j, j + 3).map((i) => ps[i])
      vs.push(...v(c), ...v(b), ...v(a))
      if (h) vs.push(...v(a, h), ...v(b, h), ...v(c, h))
    }
    if (h && !batch)
      for (const ring of poly)
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i],
            b = ring[(i + 1) % ring.length]
          vs.push(...v(a), ...v(b), ...v(a, h), ...v(b), ...v(b, h), ...v(a, h))
        }
    if (!batch) triangles(vs, key)
  }
  function roof(e: Roof) {
    for (const panel of roofPanels(e)) {
      slab(panel.poly, panel.offset + panel.thickness, panel.thickness, panel.mat, panel.rise)
    }
    const v: number[] = []
    for (const {
      a: [x, y],
      b: [u, t],
      low,
      high,
    } of roofEdges(e)) {
      if (low > 0) v.push(x, 0, y, x, low, y, u, high, t)
      if (high > 0) v.push(x, 0, y, u, high, t, u, 0, t)
    }
    if (v.length) triangles(v, 'lime')
  }
  function opening(o: Opening, t: number) {
    for (const part of assembly(o, t, s.walking)) {
      const {
        p: [x, y],
        base,
        h,
        w,
        d,
        r,
        mat,
        ring,
      } = part
      if (ring) slab([ring], base + h, h, mat)
      else
        instance(
          basic,
          mat,
          x,
          y,
          base + h / 2,
          w,
          d,
          h,
          r ? new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -r) : undefined,
        )
    }
  }
  function vegetation(e: Item) {
    const { w, d, h, mat: m, kind } = e,
      plant = kind === 'plant'
    if (plant) instance(cylinder, 'cement', 0, 0, h * 0.165, w * 0.47, d * 0.47, h * 0.33)
    branch([0, 0, 0], [0, h * 0.75, 0], w * 0.044, 'bark')
    if (kind === 'pine') {
      for (let j = 0; j < 5; j++) {
        const f = 1 - j * 0.145
        instance(cone, m, j * 0.01, 0, h * (0.34 + j * 0.117), w * f, d * f, h * 0.38)
      }
      return
    }
    const count = plant ? 7 : 17
    for (let i = 0; i < count; i++) {
      const theta = i * 2.4,
        k = rand() * 0.33,
        x = Math.cos(theta) * w * k,
        y = Math.sin(theta) * d * k,
        z = h * (0.53 + rand() * 0.32 - 0.32 * k)
      branch([0, h * 0.27, 0], [x, z, y], w * (plant ? 0.016 : 0.022), 'bark')
      const scale = (plant ? 0.14 : 0.126) + rand() * 0.08
      const q = new T.Quaternion().setFromEuler(new T.Euler(rand(), theta, rand()))
      instance(plant ? leaf : ball, m, x, y, z, w * scale, d * scale, h * scale, q)
      if (!plant)
        for (let j = 0; j < 5; j++)
          instance(
            leaf,
            j === 1 ? 'spruce' : m,
            x + w * (rand() - 0.5) * 0.29,
            y + d * (rand() - 0.5) * 0.29,
            z + h * (rand() - 0.5) * 0.24,
            w * 0.114,
            d * 0.113,
            h * 0.103,
            q,
          )
    }
  }
  function item(e: Item) {
    const { w, d, h, mat: m, kind: k, count: n } = e
    const part = (x: number, y: number, z: number, a: number, b: number, c: number, mt = m) =>
      cube(x * w, y * d, z * h, a * w, b * d, c * h, mt)
    const legs = (z: number, mt = 'walnut') => {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) cube(a * w * 0.424, b * d * 0.412, (h * z) / 2, 0.056, 0.056, h * z, mt)
    }
    if (k === 'mass') slab([itemRing(e)], h, h, m)
    else if (k === 'tree' || k === 'plant' || k === 'pine') vegetation(e)
    else if (k === 'stone') instance(leaf, m, 0, 0, h * 0.35, w / 2, d / 2, h * 0.64)
    else if (k === 'screen' || k === 'pergola') {
      for (let i = 0; i < n; i++)
        part((i + 0.5) / n - 0.5, 0, k === 'screen' ? 0.5 : 0.96, 0.56 / n, 1, k === 'screen' ? 1 : 0.08)
      if (k === 'pergola') {
        legs(0.94, m)
        for (const j of [-0.42, 0.42]) part(0, j, 0.9, 1, 0.052, 0.08)
      }
    } else if (k === 'rail') {
      part(0, 0, 0.97, 1, 1, 0.06, 'coal')
      part(0, 0, 0.07, 1, 1, 0.05, 'coal')
      for (let i = 0; i <= n; i++) cube((i / n - 0.5) * w, 0, h * 0.5, 0.035, d, 0.97 * h, 'coal')
      if (m === 'glass') part(0, 0, 0.5, 1, 0.3, 0.9)
    } else if (k === 'stair') {
      const { treads } = stairLayout(e)
      let previous: V | undefined
      if (e.flight === 'Spiral') instance(cylinder, 'coal', 0, 0, h / 2, 0.14 * w, 0.14 * d, h)
      for (const [j, t] of treads.entries()) {
        slab([t.ring], t.z, t.thickness, m)
        if (j && e.flight !== 'Spiral') {
          const last = treads[j - 1]
          branch(
            [last.center[0], last.z - 0.1, last.center[1]],
            [t.center[0], t.z - 0.1, t.center[1]],
            0.17,
            'coal',
          )
        }
        if (e.rails !== false) {
          const [u, v] = t.rail
          const top: V = [u, t.z + 0.88, v]
          branch([u, t.z, v], top, 0.029, 'coal')
          if (previous) branch(previous, top, 0.045, 'coal')
          previous = top
        }
      }
      if ((!e.flight || e.flight === 'Straight') && e.rails !== false) {
        const u = w * 0.48
        branch([u, 0.9, d / 2], [u, h + 0.9, -d / 2], 0.045, 'coal')
        for (const t of treads) cube(u, t.center[1], t.z + 0.4, 0.028, 0.028, 0.84, 'coal')
      }
    } else if (k === 'chair' || k === 'sofa' || k === 'bench') {
      const sofa = k === 'sofa',
        bench = k === 'bench',
        z = bench ? 0.91 : 0.49
      legs(z - 0.09)
      part(0, 0, z, 1, 1, 0.18)
      if (!bench) part(0, -0.43, 0.73, 1, 0.14, 0.54)
      if (sofa) {
        for (const side of [-1, 1]) part(side * 0.46, 0, 0.64, 0.08, 1, 0.37)
        for (let i = 0; i < n; i++) {
          const x = 0.84 * ((i + 0.5) / n - 0.5)
          part(x, 0.05, 0.59, 0.82 / n, 0.83, 0.16)
          part(x, -0.28, 0.8, 0.82 / n, 0.2, 0.39)
        }
      }
    } else if (k === 'desk' || k === 'table') {
      legs(0.93, m)
      part(0, 0, 0.95, 1, 1, 0.1)
    } else if (k === 'bed') {
      part(0, 0, 0.22, 1, 1, 0.38, 'walnut')
      part(0, -0.47, 0.61, 1, 0.06, 0.78)
      part(0, 0.01, 0.47, 0.99, 0.96, 0.22, 'chalk')
      part(0, 0.18, 0.56, 1, 0.61, 0.11)
      for (const j of [-0.24, 0.24]) part(j, -0.27, 0.62, 0.4, 0.22, 0.12, 'linen')
    } else if (k === 'island' || k === 'fridge' || k === 'shelf') {
      if (k === 'shelf') {
        for (let i = 0; i <= n; i++) part(0, 0, 0.015 + (0.97 * i) / n, 1, 1, 0.03)
        for (const j of [-0.49, 0.49, 0]) part(j, 0, 0.5, 0.02, 1, 1)
      } else {
        part(0, 0, 0.49, 0.97, 0.96, 0.95)
        part(0, 0, 0.97, 1, 1, 0.06, k === 'island' ? 'tile' : m)
        for (let i = 1; i < n; i++) part(i / n - 0.5, 0.483, 0.48, 0.006, 0.01, 0.92, 'walnut')
        if (k === 'fridge') {
          part(0, 0.48, 0.34, 1, 0.03, 0.01, 'shadow')
          part(-0.38, 0.51, 0.64, 0.029, 0.055, 0.3, 'zinc')
        }
      }
    } else if (k === 'range') {
      part(0, 0, 0.5, 1, 1, 1)
      for (const x of [-1, 1])
        for (const y of [-1, 1])
          instance(cylinder, 'zinc', x * w * 0.24, y * d * 0.24, h, d * 0.34, d * 0.34, 0.016)
    } else if (k === 'wc') {
      part(0, -0.37, 0.5, 0.9, 0.26, 1)
      instance(cylinder, m, 0, 0.1 * d, 0.27 * h, w, d * 0.77, 0.54 * h)
      instance(cylinder, 'tile', 0, 0.1 * d, 0.55 * h, w * 0.72, d * 0.57, 0.035)
    } else if (k === 'bath' || k === 'sink') {
      part(0, 0, 0.43, 1, 1, 0.86)
      part(0, 0, 0.87, 0.88, 0.79, 0.02, 'sand')
      for (const j of [-1, 1]) {
        part(0, j * 0.45, 0.93, 1, 0.1, 0.14)
        part(j * 0.47, 0, 0.93, 0.06, 1, 0.14)
      }
    } else if (k === 'lamp') {
      instance(cylinder, m, 0, 0, 0.02, w * 0.66, d * 0.66, 0.04)
      instance(cylinder, m, 0, 0, h * 0.4, 0.035, 0.035, 0.8 * h)
      instance(cylinder, 'light', 0, 0, h * 0.88, w, d, 0.24 * h)
      if (e.light && root.children.filter((x) => x instanceof T.PointLight).length < 12) {
        const light = new T.PointLight(0xffce88, e.light / 18, 7, 2)
        light.position.set(0, h * 0.75, 0).applyMatrix4(matrix)
        root.add(light)
      }
    } else if (k === 'pool') {
      part(0, 0, 0.3, 1, 1, 0.6, 'slate')
      part(0, 0, 0.8, 0.97, 0.95, 0.4)
      for (const i of [-1, 1]) {
        part(i * 0.493, 0, 0.53, 0.014, 1, 1, 'sand')
        part(0, i * 0.48, 0.53, 1, 0.04, 1, 'sand')
      }
    } else if (k !== 'void') part(0, 0, 0.5, 1, 1, 1)
  }
  if (!s.hidden.includes('Site') && !s.isolated) {
    const mask = terrain(p)
    if (p.site.spots?.length) {
      const batch: number[] = []
      for (const { poly, at } of terrainPatches(p, mask))
        slab(poly, 0, terrainDepth, p.site.mat, at, batch)
      for (const ring of mask.flat()) {
        for (let i = 1; i < ring.length; i++) {
          const pts = gradeKnots(p.site, ring[i - 1], ring[i])
          for (let j = 1; j < pts.length; j++) {
            const a = pts[j - 1],
              b = pts[j]
            const z = gradeAt(p.site, a),
              h = gradeAt(p.site, b)
            const A = [a[0], z, a[1]],
              B = [b[0], h, b[1]],
              C = [a[0], z - terrainDepth, a[1]],
              D = [b[0], h - terrainDepth, b[1]]
            batch.push(...A, ...B, ...C, ...C, ...B, ...D)
          }
        }
      }
      triangles(batch, p.site.mat)
    } else {
      const slope = slopeVector(p.site)
      for (const poly of mask) slab(poly, gradeDatum, terrainDepth, p.site.mat, slope)
    }
  }
  p.levels.forEach((l, i) => {
    if (s.isolated && i !== s.i) return
    index = i
    const base = elevation(p, i) + (s.explode ? i * 3.5 : 0)
    const geo = geometry(l)
    origin('', 0, base, 0)
    if (!s.hidden.includes('Rooms')) {
      for (const poly of geo.slab) slab(poly, -0.01, l.slab, 'cement')
      for (const r of geo.rooms)
        if (!r.tag || r.tag.usage !== 'Void') {
          origin(r.tag?.id || '', 0, base, 0)
          slab(r.poly, r.tag?.usage === 'Outside' ? -0.045 : 0, 0, r.mat)
          const finish = s.roof && ceiling(p, l, r)
          if (finish)
            for (const panel of finish.panels) slab(panel, finish.height + lining, lining, finish.mat)
        }
    }
    for (const e of l.entities) {
      if (s.hidden.includes(layer(e))) continue
      if (e.type === 'wall') {
        const [x, y] = lerp(e.a, e.b)
        origin(e.id, x, base, y, angle(e.a, e.b))
        for (const v of wallPrisms(l, e)) {
          if (v.custom) cutWall(v.profile, v.z, v.h, e.mat, e.back ?? e.mat)
          else if (e.back && e.mat !== e.back) {
            const finish = Math.min(0.008, e.t * 0.2)
            cube(v.x, -finish / 2, v.z, v.w, e.t - finish, v.h, e.mat)
            cube(v.x, (e.t - finish) / 2, v.z, v.w, finish, v.h, e.back)
          } else cube(v.x, 0, v.z, v.w, e.t, v.h, e.mat)
        }
      } else if ('host' in e) {
        const w = walls(l).find((w) => w.id === e.host)!
        const [x, y] = lerp(w.a, w.b, e.u)
        origin(e.id, x, base + e.z, y, angle(w.a, w.b))
        opening(e, w.t)
      } else if (e.type === 'item' || e.type === 'roof') {
        origin(e.id, e.p[0], base + e.z + (e.type === 'roof' ? l.height : 0), e.p[1], e.r * rad)
        if (e.type === 'item') item(e)
        else if (s.roof) roof(e)
      }
    }
  })
  for (const { g, m, transforms, refs } of batches.values()) {
    const mesh = new T.InstancedMesh(g, m, refs.length)
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.userData = { refs }
    mesh.castShadow = !m.transparent
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    root.add(mesh)
  }
  return root
}
