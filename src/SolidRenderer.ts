import * as THREE from 'three'

type Solid = 'cube' | 'sphere' | 'cylinder' | 'cone' | 'pyramid'
type SolidShape = { color: string; rotation3D?: [number, number, number] }
let solidRenderer: THREE.WebGLRenderer | null = null
// Share identical projections across copies and position changes. Bounded LRU.
const solidImages = new Map<string, HTMLCanvasElement>()
const CACHE_LIMIT = 128
export function getSolidImage(shape: SolidShape, kind: Solid) {
  const r = shape.rotation3D ?? [25, 35, 0]
  const key = JSON.stringify([kind, shape.color, ...r])
  const cached = solidImages.get(key)
  if (cached) {
    solidImages.delete(key)
    solidImages.set(key, cached)
    return cached
  }
  if (!solidRenderer) {
    solidRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    solidRenderer.setSize(384, 384, false)
    solidRenderer.setClearColor(0x000000, 0)
  }
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1.65, 1.65, 1.65, -1.65, 0.1, 100)
  camera.position.set(0, 0, 5)
  const geometry = kind === 'cube' ? new THREE.BoxGeometry(1.7, 1.7, 1.7)
    : kind === 'sphere' ? new THREE.SphereGeometry(1.15, 32, 24)
    : kind === 'cylinder' ? new THREE.CylinderGeometry(0.8, 0.8, 2, 32)
    : new THREE.ConeGeometry(1, 2, kind === 'pyramid' ? 4 : 32)
  const material = new THREE.MeshStandardMaterial({ color: shape.color, roughness: 0.65 })
  try {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.rotation.set(...r.map(THREE.MathUtils.degToRad) as [number, number, number])
    scene.add(mesh, new THREE.AmbientLight(0xffffff, 1.4))
    const light = new THREE.DirectionalLight(0xffffff, 2.5)
    light.position.set(-3, 5, 6)
    scene.add(light)
    solidRenderer.render(scene, camera)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 384
    canvas.getContext('2d')!.drawImage(solidRenderer.domElement, 0, 0)
    solidImages.set(key, canvas)
    if (solidImages.size > CACHE_LIMIT) {
      const oldest = solidImages.keys().next().value
      if (oldest !== undefined) solidImages.delete(oldest)
    }
    return canvas
  } finally {
    geometry.dispose()
    material.dispose()
  }
}
export function disposeSolidRenderer() {
  solidRenderer?.dispose()
  solidRenderer = null
  solidImages.clear()
}
