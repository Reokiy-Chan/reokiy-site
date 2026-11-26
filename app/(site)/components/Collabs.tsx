'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { COLLABORATORS, COLLAB_CAPTIONS, COLLAB_CHIPS, SPOTS } from '../content/collabs'
import { anim, reducedMotion, wait } from '../lib/motion'
import { useScrollProgress } from '../lib/useScrollProgress'
import MascotSlot from './MascotSlot'
import '../styles/sections/collabs.css'

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
/** [id, left vw, bottom vh, size px, appears after progress] */
const THOUGHTS: [string, number, number, number, number][] = [
  ['t1', 15, 52, 22, 0.3],
  ['t2', 18, 58, 34, 0.35],
  ['t3', 22, 65, 50, 0.4],
]

export default function Collabs() {
  const root = useRef<HTMLElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const tipEl = useRef<HTMLDivElement>(null)
  const bubs = useRef<(HTMLDivElement | null)[]>([])
  const cmBody = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const bonked = useRef(false)
  const gag = useRef<{ stop: () => void } | null>(null)
  const raw = useScrollProgress(root)
  const [reduced, setReduced] = useState(false)
  const [split, setSplit] = useState(false)
  const [tip, setTip] = useState<{ i: number; l: number; t: number } | null>(null)
  const [bonkCap, setBonkCap] = useState<{ text: string; p: number } | null>(null)

  useEffect(() => setReduced(reducedMotion()), [])
  // Reduced motion shows the final state; otherwise everything derives from scroll progress only.
  const p = reduced ? 1 : raw
  const phase = p < 0.14 ? 0 : p < 0.28 ? 1 : p < 0.44 ? 2 : p < 0.6 ? 3 : 4
  const c = seg(p, 0.44, 0.58)
  const e = c < 1 ? 1 + 2.7 * Math.pow(c - 1, 3) + 1.7 * Math.pow(c - 1, 2) : 1 // back-out

  useEffect(() => {
    const el = head.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && setSplit(true)), { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Keep the glass tip on screen: flip to the bubble's left near the right edge, clamp vertically.
  useLayoutEffect(() => {
    const t = tipEl.current
    const pn = pin.current
    if (!tip || !t || !pn) return
    const w = t.offsetWidth
    const h = t.offsetHeight
    const W = pn.clientWidth
    const H = pn.clientHeight
    let l = tip.l
    if (l + w > W - 8) {
      const b = bubs.current[tip.i]
      const bl = b ? b.getBoundingClientRect().left - pn.getBoundingClientRect().left : l - 10
      l = bl - 10 - w
    }
    t.style.left = clamp(l, 8, Math.max(8, W - w - 8)) + 'px'
    t.style.top = clamp(tip.t, 8, Math.max(8, H - h - 8)) + 'px'
  }, [tip])

  const enter = (i: number) => {
    const b = bubs.current[i]
    const pn = pin.current
    if (!b || !pn) return
    const r = b.getBoundingClientRect()
    const pr = pn.getBoundingClientRect()
    setTip({ i, l: r.right - pr.left + 10, t: r.top - pr.top })
  }
  const col = tip ? COLLABORATORS[tip.i] : null

  // BONK: a friend falls out of the cloud onto her head. Not for reduced motion or without the mascot.
  useEffect(() => {
    if (p < 0.5) bonked.current = false
    const off = reduced || matchMedia('(max-width:767px)').matches
    if (p <= 0.94 || bonked.current || off) {
      if (p < 0.5 && gag.current) {
        gag.current.stop()
        gag.current = null
      }
      return
    }
    bonked.current = true
    const b = bubs.current[2]
    const body = cmBody.current
    const cm = body?.parentElement
    const host = pin.current
    if (!b || !cm || !body || !host) return
    let live = true
    const br = b.getBoundingClientRect()
    const hr = body.getBoundingClientRect()
    const f = document.createElement('div')
    f.style.cssText = `position:fixed;z-index:120;pointer-events:none;margin:0;left:${br.left}px;top:${br.top}px;width:${br.width}px;height:${br.height}px;background-image:${b.style.backgroundImage};background-size:cover;border-radius:50%;box-shadow:0 0 0 4px var(--milk)`
    f.innerHTML = '<i style="position:absolute;inset:0;border-radius:50%;background:inherit;animation:collabs-drift 9s ease-in-out infinite"></i>'
    document.body.appendChild(f)
    b.style.visibility = 'hidden'
    let st: HTMLDivElement | null = null
    gag.current = {
      stop: () => {
        live = false
        f.remove()
        st?.remove()
        b.style.visibility = ''
      },
    }
    const say = (text: string) => live && setBonkCap({ text, p })
    const dx = hr.left + hr.width / 2 - br.left - br.width / 2
    const dy = hr.top - br.top - br.height * 0.6
    ;(async () => {
      say('One friend slips out of the cloud…')
      await anim(f, [{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) rotate(-200deg)` }], { duration: 800, easing: 'cubic-bezier(.55,0,1,.45)' })
      if (!live) return
      say('BONK. Right on her head. Stars.')
      body.animate([{ transform: 'scale(1.35,.6)' }, { transform: 'scale(.9,1.1)' }, { transform: 'none' }], { duration: 500, easing: 'ease-out' })
      st = document.createElement('div')
      st.className = 'stars'
      st.innerHTML = '<i style="left:0">✦</i><i style="left:50px;top:-8px">✦</i><i style="right:0">✦</i>'
      st.style.cssText = `left:${cm.offsetLeft + cm.offsetWidth / 2 - 60}px;top:${cm.offsetTop - 10}px`
      host.appendChild(st)
      const ex = hr.left - br.left + 220
      const ey = hr.top - br.top - 160
      await anim(f, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${ex}px,${ey}px) rotate(160deg)` }], { duration: 500, easing: 'cubic-bezier(.2,.8,.4,1)' })
      if (!live) return
      await anim(f, [{ transform: `translate(${ex}px,${ey}px)` }, { transform: 'translate(0px,0px) scale(1)' }], { duration: 700, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      if (!live) return
      f.remove()
      b.style.visibility = ''
      await wait(1200)
      if (!live) return
      st.remove()
      say('Rubs her head. Glares at the cloud. Pouts.')
      gag.current = null
    })().catch(() => {})
  }, [p, reduced])
  useEffect(() => () => gag.current?.stop(), [])
  // the falling friend lives on a fixed layer outside the section: when the section leaves the screen it must stop and vanish
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting || !gag.current) return
      gag.current.stop()
      gag.current = null
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const caption = bonkCap && bonkCap.p === p ? bonkCap.text : COLLAB_CAPTIONS[phase]

  return (
    <section id="collabs" ref={root}>
      <div className="clist">
        <h2 className="sh2">collabs</h2>
        <ul>
          {COLLABORATORS.map((m, i) => (
            <li key={m.handle}>
              <i className="cl-av" style={{ backgroundImage: `url(${m.avatar})`, backgroundPosition: `${(i * 29) % 100}% ${(i * 41) % 100}%` }} />
              <b>{m.name}</b>
              <small>{m.kind}</small>
              <span className="soc">
                {m.links.map((l) => (
                  <span key={l.label}>{l.label}</span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="pin" id="cpin" ref={pin}>
        <h2 className={split ? 'split in' : 'split'} ref={head} aria-label="collabs">
          {[...'collabs'].map((ch, i) => (
            <span className="ch" key={i} aria-hidden="true">
              <i style={{ transitionDelay: `${i * 45}ms` }}>{ch}</i>
            </span>
          ))}
        </h2>
        <span className="cap glass" id="ccap">{COLLAB_CHIPS[phase]}</span>
        <div className="cloud" id="cloud" style={{ transform: `scale(${c === 0 ? 0 : e})`, opacity: c > 0 ? 1 : 0 }}>
          <svg viewBox="0 0 1000 620" preserveAspectRatio="none">
            <circle className="blob" cx="230" cy="330" r="200" />
            <circle className="blob" cx="420" cy="200" r="210" />
            <circle className="blob" cx="640" cy="190" r="200" />
            <circle className="blob" cx="820" cy="300" r="180" />
            <circle className="blob" cx="700" cy="440" r="190" />
            <circle className="blob" cx="460" cy="440" r="200" />
            <circle className="blob" cx="520" cy="320" r="240" />
          </svg>
          {COLLABORATORS.map((m, i) => {
            const [x, y, s] = SPOTS[i]
            return (
              <div
                key={m.handle}
                ref={(el) => {
                  bubs.current[i] = el
                }}
                className={p > 0.6 + i * 0.012 ? 'bub on' : 'bub'}
                style={{
                  left: `calc(${x}% - ${s / 2}px)`,
                  top: `calc(${y}% - ${s / 2}px)`,
                  width: s,
                  height: s,
                  backgroundImage: `url(${m.avatar})`,
                  backgroundPosition: `${(i * 29) % 100}% ${(i * 41) % 100}%`,
                }}
                onMouseEnter={() => enter(i)}
                onMouseLeave={() => setTip(null)}
              >
                <i style={{ '--d': `${7 + (i % 5)}s`, '--dl': `-${i * 0.7}s` } as CSSProperties} />
              </div>
            )
          })}
        </div>
        {THOUGHTS.map(([id, l, b, s, th]) => (
          <i key={id} className="thought" id={id} style={{ left: `${l}vw`, bottom: `${b}vh`, width: s, height: s, transform: p > th ? 'scale(1)' : 'scale(0)' }} />
        ))}
        <MascotSlot id="cm" w={240} h={470} caption={caption} style={{ left: `${-14 + 22 * seg(p, 0, 0.14)}vw`, bottom: '6vh' }} bodyRef={cmBody} />
        <div className={tip ? 'tip glass on' : 'tip glass'} id="tip" ref={tipEl}>
          <b>{col?.name}</b>
          <small>{col?.kind}</small>
          <div className="soc">{col?.links.map((l) => <span key={l.label}>{l.label}</span>)}</div>
        </div>
        <div className="steps" id="csteps">
          {[0, 1, 2, 3, 4].map((k) => (
            <i key={k} className={k <= phase ? 'on' : undefined} />
          ))}
        </div>
      </div>
    </section>
  )
}
