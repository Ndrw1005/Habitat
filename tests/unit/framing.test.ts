import { test, expect } from 'vitest'
import {
  Box3,
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three'
import { framing, boundsOf } from '../../src/scene/framing'

test('frame just one instance in a translated mixed-material scene', () => {
  const root = new Group()
  root.position.set(3, 4, 2)
  const batch = new InstancedMesh(new BoxGeometry(1, 2, 4), new MeshBasicMaterial(), 2)
  batch.setMatrixAt(0, new Matrix4().makeTranslation(-51, 0, 0))
  batch.setMatrixAt(1, new Matrix4().makeTranslation(5, 0, 0))
  batch.userData.refs = [{ id: 'other' }, { id: 'window' }]
  const mesh = new Mesh(new BoxGeometry(4, 2, 3))
  mesh.userData = { id: 'window' }
  root.add(batch, mesh)
  const b = boundsOf(root, (r) => r.id === 'window')
  expect(b.min.toArray()).toEqual([1, 3, 0])
  expect(b.max.toArray()).toEqual([8.5, 5, 4])
  expect(boundsOf(root, (r) => r.id === 'missing').isEmpty()).toBe(true)
})
test('fit all eight model corners in portrait, wide and narrow-field perspectives', () => {
  const box = new Box3(new Vector3(-6, -8, 30), new Vector3(4, 11, 56))
  for (const aspect of [0.5, 1, 2.4])
    for (const fov of [28, 55, 94]) {
      const { center, back, distance } = framing(box, new Vector3(0.7, 0.9, 1), aspect, fov)
      const camera = new PerspectiveCamera(fov, aspect, 0.01, 5000)
      camera.position.copy(center).addScaledVector(back, distance)
      camera.lookAt(center)
      camera.updateMatrixWorld()
      for (const x of [-6, 4])
        for (const y of [-8, 11])
          for (const z of [30, 56]) {
            const screen = new Vector3(x, y, z).project(camera)
            expect(Math.max(Math.abs(screen.x), Math.abs(screen.y))).toBeLessThan(0.86)
            expect(Math.abs(screen.z)).toBeLessThan(1)
          }
    }
})

import { displayBudget } from '../../src/scene/quality'
test('manual display quality overrides software detection and caps high density screens', () => {
  expect(displayBudget('Automatic', true, 2)).toEqual({ ratio: 1, shadow: 1024 })
  expect(displayBudget('Automatic', false, 3)).toEqual({ ratio: 2, shadow: 2048 })
  expect(displayBudget('Full', true, 1)).toEqual({ ratio: 1, shadow: 2048 })
  expect(displayBudget('Draft', false, 1)).toEqual({ ratio: 0.75, shadow: 1024 })
})
