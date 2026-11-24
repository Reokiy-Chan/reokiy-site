'use client'

import { useEffect, useRef } from 'react'

// ?style=current|sticker &shot=full|bust|face &theme=dark|light
const W = 600
const H = 860
const BG = { dark: '#3a0a1e', light: '#f0a0b8' }
// die-cut sticker: thin ink line, thick milk border, hard toy shadow (all CSS, on the transparent canvas)
const ring = (r: number, c: string) =>
  Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    return `drop-shadow(${(Math.cos(a) * r).toFixed(1)}px ${(Math.sin(a) * r).toFixed(1)}px 0 ${c})`
  }).join(' ')
// no white die-cut (user disliked it): ink line + hard toy shadow only
const STICKER_FILTER = `${ring(1.6, '#1a0410')} drop-shadow(10px 12px 0 rgba(12,0,16,.5))`

declare global {
  interface Window {
    __ready?: boolean
  }
}

export default function StickerLab() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const sticker = q.get('style') === 'sticker'
    const shot = (q.get('shot') ?? 'full') as 'full' | 'bust' | 'face' | 'glass'
    const theme = q.get('theme') === 'light' ? 'light' : 'dark'
    document.body.style.background = BG[theme]
    let disposed = false
    let raf = 0
    ;(async () => {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
      const { applyLilMaterials, createLightRig, setPageLight } = await import('../../../(site)/mascot/material')
      const { createLife } = await import('../../../(site)/mascot/life')
      if (disposed || !host.current) return

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(window.devicePixelRatio)
      renderer.setSize(W, H, false)
      renderer.setClearColor(0x000000, 0)
      renderer.domElement.style.cssText = `display:block;width:${W}px;height:${H}px;${sticker ? `filter:${STICKER_FILTER}` : ''}`
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.BasicShadowMap
      host.current.appendChild(renderer.domElement)

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(20, W / H, 0.1, 50)
      const rig = createLightRig(scene)
      setPageLight(rig, theme)
      const base = '/mascot/serene'
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const [gltf, mats] = await Promise.all([loader.loadAsync(`${base}/airi.glb`), fetch(`${base}/mats.json`).then((r) => r.json())])
      if (disposed) return
      const manager = new THREE.LoadingManager()
      const loaded = new Promise<void>((res) => (manager.onLoad = () => res()))
      applyLilMaterials(gltf.scene, mats, base, rig, { maxTextures: renderer.capabilities.maxTextures, manager, sticker })
      scene.add(gltf.scene)
      const life = createLife(gltf.scene, { reduced: true })
      life.update(0, null)
      const pose = q.get('pose')
      gltf.scene.updateMatrixWorld(true)

      const box = new THREE.Box3().setFromObject(gltf.scene)
      const top = box.max.y
      const h = top - box.min.y
      // view height and centre per shot; close-ups let the frame crop her (she "peeks")
      const frame = { full: { vh: h * 1.04, cy: (top + box.min.y) / 2 }, bust: { vh: h * 0.42, cy: top - h * 0.2 }, face: { vh: h * 0.22, cy: top - h * 0.1 }, glass: { vh: h * 0.24, cy: top - h * 0.15 } }[shot]
      const dist = frame.vh / 2 / Math.tan(THREE.MathUtils.degToRad(10))
      camera.position.set(0, frame.cy, dist)
      camera.lookAt(0, frame.cy, 0)

      await loaded
      let last = performance.now()
      let poseSet = false
      const tick = () => {
        const now = performance.now()
        if (pose) {
          if (!poseSet) {
            life.setPose(pose as never)
            poseSet = true
          }
          life.update((now - last) / 1000, null)
        }
        last = now
        renderer.render(scene, camera)
        raf = requestAnimationFrame(tick)
      }
      tick()
      setTimeout(() => (window.__ready = true), 500)
    })()
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <div ref={host} style={{ width: W, height: H }} />
    </div>
  )
}
