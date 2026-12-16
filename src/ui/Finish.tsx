import { tr } from '../locale'
import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { sample, texture } from '../scene/materials'
import { studioSky } from '../scene/environment'
import type { Surface } from '../model/schema'

export function FinishChip({ surface }: { surface: Surface }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c || surface.texture === 'plain') return
    c.save()
    c.translate(40, 40)
    c.rotate((-surface.angle * Math.PI) / 180)
    c.drawImage(sample(surface), -56, -56, 112, 112)
    c.restore()
  }, [surface])
  if (surface.texture === 'plain') return null
  return <canvas aria-hidden ref={ref} width="80" height="80" />
}

function specimen(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(920, 346, false)
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2.1, 2.1, 0.79, -0.79, 0.1, 10)
  camera.position.z = 4
  const sky = studioSky()
  scene.environment = sky
  scene.environmentIntensity = 0.75
  const sun = new T.DirectionalLight('#fff6eb', 2.8)
  sun.position.set(-2, 3, 3)
  const material = new T.MeshStandardMaterial({ transparent: true })
  const panel = new T.Mesh(new RoundedBoxGeometry(2.42, 1.22, 0.16, 3, 0.03), material)
  panel.position.x = -0.62
  panel.rotation.set(-0.28, -0.32, 0.04)
  const sphere = new T.Mesh(new T.SphereGeometry(0.58, 64, 48), material)
  sphere.position.x = 1.24
  const backdrop = new T.Mesh(new T.PlaneGeometry(3, 0.3), new T.MeshBasicMaterial({ color: '#353c38' }))
  backdrop.position.set(-0.56, -0.25, -1)
  scene.add(panel, sphere, sun, backdrop)
  const uv = panel.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.42, uv.getY(i) * 1.22)
  const uv2 = sphere.geometry.getAttribute('uv')
  for (let i = 0; i < uv2.count; i++) uv2.setXY(i, uv2.getX(i) * 3.64, uv2.getY(i) * 1.82)
  return {
    render(m: Surface) {
      material.map?.dispose()
      material.map = m.texture === 'plain' ? null : texture(m)
      material.color.set(material.map ? '#ffffff' : m.color)
      material.roughness = m.rough
      material.metalness = m.metal
      material.opacity = m.opacity
      material.needsUpdate = true
      backdrop.visible = m.opacity < 1
      renderer.render(scene, camera)
    },
    destroy() {
      panel.geometry.dispose()
      sphere.geometry.dispose()
      backdrop.geometry.dispose()
      backdrop.material.dispose()
      material.map?.dispose()
      material.dispose()
      sky.dispose()
      renderer.dispose()
    },
  }
}
export function Specimen({ surface }: { surface: Surface }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    current = useRef<ReturnType<typeof specimen>>(undefined)
  const [fallback, fail] = useState(false)
  useEffect(() => {
    try {
      current.current = specimen(canvas.current!)
    } catch {
      fail(true)
    }
    return () => current.current?.destroy()
  }, [])
  useEffect(() => {
    current.current?.render(surface)
  }, [surface])
  return (
    <div className="specimen">
      {fallback ? (
        <div style={{ background: surface.color }}>
          <FinishChip surface={surface} />
        </div>
      ) : (
        <canvas ref={canvas} aria-label={tr('Material sample under studio light')} />
      )}
    </div>
  )
}
