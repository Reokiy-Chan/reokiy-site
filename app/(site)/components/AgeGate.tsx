'use client'
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { HandPalm, HandGrabbing, ArrowFatLinesUp, ArrowUp } from '@phosphor-icons/react'
import { reducedMotion } from '../lib/motion'
import { AGE_TTL, ageFresh } from '../lib/age'
import { getLoad, onLoad } from '../mascot/progress'
import { gagPose } from '../mascot/flags'
import { holdPose, getClip } from '../mascot/director'
import { preloadClips } from '../mascot/clips'
import { pickVariant } from '../mascot/variant'
import MascotSlot from './MascotSlot'
import '../styles/sections/gate.css'

const SMOOTH = 'cubic-bezier(.22,.61,.36,1)' // glass act: a continuous ease-out, no overshoot
const BACK = 'cubic-bezier(.34,1.56,.64,1)'
/** where the glass slot starts per act variant (knock, press, wave-peek: a double-width slot slid in from the right edge) */
// she rises from below the glass: at the start only her head and hands show over the bottom edge
const GLASS_FROM = ['translateY(88%)', 'translateY(88%)', 'translateY(88%)']
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** ms left of the one-shot clip the pose just started (0 for a loop / no clip): the glass act waits for the recorded gesture to finish instead of cutting it after a fixed 0.5-2 s. */
const clipLeft = async (cap = 8000): Promise<number> => {
  await sleep(250) // the pose picks its clip asynchronously
  const s = getClip()
  const c = s?.clips[0]
  if (!c) return 0 // one full pass even if the variant loops: the side-peek wave plays once, then she centres
  return Math.min(cap, Math.max(0, ((c.frames - 1) / c.fps) * 1000 - 250 - 300))
}

/** Debug switch: NEXT_PUBLIC_AGE_ALWAYS_ASK=1 always asks and never remembers. Unset = the normal 30-minute memory. (Inlined at build time.) */
const ALWAYS_ASK = process.env.NEXT_PUBLIC_AGE_ALWAYS_ASK === '1'

/** True when the gate may be skipped: no ?gate, and the rk-age timestamp (or the rk_age cookie) is under 30 minutes old. */
export function ageRemembered(): boolean {
  if (ALWAYS_ASK && !location.search.includes('skipage')) return false // ?skipage: my test scripts, which pre-seed the memory
  if (location.search.includes('gate')) return false
  try {
    const t = +(localStorage.getItem('rk-age') ?? 0)
    if (t) return ageFresh(t) // the timestamp is the authority; an old one means ask again even if the cookie lingers
  } catch {}
  try {
    return document.cookie.split('; ').includes('rk_age=1')
  } catch {
    return false
  }
}

export function setAgeCookie() {
  let left = AGE_TTL
  try { const t = +(localStorage.getItem('rk-age') ?? 0); if (t) left = Math.max(1, AGE_TTL - (Date.now() - t)) } catch {} // restoring: keep the original expiry
  try { document.cookie = 'rk_age=1; max-age=' + Math.ceil(left / 1000) + '; path=/; SameSite=Lax' + (process.env.NODE_ENV === 'production' ? '; Secure; Domain=.reokiy.com' : '') } catch {}
}

function remember() {
  if (ALWAYS_ASK) return
  if (typeof window !== 'undefined' && window.name === 'animlab') return // the studio preview must always show the alert: it presses «yes» for the glass poses and must not make the page skip the gate afterwards
  try { localStorage.setItem('rk-age', String(Date.now())) } catch {}
  setAgeCookie()
}

function CookieTerms({ onClose }: { onClose: () => void }) {
  const ok = useRef<HTMLButtonElement>(null)
  useEffect(() => ok.current?.focus({ preventScroll: true }), [])
  return (
    <div className="gterms-veil" role="dialog" aria-modal="true" aria-label="Cookie and tracking policy" onClick={onClose}>
      <div className="gterms-card" onClick={(e) => e.stopPropagation()}>
        <h4>cookies &amp; tracking</h4>
        <p>Short version: I count visits so I know what works. No ads, no third-party trackers, no selling anything about you.</p>
        <h5>What I store on your device</h5>
        <ul>
          <li><b>rk_age</b> (cookie) and <b>rk-age</b> (local storage), 30 min: remembers you said you are 18+, so I do not ask again on every page.</li>
          <li><b>rk_vid</b> (cookie, 1 year): a random anonymous id so a returning visitor is counted once. It holds nothing about you.</li>
          <li><b>rk-sid</b> (session storage): a random id for this tab, renewed after 30 min of silence.</li>
          <li><b>rk_client</b> and temporary <b>rk_dstate_*</b> sign-in cookies: only if you sign in with Discord, to verify the sign-in and keep you signed in (30 days).</li>
          <li><b>cf_verified</b> (cookie, 6 h): only if a human check is shown to you.</li>
          <li><b>rk-theme</b>, <b>rk-mute</b>, <b>rk-turned</b> (local storage): your own settings (theme, sound, small things she remembers).</li>
        </ul>
        <h5>What I record when you visit</h5>
        <ul>
          <li>The page, where you came from (referrer), and which section of the page you reached.</li>
          <li>How long you stayed, and whether you are still here (a heartbeat every 15 s).</li>
          <li>Your browser, system and device type, and an approximate place (country and city) from your connection.</li>
          <li>Your IP address is only kept in a pseudonymised form, never as is.</li>
        </ul>
        <h5>Your choices</h5>
        <p>You can delete these cookies and storage any time from your browser. Blocking them does not break the site: visits are then just counted per session instead of per visitor. If you sign in with Discord, your Discord name and id are used for your commissions, as the terms explain.</p>
        <button type="button" className="btnp" ref={ok} onClick={onClose}>got it ♡</button>
      </div>
    </div>
  )
}

export default function AgeGate({ onPass }: { onPass: () => void }) {
  const gate = useRef<HTMLDivElement>(null)
  const sign = useRef<HTMLDivElement>(null)
  const mascot = useRef<HTMLDivElement>(null)
  const [out, setOut] = useState(false)
  const [, setVp] = useState(0) // the glass slot is sized from innerWidth/innerHeight at render: re-render when the window changes, or she stays in a stale-sized slot (off to one side, cut at the old height)
  useEffect(() => {
    let raf = 0
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setVp((n) => n + 1)) }
    window.addEventListener('resize', on)
    return () => { window.removeEventListener('resize', on); cancelAnimationFrame(raf) }
  }, [])
  const [denied, setDenied] = useState(false)
  const [terms, setTerms] = useState(false)
  useEffect(() => {
    if (!terms) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setTerms(false) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [terms])
  const [gone, setGone] = useState(false)
  const [glass, setGlass] = useState(false)
  const [cue, setCue] = useState(false)
  const [hurry, setHurry] = useState(false)
  const [held, setHeld] = useState(false) // she is being held by the pointer (glass act)
  const bub = useRef<HTMLDivElement>(null)
  const [flown, setFlown] = useState(false) // the sign card has finished flying away
  const [smudges, setSmudges] = useState<number[]>([])
  const gv = useRef(0) // glass act variant: 0 knock, 1 press, 2 wave-peek
  const alive = useRef(true)
  const used = useRef(false)
  const launched = useRef(false)
  const yesBtn = useRef<HTMLButtonElement>(null)
  const launchBtn = useRef<HTMLButtonElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const anims = useRef<Animation[]>([])
  const idle = useRef<ReturnType<typeof setInterval>>(undefined)
  // with 3D coming, the slot stays out of sight until the model is ready
  const hidden0 = useRef(!getLoad().reduced && getLoad().state !== 'off')
  // the sign waits for her too (so they arrive together); 6 s cap so a slow model never hides the question
  const [signIn, setSignIn] = useState(!hidden0.current)
  const samples = useRef<{ t: number; x: number; y: number }[]>([])
  const down = useRef<{ x: number; y: number; id: number } | null>(null)
  const onPassRef = useRef(onPass)
  onPassRef.current = onPass

  /** WAAPI that unmount can cancel; resolves true when it ran to the end. */
  const play = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions) => {
    const a = el.animate(kf, { fill: 'forwards', ...o })
    anims.current.push(a)
    return a.finished.then(() => true, () => false)
  }
  const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms))

  const pass = () => {
    if (!alive.current) return
    setOut(true)
    onPassRef.current()
    later(() => setGone(true), 1100)
  }

  // sign holder: rises once the model is ready, then the impatience loop after 8 s with no answer
  useEffect(() => {
    alive.current = true
    later(() => setSignIn(true), 6000)
    const gm = document.getElementById('gm')
    // the glass act's clips are fetched while the visitor reads the question
    later(() => { preloadClips(['holdSign', 'leanSign', 'leanIn', 'tapGlass', 'pressGlass', 'waveGlass', 'flail@gag:agegate', 'rubHead@gag:herofall', 'waveHero@gag:herofall', 'waveHero@hero:iris']).catch(() => {}) }, 1500)
    let settled = false
    const check = (l: ReturnType<typeof getLoad>) => {
      if (used.current || settled || !gm) return
      if (l.state === 'off' || l.reduced) {
        settled = true
        gm.style.opacity = ''
        setSignIn(true)
      } else if (l.state === 'ready') {
        settled = true
        setSignIn(true)
        play(gm, [{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 700, easing: BACK })
        gm.style.opacity = '1'
        const signPose = pickVariant('gate', 2) ? 'leanSign' : 'holdSign'
        gagPose('gag:agegate', signPose)
        later(() => {
          if (used.current) return
          if (document.documentElement.dataset.frozen) return // «Pausar web» in the studio: nothing happens on its own
          if (!matchMedia("(min-width:768px)").matches) return
          setHurry(true)
          gagPose('gag:agegate-hurry', signPose) // its own action: it only animates if you give it its own slot (or the pose's is shared)
        }, 8000)
      }
    }
    const stop = onLoad(check)
    check(getLoad())
    return () => {
      alive.current = false
      stop()
      timers.current.forEach(clearTimeout)
      clearInterval(idle.current)
      anims.current.forEach((a) => a.cancel())
    }
  }, [])

  useEffect(() => {
    if (signIn) yesBtn.current?.focus({ preventScroll: true })
  }, [signIn])

  // «hurry up» sits beside her head wherever the pose's framing put her (the slot box is not where she is drawn)
  useEffect(() => {
    const b = bub.current
    if (!hurry || !b) return
    let raf = 0
    const tick = () => {
      const h = (window as unknown as { __mascot?: { headPx?: () => { x: number; y: number } | null } }).__mascot?.headPx?.()
      if (h) {
        const x = Math.max(8, Math.min(innerWidth - b.offsetWidth - 8, h.x - b.offsetWidth - 96))
        const y = Math.max(8, Math.min(innerHeight - b.offsetHeight - 8, h.y - b.offsetHeight - 70))
        b.style.translate = `${x}px ${y}px`
        b.style.visibility = 'visible'
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [hurry, glass, denied])

  const launch = (vx = 0, vy = -1, instant = false) => {
    if (launched.current || !alive.current) return
    launched.current = true
    setCue(false)
    if (window.name === 'animlab') holdPose(null) // studio: the pose it forced must not swallow the launch's aspavientos
    gagPose('gag:agegate', "flail")
    setSmudges([])
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    const g = document.getElementById('gglass')
    if (instant || !g) return pass()
    const dir = Math.sign(vx) || 1
    const x = Math.max(-2, Math.min(2, vx)) * 400
    // thrown, not walked off: she plays the launch clip up front without moving (same framing as the glass act); halfway through the throw takes her up, a bit smaller, as if tossed into the air
    play(
      g,
      [
        { transform: 'none', offset: 0 },
        { transform: 'none', offset: 0.28, easing: 'cubic-bezier(.45,0,.9,.55)' },
        { transform: `translate(${x * 0.15}px, -22vh) scale(.92)`, offset: 0.6, easing: 'cubic-bezier(.3,0,.9,.6)' },
        { transform: `translate(${x}px, -140vh) rotate(${dir * 12}deg) scale(.7)`, offset: 1 },
      ],
      { duration: 1100 },
    ).then((ok) => ok && pass())
  }

  // the fourth-wall act: she leans into the glass (knocks, presses her palms, or waves in from the side), then waits to be flicked
  useEffect(() => {
    if (!glass) return
    let live = true
    const g = document.getElementById('gglass')!
    const v = (gv.current = pickVariant('glass', 3))
    // no auto-launch (owner's call): she waits until the visitor flicks her or presses "launch her"
    ;(async () => {
      gagPose('gag:agegate', 'leanIn')
      for (let i = 0; i < 50 && live && !g.classList.contains('has-3d'); i++) await sleep(20) // let the canvas swap to the glass framing
      if (!live) return
      if (v === 2) {
        await play(g, [{ transform: GLASS_FROM[2] }, { transform: 'translateX(15%)' }], { duration: 700, easing: SMOOTH })
        if (!live || launched.current) return
        gagPose('gag:agegate', 'waveGlass')
        await sleep(Math.max(1500, await clipLeft()))
        if (!live || launched.current) return
        gagPose('gag:agegate', 'leanIn')
        await play(g, [{ transform: 'translateX(15%)' }, { transform: 'none' }], { duration: 1100, easing: SMOOTH })
        if (!live || launched.current) return
        gagPose('gag:agegate', 'tapGlass') // centred: she keeps knocking (its loop) like the centre variant, instead of freezing in the lean-in breath
        setCue(true)
        return
      }
      await play(g, [{ transform: GLASS_FROM[v] }, { transform: 'none' }], { duration: 900, easing: SMOOTH })
      if (!live || launched.current) return
      await sleep(150)
      if (v === 1) {
        gagPose('gag:agegate', 'pressGlass')
        await sleep(700)
        if (!live || launched.current) return
        await sleep(1500) // (no palm prints: they never landed under her hands)
        if (!live || launched.current) return
        setCue(true) // stays pressed to the glass while the cue shows
        return
      }
      gagPose('gag:agegate', 'tapGlass')
      for (let i = 0; i < 2; i++) {
        await sleep(i ? 190 : 60)
        if (!live || launched.current) return
        if (gate.current) play(gate.current, [{ transform: 'none' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], { duration: 120 })
        setSmudges((s) => [...s, i])
      }
      setCue(true) // the knock keeps looping (its variant is a loop) until she is thrown
    })()
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glass])

  useEffect(() => {
    if (cue) launchBtn.current?.focus({ preventScroll: true })
  }, [cue])

  const yes = async () => {
    if (used.current) return
    used.current = true
    remember()
    clearInterval(idle.current)
    setHurry(false)
    let l = getLoad()
    let three = l.state === 'ready' && !l.reduced && !reducedMotion()
    if (!reducedMotion()) {
      // the card flies off while the glass act already starts (no ~0.7 s dead gap between «yes» and her coming forward)
      const fly = play(sign.current!, [{ transform: 'none' }, { transform: 'translate(60vw,-60vh) rotate(160deg)' }], { duration: 700, easing: 'cubic-bezier(.5,-0.4,.7,.6)' }).then((ok) => { if (alive.current) setFlown(true); return ok })
      // the models are still preloading: wait for them (the card is already flying) instead of skipping the glass act and the launch (up to 40 s)
      for (let i = 0; i < 400 && alive.current && getLoad().state === 'loading'; i++) await sleep(100)
      if (!alive.current) return
      l = getLoad()
      three = l.state === 'ready' && !l.reduced && !reducedMotion()
      if (three && getLoad().state === 'ready') {
        yesBtn.current?.blur()
        setGlass(true) // the gm slot stays: the stage flies her from the sign to the glass
        return
      }
      await fly
      if (!alive.current) return
      if (three) return pass()
      await play(
        mascot.current!,
        [{ transform: 'none' }, { transform: 'scale(1.15,.85)' }, { transform: 'translateY(-30px) scale(.9,1.1)' }, { transform: 'none' }],
        { duration: 500, easing: BACK },
      )
      if (!alive.current) return
    }
    pass()
  }

  const no = () => {
    used.current = true
    setDenied(true)
    setHurry(false)
    clearInterval(idle.current)
    later(() => (location.href = 'https://www.google.com'), 1600)
  }

  // grab and flick: she follows the pointer while held (individual translate/rotate/scale properties, so they never fight the
  // transform animations of the entrance and the launch), reacts at once, springs back when let go, and the throw starts from where she was held.
  const glassEl = () => document.getElementById('gglass')
  const restPose = () => (gv.current === 1 ? 'pressGlass' : gv.current === 2 ? 'tapGlass' : 'tapGlass')
  const follow = (dx: number, dy: number) => {
    const g = glassEl()
    if (!g) return
    g.style.transition = 'none'
    g.style.translate = `${dx * 0.7}px ${dy * 0.7}px`
    g.style.rotate = `${Math.max(-9, Math.min(9, dx * 0.03))}deg`
    g.style.scale = '1.03'
  }
  const settle = () => {
    const g = glassEl()
    if (!g) return
    g.style.transition = 'translate .45s cubic-bezier(.34,1.56,.64,1), rotate .45s cubic-bezier(.34,1.56,.64,1), scale .3s ease'
    g.style.translate = ''
    g.style.rotate = ''
    g.style.scale = ''
  }
  const hover = (on: boolean) => {
    const g = glassEl()
    if (!g || down.current) return
    g.style.transition = 'scale .25s ease'
    g.style.scale = on ? '1.015' : ''
  }
  const pd = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    down.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    samples.current = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }]
    setHeld(true) // hides the cue visuals; the hit area must stay mounted or the pointer capture is lost
    gagPose('gag:agegate', 'flail') // held: she reacts the instant you touch her
    follow(0, 0)
  }
  const pm = (e: RPointerEvent<HTMLDivElement>) => {
    if (!down.current || e.pointerId !== down.current.id) return
    const s = samples.current
    s.push({ t: e.timeStamp, x: e.clientX, y: e.clientY })
    while (s.length > 1 && e.timeStamp - s[0].t > 120) s.shift()
    const dx = e.clientX - down.current.x
    const dy = e.clientY - down.current.y
    follow(dx, dy)
    // dragged most of the way up: no need to wait for the release, she goes
    if (dy < -innerHeight * 0.32 && window.name !== 'animlab') {
      down.current = null
      setHeld(false)
      const a = s[0]
      const dt = Math.max(1, e.timeStamp - a.t)
      launch((e.clientX - a.x) / dt, Math.min(-0.6, (e.clientY - a.y) / dt))
    }
  }
  const letGo = () => {
    setHeld(false)
    if (launched.current) return
    settle()
    gagPose('gag:agegate', restPose())
  }
  const pc = () => { if (down.current) { down.current = null; letGo() } } // a cancelled gesture never launches
  const pu = (e: RPointerEvent<HTMLDivElement>) => {
    const d = down.current
    if (!d || e.pointerId !== d.id) return
    down.current = null
    const studio = window.name === 'animlab'
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) { setHeld(false); return studio ? letGo() : launch(0, -1) } // studio: a tap never launches her (only the button or a real upward flick)
    const a = samples.current[0]
    const dt = Math.max(1, e.timeStamp - a.t)
    const vx = (e.clientX - a.x) / dt
    const vy = (e.clientY - a.y) / dt
    const up = d.y - e.clientY // how far up she was dragged
    if ((vy < -0.3 || up > innerHeight * 0.14) && (!studio || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 60)) {
      setHeld(false)
      launch(vx, Math.min(vy, -0.6))
    } else letGo()
  }

  if (gone) return null
  const wide = glass && pickVariant('glass', 3) === 2 // the wave-peek slot is twice as wide, so her arm is not cropped at the slot edge while she slides in
  return (
    <div id="gate" ref={gate} className={out ? "gate out" : "gate"} role="dialog" aria-modal="true" aria-label="Age check" aria-hidden={glass ? true : undefined}>
      <span className="g18">18+</span>
      <div className="gwrap">
        <MascotSlot
          id="gm"
          intro
          shot="full"
          w={380}
          h={560}
          className="gm"
          away={glass} /* out of the stage's pick in the glass phase (it stays mounted, no cut): keeping it pickable made her ping-pong between the two slots */
          label={<>3D mascot<br />holding the sign</>}
          bodyRef={mascot}
          style={{ position: 'relative', opacity: hidden0.current ? 0 : undefined }} /* stays mounted in the glass phase: she flies from here to the glass slot, no cut */
        />
        <div className={signIn ? 'gsign in' : 'gsign'} id="gsign" ref={sign} style={(glass && flown) || !signIn ? { visibility: 'hidden' } : undefined}>
          {denied ? (
            <>
              <h3>bye bye ♡</h3>
              <p>Come back when you’re older. She’ll wait (not really).</p>
            </>
          ) : (
            <>
              <span className="kick"><HandPalm weight="fill" size={18} aria-hidden /> hold up</span>
              <h3>This place is<br />18+ only.</h3>
              <p>Lewd elf content ahead. Are you old enough to come in?</p>
              <div className="gbtns">
                <button className="btnp" id="gyes" ref={yesBtn} onClick={yes}>yes, I’m 18+ ♡</button>
                <button className="gno" id="gno" onClick={no}>no, get me out</button>
              </div>
              <small>By clicking Yes, you accept our cookie and tracking policy <button type="button" className="gterms" onClick={() => setTerms(true)}>[read here]</button></small>
            </>
          )}
        </div>
      </div>
      {glass && (
        <MascotSlot id="gglass" intro shot="glass" w={innerWidth * (wide ? 2 : 1)} h={innerHeight} label="" style={{ transform: GLASS_FROM[pickVariant('glass', 3)], left: wide ? -innerWidth / 2 : undefined }} />
      )}
      {terms && createPortal(<CookieTerms onClose={() => setTerms(false)} />, document.body)}
      {hurry && !glass && !denied && createPortal(<div className="gbub" ref={bub} role="status">hurry up ♡</div>, document.body) /* body: above her canvas (z 600), which the gate's own stacking context cannot beat */}
      {glass && cue && <div id="gglass-hit" className={held ? 'held' : undefined} onPointerDown={pd} onPointerMove={pm} onPointerUp={pu} onPointerCancel={pc} onPointerEnter={() => hover(true)} onPointerLeave={() => hover(false)} />}
      {glass &&
        createPortal(
          <div id="gate-fx" role="dialog" aria-modal="true" aria-label="Launch her">
            {smudges.map((k) => <i key={k} className={`smudge ${gv.current === 1 ? 'p' : 's'}${k}`} />)}
            {cue && !held && (
              <>
                <span className="gcue" role="status" aria-live="polite">grab her and flick her up <ArrowUp weight="bold" size={20} aria-hidden style={{ verticalAlign: '-3px' }} /></span>
                <span className="gring" aria-hidden="true" />
                <span className="ghint" aria-hidden="true"><i><HandGrabbing weight="fill" size={34} /></i><b><ArrowFatLinesUp weight="fill" size={30} /></b><u>drag up</u></span>

                <button className="btnp glaunch" ref={launchBtn} onClick={() => launch(0, -1)}>launch her</button>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
