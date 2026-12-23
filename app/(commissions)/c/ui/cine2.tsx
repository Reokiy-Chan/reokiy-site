'use client'
// Products in depth, her desk with your order on the monitor, and the footer.
import { openTerms } from './TermsSheet'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { usePin, useSeen, setPose, say, STEPS, type Pose } from './kit'
import { autoDiscount, discountedPrice } from '../../../lib/commissions/promos'
import { ModelSlot, type Avatar } from './cine'
import { sniff, useBooth, useBoothCents, eur } from './links'
import FieldInput from './FieldInput'
import Gate from './Gate'
import Extras from './Extras'
import When from './When'
import Idea from './Idea'
import Refs from './Refs'
import { termsRead } from './terms'
import ProductsStage from './products'
import { BookOpenText, LockSimple, CheckCircle, SkipForward } from '@phosphor-icons/react'
import type { GateInfo } from '../../../lib/commissions/queue'
import { canReach, priceLines, totalCents, ideaBoothIds, defaultValues, emptyDraft, ideaMissing } from '../../../lib/commissions/price'
import type { Draft, Field, Line, Opt, Promo, ShopConfig, TypeConfig } from '../../../lib/commissions/types'

import { artList } from '../../../(site)/content/art'
import './cine2.css'
import './orderform.css'


const PICS = artList(7)
const ALLP = PICS
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* ------------------------------------------------------------------ */
/* PRODUCTS: one at a time, everything it includes                     */
/* ------------------------------------------------------------------ */
export type Product = {
  key: string; name: string; price: number; was?: number; from: boolean; how: string; time: string; pitch: string
  includes: string[]; need: string[]; steps: [string, string][]; addons: [string, number][]; good: string[]; pics: number[]; pose: Pose; line: string
}
// static copy per type key; name, price, time and extras are overridden from the shop config
const COPY: Product[] = [
  {
    key: 'photo', name: 'photo set', price: 25, from: false, how: 'fixed price', time: 'about a week',
    pitch: 'five shots of you, lit and posed by hand, in your world or one of mine.',
    includes: ['5 edited shots in 4k', 'two worlds to choose from', 'lighting and posing by me', 'two rounds of changes'],
    need: ['your avatar, public or shared', 'a mood or a few references', 'your world, if you have one'],
    steps: [['day 1', 'we plan the shoot'], ['day 3', 'the session in vrchat'], ['day 6', 'edits and your preview']],
    addons: [['skip the line', 15], ['second outfit', 8], ['raw files', 6]],
    good: ['profile pics', 'banners', 'a memory of you two'], pics: [2, 4, 6], pose: 'waveHero', line: 'photos? my favourite ♡',
  },
  {
    key: 'edit', name: 'custom avatar', price: 40, from: true, how: 'quote after review', time: 'about 10 days',
    pitch: 'an avatar built from scratch on a base you pick: outfits, toggles, shaders, all of it just how you pictured it.',
    includes: ['built from scratch on your base', 'outfits and toggles', 'shaders and materials', 'the unity package, ready to upload'],
    need: ['the base you picked (and its license)', 'references of your look', 'the outfits you want'],
    steps: [['day 1', 'we go over your idea, i quote'], ['day 2', 'i build it'], ['day 5', 'tested in vrchat, preview']],
    addons: [['skip the line', 15], ['test session together', 10], ['priority fixes for a month', 12]],
    good: ['a brand new you', 'a character of your own', 'quest versions'], pics: [1, 3, 5], pose: 'magnifier', line: 'from scratch? yes ♡',
  },
  {
    key: 'video', name: 'custom video', price: 60, from: false, how: 'fixed price', time: '2 to 3 weeks',
    pitch: '15 to 60 seconds of you, planned, shot and cut like a little film.',
    includes: ['15 to 60 s in 4k', 'script and shots planned together', 'music and sound design', 'vertical and horizontal cuts'],
    need: ['your avatar', 'an idea or a script', 'music you like'],
    steps: [['day 1', 'script and storyboard'], ['week 1', 'shooting'], ['week 2', 'the edit and your preview']],
    addons: [['skip the line', 25], ['a second cut', 10], ['project files', 12]],
    good: ['tiktoks', 'birthday surprises', 'your channel intro'], pics: [0, 2, 3], pose: 'sitWave', line: 'action ♡',
  },
]
// a type the owner added has no written copy yet: it still shows, with its own numbers
const GENERIC: Product = { key: '', name: '', price: 0, from: false, how: '', time: '', pitch: 'tell me what you have in mind and we make it together.', includes: [], need: [], steps: [], addons: [], good: [], pics: [2, 4, 6], pose: 'waveHero', line: 'something new ♡' }
const ProductsCtx = createContext<Product[]>(COPY)
export const ProductsProvider = ProductsCtx.Provider
const useProducts = () => useContext(ProductsCtx)
/** the config's types merged over the static copy, in config order */
export function buildProducts(types: TypeConfig[], promos: Promo[] = [], now = Date.now()): Product[] {
  return types.map((t) => {
    const c = COPY.find((x) => x.key === t.key) ?? { ...GENERIC, key: t.key }
    const d = discountedPrice(promos, t.key, t.baseCents, now)
    return { ...c, name: t.name, price: (d ? d.to : t.baseCents) / 100, was: d ? d.was / 100 : undefined, from: t.pricing === 'quote', how: t.pricing === 'quote' ? 'quote after review' : 'fixed price', time: t.time, addons: t.extras.map((e): [string, number] => [e.label, e.priceCents / 100]) }
  })
}
export function Products() {
  return <ProductsStage products={useProducts()} cfg={useCfg()} />
}

/* ------------------------------------------------------------------ */
/* CONFIGURATOR: the real order form. Here she fills it in as you      */
/* scroll; the same component is the order flow on the real site.      */
/* It renders the shop config's steps, so the owner's edits show up.   */
/* ------------------------------------------------------------------ */
export type ClientInfo = { id: string; name: string; avatar: string | null }
export type Cfg = { config: ShopConfig; client: ClientInfo | null; estimates: Record<string, number>; offset: number }
const CfgCtx = createContext<Cfg | null>(null)
export const ConfigProvider = CfgCtx.Provider
export const useCfg = () => useContext(CfgCtx) as Cfg

const DISCORD = 'M20 4.5a17 17 0 0 0-4.3-1.3l-.5 1a16 16 0 0 0-4.4 0l-.5-1A17 17 0 0 0 6 4.5C3.3 8.6 2.5 12.6 2.9 16.5a17 17 0 0 0 5.2 2.6l1.1-1.8-1.7-.8.4-.3a12 12 0 0 0 10.2 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.5-4.5-.8-8.5-3.1-12zM9.3 14.1c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm5.4 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z'
const typeOf = (cfg: ShopConfig, d: Draft) => cfg.types.find((t) => t.key === d.type)
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
/** booth ids that are priced: pasted in the idea or in a priced field */
function boothIdsOf(cfg: ShopConfig, d: Draft): string[] {
  const t = typeOf(cfg, d)
  const ids = new Set<string>()
  for (const f of t?.steps.flatMap((s) => s.fields) ?? []) {
    if (!f.boothPriced) continue
    ideaBoothIds(d.idea).forEach((x) => ids.add(x))
    for (const u of list(d.values[f.id])) { const l = sniff(u); if (l?.kind === 'booth' && l.id) ids.add(l.id) }
  }
  return [...ids]
}
/** the step names, which change with the type */
export const stepNames = (cfg: ShopConfig, d: Draft) => ['type', 'your idea', ...(typeOf(cfg, d)?.steps.map((s) => s.title) ?? ['details']), 'references', 'extras', 'when', 'send']
/** a priced multi field (the model options) is shown as tiles on the extras step, not on its own step */
const asTiles = (f: Field) => f.kind === 'multi' && !!f.options?.some((o) => o.priceCents)
/** why step k cannot be left forward yet, or null. The price module's canReach plus the avatar checklist's must-haves */
export function blockReason(cfg: ShopConfig, d: Draft, k: number): string | null {
  const t = typeOf(cfg, d)
  if (k === 0) return t ? null : 'pick what we’re making first'
  if (k === 1) {
    if (!d.idea.trim()) return 'tell her a little about it first'
    const miss = ideaMissing(t, d.idea)
    return miss.length ? `fill in ${miss.join(' and ')} to go on` : null
  }
  const s = t?.steps[k - 2]
  if (s && !canReach(cfg, d, k + 1)) {
    const f = s.fields.find((x) => x.required && (d.values[x.id] === undefined || d.values[x.id] === ''))
    return f ? `${f.label} is needed to go on` : 'something here is not right yet'
  }
  return null
}
/** can she be on step k: every earlier step passes */
export const reach = (cfg: ShopConfig, d: Draft, k: number) => canReach(cfg, d, k) && Array.from({ length: k }, (_, i) => i).every((i) => blockReason(cfg, d, i) === null)
export type Sent = { number: number; spot: string }
export type SendState = { onSend: () => void; busy: boolean; error: string }

export function Configurator({ d, step, set, pressing, go, sent, send, nudge = 0 }: { d: Draft; step: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean; go?: (k: number) => void; sent?: Sent; send?: SendState; nudge?: number }) {
  const { config } = useCfg()
  const steps = stepNames(config, d)
  // a discount code: asked of the server whenever the code or what it is applied to changes
  const [codeLine, setCodeLine] = useState<Line | null>(null)
  const [codeMsg, setCodeMsg] = useState('')
  const [codeState, setCodeState] = useState<'idle' | 'checking' | 'ok' | 'bad'>('idle')
  const priced = JSON.stringify({ ...d, adult: 0, terms: 0, rights: 0 })
  useEffect(() => {
    if (!set || !d.code || !d.type) { setCodeLine(null); setCodeMsg(''); setCodeState('idle'); return }
    setCodeState('checking'); setCodeMsg('')
    const t = setTimeout(() => {
      fetch('/api/c/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
        .then((r) => r.json()).then((j) => { setCodeLine(j.line ?? null); setCodeState(j.line ? 'ok' : 'bad'); setCodeMsg(j.line ? '' : j.error === 'Too many tries, wait a few minutes' || j.error === 'Too many requests' ? 'too many tries, wait a few minutes' : j.error === 'used' ? 'that code was already used' : j.error === 'wrong_type' ? 'that code is for another kind of commission' : 'that code does not exist') })
        .catch(() => { setCodeState('bad'); setCodeMsg('could not check the code, try again') })
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced])
  // step changes play out: the old step slides away (toward where you came from), then the new one comes in
  const [shown, setShown] = useState(step)
  const [phase, setPhase] = useState<'in' | 'out'>('in')
  const [dir, setDir] = useState<1 | -1>(1)
  useEffect(() => {
    if (step === shown) return
    setDir(step > shown ? 1 : -1)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(step); return }
    setPhase('out')
    const t = setTimeout(() => { setShown(step); setPhase('in') }, 170)
    return () => clearTimeout(t)
  }, [step, shown])
  // the pane's height follows its content smoothly instead of jumping
  const pane = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = inner.current, p = pane.current
    if (!el || !p) return
    const pad = () => { const c = getComputedStyle(p); return parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) }
    const ro = new ResizeObserver(() => setH(Math.ceil(el.offsetHeight + pad())))
    ro.observe(el)
    return () => ro.disconnect()
  }, [shown, sent])
  // a blocked "next": what is missing wiggles, softly
  useEffect(() => {
    if (!nudge || !pane.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const els = [...pane.current.querySelectorAll<HTMLElement>('.need, .req')]
    els[0]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    els.forEach((e, i) => e.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 480, delay: i * 60, easing: 'cubic-bezier(.34,1.56,.64,1)' }))
  }, [nudge])
  const progress = sent ? 1 : step / Math.max(1, steps.length - 1)
  return (
    <div className="cfg" data-step={step}>
      <span className="cfgprog" aria-hidden="true"><i style={{ transform: `scaleX(${progress})` }} /></span>
      <ol className="rail" style={{ '--prog': progress } as React.CSSProperties}>
        {steps.map((s, k) => {
          const locked = !reach(config, d, k)
          const click = set && go && !locked && k !== step
          return (
            <li key={s + k} className={`${k < step || sent ? 'done' : k === step ? 'now' : ''} ${locked ? 'locked' : ''}`} onClick={click ? () => go(k) : undefined} role={click ? 'button' : undefined} tabIndex={click ? 0 : undefined} onKeyDown={click ? (e) => { if (e.key === 'Enter') go(k) } : undefined}>
              <i>{locked ? <svg viewBox="0 0 24 24" aria-label="locked"><path d="M7 11V8a5 5 0 0 1 10 0v3h1.5v10h-13V11zm2 0h6V8a3 3 0 0 0-6 0z" /></svg> : k < step || sent ? '✓' : k + 1}</i>{s}
            </li>
          )
        })}
      </ol>
      <div className="pane" ref={pane} style={h ? { height: h } : undefined}>
        <div ref={inner} key={sent ? 'sent' : shown} className={`pin ${phase} ${dir > 0 ? 'fwd' : 'back'}`}>
          {sent ? (
            <div className="sent">
              <span className="kick">request sent</span>
              <b>#{String(sent.number).padStart(4, '0')}</b>
              <p>you&apos;re in! your spot is below. the shop bot also sends it to your discord dms, along with every update (if you do not get it, open your dms to server members).</p>
              <span className="spot">{sent.spot}</span>
            </div>
          ) : <StepBody d={d} k={shown} set={set} pressing={pressing} send={send} codeMsg={codeMsg} codeState={codeState} codeOff={codeLine ? -codeLine.cents : 0} />}
        </div>
      </div>
      <OrderSum d={d} extra={codeLine ? [codeLine] : []} />
    </div>
  )
}

/** one step of the form: the configurator shows one at a time */
export function StepBody({ d, k, set, pressing, review, send, codeMsg, codeState = 'idle', codeOff = 0 }: { d: Draft; k: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean; review?: boolean; send?: SendState; codeMsg?: string; codeState?: 'idle' | 'checking' | 'ok' | 'bad'; codeOff?: number }) {
  const { config, client, estimates, offset } = useCfg()
  const PRODUCTS = useProducts()
  const t = typeOf(config, d)
  const n = t?.steps.length ?? 1
  const ro = !set
  const upd = (f: (d: Draft) => Draft) => set?.(f)
  const setVal = (id: string, v: unknown) => upd((x) => ({ ...x, values: { ...x.values, [id]: v } }))
  const boothy = !!t?.steps.some((s) => s.fields.some((f) => f.boothPriced))
  // the terms gate: sending needs the terms read to the end on this device (the tos page marks it).
  // checked again whenever you come back to this tab, so the box unlocks without reloading the draft
  const [read, setRead] = useState(false)
  useEffect(() => {
    const check = () => setRead(termsRead())
    check()
    const vis = () => { if (document.visibilityState === 'visible') check() }
    addEventListener('focus', check); addEventListener('storage', check); addEventListener('pageshow', check); document.addEventListener('visibilitychange', vis)
    return () => { removeEventListener('focus', check); removeEventListener('storage', check); removeEventListener('pageshow', check); document.removeEventListener('visibilitychange', vis) }
  }, [])
  if (k === 0 && set && !client) return (
    <>
      <h4>sign in to start</h4>
      <p className="note">your draft is saved to your account, so you can pick it up on any device.</p>
      <a className="send" href="/api/auth/discord/login?returnTo=/c%3Forder">
        <svg viewBox="0 0 24 24"><path d={DISCORD} /></svg>
        sign in with discord
      </a>
    </>
  )
  if (k === 0) return (
    <>
      <h4>what are we making?</h4>
      <div className="types">
        {PRODUCTS.map((x, i) => (
          <button key={x.key} disabled={ro} className={d.type === x.key ? 'on' : ''} onClick={() => upd((v) => { const nt = config.types.find((y) => y.key === x.key); return v.type === x.key || !nt ? v : { ...v, type: x.key, values: defaultValues(nt), extras: [] } })} data-k={i}>
            <i style={{ backgroundImage: `url(${PICS[x.pics[0]]})` }} />
            <b>{x.name}</b><small>{x.from ? 'from ' : ''}€{x.price} · {x.time}</small>
          </button>
        ))}
      </div>
    </>
  )
  if (k === 1) return <Idea idea={d.idea} onChange={(v) => upd((x) => ({ ...x, idea: v }))} readOnly={ro} avatar={t?.key === 'edit'} boothy={boothy} base={typeof d.values.base === 'string' && !!d.values.base} />
  const mid = t?.steps[k - 2]
  if (k >= 2 && k < n + 2) {
    const fs = (mid?.fields ?? []).filter((f) => !asTiles(f) && (!f.showIf || d.values[f.showIf.id] === f.showIf.is))
    const out: ReactNode[] = []
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i]
      const row = (g: Field) => <FieldInput key={g.id} field={g} value={d.values[g.id]} onChange={(v) => setVal(g.id, v)} readOnly={ro} idea={d.idea} />
      const nx = fs[i + 1]
      if (f.kind === 'number' && nx?.look === 'ratio') { out.push(<div key={f.id} className="two">{row(f)}{row(nx)}</div>); i++ } else out.push(row(f))
    }
    return <><h4>{mid?.title}</h4>{out}</>
  }
  if (k === n + 2) return (
    <>
      <h4>show me what you like</h4>
      <Refs refs={d.refs} readOnly={ro} signedIn={!!client} demoSrc={(i) => ALLP[(i * 3 + 1) % ALLP.length]}
        onChange={(f) => upd((x) => ({ ...x, refs: f(x.refs) }))}
        onLink={(u) => upd((x) => (x.idea.includes(u) ? x : { ...x, idea: `${x.idea.replace(/\s+$/, '')}${x.idea.trim() ? '\n' : ''}reference: ${u}` }))} />
    </>
  )
  const est = t ? estimates[t.key] ?? 7 : 7
  const skip = t?.extras.find((e) => e.skipLine)
  if (k === n + 3) {
    // the model's priced options join the extras as their own group; d.values[field] stays where they live
    const tf = (t?.steps.flatMap((s) => s.fields) ?? []).filter(asTiles)
    const tiles = [
      ...tf.flatMap((f) => (f.options ?? []).map((o) => ({ id: `${f.id}:${o.id}`, label: o.label, priceCents: o.priceCents ?? 0, group: f.id, note: o.sub }))),
      ...(t?.extras ?? []),
    ]
    const picked = [...tf.flatMap((f) => list(d.values[f.id]).map((v) => `${f.id}:${v}`)), ...d.extras]
    const pick = (ids: string[]) => upd((x) => {
      const values = { ...x.values }
      for (const f of tf) values[f.id] = ids.filter((id) => id.startsWith(`${f.id}:`)).map((id) => id.slice(f.id.length + 1))
      return { ...x, values, extras: ids.filter((id) => !tf.some((f) => id.startsWith(`${f.id}:`))) }
    })
    return (
      <>
        <h4>extras</h4>
        <Extras extras={tiles} picked={picked} readOnly={ro} onChange={pick} />
      </>
    )
  }
  if (k === n + 4) {
    const need = d.date ? Date.parse(d.date + 'T23:59:59') : NaN
    const tooSoon = Number.isFinite(need) && need - Date.now() < est * 86400000
    return (
      <>
        <h4>{t?.key === 'edit' ? 'when do you want the avi done?' : 'when do you need it?'}</h4>
        <p className="note whennote">optional. she usually needs about {est} days{t ? ` for ${t.name}` : ''}, and dates sooner than that are marked.</p>
        <When value={d.date} readOnly={ro} est={est} label={t?.key === 'edit' ? 'avi done by' : 'need it by'} onChange={(v) => upd((x) => ({ ...x, date: v }))}>
          {tooSoon && (
            <div className="warn rushnote">
              <span>that&apos;s sooner than the usual {est} days.</span>
              {skip && !d.extras.includes(skip.id) && !ro && <button type="button" onClick={() => upd((x) => ({ ...x, extras: [...x.extras, skip.id] }))}>add {skip.label} · +€{eur(skip.priceCents)}</button>}
              {skip && d.extras.includes(skip.id) && <small>{skip.label} is on, you go first ♡</small>}
            </div>
          )}
        </When>
      </>
    )
  }
  const rt = d.rights
  const setRt = (p: Partial<Draft['rights']>) => upd((x) => ({ ...x, rights: { ...x.rights, ...p } }))
  // the demo (read only) is not gated; a real order needs the terms read before the box can be ticked
  const gated = !ro
  const termsOn = d.terms && (!gated || read)
  const seg = (o: Opt, cur: string, on: () => void) => <button key={o.id} disabled={ro} className={cur === o.id ? 'on' : ''} onClick={on}>{o.label}{o.priceCents ? ` +€${eur(o.priceCents)}` : ''}</button>
  return (
    <>
      <h4>all good?</h4>
      <div className="rights">
        {t?.rights.usage && <div className="fld"><span>what&apos;s it for</span><div className="seg">{config.usage.map((o) => seg(o, rt.usage, () => setRt({ usage: o.id })))}</div></div>}
        <div className="fld"><span>can she post it</span><div className="seg">{config.gallery.map((o) => seg(o, rt.gallery, () => setRt({ gallery: o.id })))}</div></div>
        <div className="two">
          <label className="fld"><span>credit me as</span><input readOnly={ro} value={rt.credit} maxLength={80} onChange={(e) => setRt({ credit: e.target.value })} placeholder="@you" /></label>
          <div className="fld"><span>it&apos;s a gift</span>
            <div className="seg"><button disabled={ro} className={rt.gift ? 'on' : ''} onClick={() => setRt({ gift: !rt.gift })}>{rt.gift ? 'yes, for…' : 'no'}</button></div>
            {rt.gift && <input readOnly={ro} value={rt.giftTo} maxLength={80} onChange={(e) => setRt({ giftTo: e.target.value })} placeholder="their discord" />}
          </div>
        </div>
      </div>
      {!review && (<>
        {set && (
          <label className="fld"><span>discount code (optional)</span>
            <input value={d.code ?? ''} maxLength={60} onChange={(e) => upd((x) => ({ ...x, code: e.target.value.trim() || undefined }))} placeholder="a code from her" />
            {codeState === 'checking' && <small className="codechk">checking the code…</small>}
            {codeState === 'ok' && <small className="codeok">✓ code accepted: €{eur(codeOff)} off. it is used up when you send the order</small>}
            {codeMsg && <small className="err">{codeMsg}</small>}
          </label>
        )}
        {gated && !read && (
          <div className="tosgate">
            <BookOpenText weight="duotone" className="tgi" />
            <div>
              <b>one thing first: read the terms</b>
              <p>they open right here: scroll them to the end once and close the window. your draft stays put and the box below unlocks.</p>
            </div>
            <button className="btnp" type="button" onClick={() => openTerms()}>read the terms →</button>
          </div>
        )}
        <div className="checks">
          <button disabled={ro} className={d.adult ? 'on' : ''} onClick={() => upd((v) => ({ ...v, adult: !v.adult }))}><i />i&apos;m 18 or older</button>
          <button disabled={ro || (gated && !read)} className={`${termsOn ? 'on' : ''} ${gated && !read ? 'locked' : ''} ${gated && read ? 'unlocked' : ''}`} onClick={() => upd((v) => ({ ...v, terms: !v.terms }))} title={gated && !read ? 'read the terms first' : undefined}>
            <i>{gated && !read && <LockSimple weight="bold" />}</i>i have read and agree to the commission terms and avatar rules
          </button>
          {gated && read && <a className="tosl ok" href="/c/tos?from=order"><CheckCircle weight="fill" />terms read on this device · open them again</a>}
        </div>
        <button className={`send ${pressing ? 'press' : ''}`} disabled={ro || !(d.adult && termsOn) || !send || send.busy || (!!d.code && codeState !== 'ok')} onClick={send?.onSend}>
          <svg viewBox="0 0 24 24"><path d={DISCORD} /></svg>
          {set ? (send?.busy ? 'sending…' : 'send it') : 'sign in with discord and send'}
        </button>
        {send?.error && <small className="err">{send.error}</small>}
      </>)}
    </>
  )
}

/** a price line's name: booth assets show the item's real name once it has loaded */
function LineName({ label }: { label: string }) {
  const b = useBooth(label.match(/^asset · #(\d+)$/)?.[1])
  return <>{b ? `asset · ${b.name}` : label}</>
}

/** the price, line by line, from the same function the server uses. extra: lines the order picks up later (a code) */
export function OrderSum({ d, label = 'your order', extra = [], note, children, lines: fixed }: { d: Draft; label?: string; extra?: Line[]; note?: ReactNode; children?: ReactNode; lines?: Line[] }) {
  const { config, offset } = useCfg()
  const t = typeOf(config, d)
  const booth = useBoothCents(boothIdsOf(config, d))
  const lines = fixed ?? [...priceLines(config, d, booth, Date.now() + offset), ...extra] // fixed: an order's own lines, priced when it was sent
  const total = totalCents(lines)
  const fields = t?.steps.flatMap((s) => s.fields) ?? []
  const info = fields.flatMap((f) => {
    const shortName = f.look === 'cast' ? 'cast' : f.look === 'ratio' ? 'format' : f.look === 'tall' ? f.label : ''
    const v = d.values[f.id]
    const picked = typeof v === 'string' ? [v] : list(v)
    const names = picked.map((id) => f.options?.find((o) => o.id === id)?.label).filter((x): x is string => !!x)
    return shortName && names.length ? [[shortName, names.join(f.look === 'ratio' ? ' · ' : ', ')]] : []
  })
  const quote = t?.pricing === 'quote' && fixed?.[0]?.label !== 'quote'
  return (
    <aside className="sum">
      <span className="kick">{label}</span>
      <b className="t">{t ? t.name : 'nothing yet'}</b>
      <ul>
        {lines.length ? lines.map((l, i) => <li key={l.label + i}><span><LineName label={l.label} /></span><em>{l.flag === 'priceUnknown' ? 'price unknown' : l.cents < 0 ? `−€${eur(-l.cents)}` : i === 0 ? `${quote ? 'from ' : ''}€${eur(l.cents)}` : `+€${eur(l.cents)}`}</em></li>) : <li><span>base</span><em>·</em></li>}
        {info.map(([a, b]) => <li key={a} className="info"><span>{a}</span><em>{b}</em></li>)}
        <li className="info"><span>references</span><em>{d.refs.length || '·'}</em></li>
      </ul>
      <div className="tot"><span>total</span><b key={total}>€{eur(total)}</b></div>
      {children}
      {note !== undefined ? note : <small>{t ? (quote ? 'a quote: she confirms the price after looking at your model' : `€${(Math.ceil(total / 2) / 100).toFixed(2)} up front, the rest before delivery`) : 'pick a type to see the price'}</small>}
    </aside>
  )
}

/** saves the draft to the account 800 ms after the last change */
function useAutosave(d: Draft, on: boolean, initial: Draft) {
  const last = useRef(JSON.stringify(initial))
  useEffect(() => {
    const body = JSON.stringify(d)
    if (!on || body === last.current || (!d.type && !d.idea)) return
    const t = setTimeout(() => { fetch('/api/c/draft', { method: 'PUT', headers: { 'content-type': 'application/json' }, body }).then((r) => { if (r.ok) last.current = body }).catch(() => {}) }, 800)
    return () => clearTimeout(t)
  }, [d, on])
}

/** the order, saved on this device when you leave for the terms */
const ORDER_SNAP = 'ck-order-snap'
export const IDEA = 'a sunset on a rooftop, me sitting on the edge with my legs hanging, soft and a little sad ♡'
// what she does at each beat, where she stands (relative to the configurator), and what the form looks like
const CBEATS: { pose: Pose; line: string; cap: string; at: { l: string; t: string } }[] = [
  { pose: 'reachRow', line: 'photos, obviously', cap: 'first, what are we making. three types, each with its own price and time.', at: { l: '4%', t: '-6%' } },
  { pose: 'holdSign', line: 'tell me everything ♡', cap: 'then your idea, in your own words.', at: { l: '-12%', t: '6%' } },
  { pose: 'readTag', line: 'who\u2019s coming?', cap: 'every type asks its own questions. for photos: how many, which format, who\u2019s in it, where, and a live session if you want one.', at: { l: '-14%', t: '-2%' } },
  { pose: 'paperPlane', line: 'yoink, yoink, yoink', cap: 'your references go straight to her. private, only you two see them.', at: { l: '-14%', t: '14%' } },
  { pose: 'boopBack', line: 'boop. boop!', cap: 'extras and a date if you need one. the total updates as you go.', at: { l: '18%', t: '18%' } },
  { pose: 'slamDrawer', line: 'send it!', cap: 'sign in with discord and send. no payment yet, she reviews it first.', at: { l: '58%', t: '22%' } },
  { pose: 'blush', line: 'see you in your dms ♡', cap: 'done. the bot dms you your spot in line, and your order page goes live.', at: { l: '70%', t: '-4%' } },
]
// the walk shows the six steps of the real process (STEPS, same as the receipt): beats 0-5 are her filling the form in (step 1, "you ask"); the last beat,
// the order going out, walks through the remaining five by its own progress
const NEXT = '.dnav .btnp'
const AIM: [number, string, string?][][] = [
  [[0, '.types button[data-k="0"]'], [0.8, NEXT]],
  [[0, '.pane textarea'], [0.93, NEXT]],
  [[0, '.qty button[aria-label="more"]'], [0.17, '.fmts button', '4:5'], [0.28, '.fmts button', '9:16'], [0.38, '.cast button', 'reokiy'], [0.48, '.cast button', 'mira'], [0.6, '.seg button', 'one of hers'], [0.76, '.seg button', 'sat 21:00'], [0.93, NEXT]],
  [[0, '.rdrop'], [0.93, NEXT]],
  [[0, '.xpick button', 'skip the line'], [0.35, '.xpick button', 'raw files'], [0.82, '.pickbtn'], [0.93, NEXT]],
  [[0, '.seg button', 'socials'], [0.12, '.seg button', 'after 30 days'], [0.22, '.pane .fld input'], [0.36, '.checks button', '18'], [0.47, '.checks button', 'terms'], [0.62, '.send']],
  [],
]
const DEMO_LAST = 5
export function OrderRoom({ buddy, avatar, initialDraft, startOpen, gate }: { buddy: boolean; avatar?: Avatar; initialDraft: Draft; startOpen: boolean; gate: GateInfo }) {
  const [ref, p] = usePin<HTMLElement>()
  const n = CBEATS.length
  const { config } = useCfg()
  // the last beat (the order going out, walking steps 2-6 of the real process) gets 3.5 beats of scroll so each step stays a while
  const LAST_W = 3.5
  const u = p * (n - 1 + LAST_W)
  const x = u < n - 1 ? u : n - 1 + (u - (n - 1)) / LAST_W
  const i = Math.min(n - 1, Math.floor(x))
  const lp = clamp(x - i)
  const active = p > 0 && p < 1
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (active) { setPose(CBEATS[i].pose); say(CBEATS[i].line) } }, [i, active])
  // the form, as she has filled it in at this point of the scroll
  // beats: 0 type, 1 idea, 2 the shoot, 3 references, 4 extras, 5 send, 6 sent
  const after = (k: number, at = 0) => i > k || (i === k && lp > at)
  const nRefs = i < 3 ? 0 : i > 3 ? 4 : Math.min(4, Math.floor(lp * 5))
  const d: Draft = {
    ...emptyDraft(),
    type: i > 0 || lp > 0.45 ? 'photo' : null,
    idea: i < 1 ? '' : i > 1 ? IDEA : IDEA.slice(0, Math.round(clamp(lp * 1.3) * IDEA.length)),
    values: {
      qty: after(2, 0.15) ? 8 : 5,
      format: [...(after(2, 0.25) ? ['4-5'] : []), ...(after(2, 0.35) ? ['9-16'] : [])],
      cast: [...(after(2, 0.45) ? ['reokiy'] : []), ...(after(2, 0.55) ? ['mira'] : [])],
      where: after(2, 0.7) ? 'one-of-hers' : '',
      session: after(2, 0.85) ? 'sat-21-00' : '',
    },
    refs: Array.from({ length: nRefs }, (_, k) => String(k)),
    extras: [...(after(4, 0.1) ? ['skip-the-line'] : []), ...(after(4, 0.5) ? ['raw-files'] : [])],
    date: after(4, 0.8) ? '2026-12-20' : '',
    rights: { usage: after(5, 0.1) ? 'socials' : 'personal', gallery: after(5, 0.2) ? 'after-30-days' : 'yes', credit: after(5, 0.3) ? '@mochi.vr' : '', gift: false, giftTo: '' },
    adult: after(5, 0.45), terms: after(5, 0.55),
  }
  // beats to form steps: the extras beat also shows the timing step at its end; send is the step after it
  const step = i === 4 && lp > 0.6 ? 5 : i >= DEMO_LAST ? 6 : i
  const pressing = i === 5 && lp > 0.7
  useEffect(() => {
    if (!pressing || !box.current) return
    box.current.animate([{ transform: 'none' }, { transform: 'translateY(8px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.34,1.56,.64,1)' })
  }, [pressing])
  const target = (AIM[i] ?? []).filter(([at]) => lp >= at).at(-1)
  const aimKey = target ? `${i}:${target[1]}:${target[2] ?? ''}` : ''
  const [aim, setAim] = useState<{ x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    const root = box.current
    root?.querySelectorAll('.aim').forEach((e) => e.classList.remove('aim'))
    if (!root || !target) { setAim(null); return }
    const [, sel, txt] = target
    const point = () => {
      const el = [...root.querySelectorAll<HTMLElement>(sel)].find((e) => !txt || e.textContent?.includes(txt))
      if (!el) return
      el.classList.add('aim')
      const pane = el.closest('.pane') as HTMLElement | null
      if (pane) {
        const pr = pane.getBoundingClientRect(), er = el.getBoundingClientRect()
        if (er.top < pr.top + 30 || er.bottom > pr.bottom - 30) pane.scrollTop += er.top - pr.top - pr.height / 2 + er.height / 2
      }
      const br = root.getBoundingClientRect(), er = el.getBoundingClientRect()
      setAim({ x: er.left - br.left + Math.min(er.width * 0.55, 70), y: er.top - br.top + er.height * 0.6 })
    }
    point()
    // the pane slides in on a new step: point again once it has landed
    const t = setTimeout(point, 650)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aimKey])
  const nextPress = i < DEMO_LAST && target?.[1] === NEXT && lp > 0.96
  // your turn: the same form, but yours to fill
  const { client } = useCfg()
  const [mine, setMine] = useState<Draft>(initialDraft)
  const [open, setOpen] = useState(startOpen)
  useEffect(() => { if (!open) return; document.body.classList.add('ck-noscroll'); return () => document.body.classList.remove('ck-noscroll') }, [open])
  const [myStep, setMyStep] = useState(initialDraft.type ? 1 : 0)
  // back from the terms page: the order comes back exactly as it was, on the same step. The snapshot lives on this device
  // (signed out there is no account draft, and the account one may not have landed yet), so it wins over the server draft
  useEffect(() => {
    let snap: { d: Draft; step: number; at: number } | null = null
    try { snap = JSON.parse(localStorage.getItem(ORDER_SNAP) ?? 'null'); localStorage.removeItem(ORDER_SNAP) } catch {}
    if (!snap || !snap.d || Date.now() - snap.at > 6 * 3600_000 || !config.types.some((t) => t.key === snap!.d.type)) return
    setMine(snap.d)
    setMyStep(Math.max(0, Math.min(snap.step, stepNames(config, snap.d).length - 1)))
    setOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // a product's "request a ..." button: pick that type and open the popup in place (a ?type= link would reload the page)
  useEffect(() => {
    const on = (e: Event) => {
      const t = config.types.find((y) => y.key === (e as CustomEvent<{ type: string }>).detail?.type)
      if (!t) return
      setMine((v) => (v.type === t.key ? v : { ...v, type: t.key, values: defaultValues(t), extras: [] }))
      setMyStep(1)
      setOpen(true)
    }
    window.addEventListener('ck:request', on)
    return () => window.removeEventListener('ck:request', on)
  }, [config])
  useAutosave(mine, !!client, initialDraft)
  // while the order popup is up the page behind it is only a backdrop: the 3D mascot lives in whatever section is scrolled to (the faq, after coming
  // back from the terms), huge and showing through the dim, so it is hidden until the popup closes
  useEffect(() => {
    document.body.classList.toggle('ck-ordering', open)
    return () => document.body.classList.remove('ck-ordering')
  }, [open])
  const [gateNow, setGateNow] = useState(gate)
  const [sent, setSent] = useState<Sent | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const onSend = async () => {
    setBusy(true); setErr('')
    const r = await fetch('/api/c/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(mine) }).then((x) => x.json()).catch(() => ({ ok: false, error: 'could not reach the shop, try again' }))
    setBusy(false)
    if (!r.ok) setErr(r.error ?? 'something went wrong')
    else if (r.waitlisted) setGateNow({ ...gate, state: 'waiting', place: r.place, waiting: gate.waiting + 1 })
    else {
      setSent({ number: r.number, spot: d.type === 'edit' ? `waiting for the quote · about ${r.estimate} days after deposit` : `#${r.ahead + 1} in line · eta about ${r.estimate} days` })
      // the order exists now: the nav pill and the profile menu show it right away, not when this popup closes
      window.dispatchEvent(new CustomEvent('ck:sent', { detail: { id: String(r.id ?? r.number), number: r.number } }))
    }
  }
  const close = () => {
    setOpen(false)
    if (sent) { setGateNow({ ...gate, state: 'limit', order: sent.number }); setSent(null); setMine(emptyDraft()); setMyStep(0) }
  }
  const last = stepNames(config, mine).length - 1
  // next stays pressable: when something is missing it says what, and the missing bits wiggle
  const [nudge, setNudge] = useState(0)
  const blocked = myStep < last ? blockReason(config, mine, myStep) : null
  // full: quotes take no slot until accepted, so they still go through; closed, banned and limit block everything
  const quoteType = config.types.find((t) => t.pricing === 'quote')
  const isFull = gateNow.state === 'full' || (gateNow.state === 'waiting' && gateNow.slots.taken >= gateNow.slots.max)
  const gateBlocks = gateNow.state !== 'ok' && !(isFull && gateNow.open && !!quoteType && mine.type === quoteType.key)
  const b = CBEATS[i]
  const nw = STEPS.length
  const cur = i < DEMO_LAST + 1 ? 0 : Math.min(nw - 1, 1 + Math.floor(lp * (nw - 1)))
  const curLp = i < DEMO_LAST + 1 ? lp : clamp(lp * (nw - 1) - (cur - 1))
  return (
    <section ref={ref} id="order-page" className={`corder c${i}`}>
      <div className="stage">
        <div className="otext">
          <span className="kick">ordering</span>
          <h2 className="sh2">she&apos;ll show<br />you how</h2>
          <ol className="walk">
            {STEPS.map((w, k) => (
              <li key={w.k} className={k < cur ? 'done' : k === cur ? 'now' : ''}>
                <i>{k < cur ? '✓' : k + 1}</i><b>{w.t}</b>
                {k === cur && <><p key={cur}>{cur === 0 ? b.cap : w.d}</p><span className="bar"><em style={{ width: `${Math.round(curLp * 100)}%` }} /></span></>}
              </li>
            ))}
          </ol>
          <button type="button" className="skip" onClick={() => { setMine(emptyDraft()); setMyStep(0); setOpen(true) }}><span>skip, let me do it</span><SkipForward weight="fill" aria-hidden="true" /></button>
        </div>
        <div className="cbox" ref={box}>
          <MascotSlot id="cs-order" w={200} h={300} shot="full" className="om" />
          {/* the collab you brought along peeks from behind the form. The 3D stage draws one model at a time (hers here), so it is a still of its model */}
          {buddy && avatar?.model && <span className="ostill" aria-hidden="true"><i className="osh" /><span className="osb"><span className="oss"><span className="obump" key={step}><img src={`/commissions/${avatar.model}.webp`} alt="" draggable={false} /></span></span></span></span>}
          <Configurator d={d} step={step} pressing={pressing} sent={i === 6 ? { number: 44, spot: '#3 in line · eta about 9 days' } : undefined} />
          <div className={`dnav ${i >= DEMO_LAST ? 'gone' : ''}`} aria-hidden="true">
            <span className="ghost">← back</span>
            <span className={`btnp ${nextPress ? 'press' : ''}`}>next →</span>
          </div>
          <span className={`hand ${aim ? 'on' : ''}`} style={aim ? { transform: `translate(${aim.x}px, ${aim.y}px)` } : undefined} aria-hidden="true">
            <i key={aimKey} />
            <svg viewBox="0 0 24 24"><path d="M5 2.5v17.2l4.4-4.1 2.9 6.4 3.1-1.4-2.9-6.3h6z" fill="#fde8ef" stroke="#14040f" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          </span>
          {i === 3 && <span className="toss" key={nRefs} aria-hidden="true" style={{ backgroundImage: `url(${ALLP[(nRefs * 3 + 1) % ALLP.length]})` }} />}
          {i === 6 && <div className="party" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <i key={k} style={{ '--k': k } as React.CSSProperties} />)}</div>}
        </div>
        <span className="can" aria-hidden="true"><b>MANGO</b><i /><i /></span>
        {buddy && avatar && !avatar.model && <div className="buddy b-order"><ModelSlot name={avatar.name} /></div>}
      </div>
      {open && (gateBlocks ? <Gate info={gateNow} client={client} onClose={() => setOpen(false)} quote={quoteType?.name.toLowerCase()} onQuote={() => quoteType && (setMine({ ...mine, type: quoteType.key, values: defaultValues(quoteType), extras: [] }), setMyStep(1))} /> : (
        <div className="mine" role="dialog" aria-label="your order">
          <div className="minebox">
            <button className="x" onClick={close} aria-label="close">✕</button>
            <Configurator d={mine} step={myStep} go={setMyStep} set={(f) => setMine(f)} sent={sent ?? undefined} send={{ onSend, busy, error: err }} nudge={nudge} />
            <div className="minenav" hidden={!!sent}>
              <button className="ghost" disabled={myStep === 0} onClick={() => setMyStep((s) => s - 1)}>← back</button>
              {blocked && <span className="why" key={nudge} role="status">{blocked}</span>}
              {myStep < last && <button className={`btnp ${blocked ? 'wait' : ''}`} aria-disabled={!!blocked} onClick={() => (blocked ? setNudge((x) => x + 1) : setMyStep((s) => s + 1))}>next →</button>}
            </div>
          </div>
        </div>
      ))}
    </section>
  )
}

export { default as Footer } from './Footer'
