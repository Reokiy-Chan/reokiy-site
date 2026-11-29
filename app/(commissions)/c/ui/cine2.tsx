'use client'
// Products in depth, her desk with your order on the monitor, and the footer.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { usePin, useSeen, Split, setPose, say, type Pose } from './kit'
import { Pat } from './scenes'
import { autoDiscount, discountedPrice } from '../../../lib/commissions/promos'
import { ORDER_STEPS } from '../../../lib/commissions/steps'
import { ModelSlot, type Avatar } from './cine'
import { sniff, LinkCard, URL_RE as URLS, useBooth, useBoothCents, eur } from './links'
import FieldInput from './FieldInput'
import Gate from './Gate'
import type { GateInfo } from '../../../lib/commissions/queue'
import { canReach, priceLines, totalCents, ideaBoothIds, defaultValues, emptyDraft } from '../../../lib/commissions/price'
import type { Draft, Field, Line, Opt, Promo, ShopConfig, TypeConfig } from '../../../lib/commissions/types'

import { artList } from '../../../(site)/content/art'
import './cine2.css'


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
    key: 'edit', name: 'avatar edit', price: 40, from: true, how: 'quote after review', time: 'about 5 days',
    pitch: 'outfits, toggles, shaders and fixes. your avatar, just how you pictured it.',
    includes: ['outfit swaps and toggles', 'shader and material fixes', 'a performance rank tune-up', 'the unity package back'],
    need: ['the .unitypackage or project', 'a list of what to change', 'your base license'],
    steps: [['day 1', 'i review it and quote'], ['day 2', 'the edit'], ['day 5', 'tested in vrchat, preview']],
    addons: [['skip the line', 15], ['test session together', 10], ['priority fixes for a month', 12]],
    good: ['new outfits', 'broken uploads', 'quest versions'], pics: [1, 3, 5], pose: 'magnifier', line: 'let’s fix it up',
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
function ProductBlock({ p, k }: { p: Product; k: number }) {
  const [on, setOn] = useState<boolean[]>([false, false, false])
  const [pic, setPic] = useState(0)
  // these blocks are taller than the screen, so watch for a sliver of them, not half
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { setSeen(e.isIntersecting); if (e.isIntersecting) { setPose(p.pose); say(p.line) } }, { rootMargin: '-35% 0px -35% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [p])
  useEffect(() => {
    if (!seen) return
    const t = setInterval(() => setPic((v) => v + 1), 3200)
    return () => clearInterval(t)
  }, [seen])
  const { config: shop, offset } = useCfg()
  const gross = (p.was ?? p.price) + p.addons.reduce((s, a, i) => s + (on[i] ? a[1] : 0), 0)
  const total = gross - (autoDiscount(shop.promos ?? [], p.key, Math.round(gross * 100), Date.now() + offset)?.cents ?? 0) / 100
  return (
    <article ref={ref} id={p.key} className={`ppanel ${k % 2 ? 'alt' : ''} ${seen ? 'in' : ''}`}>
      <div className="pmwrap">
      <MascotSlot id={`cs-prod-${p.key}`} w={230} h={320} shot="bust" className="pmm" />
      <div className="pmedia">
        {p.pics.map((n, i) => <i key={n} className={i === pic % p.pics.length ? 'on' : ''} style={{ backgroundImage: `url(${PICS[n]})` }} />)}
        <span className="ptag"><b>{p.from ? 'from ' : ''}{p.was !== undefined && <s style={{ opacity: 0.55, marginRight: 8 }}>€{p.was}</s>}€{p.price}</b><small>{p.how} · {p.time}</small></span>
        <span className="pdots">{p.pics.map((n, i) => <i key={n} className={i === pic % p.pics.length ? 'on' : ''} />)}</span>
      </div>
      </div>
      <div className="pbody">
        <span className="pnum">{String(k + 1).padStart(2, '0')}</span>
        <h3>{p.name}</h3>
        <p className="pitch">{p.pitch}</p>
        <div className="pcols">
          <div><span className="kick">you get</span><ul className="get">{p.includes.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><span className="kick">i need from you</span><ul className="need">{p.need.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><span className="kick">how it goes</span><ol className="when">{p.steps.map(([d, t]) => <li key={d}><b>{d}</b>{t}</li>)}</ol></div>
        </div>
        <div className="pgood"><span className="kick">good for</span>{p.good.map((g) => <span key={g}>{g}</span>)}</div>
        <div className="pbuy">
          <div className="padd">
            <span className="kick">extras</span>
            {p.addons.map(([n, v], i) => (
              <label key={n} className={on[i] ? 'on' : ''}>
                <input type="checkbox" checked={on[i]} onChange={() => { setOn((o) => o.map((x, j) => (j === i ? !x : x))); say(on[i] ? 'okay, without' : `+€${v}, noted ♡`) }} />
                {n}<em>+€{v}</em>
              </label>
            ))}
          </div>
          <div className="ptotal">
            <span className="kick">{p.from ? 'starts at' : 'total'}</span>
            <b key={total}>{p.was !== undefined && <s style={{ opacity: 0.5, fontSize: '.6em', marginRight: 8 }}>€{gross}</s>}€{total}</b>
            <small>half now, half before delivery</small>
            <a className="btnp" href={`?type=${p.key}`} onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('ck:request', { detail: { type: p.key } })) }}>request {/^[aeiou]/i.test(p.name) ? 'an' : 'a'} {p.name} →</a>
          </div>
        </div>
      </div>
    </article>
  )
}
export function Products() {
  const PRODUCTS = useProducts()
  return (
    <section id="order" className="cprod">
      <div className="phead">
        <span className="kick">what i make</span>
        <Split className="sh2" text="products" />
        <nav className="pindex" aria-label="products">
          {PRODUCTS.map((p, k) => (
            <a key={p.key} href={`#${p.key}`} onClick={(e) => { e.preventDefault(); const t = document.getElementById(p.key); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
              <small>{String(k + 1).padStart(2, '0')}</small>{p.name}<em>{p.from ? 'from ' : ''}{p.was !== undefined && <s style={{ opacity: 0.55, marginRight: 4 }}>€{p.was}</s>}€{p.price}</em>
            </a>
          ))}
        </nav>
      </div>
      {PRODUCTS.map((p, k) => <ProductBlock key={p.key} p={p} k={k} />)}
    </section>
  )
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
export const stepNames = (cfg: ShopConfig, d: Draft) => ['type', 'your idea', ...(typeOf(cfg, d)?.steps.map((s) => s.title) ?? ['details']), 'references', 'extras', 'send']
export type Sent = { number: number; spot: string }
export type SendState = { onSend: () => void; busy: boolean; error: string }

export function Configurator({ d, step, set, pressing, go, sent, send }: { d: Draft; step: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean; go?: (k: number) => void; sent?: Sent; send?: SendState }) {
  const { config } = useCfg()
  const steps = stepNames(config, d)
  // a discount code: asked of the server whenever the code or what it is applied to changes
  const [codeLine, setCodeLine] = useState<Line | null>(null)
  const [codeMsg, setCodeMsg] = useState('')
  const priced = JSON.stringify({ ...d, adult: 0, terms: 0, rights: 0 })
  useEffect(() => {
    if (!set || !d.code || !d.type) { setCodeLine(null); setCodeMsg(''); return }
    const t = setTimeout(() => {
      fetch('/api/c/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
        .then((r) => r.json()).then((j) => { setCodeLine(j.line ?? null); setCodeMsg(j.line ? '' : j.error === 'used' ? 'that code was already used' : j.error === 'wrong_type' ? 'that code is for another kind of commission' : 'that code does not exist') })
        .catch(() => setCodeMsg('could not check the code'))
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced])
  return (
    <div className="cfg" data-step={step}>
      <ol className="rail">
        {steps.map((s, k) => {
          const locked = !canReach(config, d, k)
          const click = set && go && !locked && k !== step
          return (
            <li key={s + k} className={`${k < step || sent ? 'done' : k === step ? 'now' : ''} ${locked ? 'locked' : ''}`} onClick={click ? () => go(k) : undefined} role={click ? 'button' : undefined} tabIndex={click ? 0 : undefined} onKeyDown={click ? (e) => { if (e.key === 'Enter') go(k) } : undefined}>
              <i>{locked ? <svg viewBox="0 0 24 24" aria-label="locked"><path d="M7 11V8a5 5 0 0 1 10 0v3h1.5v10h-13V11zm2 0h6V8a3 3 0 0 0-6 0z" /></svg> : k < step || sent ? '✓' : k + 1}</i>{s}
            </li>
          )
        })}
      </ol>
      <div className="pane" key={sent ? 'sent' : step}>
        {sent ? (
          <div className="sent">
            <span className="kick">request sent</span>
            <b>#{String(sent.number).padStart(4, '0')}</b>
            <p>you&apos;re in! the shop bot just sent you a dm with your spot in line.</p>
            <span className="spot">{sent.spot}</span>
          </div>
        ) : <StepBody d={d} k={step} set={set} pressing={pressing} send={send} codeMsg={codeMsg} />}
      </div>
      <OrderSum d={d} extra={codeLine ? [codeLine] : []} />
    </div>
  )
}

/** one step of the form: the configurator shows one at a time */
export function StepBody({ d, k, set, pressing, review, send, codeMsg }: { d: Draft; k: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean; review?: boolean; send?: SendState; codeMsg?: string }) {
  const { config, client, estimates, offset } = useCfg()
  const PRODUCTS = useProducts()
  const t = typeOf(config, d)
  const n = t?.steps.length ?? 1
  const ro = !set
  const upd = (f: (d: Draft) => Draft) => set?.(f)
  const setVal = (id: string, v: unknown) => upd((x) => ({ ...x, values: { ...x.values, [id]: v } }))
  const boothy = !!t?.steps.some((s) => s.fields.some((f) => f.boothPriced))
  const ideaLinks = (d.idea.match(URLS) ?? []).slice(0, 20).map(sniff).filter((l) => l !== null)
  const [refErr, setRefErr] = useState('')
  // the server takes 4 MB at most (the host stops a request at 4.5 MB): a bigger photo is shrunk to a jpeg here first
  const shrink = async (f: File): Promise<Blob> => {
    if (f.size <= 3.5 * 1024 * 1024) return f
    try {
      const bmp = await createImageBitmap(f)
      const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height))
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k)
      cv.getContext('2d')?.drawImage(bmp, 0, 0, cv.width, cv.height)
      return (await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.85))) ?? f
    } catch { return f }
  }
  const addRefs = async (files: FileList | null) => {
    setRefErr('')
    for (const f of [...(files ?? [])]) {
      if (d.refs.length >= 8) { setRefErr('at most 8 references'); break }
      const body = new FormData(); body.append('file', await shrink(f), f.name)
      const r = await fetch('/api/c/refs', { method: 'POST', body }).then((x) => x.json()).catch(() => ({ error: 'could not upload, try again' }))
      if (r.id) upd((x) => (x.refs.length >= 8 ? x : { ...x, refs: [...x.refs, r.id] })); else { setRefErr(r.error ?? 'could not upload'); break }
    }
  }
  const dropRef = async (id: string) => { upd((x) => ({ ...x, refs: x.refs.filter((y) => y !== id) })); await fetch(`/api/c/refs?id=${id}`, { method: 'DELETE' }).catch(() => {}) }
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
  if (k === 1) return (
    <>
      <h4>{boothy ? 'what should change?' : 'tell me about it'}</h4>
      <label className="fld"><span>{boothy ? 'the changes, as a list is fine' : 'the mood, the pose, the story'}</span>
        <textarea readOnly={ro} value={d.idea} onChange={(e) => upd((v) => ({ ...v, idea: e.target.value }))} placeholder={boothy ? 'swap the hoodie for the bunny outfit, add sps…' : 'a sunset on a rooftop, soft and a little sad…'} rows={4} maxLength={4000} />
      </label>
      {ideaLinks.length > 0 && (
        <div className="cards ilinks">
          {ideaLinks.map((l, i) => <div key={i} className="ilink"><LinkCard l={l} />{l.kind === 'booth' && <small>{boothy ? 'goes to the model step' : 'outfit / props'}</small>}</div>)}
        </div>
      )}
    </>
  )
  const mid = t?.steps[k - 2]
  if (k >= 2 && k < n + 2) {
    const fs = (mid?.fields ?? []).filter((f) => !f.showIf || d.values[f.showIf.id] === f.showIf.is)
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
      <label className={`drop ${d.refs.length ? 'has' : ''}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void addRefs(e.dataTransfer.files) }}>
        {d.refs.length === 0 && <span>{!client && !ro ? 'sign in with discord to add images · or paste image links in your idea' : 'drop images here, or click to choose · up to 8'}</span>}
        {d.refs.map((r, i) => <i key={r + i} title={ro ? undefined : 'click to remove'} onClick={(e) => { if (ro) return; e.preventDefault(); void dropRef(r) }} style={{ backgroundImage: `url(${r.length > 8 ? `/api/c/files/${r}` : ALLP[(i * 3 + 1) % ALLP.length]})`, '--r': `${(i % 2 ? 1 : -1) * (3 + i)}deg` } as React.CSSProperties} />)}
        {!ro && client && <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { void addRefs(e.target.files); e.target.value = '' }} />}
      </label>
      {refErr && <small className="note">{refErr}</small>}
      <small className="note">private. only you and i can see them.</small>
    </>
  )
  if (k === n + 3) {
    const need = d.date ? Date.parse(d.date + 'T23:59:59') : NaN
    const est = t ? estimates[t.key] ?? 7 : 7
    const tooSoon = Number.isFinite(need) && need - Date.now() < est * 86400000
    const skip = t?.extras.find((e) => e.skipLine)
    return (
      <>
        <h4>extras and timing</h4>
        <div className="xtras">
          {(t?.extras ?? []).map((e) => (
            <button key={e.id} disabled={ro} className={d.extras.includes(e.id) ? 'on' : ''} onClick={() => upd((x) => ({ ...x, extras: x.extras.includes(e.id) ? x.extras.filter((y) => y !== e.id) : [...x.extras, e.id] }))}><i />{e.label}<em>+€{eur(e.priceCents)}</em></button>
          ))}
        </div>
        <label className="fld"><span>need it by (optional)</span><input type="date" readOnly={ro} value={d.date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => upd((v) => ({ ...v, date: e.target.value }))} /></label>
        {tooSoon && <small className="warn">that&apos;s sooner than the usual {est} days.{skip && !d.extras.includes(skip.id) ? ` ${skip.label} puts you first in line.` : ''}</small>}
      </>
    )
  }
  const rt = d.rights
  const setRt = (p: Partial<Draft['rights']>) => upd((x) => ({ ...x, rights: { ...x.rights, ...p } }))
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
            {codeMsg && <small className="err">{codeMsg}</small>}
          </label>
        )}
        <div className="checks">
          <button disabled={ro} className={d.adult ? 'on' : ''} onClick={() => upd((v) => ({ ...v, adult: !v.adult }))}><i />i&apos;m 18 or older</button>
          <button disabled={ro} className={d.terms ? 'on' : ''} onClick={() => upd((v) => ({ ...v, terms: !v.terms }))}><i />i read the terms: 50% up front, no reselling, credit her</button>
          <a className="tosl" href="/c/tos?from=order">read the terms first →</a>
        </div>
        <button className={`send ${pressing ? 'press' : ''}`} disabled={ro || !(d.adult && d.terms) || !send || send.busy} onClick={send?.onSend}>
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
  const quote = t?.pricing === 'quote'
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
      {note !== undefined ? note : <small>{t ? (quote ? 'a quote: she confirms the price after looking at your model' : `€${(total / 200).toFixed(2)} up front, the rest before delivery`) : 'pick a type to see the price'}</small>}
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
// the walk shows the shared order steps; beats 0-5 are her filling the form in (step 1), the last beat is the order going out (step 2 begins)
const WALK_AT = [0, 0, 0, 0, 0, 0, 1]
const NEXT = '.dnav .btnp'
const AIM: [number, string, string?][][] = [
  [[0, '.types button[data-k="0"]'], [0.8, NEXT]],
  [[0, '.pane textarea'], [0.93, NEXT]],
  [[0, '.qty button[aria-label="more"]'], [0.17, '.fmts button', '4:5'], [0.28, '.fmts button', '9:16'], [0.38, '.cast button', 'reokiy'], [0.48, '.cast button', 'mira'], [0.6, '.seg button', 'one of hers'], [0.76, '.seg button', 'sat 21:00'], [0.93, NEXT]],
  [[0, '.drop'], [0.93, NEXT]],
  [[0, '.xtras button', 'skip the line'], [0.4, '.xtras button', 'raw files'], [0.7, '.pane .fld input'], [0.93, NEXT]],
  [[0, '.seg button', 'socials'], [0.12, '.seg button', 'after 30 days'], [0.22, '.pane .fld input'], [0.36, '.checks button', '18'], [0.47, '.checks button', 'terms'], [0.62, '.send']],
  [],
]
const DEMO_LAST = 5
export function OrderRoom({ buddy, avatar, initialDraft, startOpen, gate }: { buddy: boolean; avatar: Avatar; initialDraft: Draft; startOpen: boolean; gate: GateInfo }) {
  const [ref, p] = usePin<HTMLElement>()
  const n = CBEATS.length
  const { config } = useCfg()
  const x = p * n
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
  const step = Math.min(DEMO_LAST, i)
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
  const [myStep, setMyStep] = useState(initialDraft.type ? 1 : 0)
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
      setSent({ number: r.number, spot: `#${r.ahead + 1} in line · eta about ${r.estimate} days` })
      // the order exists now: the nav pill and the profile menu show it right away, not when this popup closes
      window.dispatchEvent(new CustomEvent('ck:sent', { detail: { id: String(r.id ?? r.number), number: r.number } }))
    }
  }
  const close = () => {
    setOpen(false)
    if (sent) { setGateNow({ ...gate, state: 'limit', order: sent.number }); setSent(null); setMine(emptyDraft()); setMyStep(0) }
  }
  const last = stepNames(config, mine).length - 1
  // full: quotes take no slot until accepted, so they still go through; closed, banned and limit block everything
  const quoteType = config.types.find((t) => t.pricing === 'quote')
  const isFull = gateNow.state === 'full' || (gateNow.state === 'waiting' && gateNow.slots.taken >= gateNow.slots.max)
  const gateBlocks = gateNow.state !== 'ok' && !(isFull && gateNow.open && !!quoteType && mine.type === quoteType.key)
  const b = CBEATS[i]
  return (
    <section ref={ref} id="order-page" className={`corder c${i}`}>
      <div className="stage">
        <div className="otext">
          <span className="kick">ordering</span>
          <h2 className="sh2">she&apos;ll show<br />you how</h2>
          <ol className="walk">
            {ORDER_STEPS.map((w, k) => (
              <li key={w.t} className={k < WALK_AT[i] ? 'done' : k === WALK_AT[i] ? 'now' : ''}>
                <i>{k < WALK_AT[i] ? '✓' : k + 1}</i><b>{w.t}</b>
                {k === WALK_AT[i] && <><p>{b.cap}</p><span className="bar"><em style={{ width: `${Math.round(lp * 100)}%` }} /></span></>}
              </li>
            ))}
          </ol>
          <button className="ghost" onClick={() => { setMine(emptyDraft()); setMyStep(0); setOpen(true) }}>skip, let me do it →</button>
        </div>
        <div className="cbox" ref={box}>
          <MascotSlot id="cs-order" w={200} h={200} shot="bust" className="om" />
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
        {buddy && <div className="buddy b-order"><ModelSlot name={avatar.name} /></div>}
      </div>
      {open && (gateBlocks ? <Gate info={gateNow} client={client} onClose={() => setOpen(false)} quote={quoteType?.name.toLowerCase()} onQuote={() => quoteType && (setMine({ ...mine, type: quoteType.key, values: defaultValues(quoteType), extras: [] }), setMyStep(1))} /> : (
        <div className="mine" role="dialog" aria-label="your order">
          <div className="minebox">
            <button className="x" onClick={close} aria-label="close">✕</button>
            <Configurator d={mine} step={myStep} go={setMyStep} set={(f) => setMine(f)} sent={sent ?? undefined} send={{ onSend, busy, error: err }} />
            <div className="minenav" hidden={!!sent}>
              <button className="ghost" disabled={myStep === 0} onClick={() => setMyStep((s) => s - 1)}>← back</button>
              {myStep < last && <button className="btnp" disabled={!canReach(config, mine, myStep + 1)} onClick={() => setMyStep((s) => s + 1)}>next →</button>}
            </div>
          </div>
        </div>
      ))}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* FOOTER: last call, links, and her sitting on the wordmark            */
/* ------------------------------------------------------------------ */
export function Footer({ buddy, avatar }: { buddy: boolean; avatar: Avatar }) {
  return (
    <footer className="cfoot">
      <div className="last">
        <Split className="sh2" text="ready when you are" />
        <div className="lrow">
          <a className="btnp" href="#order">request a slot</a>
          <a className="ghost" href="#faq">or ask me something ↑</a>
        </div>
      </div>
      <div className="fgrid">
        <div>
          <span className="kick">commissions</span>
          <a href="#order">products</a><a href="#how">how it works</a><a href="#order-page">your order</a><a href="#faq">questions</a><a href="/c/tos">terms</a>
        </div>
        <div>
          <span className="kick">find me</span>
          <a href="#discord">discord</a><a href="#x">x / twitter</a><a href="#bsky">bluesky</a><a href="#kofi">ko-fi</a><a href="/">reokiy.com</a>
        </div>
        <div>
          <span className="kick">right now</span>
          <span className="now"><i className="live" />open · 3 slots</span>
          <span>about 2 weeks per order</span>
          <span>replies within a day</span>
        </div>
        <div className="small">
          <span className="kick">the fine print</span>
          <span>18+ only. 50% up front. no reselling. credit me when you post.</span>
        </div>
      </div>
      <div className="mark">
        <div className="sit">
          <MascotSlot id="cs-foot" w={240} h={420} shot="full" className="sftm" />
          <Pat className="pat-foot" />
          {buddy && <div className="buddy b-foot"><ModelSlot name={avatar.name} /></div>}
        </div>
        <span className="word" aria-label="reokiy">{[...'reokiy'].map((c, k) => <i key={k}>{c}</i>)}</span>
      </div>
      <div className="legal"><span>© 2026 reokiy</span><span>made by hand in vrchat ♡</span><a href="#top">back to top ↑</a></div>
    </footer>
  )
}
