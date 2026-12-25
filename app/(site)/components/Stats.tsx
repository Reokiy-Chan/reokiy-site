'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { STAT_GONE, STAT_STEPS as CONTENT_STEPS, STAT_TITLE, type StatItem } from '../content/stats'
import { backend } from '../lib/backend'
import { mountStats } from '../lib/sections/stats'
import { useMockupMode } from '../lib/useMockupMode'
import { useSectionIn } from '../lib/useSectionIn'
import { useUnpinned } from '../lib/useUnpinned'
import MascotSlot from './MascotSlot'
import '../styles/sections/stats.css'

type Shop = { slotsTotal: number; slotsLeft: number } | null
type Live = Partial<Pick<StatItem, 'label' | 'value' | 'decimals' | 'suffix' | 'deltaPct' | 'deltaText' | 'history' | 'exactValue' | 'comparisonLabel'>>

const fmt = (it: StatItem) => (it.decimals ? it.value.toFixed(it.decimals) : it.value.toLocaleString('en-US'))
const dtext = (it: StatItem) => it.deltaText || (it.deltaPct > 0 ? `▲ ${it.deltaPct}%` : it.deltaPct < 0 ? `▼ ${-it.deltaPct}%` : '')

/** #stats · mega digits over the dimmed wall: steps of real odometers she stands on, kicks and throws. */
export default function Stats() {
  const root = useRef<HTMLElement>(null)
  const unpinned = useUnpinned()
  const mockup = useMockupMode()
  const [shop, setShop] = useState<Shop>(null)
  // the real numbers (/api/stats: followers, finished commissions, collabs); anything it does not know keeps its content value
  const [live, setLive] = useState<Record<string, Live> | null>(null)
  const [ready, setReady] = useState(false)
  const [shopDone, setShopDone] = useState(false)
  const STAT_STEPS = useMemo(
    () => CONTENT_STEPS.map((s) => ({ ...s, items: s.items.flatMap((it) => (/slots/i.test(it.label) ? (shop ? [{ ...it, value: shop.slotsLeft, suffix: '/' + shop.slotsTotal }] : []) : live?.[it.label] ? [{ ...it, ...live[it.label] }] : [])) })).filter((s) => s.items.length),
    [live, shop],
  )
  useSectionIn(root)
  useEffect(() => {
    let on = true
    const t = setTimeout(() => on && setReady(true), 4000)
    fetch('/api/stats').then((r) => (r.ok ? r.json() : null)).then((j) => { if (on && j?.items) setLive(j.items) }, () => {}).finally(() => { if (on) { clearTimeout(t); setReady(true) } })
    return () => { on = false; clearTimeout(t) }
  }, [])

  // "slots open" is live from the shop (same source as #commissions); the content value is only the fallback
  useEffect(() => {
    let live = true
    backend.getShopStatus().then((s) => live && setShop({ slotsTotal: s.slotsTotal, slotsLeft: s.slotsLeft }), () => {}).finally(() => live && setShopDone(true))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el || unpinned || !ready || !shopDone || !STAT_STEPS.length) return
    return mountStats(el, shop, STAT_STEPS)
  }, [unpinned, shop, shopDone, ready, STAT_STEPS])

  return (
    <section id="stats" ref={root} aria-label="stats: how big she got">
      {!unpinned && (
        <div className="pin">
          <div className="scene" tabIndex={0} aria-label="stats scoreboard. scroll">
            <div className="wall" aria-hidden="true"><div className="wallt" /></div>
            <div className="tint" aria-hidden="true"><i className="on" /><i /><i /><i /></div>
            <div className="scrim" aria-hidden="true" />
            <div className="pops" aria-hidden="true" />
            <div className="stage">
              <div className="shake">
                <div className="abs head">
                  <h2 aria-label={STAT_TITLE}>
                    {[...STAT_TITLE].map((c, k) => (c === ' ' ? <span className="sp" key={k} /> : <span key={k}><i style={{ ['--k' as string]: k }}>{c}</i></span>))}
                  </h2>
                  <div className="sname" aria-live="polite">
                    <span className="kick">step <b className="snum">1</b> / {STAT_STEPS.length}</span>
                    <div className="snw"><div className="sns">{STAT_STEPS.map((s) => <b key={s.name}>{s.name}</b>)}</div></div>
                  </div>
                </div>
                <div className="abs board" />
                <MascotSlot id="sm" w={150} h={290} label={<>3D<br />mascot</>} shot="full" />
                <span className="abs herhit" aria-hidden="true" />
                {mockup && <div className="abs say" aria-hidden="true"><em>pose</em><span /></div>}
                <div className="abs toast" role="status" />
                <nav className="abs rail" aria-label="stat steps">
                  {STAT_STEPS.map((s, k) => <button type="button" key={s.name} data-k={k}>{s.name}<i /></button>)}
                </nav>
              </div>
              <div className="fx" aria-hidden="true" />
            </div>
          </div>
          <div className="scrub">
            <span className="kick">scroll ↓</span>
            <div className="trk">
              <div className="ticks">{STAT_STEPS.slice(1).map((s) => <i key={s.name} />)}</div>
              <div className="fill" />
              <input type="range" min={0} max={1000} defaultValue={0} aria-label="scroll progress through the stats" />
            </div>
            <span className="keys"></span>
          </div>
        </div>
      )}
      <div className="mlist">
        <p className="kick">how big she got</p>
        <h2>{STAT_TITLE}</h2>
        <ol aria-label="stats">
          {STAT_STEPS.map((s) => (
            <li key={s.name} style={{ backgroundColor: "var(" + s.bg + ")" }}>
              <h3>{s.name}</h3>
              {s.items.map((it) => (
                <div className="row" key={it.label}>
                  <b>{it.exactValue != null ? it.exactValue.toLocaleString('en-US') : <>{fmt(it)}<em>{it.suffix}</em></>}</b>
                  <span>{it.label}{dtext(it) && <u className={it.deltaPct < 0 ? 'dn' : undefined}>{dtext(it)}{it.comparisonLabel ? ' ' + it.comparisonLabel : ''}{it.deltaPct < 0 ? ' · ' + STAT_GONE : ''}</u>}</span>
                </div>
              ))}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
