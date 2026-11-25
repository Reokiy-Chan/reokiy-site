'use client'
// Products in depth, her desk with your order on the monitor, and the footer.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { usePin, useSeen, Split, setPose, say, type Pose } from './kit'
import { Pat } from './scenes'
import { ModelSlot, type Avatar } from './cine'
import { sniff, LinkCard, URL_RE as URLS, isBooth } from './links'
import type { TypeConfig } from '../../../lib/commissions/types'

import './cine2.css'


const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.jpg`)
const ALLP = PICS
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/* ------------------------------------------------------------------ */
/* PRODUCTS: one at a time, everything it includes                     */
/* ------------------------------------------------------------------ */
export type Product = {
  key: string; name: string; price: number; from: boolean; how: string; time: string; pitch: string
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
const ProductsCtx = createContext<Product[]>(COPY)
export const ProductsProvider = ProductsCtx.Provider
const useProducts = () => useContext(ProductsCtx)
/** the config's types merged over the static copy, in config order */
export function buildProducts(types: TypeConfig[]): Product[] {
  return types.flatMap((t) => {
    const c = COPY.find((x) => x.key === t.key)
    if (!c) return []
    return [{ ...c, name: t.name, price: t.baseCents / 100, from: t.pricing === 'quote', how: t.pricing === 'quote' ? 'quote after review' : 'fixed price', time: t.time, addons: t.extras.map((e): [string, number] => [e.label, e.priceCents / 100]) }]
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
  const total = p.price + p.addons.reduce((s, a, i) => s + (on[i] ? a[1] : 0), 0)
  return (
    <article ref={ref} id={p.key} className={`ppanel ${k % 2 ? 'alt' : ''} ${seen ? 'in' : ''}`}>
      <div className="pmwrap">
      <MascotSlot id={`cs-prod-${p.key}`} w={230} h={320} shot="bust" className="pmm" />
      <div className="pmedia">
        {p.pics.map((n, i) => <i key={n} className={i === pic % p.pics.length ? 'on' : ''} style={{ backgroundImage: `url(${PICS[n]})` }} />)}
        <span className="ptag"><b>{p.from ? 'from ' : ''}€{p.price}</b><small>{p.how} · {p.time}</small></span>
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
            <b key={total}>€{total}</b>
            <small>half now, half before delivery</small>
            <a className="btnp" href={`#request-${p.key}`}>request a {p.name} →</a>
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
              <small>{String(k + 1).padStart(2, '0')}</small>{p.name}<em>{p.from ? 'from ' : ''}€{p.price}</em>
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
/* ------------------------------------------------------------------ */
export type Draft = {
  type: number | null; idea: string; world: string; people: string; refs: number; extras: boolean[]; date: string; adult: boolean; terms: boolean; sent: boolean
  // the type's own step: the shoot (photo, video) or the model (edit)
  qty: number; format: string[]; cast: string[]; avatar: string; worldUrl: string; session: string
  base: string; opts: boolean[]; assets: string[]; files: string; license: string
  // rights, on the send step
  usage: string; gallery: string; credit: string; gift: boolean; giftTo: string
}
export const EMPTY: Draft = {
  type: null, idea: '', world: '', people: '', refs: 0, extras: [false, false, false], date: '', adult: false, terms: false, sent: false,
  qty: 0, format: [], cast: [], avatar: '', worldUrl: '', session: '',
  base: '', opts: [false, false, false, false], assets: [], files: '', license: 'personal',
  usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '',
}
// per type: what the quantity counts, how many are included, the price of one more step
const QTY = [{ unit: 'photos', base: 5, step: 1, max: 20, each: 3 }, null, { unit: 'seconds', base: 15, step: 15, max: 60, each: 15 }]
const FORMATS = ['16:9', '9:16', '4:5', '1:1']
const CAST = [['reokiy', '#f0a0b8'], ['airi', '#f2c879'], ['mira', '#c9a7e8'], ['noa', '#f5a37a'], ['yuki', '#9fc6ef'], ['rin', '#e48aa0'], ['hana', '#f7b6d2']] as const
const SLOTS = ['fri 20:00', 'sat 15:00', 'sat 21:00', 'sun 18:00']
const MODEL_OPTS: [string, number][] = [['sps', 20], ['toggles / outfit swap', 15], ['physbones tuning', 10], ['face tracking', 25]]
const LICENSES: [string, string][] = [['personal', 'wear it, no sharing'], ['creator', '+ streams and content'], ['commercial', '+ paid work, never resell']]
const USAGE: [string, number][] = [['personal', 0], ['socials', 0], ['commercial', 20]]
const GALLERY: [string, number][] = [['yes', 0], ['after 30 days', 0], ['never', 10]]
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop()?.replace('_', ' ').toLowerCase() ?? 'your time' } catch { return 'your time' } }
/** booth links pasted in the idea text */
const ideaBooth = (d: Draft) => (d.idea.match(URLS) ?? []).filter(isBooth)
/** the model's assets: the ones added by hand, plus any booth link from the idea (edits only), once each */
export function assetsOf(d: Draft): string[] {
  const seen = new Set<string>()
  return [...d.assets, ...(d.type === 1 ? ideaBooth(d) : [])].filter((u) => { const id = sniff(u)?.id ?? u; return seen.has(id) ? false : (seen.add(id), true) })
}
/** can she be on step k yet? every earlier step must have what it needs */
export function canReach(d: Draft, k: number): boolean {
  const need = [d.type !== null, d.idea.trim() !== '', d.type !== 1 || isBooth(d.base)]
  return need.slice(0, Math.min(k, need.length)).every(Boolean)
}
/** every line of the price, so the summary and the total never disagree */
export function priceLines(d: Draft, PRODUCTS: Product[] = COPY): [string, number][] {
  if (d.type === null) return []
  const p = PRODUCTS[d.type]
  const q = QTY[d.type]
  const out: [string, number][] = [[q ? `base · ${q.base} ${q.unit}` : 'base', p.price]]
  if (q && d.qty > q.base) out.push([`+${d.qty - q.base} ${q.unit}`, ((d.qty - q.base) / q.step) * q.each])
  if (d.type === 1) MODEL_OPTS.forEach(([n, v], k) => { if (d.opts[k]) out.push([n, v]) })
  if (d.type === 1) assetsOf(d).forEach((a) => { const l = sniff(a); if (l) out.push([`asset · ${l.title === 'booth item' ? `#${l.id}` : l.title}`, l.eur ?? 0]) })
  p.addons.forEach(([n, v], k) => { if (d.extras[k]) out.push([n, v]) })
  const u = d.type === 1 ? null : USAGE.find(([n]) => n === d.usage)
  if (u && u[1]) out.push([`${u[0]} use`, u[1]])
  const g = GALLERY.find(([n]) => n === d.gallery)
  if (g && g[1]) out.push(['keep it private', g[1]])
  return out
}
const toggle = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])
const LAST = 5
/** the step names, which change with the type */
export const stepNames = (d: Draft) => ['type', 'your idea', d.type === 1 ? 'the model' : 'the shoot', 'references', 'extras', 'send']
export function Configurator({ d, step, set, pressing, go }: { d: Draft; step: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean; go?: (k: number) => void }) {
  const steps = stepNames(d)
  return (
    <div className="cfg" data-step={step}>
      <ol className="rail">
        {steps.map((s, k) => {
          const locked = !canReach(d, k)
          const click = set && go && !locked && k !== step
          return (
            <li key={s} className={`${k < step || d.sent ? 'done' : k === step ? 'now' : ''} ${locked ? 'locked' : ''}`} onClick={click ? () => go(k) : undefined} role={click ? 'button' : undefined} tabIndex={click ? 0 : undefined} onKeyDown={click ? (e) => { if (e.key === 'Enter') go(k) } : undefined}>
              <i>{locked ? <svg viewBox="0 0 24 24" aria-label="locked"><path d="M7 11V8a5 5 0 0 1 10 0v3h1.5v10h-13V11zm2 0h6V8a3 3 0 0 0-6 0z" /></svg> : k < step || d.sent ? '✓' : k + 1}</i>{s}
            </li>
          )
        })}
      </ol>
      <div className="pane" key={d.sent ? 'sent' : step}>
        {d.sent ? (
          <div className="sent">
            <span className="kick">request sent</span>
            <b>#0044</b>
            <p>you&apos;re in! the shop bot just sent you a dm with your spot in line.</p>
            <span className="spot">#3 in line · eta about 9 days</span>
          </div>
        ) : <StepBody d={d} k={step} set={set} pressing={pressing} />}
      </div>
      <OrderSum d={d} />
    </div>
  )
}

/** one step of the form: the configurator shows one at a time, the order popup shows them all */
export function StepBody({ d, k, set, pressing, review }: { d: Draft; k: number; set?: (f: (d: Draft) => Draft) => void; pressing?: boolean; review?: boolean }) {
  const PRODUCTS = useProducts()
  const [assetDraft, setAssetDraft] = useState('')
  const p = d.type === null ? null : PRODUCTS[d.type]
  const q = d.type === null ? null : QTY[d.type]
  const ro = !set
  const upd = (f: (d: Draft) => Draft) => set?.(f)
  const edit = d.type === 1
  const base = d.base ? sniff(d.base) : null
  const badBase = !!d.base && base?.kind !== 'booth'
  const files = d.files ? sniff(d.files) : null
  const world = d.worldUrl ? sniff(d.worldUrl) : null
  const avatar = d.avatar ? sniff(d.avatar) : null
  const ideaLinks = (d.idea.match(URLS) ?? []).map(sniff).filter((l) => l !== null)
  const derived = edit ? ideaBooth(d) : []
  const assets = assetsOf(d)
  const newAsset = assetDraft.trim()
  const badAsset = !!newAsset && !isBooth(newAsset)
  const addAsset = () => { if (!newAsset || badAsset) return; upd((v) => ({ ...v, assets: assetsOf(v).some((u) => sniff(u)?.id === sniff(newAsset)?.id) ? v.assets : [...v.assets, newAsset] })); setAssetDraft('') }
  return k === 0 ? (
          <>
            <h4>what are we making?</h4>
            <div className="types">
              {PRODUCTS.map((x, k) => (
                <button key={x.key} disabled={ro} className={d.type === k ? 'on' : ''} onClick={() => upd((v) => ({ ...v, type: k, qty: QTY[k]?.base ?? 0 }))} data-k={k}>
                  <i style={{ backgroundImage: `url(${PICS[x.pics[0]]})` }} />
                  <b>{x.name}</b><small>{x.from ? 'from ' : ''}€{x.price} · {x.time}</small>
                </button>
              ))}
            </div>
          </>
        ) : k === 1 ? (
          <>
            <h4>{edit ? 'what should change?' : 'tell me about it'}</h4>
            <label className="fld"><span>{edit ? 'the changes, as a list is fine' : 'the mood, the pose, the story'}</span>
              <textarea readOnly={ro} value={d.idea} onChange={(e) => upd((v) => ({ ...v, idea: e.target.value }))} placeholder={edit ? 'swap the hoodie for the bunny outfit, add sps…' : 'a sunset on a rooftop, soft and a little sad…'} rows={4} />
            </label>
            {ideaLinks.length > 0 && (
              <div className="cards ilinks">
                {ideaLinks.map((l, k) => <div key={k} className="ilink"><LinkCard l={l} />{l.kind === 'booth' && <small>{edit ? 'goes to the model step' : 'outfit / props'}</small>}</div>)}
              </div>
            )}
            {!edit && (
              <div className="fld"><span>people in it</span><div className="seg">{['just me', 'two', 'three +'].map((w) => <button key={w} disabled={ro} className={d.people === w ? 'on' : ''} onClick={() => upd((v) => ({ ...v, people: w }))}>{w}</button>)}</div></div>
            )}
          </>
        ) : k === 2 && edit ? (
          <>
            <h4>the model</h4>
            <div className="fld">
              <span>base model <em className="req">booth link</em></span>
              <input readOnly={ro} value={d.base} onChange={(e) => upd((v) => ({ ...v, base: e.target.value }))} placeholder="https://booth.pm/ja/items/…" className={badBase ? 'bad' : ''} />
              {base?.kind === 'booth' && <div className="cards"><LinkCard l={base} /></div>}
              {badBase && <small className="err">only booth links work here, so she can check the license</small>}
            </div>
            <div className="fld"><span>options</span>
              <div className="xtras grid2">
                {MODEL_OPTS.map(([n, v], k) => <button key={n} disabled={ro} className={d.opts[k] ? 'on' : ''} onClick={() => upd((x) => ({ ...x, opts: x.opts.map((e, j) => (j === k ? !e : e)) }))}><i />{n}<em>+€{v}</em></button>)}
              </div>
            </div>
            <div className="fld"><span>assets <em className="req">booth only</em></span>
              <form className="addasset" onSubmit={(e) => { e.preventDefault(); addAsset() }}>
                <input readOnly={ro} value={assetDraft} onChange={(e) => setAssetDraft(e.target.value)} placeholder="outfit or prop: booth product link" className={badAsset ? 'bad' : ''} />
                <button disabled={ro || !newAsset || badAsset}>add</button>
              </form>
              {badAsset && <small className="err">only booth links work here, she buys and checks the license</small>}
              {assets.length > 0 && (
                <div className="alist">
                  {assets.map((a) => { const l = sniff(a); return l && (
                    <div key={l.id ?? a} className="arow"><LinkCard l={l} />
                      {derived.some((u) => sniff(u)?.id === l.id) ? <small>from your idea</small> : set && <button type="button" onClick={() => upd((v) => ({ ...v, assets: v.assets.filter((u) => sniff(u)?.id !== l.id) }))} aria-label="remove">✕</button>}
                    </div>
                  ) })}
                </div>
              )}
            </div>
            <div className="fld"><span>your files</span>
              <input readOnly={ro} value={d.files} onChange={(e) => upd((v) => ({ ...v, files: e.target.value }))} placeholder="drive or mega link to the unitypackage" />
              {files && files.kind !== 'web' && <div className="cards"><LinkCard l={files} /></div>}
            </div>
            <div className="fld"><span>license <a href="#license">read it</a></span>
              <div className="seg tall">{LICENSES.map(([n, t]) => <button key={n} disabled={ro} className={d.license === n ? 'on' : ''} onClick={() => upd((v) => ({ ...v, license: n }))}><b>{n}</b><small>{t}</small></button>)}</div>
            </div>
          </>
        ) : k === 2 ? (
          <>
            <h4>the shoot</h4>
            {q && (
              <div className="two">
                <div className="fld"><span>how many {q.unit}</span>
                  <div className="qty">
                    <button disabled={ro || d.qty <= q.base} onClick={() => upd((v) => ({ ...v, qty: v.qty - q.step }))} aria-label="less">−</button>
                    <b key={d.qty}>{d.qty || q.base}</b>
                    <button disabled={ro || d.qty >= q.max} onClick={() => upd((v) => ({ ...v, qty: (v.qty || q.base) + q.step }))} aria-label="more">+</button>
                    <small>{q.base} included · +€{q.each} per {q.step > 1 ? `${q.step} s` : 'photo'}</small>
                  </div>
                </div>
                <div className="fld"><span>format</span>
                  <div className="fmts">{FORMATS.map((f) => { const [w, h] = f.split(':').map(Number); return <button key={f} disabled={ro} className={d.format.includes(f) ? 'on' : ''} onClick={() => upd((v) => ({ ...v, format: toggle(v.format, f) }))}><i style={{ aspectRatio: `${w}/${h}` }} />{f}</button> })}</div>
                </div>
              </div>
            )}
            <div className="fld"><span>who&apos;s in it</span>
              <div className="cast">{CAST.map(([n, c]) => <button key={n} disabled={ro} className={d.cast.includes(n) ? 'on' : ''} style={{ '--c': c } as React.CSSProperties} onClick={() => upd((v) => ({ ...v, cast: toggle(v.cast, n) }))}><i />{n}</button>)}</div>
              <input readOnly={ro} value={d.avatar} onChange={(e) => upd((v) => ({ ...v, avatar: e.target.value }))} placeholder="and you? paste your vrchat avatar link" />
              {avatar && <div className="cards"><LinkCard l={avatar} /></div>}
            </div>
            <div className="fld"><span>where</span>
              <div className="seg">{['let her choose', 'one of hers', 'yours'].map((w) => <button key={w} disabled={ro} className={d.world === w ? 'on' : ''} onClick={() => upd((v) => ({ ...v, world: w }))}>{w}</button>)}</div>
              {d.world === 'yours' && <input readOnly={ro} value={d.worldUrl} onChange={(e) => upd((v) => ({ ...v, worldUrl: e.target.value }))} placeholder="vrchat world link" />}
              {world && <div className="cards"><LinkCard l={world} /></div>}
            </div>
            <div className="fld"><span>live session <small>optional · {tz()}</small></span>
              <div className="seg">{['no, just send it', ...SLOTS].map((w) => <button key={w} disabled={ro} className={(d.session || 'no, just send it') === w ? 'on' : ''} onClick={() => upd((v) => ({ ...v, session: w === 'no, just send it' ? '' : w }))}>{w}</button>)}</div>
            </div>
          </>
        ) : k === 3 ? (
          <>
            <h4>show me what you like</h4>
            <div className={`drop ${d.refs ? 'has' : ''}`}>
              {d.refs === 0 && <span>drop images here, or click to choose · up to 8</span>}
              {Array.from({ length: d.refs }, (_, k) => <i key={k} style={{ backgroundImage: `url(${ALLP[(k * 3 + 1) % ALLP.length]})`, '--r': `${(k % 2 ? 1 : -1) * (3 + k)}deg` } as React.CSSProperties} />)}
            </div>
            <small className="note">private. only you and i can see them.</small>
          </>
        ) : k === 4 ? (
          <>
            <h4>extras and timing</h4>
            <div className="xtras">
              {(p ?? PRODUCTS[0]).addons.map(([n, v], k) => (
                <button key={n} disabled={ro} className={d.extras[k] ? 'on' : ''} onClick={() => upd((x) => ({ ...x, extras: x.extras.map((e, j) => (j === k ? !e : e)) }))}><i />{n}<em>+€{v}</em></button>
              ))}
            </div>
            <label className="fld"><span>need it by (optional)</span><input readOnly={ro} value={d.date} onChange={(e) => upd((v) => ({ ...v, date: e.target.value }))} placeholder="no rush" /></label>
          </>
        ) : (
          <>
            <h4>all good?</h4>
            <div className="rights">
              {!edit && <div className="fld"><span>what&apos;s it for</span><div className="seg">{USAGE.map(([n, v]) => <button key={n} disabled={ro} className={d.usage === n ? 'on' : ''} onClick={() => upd((x) => ({ ...x, usage: n }))}>{n}{v ? ` +€${v}` : ''}</button>)}</div></div>}
              <div className="fld"><span>can she post it</span><div className="seg">{GALLERY.map(([n, v]) => <button key={n} disabled={ro} className={d.gallery === n ? 'on' : ''} onClick={() => upd((x) => ({ ...x, gallery: n }))}>{n}{v ? ` +€${v}` : ''}</button>)}</div></div>
              <div className="two">
                <label className="fld"><span>credit me as</span><input readOnly={ro} value={d.credit} onChange={(e) => upd((v) => ({ ...v, credit: e.target.value }))} placeholder="@you" /></label>
                <div className="fld"><span>it&apos;s a gift</span>
                  <div className="seg"><button disabled={ro} className={d.gift ? 'on' : ''} onClick={() => upd((v) => ({ ...v, gift: !v.gift }))}>{d.gift ? 'yes, for…' : 'no'}</button></div>
                  {d.gift && <input readOnly={ro} value={d.giftTo} onChange={(e) => upd((v) => ({ ...v, giftTo: e.target.value }))} placeholder="their discord" />}
                </div>
              </div>
            </div>
            {!review && (<>
            <div className="checks">
              <button disabled={ro} className={d.adult ? 'on' : ''} onClick={() => upd((v) => ({ ...v, adult: !v.adult }))}><i />i&apos;m 18 or older</button>
              <button disabled={ro} className={d.terms ? 'on' : ''} onClick={() => upd((v) => ({ ...v, terms: !v.terms }))}><i />i read the terms: 50% up front, no reselling, credit her</button>
            </div>
            <button className={`send ${pressing ? 'press' : ''}`} disabled={ro || !(d.adult && d.terms)} onClick={() => upd((v) => ({ ...v, sent: true }))}>
              <svg viewBox="0 0 24 24"><path d="M20 4.5a17 17 0 0 0-4.3-1.3l-.5 1a16 16 0 0 0-4.4 0l-.5-1A17 17 0 0 0 6 4.5C3.3 8.6 2.5 12.6 2.9 16.5a17 17 0 0 0 5.2 2.6l1.1-1.8-1.7-.8.4-.3a12 12 0 0 0 10.2 0l.4.3-1.7.8 1.1 1.8a17 17 0 0 0 5.2-2.6c.5-4.5-.8-8.5-3.1-12zM9.3 14.1c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm5.4 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z" /></svg>
              sign in with discord and send
            </button>
            </>)}
          </>
  )
}

/** the price, line by line. extra: lines the order picks up later (a code, an extra round) */
export function OrderSum({ d, label = 'your order', extra = [], note, children }: { d: Draft; label?: string; extra?: [string, number][]; note?: ReactNode; children?: ReactNode }) {
  const PRODUCTS = useProducts()
  const p = d.type === null ? null : PRODUCTS[d.type]
  const edit = d.type === 1
  const lines = [...priceLines(d, PRODUCTS), ...extra]
  const total = lines.reduce((t, [, v]) => t + v, 0)
  return (
    <aside className="sum">
      <span className="kick">{label}</span>
      <b className="t">{p ? p.name : 'nothing yet'}</b>
      <ul>
        {lines.length ? lines.map(([n, v]) => <li key={n}><span>{n}</span><em>{v < 0 ? `−€${-v}` : n.startsWith('base') ? `${p?.from ? 'from ' : ''}€${v}` : `+€${v}`}</em></li>) : <li><span>base</span><em>·</em></li>}
        {!edit && d.cast.length > 0 && <li className="info"><span>cast</span><em>{d.cast.join(', ')}</em></li>}
        {!edit && d.format.length > 0 && <li className="info"><span>format</span><em>{d.format.join(' · ')}</em></li>}
        {edit && <li className="info"><span>license</span><em>{d.license}</em></li>}
        <li className="info"><span>references</span><em>{d.refs || '·'}</em></li>
      </ul>
      <div className="tot"><span>total</span><b key={total}>€{total}</b></div>
      {children}
      {note !== undefined ? note : <small>{p ? (edit ? 'a quote: she confirms the price after looking at your model' : `€${(total / 2).toFixed(2)} up front, the rest before delivery`) : 'pick a type to see the price'}</small>}
    </aside>
  )
}
export const totalOf = (d: Draft, extra: [string, number][] = []) => [...priceLines(d), ...extra].reduce((t, [, v]) => t + v, 0)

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
const WALK = ['what are we making', 'your idea', 'the shoot', 'references', 'extras and a date', 'rights and send', 'sent ♡']
const NEXT = '.dnav .btnp'
const AIM: [number, string, string?][][] = [
  [[0, '.types button[data-k="0"]'], [0.8, NEXT]],
  [[0, '.pane textarea'], [0.82, '.pane .seg button', 'just me'], [0.93, NEXT]],
  [[0, '.qty button[aria-label="more"]'], [0.17, '.fmts button', '4:5'], [0.28, '.fmts button', '9:16'], [0.38, '.cast button', 'reokiy'], [0.48, '.cast button', 'mira'], [0.6, '.seg button', 'one of hers'], [0.76, '.seg button', 'sat 21:00'], [0.93, NEXT]],
  [[0, '.drop'], [0.93, NEXT]],
  [[0, '.xtras button', 'skip the line'], [0.4, '.xtras button', 'raw files'], [0.7, '.pane .fld input'], [0.93, NEXT]],
  [[0, '.seg button', 'socials'], [0.12, '.seg button', 'after 30 days'], [0.22, '.pane .fld input'], [0.36, '.checks button', '18'], [0.47, '.checks button', 'terms'], [0.62, '.send']],
  [],
]
export function OrderRoom({ buddy, avatar }: { buddy: boolean; avatar: Avatar }) {
  const [ref, p] = usePin<HTMLElement>()
  const n = CBEATS.length
  const x = p * n
  const i = Math.min(n - 1, Math.floor(x))
  const lp = clamp(x - i)
  const active = p > 0 && p < 1
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (active) { setPose(CBEATS[i].pose); say(CBEATS[i].line) } }, [i, active])
  // the form, as she has filled it in at this point of the scroll
  // beats: 0 type, 1 idea, 2 the shoot, 3 references, 4 extras, 5 send, 6 sent
  const after = (k: number, at = 0) => i > k || (i === k && lp > at)
  const d: Draft = {
    ...EMPTY,
    type: i > 0 || lp > 0.45 ? 0 : null,
    idea: i < 1 ? '' : i > 1 ? IDEA : IDEA.slice(0, Math.round(clamp(lp * 1.3) * IDEA.length)),
    people: after(1, 0.88) ? 'just me' : '',
    qty: after(2, 0.15) ? 8 : 5,
    format: [...(after(2, 0.25) ? ['4:5'] : []), ...(after(2, 0.35) ? ['9:16'] : [])],
    cast: [...(after(2, 0.45) ? ['reokiy'] : []), ...(after(2, 0.55) ? ['mira'] : [])],
    world: after(2, 0.7) ? 'one of hers' : '',
    session: after(2, 0.85) ? 'sat 21:00' : '',
    refs: i < 3 ? 0 : i > 3 ? 4 : Math.min(4, Math.floor(lp * 5)),
    extras: [after(4, 0.1), false, after(4, 0.5)],
    date: after(4, 0.8) ? 'before dec 20' : '',
    usage: after(5, 0.1) ? 'socials' : 'personal',
    gallery: after(5, 0.2) ? 'after 30 days' : 'yes',
    credit: after(5, 0.3) ? '@mochi.vr' : '',
    adult: after(5, 0.45), terms: after(5, 0.55),
    sent: i === 6,
  }
  const step = Math.min(LAST, i)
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
  const nextPress = i < LAST && target?.[1] === NEXT && lp > 0.96
  // your turn: the same form, but yours to fill
  const [mine, setMine] = useState<Draft | null>(null)
  const [myStep, setMyStep] = useState(0)
  const b = CBEATS[i]
  return (
    <section ref={ref} id="order-page" className={`corder c${i}`}>
      <div className="stage">
        <div className="otext">
          <span className="kick">ordering</span>
          <h2 className="sh2">she&apos;ll show<br />you how</h2>
          <ol className="walk">
            {WALK.map((w, k) => (
              <li key={w} className={k < i ? 'done' : k === i ? 'now' : ''}>
                <i>{k < i ? '✓' : k + 1}</i><b>{w}</b>
                {k === i && <><p>{b.cap}</p><span className="bar"><em style={{ width: `${Math.round(lp * 100)}%` }} /></span></>}
              </li>
            ))}
          </ol>
          <button className="ghost" onClick={() => { setMine({ ...EMPTY }); setMyStep(0) }}>skip, let me do it →</button>
        </div>
        <div className="cbox" ref={box}>
          <MascotSlot id="cs-order" w={200} h={200} shot="bust" className="om" />
          <Configurator d={d} step={step} pressing={pressing} />
          <div className={`dnav ${i >= LAST ? 'gone' : ''}`} aria-hidden="true">
            <span className="ghost">← back</span>
            <span className={`btnp ${nextPress ? 'press' : ''}`}>next →</span>
          </div>
          <span className={`hand ${aim ? 'on' : ''}`} style={aim ? { transform: `translate(${aim.x}px, ${aim.y}px)` } : undefined} aria-hidden="true">
            <i key={aimKey} />
            <svg viewBox="0 0 24 24"><path d="M5 2.5v17.2l4.4-4.1 2.9 6.4 3.1-1.4-2.9-6.3h6z" fill="#fde8ef" stroke="#14040f" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          </span>
          {i === 3 && <span className="toss" key={d.refs} aria-hidden="true" style={{ backgroundImage: `url(${ALLP[(d.refs * 3 + 1) % ALLP.length]})` }} />}
          {i === 6 && <div className="party" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <i key={k} style={{ '--k': k } as React.CSSProperties} />)}</div>}
        </div>
        <span className="can" aria-hidden="true"><b>MANGO</b><i /><i /></span>
        {buddy && <div className="buddy b-order"><ModelSlot name={avatar.name} /></div>}
      </div>
      {mine && (
        <div className="mine" role="dialog" aria-label="your order">
          <div className="minebox">
            <button className="x" onClick={() => setMine(null)} aria-label="close">✕</button>
            <Configurator d={mine} step={myStep} go={setMyStep} set={(f) => setMine((v) => f(v ?? EMPTY))} />
            <div className="minenav">
              <button className="ghost" disabled={myStep === 0} onClick={() => setMyStep((s) => s - 1)}>← back</button>
              {myStep < LAST && <button className="btnp" disabled={!canReach(mine, myStep + 1)} onClick={() => setMyStep((s) => s + 1)}>next →</button>}
            </div>
          </div>
        </div>
      )}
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
          <a href="#order">products</a><a href="#how">how it works</a><a href="#order-page">your order</a><a href="#faq">questions</a><a href="#tos">terms</a>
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
