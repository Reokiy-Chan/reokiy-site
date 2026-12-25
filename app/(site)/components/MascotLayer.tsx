'use client'
import { useEffect, useRef, useState } from 'react'
import { getLoad, setLoad } from '../mascot/progress'
import MascotBubble from './MascotBubble'

// Chrome's failIfMajorPerformanceCaveat does not flag ANGLE+SwiftShader, so the renderer string is checked too.
const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software|basic render|warp/i

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) || c.getContext('webgl', { failIfMajorPerformanceCaveat: true })) as WebGLRenderingContext | null
    if (!gl) return false
    const info = /Firefox\//i.test(navigator.userAgent) ? null : gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return !SOFTWARE_GL.test(name)
  } catch {
    return false
  }
}

/** One fixed canvas that draws 3D Airi over the most visible MascotSlot. Desktop + WebGL only; fails silently. */
export default function MascotLayer({ ready, lite }: { ready: boolean; lite?: boolean }) {
  const [show, setShow] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const failed = useRef(false)

  // CPU: infinite CSS animations of sections far off screen keep costing style + paint work (Firefox most). Pause them until the section is near the viewport.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((es) => es.forEach((e) => { const t = e.target as HTMLElement; if (e.isIntersecting) delete t.dataset.off; else t.dataset.off = '1' }) /* visible = no attribute: base.css pauses anything with data-off="" too, which froze the on-screen sections */, { rootMargin: '300px 0px' })
    const selector = 'section[id], footer, #hero'
    document.querySelectorAll(selector).forEach((el) => io.observe(el))
    const update = (node: Node, observe: boolean) => {
      if (!(node instanceof Element)) return
      const apply = (el: Element) => observe ? io.observe(el) : io.unobserve(el)
      if (node.matches(selector)) apply(node)
      node.querySelectorAll(selector).forEach(apply)
    }
    const changes = new MutationObserver((batch) => {
      for (const change of batch) {
        change.removedNodes.forEach((node) => update(node, false))
        change.addedNodes.forEach((node) => update(node, true))
      }
    })
    changes.observe(document.body, { childList: true, subtree: true })
    return () => { changes.disconnect(); io.disconnect() }
  }, [])

  useEffect(() => {
    if (!ready) return
    if (process.env.NEXT_PUBLIC_MASCOT === '0') return setLoad({ state: 'off' }) // NEXT_PUBLIC_MASCOT=0 is the kill switch
    // 3D only on desktops: wide screen AND a real mouse. Tablets and landscape phones keep the capsules.
    const mq = window.matchMedia('(min-width:768px) and (hover:hover) and (pointer:fine)')
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)')
    // Reduced motion still gets the (calm) 3D; the intro reads `reduced` and falls back. Mobile, no WebGL and a failed load are 'off'.
    const evaluate = () => {
      setLoad({ reduced: rm.matches })
      const on = !failed.current && mq.matches && hasWebGL()
      if (!on) setLoad({ state: 'off' })
      setShow(on)
    }
    // hasWebGL() starts the browser's GPU process (300+ ms, synchronous): after the first paint, never inside hydration
    let t = 0
    const raf = requestAnimationFrame(() => { t = window.setTimeout(evaluate) })
    mq.addEventListener('change', evaluate)
    return () => { cancelAnimationFrame(raf); clearTimeout(t); mq.removeEventListener('change', evaluate) }
  }, [ready])

  useEffect(() => {
    if (!show || !canvas.current) return
    const el = canvas.current
    let cancelled = false
    let dispose: (() => void) | undefined
    const run = () => {
      if (cancelled) return
      import('../mascot/stage')
        .then((m) => m.startStage(el, { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, lite }))
        .then((d) => (cancelled ? d() : (dispose = d)))
        .catch(() => {
          failed.current = true
          setLoad({ state: 'off' })
          if (!cancelled) setShow(false)
        })
    }
    // After first paint, in an idle moment (300 ms cap: the gate waits for her, but hydration and the gate's own entrance
    // go first so the page never freezes while three.js parses and compiles).
    let t = 0
    let idle = 0
    const ric = window.requestIdleCallback as typeof window.requestIdleCallback | undefined
    const raf = requestAnimationFrame(() => { t = window.setTimeout(() => { if (ric) idle = ric(run, { timeout: 300 }); else run() }, 60) })
    const stop = () => { cancelAnimationFrame(raf); clearTimeout(t); if (ric && idle) cancelIdleCallback(idle) }
    return () => {
      cancelled = true
      stop()
      dispose?.()
      if (getLoad().state !== 'off') setLoad({ state: 'pending', pct: 0 })
    }
  }, [show, lite])

  return (
    <>
      {show ? (
        <div id="mascot-layer">
          <canvas id="mascot3d" ref={canvas} aria-hidden="true" />
        </div>
      ) : null}
      <MascotBubble />
    </>
  )
}
