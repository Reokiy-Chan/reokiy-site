'use client'
// "The deck": the products are prints fanned on a table. Pick one and it is pulled out, lifted and
// slapped on top of the pile; tap the front print to turn it over. "request" stamps it and hands it
// to the order room. She stands full body at the deck's left side and reacts to every pick.
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { ArrowsClockwise, ArrowRight } from '@phosphor-icons/react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { Split, setPose, say } from '../kit'
import type { Cfg, Product } from '../cine2'
import { ExtrasLite, Odo, Peek, PICS, article, request, reduced, useInView, usePic, useShop, useTilt } from './shared'

function Print({ q, pos, n, onPick, turned, onTurn, live }: { q: Product; pos: number; n: number; onPick: () => void; turned: boolean; onTurn: () => void; live: boolean }) {
  const pic = usePic(q.pics.length, live && pos === 0 && !turned)
  const front = pos === 0
  return (
    <div className={`print p${pos} ${turned && front ? 'turned' : ''}`} style={{ '--z': n - pos, '--pos': pos } as CSSProperties}>
      <div className="tilt"><div className="flip">
        <button type="button" className="face" onClick={front ? onTurn : onPick} aria-label={front ? `turn over ${q.name}` : `show ${q.name}`} tabIndex={front && turned ? -1 : 0}>
          <span className="ph">
            {q.pics.map((m, i) => <i key={m} className={i === pic ? 'on' : ''} style={{ backgroundImage: `url(${PICS[m]})` }} />)}
            <span className="shine" />
          </span>
          <span className="cap">
            <b>{q.name}</b>
            {front && <span className="turn"><ArrowsClockwise weight="bold" aria-hidden="true" />flip</span>}
          </span>
        </button>
        <div className="rev" aria-hidden={!(front && turned)}>
          <Peek p={q} />
          <button type="button" className="unturn" onClick={onTurn} tabIndex={front && turned ? 0 : -1}><ArrowsClockwise weight="bold" aria-hidden="true" />turn back</button>
        </div>
      </div></div>
    </div>
  )
}

export default function Deck({ products, cfg }: { products: Product[]; cfg: Cfg }) {
  const s = useShop(products, cfg)
  const v = useInView<HTMLDivElement>()
  const tilt = useTilt<HTMLDivElement>(7)
  const [turned, setTurned] = useState(false)
  const [grab, setGrab] = useState(0) // bumps on every pick: replays the slap + puff
  const [stamp, setStamp] = useState(0) // bumps on every "request": replays the stamp
  const [settled, setSettled] = useState(false) // the deal is over: shuffles lose the stagger
  const [thud, setThud] = useState('') // st0/st1 while the stamp lands, then cleared so later picks do not replay it
  const stamping = useRef(false)
  const kRef = useRef(0)
  kRef.current = s.k
  const t = useRef<ReturnType<typeof setTimeout>[]>([])
  const later = (fn: () => void, ms: number) => { t.current.push(setTimeout(fn, ms)) }
  useEffect(() => () => t.current.forEach(clearTimeout), [])
  useEffect(() => { if (v.on && s.p) setPose(s.p.pose) }, [v.on, s.p])
  // the deal over: she waves hello, then settles into the picked product's pose
  useEffect(() => {
    if (!v.dealt || reduced()) return
    setPose('waveHero'); say('pick one ♡')
    const id = setTimeout(() => { if (!stamping.current) setPose(products[kRef.current].pose) }, 2200)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.dealt])
  useEffect(() => { document.getElementById('cs-prod-a')?.setAttribute('data-host', '') }, [])
  useEffect(() => { if (!v.dealt) return; const id = setTimeout(() => setSettled(true), 1600); return () => clearTimeout(id) }, [v.dealt])
  if (!s.p) return null
  const n = products.length
  const p = s.p
  const pick = (i: number) => {
    if (i === s.k) return
    setTurned(false)
    s.pick(i)
    setGrab((g) => g + 1)
    if (!reduced()) { setPose('takeTag'); later(() => setPose(products[i].pose), 1100) }
  }
  const go = (e: MouseEvent) => {
    e.preventDefault()
    if (reduced()) { request(p); return }
    setTurned(false)
    setStamp((x) => x + 1)
    setThud(`st${(stamp + 1) % 2}`)
    later(() => { setThud(''); stamping.current = false }, 1200)
    stamping.current = true
    setPose('staple')
    say('on it ♡')
    later(() => request(p), 700)
  }
  const cls = ['cpx-deck', v.armed && 'arm', v.dealt && 'in', settled && 'set', grab > 0 && `g${grab % 2}`, thud].filter(Boolean).join(' ')
  return (
    <div ref={v.ref} className={cls}>
      <header className="hd">
        <span className="kick">what i make</span>
        <Split className="sh2" text="products" />
      </header>
      <div className="table">
        <div className="side"><MascotSlot id="cs-prod-a" w={150} h={330} shot="full" className="pm" /></div>
        <div className="pile" ref={tilt}>
          {products.map((q, i) => (
            <Print key={q.key} q={q} n={n} pos={(i - s.k + n) % n} live={v.on} turned={turned} onTurn={() => setTurned((x) => !x)} onPick={() => pick(i)} />
          ))}
          {grab > 0 && <span key={grab} className="puff" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((k) => <i key={k} style={{ '--a': k } as CSSProperties} />)}</span>}
          {stamp > 0 && <span key={`s${stamp}`} className="stamp" aria-hidden="true">yours ♡</span>}
        </div>
        <aside className="till" aria-live="polite">
          <nav className="idx" aria-label="products" style={{ '--k': s.k, '--n': n } as CSSProperties}>
            {products.map((q, i) => (
              <button key={q.key} type="button" className={i === s.k ? 'on' : ''} aria-current={i === s.k} onClick={() => pick(i)} style={{ '--i': i } as CSSProperties}>
                <small>{String(i + 1).padStart(2, '0')}</small>{q.name}
              </button>
            ))}
          </nav>
          <div className="price" key={`p-${p.key}`}>
            <Odo cents={s.total} className="big" pre={p.from ? <span className="from">from</span> : undefined} />
            {p.was !== undefined && <s className="was">€{p.was}</s>}
            <span key={s.total} className="tick" aria-hidden="true" />
            <small>{p.how} · {p.time}</small>
          </div>
          <ExtrasLite key={`x-${p.key}`} xs={s.xs} mine={s.mine} toggle={s.toggle} />
          <a className="btnp go" href={`?type=${p.key}`} onClick={go}>request {article(p.name)} {p.name}<ArrowRight weight="bold" aria-hidden="true" /></a>
        </aside>
      </div>
    </div>
  )
}
