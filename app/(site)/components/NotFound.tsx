'use client'
// The 404: lost & found. A giant 404 whose 0 is a hole; she combs it with a magnifier.
// Click the hole and she digs the way home out of it, flinging dirt over the page.
import { useEffect, useRef, useState } from 'react'
import MascotLayer from './MascotLayer'
import MascotSlot from './MascotSlot'
import { gagPose } from '../mascot/flags'
import { say } from '../mascot/bubble'
import { reducedMotion } from '../lib/motion'
import '../styles/base.css'
import '../styles/sections/nf.css'

const LINKS = [
  { t: 'home', h: '/' },
  { t: 'links', h: '/#links' },
  { t: 'commissions', h: '/#commissions' },
  { t: 'raffles', h: '/#raffles' },
]
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export default function NotFound() {
  const [dug, setDug] = useState(false)
  const [path, setPath] = useState('')
  const hole = useRef<HTMLButtonElement>(null)
  const digging = useRef(false)

  useEffect(() => {
    document.body.classList.remove('locked')
    setPath(decodeURI(location.pathname).slice(0, 40))
    gagPose('gag:dig', 'magnifier')
    const t = setTimeout(() => say('it was right here…', { ms: 2600 }), 1200)
    return () => { clearTimeout(t); gagPose('gag:dig', 'idle') }
  }, [])

  // dirt clods fly out of the hole and land on the page
  const fling = () => {
    const h = hole.current
    if (!h || reducedMotion()) return
    const r = h.getBoundingClientRect()
    for (let i = 0; i < 14; i++) {
      const c = document.createElement('i')
      c.className = 'clod'
      c.style.left = `${r.left + r.width / 2}px`
      c.style.top = `${r.top + r.height * 0.45}px`
      document.getElementById('nf')?.appendChild(c)
      const dx = (Math.random() - 0.5) * 520
      const up = 160 + Math.random() * 220
      c.animate(
        [{ transform: 'translate(0,0) scale(.4)' }, { transform: `translate(${dx * 0.6}px,${-up}px) scale(1)`, offset: 0.45 }, { transform: `translate(${dx}px,${innerHeight * 0.5}px) scale(.8) rotate(${dx}deg)`, opacity: 0 }],
        { duration: 900 + Math.random() * 400, delay: i * 70, easing: 'cubic-bezier(.3,.6,.6,1)' },
      ).finished.then(() => c.remove(), () => c.remove())
    }
  }

  const dig = async () => {
    if (dug || digging.current) return
    digging.current = true
    gagPose('gag:dig', 'digDome')
    say('hold on', { ms: 1400 })
    hole.current?.classList.add('shake')
    fling()
    await sleep(1500)
    hole.current?.classList.remove('shake')
    setDug(true)
    gagPose('gag:dig', 'holdSign')
    say('found it ♡', { ms: 2600 })
  }

  return (
    <main id="nf">
      <a className="nflogo" href="/">reokiy</a>
      <section className="nfwrap">
        <div className="nfnum" aria-label="404">
          <MascotSlot id="nfm" w={300} h={450} shot="full" className="nfm" />
          <span>4</span>
          <span className="holewrap">
            <button ref={hole} className={dug ? 'hole dug' : 'hole'} onClick={dig} aria-label="dig in the hole" disabled={dug}>
              <i />
            </button>
            {dug && <a className="btnp nfhome" href="/" autoFocus>take me home</a>}
          </span>
          <span>4</span>
        </div>
        <div className="nftext">
          <span className="kick">lost &amp; found</span>
          <h1>this page<br />wandered off.</h1>
          <p>she’s looking everywhere. dig in the hole, or take one of these instead:</p>
          <ul className="tags">
            {LINKS.map((l, i) => <li key={l.t} style={{ rotate: `${[-4, 3, -2, 5][i]}deg` }}><a href={l.h}>{l.t}</a></li>)}
          </ul>
          {path && path !== '/' && <span className="lost">lost item: <b>{path}</b></span>}
        </div>
      </section>
      <MascotLayer ready />
    </main>
  )
}
