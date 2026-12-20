'use client'
// Shared bits for the product section: the price odometer, the light
// extras picker, the running total and the "request" hand-off to the order room.
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react'
import {
  Lightning, Waves, HandHeart, Drop, Heart, IdentificationBadge, Sticker, Smiley, Wind, PersonSimpleWalk, Sun, Palette,
  SpeakerHigh, Vibrate, Plug, IceCream, TShirt, Aperture, Scissors, FolderOpen, Sparkle, Check, Plus, X, Gift, Path,
  type IconProps,
} from '@phosphor-icons/react'
import { autoDiscount } from '../../../../lib/commissions/promos'
import { artList } from '../../../../(site)/content/art'
import { eur } from '../links'
import { setPose, say } from '../kit'
import type { Cfg, Product } from '../cine2'

export const PICS = artList(7)
export type Extra = { id: string; label: string; priceCents: number; skipLine?: boolean; group?: string; note?: string }
type Icon = ComponentType<IconProps>

// same mapping as the order form's extras picker (Extras.tsx), so an extra wears the same icon in both
const BY_ID: Record<string, Icon> = {
  'skip-the-line': Lightning, marshmallow: Waves, nadesystem: HandHeart, purupurupudding: Drop, realkisssystem: Heart,
  nameplate: IdentificationBadge, 'custom-icons': Sticker, 'dynamic-face-expression': Smiley, 'physbone-hair-tuning': Wind,
  'gogo-loco': PersonSimpleWalk, 'pcss-lighting': Sun, 'skin-shading': Palette, pcs: SpeakerHigh, vibrators: Vibrate, sps: Plug,
  'wholesome-lollipop': IceCream, 'second-outfit': TShirt, 'raw-files': Aperture, 'a-second-cut': Scissors, 'project-files': FolderOpen,
}
const BY_WORD: [RegExp, Icon][] = [[/outfit|cloth/i, TShirt], [/file|raw/i, FolderOpen], [/cut|edit/i, Scissors], [/sound|audio/i, SpeakerHigh], [/light/i, Sun], [/hair/i, Wind], [/face|express/i, Smiley], [/icon/i, Sticker]]
export const iconOf = (e: Extra): Icon => BY_ID[e.id] ?? BY_WORD.find(([r]) => r.test(e.label))?.[1] ?? Sparkle
// the ones people pick most; anything else fills in, never the after-dark group up front
const POPULAR = ['skip-the-line', 'marshmallow', 'gogo-loco', 'physbone-hair-tuning', 'pcss-lighting', 'second-outfit', 'raw-files', 'a-second-cut', 'project-files']
export function popular(xs: Extra[], n: number): Extra[] {
  const top = POPULAR.map((id) => xs.find((x) => x.id === id)).filter((x): x is Extra => !!x)
  const rest = xs.filter((x) => !top.includes(x) && x.group !== 'nsfw')
  return [...top, ...rest].slice(0, n)
}
export const extrasOf = (cfg: Cfg, key: string): Extra[] => (cfg.config.types.find((t) => t.key === key)?.extras ?? []) as Extra[]
export const plus = (c: number) => (c === 0 ? 'free' : `+€${eur(c)}`)
export const article = (name: string) => (/^[aeiou]/i.test(name) ? 'an' : 'a')

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const narrow = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 767px)').matches

/**
 * Scroll-speed-proof visibility. `on` follows the viewport (a sliver is enough: her pose, the photo
 * cycle); `dealt` latches the first time any of it shows and never goes back, so a fast flick can
 * not leave the entrance half played. `armed` is only set when the section mounted below the fold:
 * a section that is already on screen (deep link to #order) skips the hidden start state entirely.
 */
export function useInView<T extends HTMLElement>(margin = '0px 0px -8% 0px') {
  const ref = useRef<T>(null)
  const [on, setOn] = useState(false)
  const [dealt, setDealt] = useState(false)
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.getBoundingClientRect().top > innerHeight && !reduced()) setArmed(true)
    const io = new IntersectionObserver(([e]) => { setOn(e.isIntersecting); if (e.isIntersecting) setDealt(true) }, { rootMargin: margin, threshold: 0 })
    io.observe(el)
    return () => io.disconnect()
  }, [margin])
  return { ref, on, dealt, armed }
}

/** the picked product, its extras and the live total */
export function useShop(products: Product[], cfg: Cfg) {
  const [k, setK] = useState(0)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const p = products[Math.min(k, products.length - 1)]
  const xs = p ? extrasOf(cfg, p.key) : []
  const mine = (p && picked[p.key]) ?? []
  const base = p ? Math.round((p.was ?? p.price) * 100) : 0
  const gross = base + xs.filter((x) => mine.includes(x.id)).reduce((s, x) => s + x.priceCents, 0)
  const total = p ? gross - (autoDiscount(cfg.config.promos ?? [], p.key, gross, Date.now() + cfg.offset)?.cents ?? 0) : 0
  const toggle = (id: string) => {
    if (!p) return
    const on = mine.includes(id)
    const x = xs.find((e) => e.id === id)
    setPicked((m) => ({ ...m, [p.key]: on ? mine.filter((i) => i !== id) : [...mine, id] }))
    say(on ? 'okay, without' : x ? `${plus(x.priceCents)}, noted ♡` : 'noted ♡')
  }
  const pick = (n: number) => {
    if (n === k || !products[n]) return
    setK(n)
    setPose(products[n].pose)
    say(products[n].line)
  }
  return { k, p, pick, xs, mine, toggle, total, gross, base }
}

/** hands the type to the order room, exactly like the old "request a ..." button */
export function request(p: Product, e?: React.MouseEvent) {
  e?.preventDefault()
  window.dispatchEvent(new CustomEvent('ck:request', { detail: { type: p.key } }))
}

/** a price on rolling digit wheels: each digit column slides to its number */
export function Odo({ cents, className, pre }: { cents: number; className?: string; pre?: ReactNode }) {
  const s = eur(cents)
  return (
    <span className={`cpx-odo ${className ?? ''}`} aria-label={`€${s}`} role="text">
      {pre}
      <span aria-hidden="true" className="cur">€</span>
      {[...s].map((ch, i) => /\d/.test(ch)
        ? <span key={`${s.length}-${i}`} className="dg" aria-hidden="true"><span style={{ '--d': +ch } as CSSProperties}>{'0123456789'.split('').map((n) => <i key={n}>{n}</i>)}</span></span>
        : <span key={`${s.length}-${i}`} className="sep" aria-hidden="true">{ch}</span>)}
    </span>
  )
}

/** a few popular extras as loose icons, the rest folded behind "+n more" */
export function ExtrasLite({ xs, mine, toggle, n = 5, className }: { xs: Extra[]; mine: string[]; toggle: (id: string) => void; n?: number; className?: string }) {
  const [all, setAll] = useState(false)
  const top = popular(xs, n)
  const more = xs.length - top.length
  const [pop, setPop] = useState<{ id: string; t: number } | null>(null)
  const hit = (x: Extra) => { toggle(x.id); if (!mine.includes(x.id)) setPop({ id: x.id, t: Date.now() }) }
  useEffect(() => { setAll(false) }, [xs])
  if (!xs.length) return null
  const btn = (x: Extra, i: number, big: boolean) => {
    const I = iconOf(x)
    const on = mine.includes(x.id)
    return (
      <button key={x.id} type="button" className={`xl ${on ? 'on' : ''} ${big ? 'big' : ''} ${x.group === 'nsfw' ? 'nsfw' : ''}`} aria-pressed={on} onClick={() => hit(x)} style={{ '--i': i } as CSSProperties}>
        <I weight={on ? 'fill' : 'regular'} aria-hidden="true" />
        <span className="tip" role="tooltip"><b>{x.label.toLowerCase()}</b><em>{plus(x.priceCents)}</em>{x.note && <small>{x.note}</small>}</span>
        {on && <Check className="ok" weight="bold" aria-hidden="true" />}
        {pop?.id === x.id && <span key={pop.t} className="fly" aria-hidden="true">{plus(x.priceCents)}</span>}
        <span className="sr">{x.label} {plus(x.priceCents)}</span>
      </button>
    )
  }
  const groups = [...new Set(xs.map((x) => x.group ?? ''))]
  return (
    <div className={`cpx-xl ${all ? 'all' : ''} ${className ?? ''}`}>
      <div className="row">
        {top.map((x, i) => btn(x, i, true))}
        {more > 0 && (
          <button type="button" className="more" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? <X weight="bold" aria-hidden="true" /> : <Plus weight="bold" aria-hidden="true" />}<span>{all ? 'fold' : `${more} more`}</span>
          </button>
        )}
      </div>
      {all && (
        <div className="drawer">
          {groups.map((g) => (
            <div key={g || 'loose'} className={`grp g-${g || 'loose'}`}>
              {g && <span className="gname">{g === 'nsfw' ? 'after dark · 18+' : g === 'sfw' ? 'the cute stuff' : g}</span>}
              <div className="xchips">
                {xs.filter((x) => (x.group ?? '') === g && !top.includes(x)).map((x, i) => {
                  const I = iconOf(x)
                  const on = mine.includes(x.id)
                  return (
                    <button key={x.id} type="button" className={`xc ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => hit(x)} style={{ '--i': i } as CSSProperties} title={x.note}>
                      <I weight={on ? 'fill' : 'regular'} aria-hidden="true" />{x.label.toLowerCase()}<em>{plus(x.priceCents)}</em>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const PEEK: { id: 'get' | 'need' | 'how'; label: string; I: Icon }[] = [
  { id: 'get', label: 'you get', I: Gift },
  { id: 'need', label: 'i need', I: HandHeart },
  { id: 'how', label: 'how it goes', I: Path },
]
/** what is inside, one list at a time behind three small tabs */
export function Peek({ p, className, start = 'get' }: { p: Product; className?: string; start?: 'get' | 'need' | 'how' }) {
  const [t, setT] = useState<'get' | 'need' | 'how'>(start)
  useEffect(() => { setT(start) }, [p.key, start])
  const tabs = PEEK.filter((x) => (x.id === 'get' ? p.includes : x.id === 'need' ? p.need : p.steps).length)
  if (!tabs.length) return null
  return (
    <div className={`cpx-peek ${className ?? ''}`} data-t={t}>
      <div className="tabs" role="tablist">
        {tabs.map(({ id, label, I }) => (
          <button key={id} type="button" role="tab" aria-selected={t === id} className={t === id ? 'on' : ''} onClick={() => setT(id)} onMouseEnter={() => setT(id)}>
            <I weight={t === id ? 'fill' : 'regular'} aria-hidden="true" /><span>{label}</span>
          </button>
        ))}
      </div>
      <div className="list" role="tabpanel" key={p.key + t}>
        {t === 'how'
          ? <ol className="how">{p.steps.map(([d, s], i) => <li key={d} style={{ '--i': i } as CSSProperties}><b>{d}</b>{s}</li>)}</ol>
          : <ul>{(t === 'get' ? p.includes : p.need).map((x, i) => <li key={x} style={{ '--i': i } as CSSProperties}>{x}</li>)}</ul>}
      </div>
    </div>
  )
}

/** pointer tilt as css vars (--rx, --ry, --mx, --my); off for touch and reduced motion */
export function useTilt<T extends HTMLElement>(max = 8) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || reduced() || !matchMedia('(hover: hover)').matches) return
    let raf = 0
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--ry', `${(x * max).toFixed(2)}deg`); el.style.setProperty('--rx', `${(-y * max).toFixed(2)}deg`)
        el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`); el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`)
      })
    }
    const out = () => { cancelAnimationFrame(raf); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg') }
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', out)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); cancelAnimationFrame(raf) }
  }, [max])
  return ref
}

/** cycles a product's photos while it is the one showing */
export function usePic(len: number, on: boolean, ms = 3200) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (!on || len < 2 || reduced()) return
    const t = setInterval(() => setI((v) => v + 1), ms)
    return () => clearInterval(t)
  }, [on, len, ms])
  return i % Math.max(1, len)
}
