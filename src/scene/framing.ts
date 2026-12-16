import { Box3, Matrix4, Mesh, InstancedMesh, Vector3, type Object3D } from 'three'
import type { Ref } from './build'

// Instance batches group by material, so computing the bounding box of the
// containing mesh would also include unrelated objects on other levels.
export function boundsOf(root: Object3D, include: (ref: Ref) => boolean) {
  root.updateMatrixWorld(true)
  const result = new Box3(),
    local = new Matrix4(),
    world = new Matrix4(),
    temp = new Box3()
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    const geometry = obj.geometry
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const bounds = geometry.boundingBox
    if (!bounds || bounds.isEmpty()) return
    if (obj instanceof InstancedMesh) {
      for (let i = 0; i < obj.count; i++) {
        if (!include(obj.userData.refs[i])) continue
        obj.getMatrixAt(i, local)
        world.multiplyMatrices(obj.matrixWorld, local)
        result.union(temp.copy(bounds).applyMatrix4(world))
      }
    } else if (include(obj.userData as Ref))
      result.union(temp.copy(bounds).applyMatrix4(obj.matrixWorld))
  })
  return result
}

export function framing(box: Box3, towardCamera: Vector3, aspect: number, fov: number) {
  const back = towardCamera.clone().normalize()
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), back)
  if (right.lengthSq() < 1e-10) right.set(1, 0, 0)
  right.normalize()
  const up = back.clone().cross(right)
  const center = box.getCenter(new Vector3())
  const tangent = Math.tan((fov * Math.PI) / 360)
  let half = 0.1,
    distance = 0.4
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        const v = new Vector3(x, y, z).sub(center)
        const height = 1.18 * Math.max(Math.abs(v.dot(right)) / aspect, Math.abs(v.dot(up)))
        half = Math.max(half, height)
        distance = Math.max(distance, v.dot(back) + Math.max(height / tangent, 0.12))
      }
  return { center, back, distance, span: (2 * half) / Math.max(1 / aspect, 0.74) }
}
