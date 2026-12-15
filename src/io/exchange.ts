import { openingMarks } from '../model/documentation'
import { volumeOf } from '../model/envelope'
import { worldStairs } from '../model/stairs'
import { build, dispose } from '../scene/build'
import { InstancedMesh, Mesh, Matrix4 } from 'three'
import { type P, type Project, walls, openings, fmt, round } from '../model/schema'
import { geometry, dist, footprint, angle, rot, lerp, add, wallPieces } from '../model/geometry'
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
    emit(0, 'TEXT', 8, layer, 10, a[0], 20, -a[1], 30, 0, 40, 0.2, 1, value.replace(/[^ -~]/g, '?'))
  }
  function ring(r: P[], layer: string) {
    r.forEach((a, j) => {
      const b = r[(j + 1) % r.length]
      if (dist(a, b) > 0.00001) line(a, b, layer)
    })
  }
  emit(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES')
  for (const w of walls(l)) {
    const origin = lerp(w.a, w.b),
      point = (x: number, y: number) => add(origin, rot([x, y], angle(w.a, w.b)))
    for (const piece of wallPieces(l, w).filter((v) => v.z - v.h / 2 < 1 && v.z + v.h / 2 > 1)) {
      const a = piece.x - piece.w / 2,
        b = piece.x + piece.w / 2
      ring([point(a, -w.t / 2), point(b, -w.t / 2), point(b, w.t / 2), point(a, w.t / 2)], 'WALL')
    }
  }
  for (const e of l.entities) {
    if (e.type === 'wall' || e.type === 'room') continue
    if ('host' in e) text(footprint(e, l)[0], marks.get(e.id)!, 'OPENING_ID')
    if (e.type === 'note' || e.type === 'dimension') {
      if (e.type === 'dimension') line(e.a, e.b, 'DIM')
      text(e.a, e.type === 'dimension' ? fmt(dist(e.a, e.b), p.units) : e.name, 'NOTES')
    } else if (e.type === 'item' && e.kind === 'stair') {
      for (const t of worldStairs(e)) ring(t.ring, 'STAIR')
    } else ring(footprint(e, l), e.type === 'item' ? e.kind.toUpperCase() : e.type.toUpperCase())
  }
  for (const r of geometry(l).rooms) text(r.p, r.name + ' ' + r.area.toFixed(2) + ' m2', 'ROOM')
  emit(0, 'ENDSEC', 0, 'EOF')
  return out.join('\r\n') + '\r\n'
}
export function schedules(p: Project) {
  const marks = openingMarks(p)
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
    ],
  ]
  for (const l of p.levels) {
    for (const r of interior(l))
      rows.push([
        l.name,
        'Room',
        r.name,
        p.materials[r.mat].name,
        '',
        String(l.height),
        '',
        r.area.toFixed(3),
        volumeOf(p, l, r).toFixed(3),
        '',
        r.tag?.ceiling ? p.materials[r.tag.ceiling.mat].name : '',
        r.tag?.ceiling ? String(r.tag.ceiling.height) : '',
      ])
    for (const o of openings(l))
      rows.push([
        l.name,
        o.type,
        o.name,
        p.materials[o.mat].name,
        String(o.w),
        String(o.h),
        String(o.z),
        (o.w * o.h).toFixed(3),
        '',
        marks.get(o.id)!,
        '',
        '',
      ])
  }
  for (const [mat, v] of metrics(p).quantities)
    rows.push([
      'All',
      'Floors, ceilings and wall surfaces',
      p.materials[mat].name,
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
  return rows
    .map((row) =>
      row
        .map((v) => '"' + (/^[\s]*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"')
        .join(','),
    )
    .join('\r\n')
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
