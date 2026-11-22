'use client'

import { useEffect, useRef } from 'react'

// Spike camera (docs/avatar-spike/three/camera.json)
const CAM = { position: [0, 0.86722, 2.75881], lookAt: [0, 0.86722, 0], fov: 20, near: 0.1, far: 50, clear: '#16131a' } as const
const W = 360
const H = 520

declare global {
  interface Window {
    __ready?: boolean
    __mascot?: unknown
  }
}

export default function MascotLab() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let disposed = false
    let raf = 0
    let cleanup = () => {}
    ;(async () => {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
      const { applyLilMaterials, createLightRig } = await import('../../../(site)/mascot/material')
      if (disposed || !host.current) return

      const renderer = new THREE.WebGLRenderer({ antialias: true })
      renderer.setPixelRatio(window.devicePixelRatio)
      renderer.setSize(W, H, false)
      renderer.domElement.style.cssText = `display:block;width:${W}px;height:${H}px`
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.BasicShadowMap // depth packed RGBA; the fragment shader does PCSS itself
      host.current.appendChild(renderer.domElement)
      const maxTextures = renderer.capabilities.maxTextures
      console.log('[mascot] renderer.capabilities.maxTextures =', maxTextures)

      const scene = new THREE.Scene()
      scene.background = new THREE.Color().setStyle(CAM.clear, THREE.SRGBColorSpace)
      const camera = new THREE.PerspectiveCamera(CAM.fov, W / H, CAM.near, CAM.far)
      camera.position.set(...CAM.position)
      camera.lookAt(...CAM.lookAt)
      const rig = createLightRig(scene)

      const base = '/mascot/serene'
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const [gltf, mats] = await Promise.all([loader.loadAsync(`${base}/airi.glb`), fetch(`${base}/mats.json`).then((r) => r.json())])
      if (disposed) return
      console.log('[mascot] humanoid map', gltf.scene.userData.humanoid ?? gltf.scenes[0]?.userData?.humanoid)
      applyLilMaterials(gltf.scene, mats, base, rig, { maxTextures, debugShadow: new URLSearchParams(location.search).has('dbgshadow') })
      scene.add(gltf.scene)
      window.__mascot = { gltf, renderer, scene, camera }

      THREE.DefaultLoadingManager.onLoad = () => {
        window.__ready = true
      }
      const frame = () => {
        renderer.render(scene, camera)
        raf = requestAnimationFrame(frame)
      }
      frame()
      cleanup = () => {
        cancelAnimationFrame(raf)
        renderer.dispose()
        renderer.domElement.remove()
      }
    })()
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      cleanup()
    }
  }, [])

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <div ref={host} style={{ width: W, height: H }} />
    </div>
  )
}
