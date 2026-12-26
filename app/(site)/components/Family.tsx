'use client'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { FAMILY, type Personality } from '../content/family'
import Chibi from './Chibi'
import MascotSlot from './MascotSlot'
import { FAMILY_OUTFITS } from '../mascot/models'
import { warmModel } from '../mascot/warm'
import { gagPose } from '../mascot/flags'
import type { Pose } from '../mascot/director'
import { useSectionIn } from '../lib/useSectionIn'
import { thumb } from '../lib/thumb'
import '../styles/sections/avatars.css'

/** Which box the chibi lives in: lie/peek on the photo grid, the rest on the info box. */
const ON_PHOTOS: Personality[] = ['lie', 'peek']

/** Tiles in the sheet grid; the rest of her gallery lives in the manifest. */
const SHOWN = 6

/** Members with a cut-out in public/images/family/cut. */
const CUT = ['Scarlet', 'Shiro', 'Sakura', 'Kurumi']

export default function Family() {
  const [sel, setSel] = useState<number | null>(null)
  const [outfit, setOutfit] = useState<Record<string, number>>({}) // member name -> index into her outfits
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set()) // members whose sheet photos may load (hovered, focused or opened)
  const see = (name: string) => setSeen((s) => (s.has(name) ? s : new Set(s).add(name)))
  const root = useRef<HTMLElement>(null)
  const [hint, setHint] = useState(false) // "drag to turn her": shown until the first drag ever
  useEffect(() => { try { setHint(!localStorage.getItem('rk-turned')) } catch {} }, [])
  useSectionIn(root) // data-in: the strips rise (avatars.css)
  const open = sel !== null
  // her sheet is open: her 3D figure plays her own pose (famShiro, famSakura... set in /lab/anim > Family)
  useEffect(() => {
    if (sel === null) return
    const name = FAMILY[sel].name
    if (FAMILY_OUTFITS[name]) gagPose('family:open', `fam${name}` as Pose)
    return () => gagPose('family:open', 'idle')
  }, [sel])

  // drag sideways on the open figure = turn her around (data-uyaw on her slot, read by the stage); no on-screen controls
  const turn = (e: React.PointerEvent<HTMLDivElement>, name: string) => {
    const slot = document.getElementById(`fam-${name}`)
    if (!slot) return
    const box = e.currentTarget
    let x = e.clientX
    let moved = 0
    box.setPointerCapture(e.pointerId)
    const mv = (ev: PointerEvent) => {
      const d = ev.clientX - x
      x = ev.clientX
      moved += Math.abs(d)
      slot.dataset.uyaw = String((Number(slot.dataset.uyaw) || 0) + d * 0.6)
      if (moved > 12 && hint) { setHint(false); try { localStorage.setItem('rk-turned', '1') } catch {} }
    }
    const up = () => { box.removeEventListener('pointermove', mv); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up) }
    box.addEventListener('pointermove', mv)
    box.addEventListener('pointerup', up)
    box.addEventListener('pointercancel', up)
  }

  const pick = (i: number) => {
    if (open) return
    see(FAMILY[i].name)
    setSel(i)
  }
  const key = (e: KeyboardEvent, i: number) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      pick(i)
    }
  }

  return (
    <section id="avatars" ref={root} className={open ? 'open' : undefined} style={{ '--n': FAMILY.length } as CSSProperties}>
      <div className="pin">
      <span className="label glass">the family</span>
      {FAMILY.map((m, i) => {
        const n = i + 1
        const onPhotos = ON_PHOTOS.includes(m.personality)
        const outfits = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_MASCOT !== '0'
          ? FAMILY_OUTFITS[m.name]
          : undefined
        const cur = outfits ? outfits[Math.min(outfit[m.name] ?? 0, outfits.length - 1)] : undefined
        // only the open sheet asks for a 3D mini (of the outfit on show): the stage keeps one alive at a time
        const chibi = outfits ? <Chibi name={m.name} personality={m.personality} mini={cur && sel === i ? cur.slug : undefined} /> : null // no avatar yet (Ruby, Kurumi): no empty capsule
        const tag = !outfits ? null : (
          <span className="cbtag">
            <b>mini {m.name}</b> · {m.habit} · <i>(3D chibi, click her)</i>
          </span>
        )
        return (
          <div
            key={m.name}
            className={sel === i ? 'fc sel' : 'fc'}
            style={{ '--c': `var(--${m.color === 'rose' ? 'rose' : 'fam-' + m.color})`, '--i': i } as CSSProperties}
            onClick={() => pick(i)}
            onPointerEnter={() => { see(m.name); if (outfits) warmModel(cur!.slug) }} /* start building her model before the click */
            onFocus={() => { see(m.name); if (outfits) warmModel(cur!.slug) }}
            onKeyDown={(e) => key(e, i)}
            role={open ? undefined : 'button'}
            tabIndex={open ? -1 : 0}
          >
            <span className="big">0{n}</span>
            <span className="nm">{m.name}</span>
            <span className="no">No.0{n}</span>
            <div className={sel === i && cur ? 'who turnable' : 'who'} onPointerDown={sel === i && cur ? (e) => turn(e, m.name) : undefined}>
              {cur && sel === i && hint && <span className="turnhint" aria-hidden>↔ drag to turn</span>}
              {cur && sel === i ? (
                // only the open sheet owns a slot: the stage draws one figure at a time
                <MascotSlot id={`fam-${m.name}`} w={300} h={620} shot="full" model={cur.slug} className="fm" label="" />
              ) : CUT.includes(m.name) ? (
                // uniform cut-out (tools/gen-family-cutouts.mjs) until her 3D model takes the slot
                <img className="cut" src={`/images/family/cut/${m.name.toLowerCase()}.webp`} width={600} height={1200} alt="" loading="lazy" decoding="async" draggable={false} />
              ) : (
                <div className="cap3">
                  3D model
                  <br />
                  {m.name}
                </div>
              )}
            </div>
            <div className="sheet" aria-hidden={sel !== i} inert={sel !== i}>
              <button
                className="x glass"
                onClick={(e) => {
                  e.stopPropagation()
                  setSel(null)
                }}
              >
                close ✕
              </button>
              <h3 aria-level={2}>{m.name}</h3>
              {outfits && (
                <div className="outf" role="group" aria-label={`${m.name}'s outfits`}>
                  <span className="lb">outfits</span>
                  {outfits.map((o, k) => (
                    <button
                      key={o.slug}
                      className={o.slug === cur?.slug ? 'glass on' : 'glass'}
                      aria-pressed={o.slug === cur?.slug}
                      onClick={(e) => {
                        e.stopPropagation()
                        setOutfit((v) => ({ ...v, [m.name]: k }))
                      }}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="info glass">
                <dl>
                  <dt>Height</dt>
                  <dd>{m.height}</dd>
                  <dt>Age</dt>
                  <dd>{m.age}</dd>
                  <dt>Likes</dt>
                  <dd>{m.likes}</dd>
                </dl>
                <p>{m.story}</p>
                {!onPhotos && chibi}
              </div>
              <div className="ph">
                {m.photos.slice(0, SHOWN).map((p) => (
                  <i key={p.src}>
                    {seen.has(m.name) && <img src={p.src} srcSet={`${thumb(p.src)} 480w, ${p.src} 1280w`} sizes="(max-width:767px) 60vw, 24vw" width={p.w} height={p.h} alt="" loading="lazy" decoding="async" draggable={false} />}
                  </i>
                ))}
                {onPhotos && chibi}
                {tag}
              </div>
            </div>
          </div>
        )
      })}
      </div>
    </section>
  )
}
