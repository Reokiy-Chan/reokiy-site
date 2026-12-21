'use client'

import { useEffect, useRef, useState } from 'react'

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
  const [reduced, setReduced] = useState(false)
  const reducedRef = useRef(false)
  reducedRef.current = reduced

  useEffect(() => {
    let disposed = false
    let raf = 0
    let cleanup = () => {}
    ;(async () => {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
      const { applyLilMaterials, createLightRig, setPageLight } = await import('../../../(site)/mascot/material')
      const { createLife } = await import('../../../(site)/mascot/life')
      const { createHair, isPbJson } = await import('../../../(site)/mascot/hair')
      // ?outfit=serene &light=dark|light (the site's look) &t=2 (simulate 2 s in fixed steps, draw one frame and stop: comparable captures)
      const Q = new URLSearchParams(location.search)
      const site = Q.get('light') as 'dark' | 'light' | null
      const freeze = Number(Q.get('t')) || 0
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

      const base = `/mascot/${(Q.get('outfit') ?? 'serene').replace(/[^a-z0-9]/g, '')}`
      const loader = new GLTFLoader()
      loader.setMeshoptDecoder(MeshoptDecoder)
      const [gltf, mats, pj] = await Promise.all([loader.loadAsync(`${base}/airi.lite.glb`), fetch(`${base}/mats.json`).then((r) => r.json()), fetch(`${base}/physbones.json`).then((r) => r.json()).catch(() => null)])
      if (disposed) return
      console.log('[mascot] humanoid map', gltf.scene.userData.humanoid ?? gltf.scenes[0]?.userData?.humanoid)
      applyLilMaterials(gltf.scene, mats, base, rig, { maxTextures, sticker: !!site, debugShadow: new URLSearchParams(location.search).has('dbgshadow') })
      scene.add(gltf.scene)
      if (site) {
        setPageLight(rig, site)
        scene.background = new THREE.Color().setStyle(site === 'dark' ? '#2a0a18' : '#f6d5df', THREE.SRGBColorSpace)
      }
      window.__mascot = { gltf, renderer, scene, camera, rig, THREE }

      THREE.DefaultLoadingManager.onLoad = () => {
        window.__ready = true
      }
      let pointer: { x: number; y: number } | null = null
      const onMove = (e: PointerEvent) => {
        const r = renderer.domElement.getBoundingClientRect()
        const cx = r.left + r.width / 2
        const cy = r.top + r.height * 0.25 // head height
        pointer = {
          x: THREE.MathUtils.clamp((e.clientX - cx) / (window.innerWidth / 2), -1, 1),
          y: THREE.MathUtils.clamp((cy - e.clientY) / (window.innerHeight / 2), -1, 1),
        }
      }
      window.addEventListener('pointermove', onMove)
      let life = createLife(gltf.scene, { reduced: reducedRef.current })
      let lifeReduced = reducedRef.current
      const hair = createHair(gltf.scene, isPbJson(pj) ? pj : null, { scene })
      ;(window.__mascot as Record<string, unknown>).hair = hair
      const expose = () => ((window.__mascot as Record<string, unknown>).life = life)
      expose()
      ;(window.__mascot as Record<string, unknown>).setPointer = (p: typeof pointer) => (pointer = p)
      let last = performance.now()
      const frame = () => {
        const now = performance.now()
        if (lifeReduced !== reducedRef.current) {
          // note: re-creating re-applies the arm drop; the lab just reloads state by toggling before first use
          lifeReduced = reducedRef.current
          life = createLife(gltf.scene, { reduced: lifeReduced })
          expose()
        }
        const dt = Math.min(0.1, (now - last) / 1000)
        life.update(dt, pointer)
        hair.update(dt)
        last = now
        renderer.render(scene, camera)
        raf = requestAnimationFrame(frame)
      }
      if (freeze) {
        for (let t = 0; t < freeze; t += 1 / 60) { life.update(1 / 60, pointer); hair.update(1 / 60) }
        renderer.render(scene, camera)
      } else frame()
      cleanup = () => {
        cancelAnimationFrame(raf)
        window.removeEventListener('pointermove', onMove)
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
      <label style={{ position: 'fixed', top: 12, left: 12, color: '#ddd', font: '13px sans-serif' }}>
        <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> reduced
      </label>
    </div>
  )
}
