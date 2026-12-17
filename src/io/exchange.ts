import { tr, isChinese } from '../locale'
import { gridLines } from '../model/guides'
import { contours, surfaceMesh } from '../model/site'
import { connections, roomUse } from '../model/program'
import { roomName, materialName } from '../locale/names'
import {
  sunshade,
  partRing,
  panelCount,
  visibleLeaves,
  toHost,
  glazed,
  operable,
} from '../model/openings'
import { openingMarks } from '../model/documentation'
import { volumeOf } from '../model/envelope'
import { worldStairs } from '../model/stairs'
import { build, dispose } from '../scene/build'
import { InstancedMesh, Mesh, Matrix4 } from 'three'
import { type P, type Project, walls, openings, fmt, round } from '../model/schema'
import { geometry, dist, footprint, wallPrisms, rot, add, rad, roofFaces, box } from '../model/geometry'
import { interior, metrics } from '../model/analysis'
export function dxf(p: Project, i: number) {
  const marks = openingMarks(p)
  const l = p.levels[i],
    out: (string | number)[] = []
  function emit(...data: (string | number)[]) {
    out.push(...data)
  }
  function line(a: P, b: P, layer: string) {
    emit(
      0,
      'LINE',
      8,
      layer,
      10,
      round(a[0], 6),
      20,
      round(-a[1], 6),
      30,
      0,
      11,
      round(b[0], 6),
      21,
      round(-b[1], 6),
      31,
      0,
    )
  }
  function text(a: P, value: string, layer: string) {
    emit(
      0,
      'TEXT',
      8,
      layer,
      10,
      a[0],
      20,
      -a[1],
      30,
      0,
      40,
      0.2,
      1,
      value
        .replace(/[\0-\x1F\x7F]/g, ' ')
        .replace(/[^ -~]/g, (c) => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')),
    )
  }
  function ring(r: P[], layer: string) {
    r.forEach((a, j) => {
      const b = r[(j + 1) % r.length]
      if (dist(a, b) > 0.00001) line(a, b, layer)
    })
  }
  emit(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES')
  if (p.guides)
    for (const { a, b, id } of gridLines(p.guides).lines) {
      line(a, b, 'GRID')
      text(a, id, 'GRID_ID')
    }
  for (const w of walls(l)) {
    for (const piece of wallPrisms(l, w))
      if (piece.z - piece.h / 2 < 1 && piece.z + piece.h / 2 > 1) ring(piece.ring, 'WALL')
  }
  for (const e of l.entities) {
    if (e.type === 'wall' || e.type === 'room') continue
    if ('host' in e) {
      text(footprint(e, l)[0], marks.get(e.id)!, 'OPENING_ID')
      const w = walls(l).find((w) => w.id === e.host)!
      const world = toHost(w, e)
      for (const part of sunshade(e, w.t)) ring(partRing(part).map(world), 'SUNSHADE')
      for (const span of visibleLeaves(e, w.t)) line(world(span.a), world(span.b), 'OPENING_PANEL')
    }
    if (e.type === 'roof') {
      const world = (v: P) => add(e.p, rot(v, e.r * rad))
      const edges = new Set<string>()
      for (const face of roofFaces(e)) {
        face.forEach(([x, y], i) => {
          const [u, v] = face[(i + 1) % face.length]
          const key = [x + ',' + y, u + ',' + v].sort().join('|')
          if (!edges.has(key)) line(world([x, y]), world([u, v]), 'ROOF_PROFILE')
          edges.add(key)
        })
      }
      const light = e.skylight
      if (light) ring(box([light.x, light.y], light.w, light.d).map(world), 'SKYLIGHT')
    }
    if (e.type === 'note' || e.type === 'dimension') {
      if (e.type === 'dimension') line(e.a, e.b, 'DIM')
      text(e.a, e.type === 'dimension' ? fmt(dist(e.a, e.b), p.units) : e.name, 'NOTES')
    } else if (e.type === 'item' && e.kind === 'stair') {
      for (const t of worldStairs(e)) ring(t.ring, 'STAIR')
    } else ring(footprint(e, l), e.type === 'item' ? e.kind.toUpperCase() : e.type.toUpperCase())
  }
  if (p.site.spots?.length) {
    for (const { a, b } of contours(p.site)) line(a, b, 'CONTOUR')
    for (const [x, y, z] of surfaceMesh(p.site).active) {
      line([x - 0.09, y], [x + 0.09, y], 'SURVEY')
      line([x, y - 0.09], [x, y + 0.09], 'SURVEY')
      text([x + 0.12, y], fmt(z, p.units), 'SPOT_HEIGHT')
    }
  }
  for (const r of geometry(l).rooms) text(r.p, roomName(r) + ' ' + r.area.toFixed(2) + ' m2', 'ROOM')
  emit(0, 'ENDSEC', 0, 'EOF')
  return out.join('\r\n') + '\r\n'
}
export function schedules(p: Project, filter?: Set<string>) {
  const marks = openingMarks(p)
  const types = new Map(p.openingTypes?.map((t) => [t.id, t.name]))
  const rows = [
    [
      'Level',
      'Category',
      'Name',
      'Finish',
      'Width (m)',
      'Height (m)',
      'Sill (m)',
      'Area (m2)',
      'Volume (m3)',
      'Mark',
      'Ceiling',
      'Ceiling height (m)',
      'Function',
      'Target (m2)',
      'Variance (m2)',
      'Doors to open air',
      'Opening style',
      'Panel count',
      'Open (%)',
      'Glass finish',
      'Bay projection (m)',
      ...(types.size ? ['Opening type'] : []),
    ].map((v) => tr(v)),
  ]
  for (const l of p.levels) {
    if (!filter)
      for (const r of interior(l))
        rows.push([
          l.name,
          tr('Room'),
          roomName(r),
          materialName(r.mat, p.materials[r.mat]),
          '',
          String(l.height),
          '',
          r.area.toFixed(3),
          volumeOf(p, l, r).toFixed(3),
          '',
          r.tag?.ceiling ? materialName(r.tag.ceiling.mat, p.materials[r.tag.ceiling.mat]) : '',
          r.tag?.ceiling ? String(r.tag.ceiling.height) : '',
          tr(roomUse(r)),
          r.tag?.target ? r.tag.target.toFixed(3) : '',
          r.tag?.target ? (r.area - r.tag.target).toFixed(3) : '',
          String(connections(l).depth.get(r) ?? ''),
        ])
    for (const o of openings(l))
      if (!filter || filter.has(o.id))
        rows.push([
          l.name,
          tr(o.type),
          o.name,
          materialName(o.mat, p.materials[o.mat]),
          String(o.w),
          String(o.h),
          String(o.z),
          (o.w * o.h).toFixed(3),
          '',
          marks.get(o.id)!,
          '',
          '',
          '',
          '',
          '',
          '',
          tr(o.style),
          String(panelCount(o)),
          operable(o) ? String(round((o.open ?? 0) * 100, 1)) : '',
          glazed(o) && p.materials[o.glazing ?? 'glass']
            ? materialName(o.glazing ?? 'glass', p.materials[o.glazing ?? 'glass'])
            : '',
          o.style === 'bay' ? String(o.bayDepth ?? 0.6) : '',
          ...(types.size ? [types.get(o.typeId ?? '') ?? ''] : []),
        ])
  }
  if (!filter)
    for (const [mat, v] of metrics(p).quantities)
      rows.push([
        tr('All'),
        tr('Floors, ceilings and wall surfaces'),
        materialName(mat, p.materials[mat]),
        '',
        '',
        '',
        '',
        v.toFixed(3),
        '',
        '',
        '',
        '',
      ])
  if (filter) {
    const order = new Map(Array.from(filter).map((id, i) => [marks.get(id), i]))
    const head = rows.shift()!
    rows.sort((a, b) => order.get(a[9])! - order.get(b[9])!)
    rows.unshift(head)
  }
  return (
    (isChinese() ? '\uFEFF' : '') +
    rows
      .map((row) =>
        row
          .concat(Array(rows[0].length - row.length).fill(''))
          .map((v, j) => {
            const signedVariance = j === 14 && /^-\d+\.\d+$/.test(v)
            const prefix = !signedVariance && /^\s*[=+@-]/.test(v) ? "'" : ''
            return '"' + prefix + v.replaceAll('"', '""') + '"'
          })
          .join(','),
      )
      .join('\r\n')
  )
}
export async function glb(project: Project) {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  const group = build(project, {
    i: 0,
    sel: [],
    isolated: false,
    roof: true,
    hidden: [],
    explode: false,
    style: 'Materials',
  })
  try {
    // Expand draw batches to ordinary glTF nodes for readers without EXT_mesh_gpu_instancing.
    const matrix = new Matrix4()
    for (const node of [...group.children]) {
      if (!(node instanceof InstancedMesh)) continue
      for (let j = 0; j < node.count; j++) {
        node.getMatrixAt(j, matrix)
        const mesh = new Mesh(node.geometry, node.material)
        mesh.applyMatrix4(matrix)
        mesh.userData = node.userData.refs[j]
        group.add(mesh)
      }
      group.remove(node)
      node.dispose()
    }
    group.updateMatrixWorld(true)
    const data = await new GLTFExporter().parseAsync(group, {
      binary: true,
      onlyVisible: true,
      maxTextureSize: 512,
    })
    if (!(data instanceof ArrayBuffer)) throw Error('Binary export failed')
    return new Blob([data], { type: 'model/gltf-binary' })
  } finally {
    dispose(group)
  }
}
