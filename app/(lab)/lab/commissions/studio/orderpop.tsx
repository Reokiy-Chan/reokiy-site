'use client'
// Your order, as a popup over the commissions site. Top: her stage, where she acts out what
// changed since your last visit. Bottom: the same panel language as the configurator.
import { Fragment, useCallback, useEffect, useRef, useState, useMemo, type ReactNode } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { setPose, say, type Pose } from '../kit'
import './orderpop.css'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.jpg`)
const LOGO = '/images/logo-1024.webp'
const STATUSES = ['new', 'in line', 'deposit paid', 'in work', 'preview', 'delivered']
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------------------------------------------ */
/* links: pasted urls become cards (same recognizer as the admin)      */
/* ------------------------------------------------------------------ */
type Kind = 'booth' | 'drive' | 'mega' | 'world' | 'image' | 'web'
type Link = { kind: Kind; url: string; title: string; sub?: string; price?: string; img?: string }
// mockup stand-in for booth's public item json (booth.pm/ja/items/<id>.json, fetched server-side later)
const BOOTH: Record<string, { name: string; shop: string; price: string; img: string }> = {
  '5123877': { name: 'Pastel Hoodie', shop: 'mochi atelier', price: '¥1,500', img: PICS[1] },
  '4410023': { name: 'Bunny Ears', shop: 'usagi works', price: '¥800', img: PICS[3] },
}
const URL_RE = /https?:\/\/[^\s]+/g
export function sniff(raw: string): Link | null {
  let u: URL
  try { u = new URL(raw) } catch { return null }
  const h = u.hostname.replace(/^www\./, '')
  const item = /booth\.pm$/.test(h) && u.pathname.match(/items\/(\d+)/)
  if (item) {
    const b = BOOTH[item[1]]
    return { kind: 'booth', url: raw, title: b?.name ?? 'booth item', sub: b ? `${b.shop} · #${item[1]}` : `#${item[1]}`, price: b?.price, img: b?.img }
  }
  if (h === 'drive.google.com') return { kind: 'drive', url: raw, title: 'google drive', sub: u.pathname.includes('folders') ? 'folder' : 'file' }
  if (h === 'mega.nz') return { kind: 'mega', url: raw, title: 'mega', sub: u.pathname.startsWith('/folder') ? 'folder' : 'file' }
  const w = h.endsWith('vrchat.com') && raw.match(/wrld_[\w-]+/)
  if (w) return { kind: 'world', url: raw, title: 'vrchat world', sub: w[0].slice(0, 13) + '…' }
  if (/\.(jpe?g|png|webp|gif)$/i.test(u.pathname)) return { kind: 'image', url: raw, title: u.pathname.split('/').pop() ?? 'image', sub: h, img: raw }
  return { kind: 'web', url: raw, title: h, sub: u.pathname.length > 1 ? u.pathname.slice(0, 24) : undefined }
}
const GLYPH: Record<Kind, string> = { booth: 'booth', drive: 'drive', mega: 'mega', world: 'world', image: 'img', web: 'link' }
function LinkCard({ l }: { l: Link }) {
  return (
    <a className={`lnk ${l.kind}`} href={l.url} target="_blank" rel="noreferrer">
      {l.img ? <i style={{ backgroundImage: `url(${l.img})` }} /> : <i><span>{GLYPH[l.kind]}</span></i>}
      <span className="lt"><b>{l.title}</b>{l.sub && <small>{l.sub}</small>}</span>
      {l.price ? <em>{l.price}</em> : l.kind === 'booth' && <em className="tag">booth</em>}
    </a>
  )
}
/** text with its urls swapped for cards */
function Rich({ text }: { text: string }) {
  const parts: ReactNode[] = []
  const cards: Link[] = []
  let at = 0
  for (const m of text.matchAll(URL_RE)) {
    parts.push(text.slice(at, m.index))
    const l = sniff(m[0])
    if (l) cards.push(l); else parts.push(m[0])
    at = (m.index ?? 0) + m[0].length
  }
  parts.push(text.slice(at))
  const t = parts.join('').trim()
  return <>{t && <span>{t}</span>}{cards.length > 0 && <span className="cards">{cards.map((l, k) => <LinkCard key={k} l={l} />)}</span>}</>
}

/* ------------------------------------------------------------------ */
/* the order                                                           */
/* ------------------------------------------------------------------ */
type Msg = { who: 'shop bot' | 'reokiy' | 'you'; t: string; at: string; day?: string }
type Order = { status: number; spot: number; deposit: boolean; rest: boolean; preview: boolean; rounds: number; delivered: boolean; msgs: Msg[]; unread: number }
export type Ev = 'queue' | 'deposit' | 'msg' | 'work' | 'preview' | 'delivered'
const START: Order = {
  status: 1, spot: 3, deposit: false, rest: false, preview: false, rounds: 0, delivered: false, unread: 0,
  msgs: [
    { who: 'shop bot', t: 'order #0043 is in. i’ll dm you every step.', at: '21:04', day: 'nov 18' },
    { who: 'you', t: 'can she wear this? https://booth.pm/ja/items/5123877', at: '21:06' },
    { who: 'shop bot', t: 'you’re #3 in line · eta about 9 days', at: '21:06' },
  ],
}
type Tab = 'pay' | 'chat' | 'mine' | 'preview' | 'files'
const TABS: [Tab, string][] = [['pay', 'payments'], ['chat', 'chat'], ['mine', 'your order'], ['preview', 'preview'], ['files', 'your files']]
// each change: what she does on the stage, which panel it opens, what it changes
const ACTS: Record<Ev, { label: string; pose: Pose; line: string; tab: Tab; fx: string; apply: (o: Order) => Order }> = {
  queue: { label: 'you moved up in line', pose: 'footFlick', line: 'move it, move it!', tab: 'pay', fx: 'kick', apply: (o) => ({ ...o, spot: Math.max(1, o.spot - 1) }) },
  deposit: { label: 'your deposit is in', pose: 'slamDrawer', line: 'paid! *slam*', tab: 'pay', fx: 'stamp', apply: (o) => ({ ...o, deposit: true, status: Math.max(o.status, 2), spot: 1 }) },
  msg: { label: 'she wrote to you', pose: 'paperPlane', line: 'you’ve got mail ♡', tab: 'chat', fx: 'plane', apply: (o) => ({ ...o, unread: o.unread + 1, msgs: [...o.msgs, { who: 'reokiy', t: 'starting your shoot tonight! rooftop world okay? https://vrchat.com/home/world/wrld_4cf554b4-430c-4f8f-b53e-1f294eed230b', at: '18:32', day: 'today' }] }) },
  work: { label: 'it’s in work', pose: 'reachRow', line: 'next step!', tab: 'mine', fx: 'push', apply: (o) => ({ ...o, status: Math.max(o.status, 3) }) },
  preview: { label: 'your preview is ready', pose: 'takeTag', line: 'ta-da!', tab: 'preview', fx: 'curtain', apply: (o) => ({ ...o, preview: true, status: Math.max(o.status, 4) }) },
  delivered: { label: 'it’s yours', pose: 'paperPlane', line: 'catch! ♡', tab: 'files', fx: 'code', apply: (o) => ({ ...o, rest: true, delivered: true, status: 5 }) },
}
const SHOTS = [5, 2, 6]
const REFS = [PICS[1], PICS[4], PICS[6]]

/** the preview's watermark: her logo tiled on the bias, one big seal in the middle */
// seeded per round: the scatter is stable while you look, and different on every round (harder to clone out)
function scatter(seed: number, n: number) {
  let s = seed * 9301 + 49297
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  // jittered grid: random-looking but no clumps or holes
  const cols = 8, rows = Math.ceil(n / cols)
  return Array.from({ length: n }, (_, k) => ({ x: ((k % cols) + r()) / cols * 100, y: (Math.floor(k / cols) + r()) / rows * 100, size: 26 + r() * 54, rot: -40 + r() * 80, op: 0.28 + r() * 0.3, word: r() < 0.35 }))
}
function Watermark({ round }: { round: number }) {
  const marks = useMemo(() => scatter(round, 48), [round])
  return (
    <span className="wm" aria-hidden="true">
      <span className="scatter">
        {marks.map((m, k) => (
          <b key={k} style={{ left: `${m.x}%`, top: `${m.y}%`, rotate: `${m.rot}deg`, opacity: m.op, '--s': `${m.size}px` } as React.CSSProperties}>
            <img src={LOGO} alt="" />{m.word && 'reokiy'}
          </b>
        ))}
      </span>
      <span className="seal"><img src={LOGO} alt="" /><small>preview · round {round}</small></span>
    </span>
  )
}

export function OrderPopup({ open, from, onClose, news }: { open: boolean; from: DOMRect | null; onClose: () => void; news: Ev[] }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const [o, setO] = useState<Order>(START)
  const [tab, setTab] = useState<Tab>('pay')
  const [fx, setFx] = useState<string | null>(null)
  const [label, setLabel] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [paidNote, setPaidNote] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState(false)
  const [shot, setShot] = useState(0)
  const [pins, setPins] = useState<{ x: number; y: number; s: number }[]>([])
  const [changing, setChanging] = useState(false)
  const [note, setNote] = useState('')
  const [loved, setLoved] = useState(false)
  const [stars, setStars] = useState(0)
  const [refs, setRefs] = useState<string[]>(['https://booth.pm/ja/items/5123877', 'https://booth.pm/ja/items/4410023'])
  const [refDraft, setRefDraft] = useState('')
  const alive = useRef(false)
  const msgsEnd = useRef<HTMLDivElement>(null)

  const play = useCallback(async (evs: Ev[]) => {
    setPlaying(true)
    for (const ev of evs) {
      if (!alive.current) break
      const a = ACTS[ev]
      setLabel(a.label)
      setTab(a.tab)
      setPose(a.pose)
      await wait(650)
      setO((x) => a.apply(x))
      setFx(a.fx)
      say(a.line)
      await wait(1700)
      setFx(null)
    }
    setLabel(null)
    setPlaying(false)
    if (alive.current) setPose('sitWave')
  }, [])

  // open: pop out of the button that opened it; the page's own slots step aside for hers
  useEffect(() => {
    const d = dlg.current
    if (!d) return
    const others = [...document.querySelectorAll<HTMLElement>('.m')].filter((m) => !d.contains(m))
    if (open && !d.open) {
      d.showModal()
      others.forEach((m) => m.setAttribute('data-away', ''))
      alive.current = true
      const r = d.getBoundingClientRect()
      const ox = from ? from.left + from.width / 2 - r.left : r.width / 2, oy = from ? from.top + from.height / 2 - r.top : 0
      d.animate([{ transform: 'scale(.08)', opacity: 0, transformOrigin: `${ox}px ${oy}px` }, { transform: 'none', opacity: 1, transformOrigin: `${ox}px ${oy}px` }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' })
      const t = setTimeout(() => { if (news.length) void play(news); else { setPose('sitWave'); say('nothing new, all good ♡') } }, 700)
      return () => clearTimeout(t)
    }
    if (!open && d.open) {
      alive.current = false
      d.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 220, easing: 'ease-in' }).finished.then(() => { d.close(); others.forEach((m) => m.removeAttribute('data-away')) })
    }
  }, [open, from, news, play])

  useEffect(() => { if (tab === 'chat') msgsEnd.current?.scrollIntoView({ block: 'end' }) }, [tab, o.msgs.length, typing])

  const copy = (k: string, v: string) => { void navigator.clipboard?.writeText(v).catch(() => {}); setCopied(k); setTimeout(() => setCopied((c) => (c === k ? null : c)), 1600) }
  const send = (t: string) => {
    if (!t.trim()) return
    setO((x) => ({ ...x, msgs: [...x.msgs, { who: 'you', t: t.trim(), at: 'now', day: x.msgs.at(-1)?.day === 'today' ? undefined : 'today' }] }))
    setDraft('')
    setPose('readTag')
    // mockup: she answers a moment later
    setTimeout(() => setTyping(true), 700)
    setTimeout(() => { setTyping(false); setO((x) => ({ ...x, msgs: [...x.msgs, { who: 'reokiy', t: sniff(t.match(URL_RE)?.[0] ?? '')?.kind === 'booth' ? 'ooh cute, i’ll add it ♡' : 'got it ♡', at: 'now' }] })) }, 2600)
  }
  const sendChanges = () => {
    const n = o.rounds + 1
    send(`changes for round ${n}${pins.length ? ` (${pins.length} pin${pins.length > 1 ? 's' : ''} on the photos)` : ''}: ${note || 'see my pins'}`)
    setO((x) => ({ ...x, rounds: n }))
    setChanging(false); setNote(''); setPins([])
    setTab('chat')
  }

  const close = () => onClose()
  const word = STATUSES[o.status]
  const paid = (o.deposit ? 12.5 : 0) + (o.rest ? 12.5 : 0)
  const extra = o.rounds >= 2
  const live = draft.match(URL_RE)?.map(sniff).filter(Boolean) as Link[] | undefined
  const refLive = sniff(refDraft.trim())
  return (
    <dialog ref={dlg} className="opop" onCancel={(e) => { e.preventDefault(); close() }} onClick={(e) => { if (e.target === dlg.current) close() }} aria-label="your order #0043">
      <div className="ostage" data-fx={fx ?? undefined}>
        <span className="sword" aria-hidden="true" key={word}>{word}</span>
        <div className="sid">
          <span className="kick">photo set · ordered nov 18</span>
          <b>#0043</b>
          <span className="eta">{o.delivered ? 'delivered nov 27' : `eta · about ${[9, 9, 8, 5, 1, 0][o.status]} days`}</span>
        </div>
        <div className={`spot ${fx === 'kick' ? 'hit' : ''}`} key={`${o.spot}-${o.deposit}`}>
          <span className="kick">your spot</span>
          <b>{o.deposit ? '★' : `#${o.spot}`}</b>
          <small>{o.deposit ? 'you’re up' : `${o.spot - 1} ahead`}</small>
        </div>
        {fx === 'stamp' && <span className="bigstamp">paid ♡</span>}
        {fx === 'plane' && <span className="plane" />}
        {fx === 'code' && <span className="flycode">RK-0043</span>}
        <div className={`curtain ${o.preview ? 'open' : ''}`} style={{ backgroundImage: `url(${PICS[5]})` }}><i /><i /></div>
        <MascotSlot id="cs-pop" w={190} h={300} shot="full" className="popm" style={{ left: `${8 + (o.status / (STATUSES.length - 1)) * 76}%` }} />
        <ol className="horizon">
          {STATUSES.map((s, k) => <li key={s} className={k < o.status ? 'done' : k === o.status ? 'now' : ''} style={{ left: `${8 + (k / (STATUSES.length - 1)) * 76}%` }}><i /><span>{s}</span></li>)}
          <span className="fill" style={{ width: `${(o.status / (STATUSES.length - 1)) * 76}%` }} />
        </ol>
        {label && <span className="news" key={label}><small>since your last visit</small>{label}</span>}
        <button className="x" onClick={close} aria-label="close">✕</button>
      </div>

      <div className="obody">
        <nav className="orail">
          {TABS.map(([k, t]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); if (k === 'chat') setO((x) => ({ ...x, unread: 0 })) }}>
              {t}
              {k === 'chat' && o.unread > 0 && tab !== 'chat' && <em>{o.unread}</em>}
              {k === 'preview' && o.preview && !loved && <em className="dot" />}
              {k === 'pay' && !o.deposit && <small>€12.50 due</small>}
            </button>
          ))}
          <span className="railfoot">updates also reach your discord dms</span>
        </nav>

        <div className="opane" key={tab}>
          {tab === 'pay' && (
            <>
              <h4>payments <small>{paid ? `€${paid} of €25 paid` : 'nothing paid yet'}</small></h4>
              <div className="meter" aria-hidden="true"><i className={o.deposit ? 'on' : ''} /><i className={o.rest ? 'on' : ''} /></div>
              <div className={`prow ${fx === 'stamp' ? 'hit' : ''}`}>
                <div><b>deposit</b><small>{o.deposit ? 'paid nov 20 · paypal' : 'half up front, it starts your order'}</small></div>
                <span>€12.50</span>
                <em className={o.deposit ? 'ok' : paidNote === 'deposit' ? 'wait' : ''}>{o.deposit ? 'paid' : paidNote === 'deposit' ? 'checking' : 'to pay'}</em>
                {o.deposit && <span className="mini">paid ♡</span>}
              </div>
              <div className="prow">
                <div><b>the rest</b><small>{o.rest ? 'paid nov 27 · ko-fi' : o.deposit ? 'when you love the preview' : 'after the deposit'}</small></div>
                <span>€12.50</span>
                <em className={o.rest ? 'ok' : ''}>{o.rest ? 'paid' : 'later'}</em>
                {o.rest && <span className="mini">paid ♡</span>}
              </div>
              {!o.deposit || (loved && !o.rest) ? (
                <div className="methods">
                  <span className="kick">pay with</span>
                  <a href="#paypal"><b>paypal</b><small>paypal.me/[handle] · friends &amp; family</small><span>€12.50 →</span></a>
                  <a href="#kofi"><b>ko-fi</b><small>ko-fi.com/[handle] · one-off</small><span>€12.50 →</span></a>
                  <div className="ref">
                    <span>put this in the note so she knows it&apos;s you</span>
                    <button onClick={() => copy('ref', '#0043')}>#0043 <em>{copied === 'ref' ? 'copied ♡' : 'copy'}</em></button>
                  </div>
                  <button className="ghostb" disabled={!!paidNote} onClick={() => { setPaidNote(o.deposit ? 'rest' : 'deposit'); setPose('countCash'); say('i’ll check it ♡') }}>{paidNote ? 'sent! she checks within a day ♡' : 'i’ve paid'}</button>
                </div>
              ) : <p className="calm">{o.rest ? 'all paid. thank you ♡' : 'all set for now. the rest comes when you love the preview.'}</p>}
            </>
          )}
          {tab === 'chat' && (
            <>
              <h4>chat <small>same thread as your discord dms</small></h4>
              <div className="msgs">
                {o.msgs.map((m, k) => (
                  <Fragment key={k}>
                    {m.day && <span className="day">{m.day}</span>}
                    <div className={`msg ${m.who === 'you' ? 'you' : m.who === 'reokiy' ? 'her' : 'bot'}`}>
                      {m.who !== 'you' && <i className="av" style={m.who === 'reokiy' ? { backgroundImage: `url(${LOGO})` } : undefined}>{m.who === 'shop bot' ? 'bot' : ''}</i>}
                      <p><b>{m.who}<small>{m.at}</small></b><Rich text={m.t} />{m.who === 'you' && <small className="sent">✓ sent to her dms</small>}</p>
                    </div>
                  </Fragment>
                ))}
                {typing && <div className="msg her"><i className="av" style={{ backgroundImage: `url(${LOGO})` }} /><p className="typing"><span /><span /><span /></p></div>}
                <div ref={msgsEnd} />
              </div>
              <form className="reply" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
                {live && live.length > 0 && <div className="detect"><small>she&apos;ll see this as</small>{live.map((l, k) => <LinkCard key={k} l={l} />)}</div>}
                <div className="row">
                  <button type="button" className="clip" aria-label="attach an image" title="attach an image">+</button>
                  <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="write to her… paste a booth link and it turns into a card" />
                  <button disabled={!draft.trim()}>send</button>
                </div>
              </form>
            </>
          )}
          {tab === 'mine' && (
            <>
              <h4>your order <small>{o.status > 0 ? 'locked · ask in the chat for changes' : 'editable until she accepts it'}</small></h4>
              <dl>
                <dt>type</dt><dd>photo set · 6 photos</dd>
                <dt>your idea</dt><dd>a sunset on a rooftop, me sitting on the edge with my legs hanging, soft and a little sad ♡</dd>
                <dt>world</dt><dd>mine</dd>
                <dt>extras</dt><dd>rush, 48 h</dd>
                <dt>need it by</dt><dd>dec 1</dd>
              </dl>
              <span className="kick">references</span>
              <div className="refs">{REFS.map((r, k) => <i key={k} style={{ backgroundImage: `url(${r})` }} />)}</div>
              <span className="kick">outfit &amp; assets</span>
              <div className="cards">{refs.map((r, k) => { const l = sniff(r); return l && <LinkCard key={k} l={l} /> })}</div>
              {o.status === 0 && (
                <form className="addref" onSubmit={(e) => { e.preventDefault(); if (refLive) { setRefs((x) => [...x, refDraft.trim()]); setRefDraft('') } }}>
                  <input value={refDraft} onChange={(e) => setRefDraft(e.target.value)} placeholder="paste a booth, drive or image link" />
                  {refLive && <span className="found">{GLYPH[refLive.kind]} detected</span>}
                  <button disabled={!refLive}>add</button>
                </form>
              )}
              <div className="acts">
                <button className="ghostb" disabled={o.status > 0}>edit</button>
                <button className="ghostb danger" disabled={o.deposit}>cancel order</button>
                <small>{o.deposit ? 'paid orders are cancelled by asking her (see the tos)' : 'you can cancel until the deposit is paid'}</small>
              </div>
            </>
          )}
          {tab === 'preview' && (
            <>
              <h4>
                preview
                <small className="rounds">{[0, 1].map((k) => <i key={k} className={k < o.rounds ? 'used' : ''} />)}{extra ? `round ${o.rounds + 1} · +€8` : `${2 - o.rounds} change round${2 - o.rounds === 1 ? '' : 's'} included`}</small>
              </h4>
              <div className={`pv ${o.preview ? 'open' : ''} ${changing ? 'pinning' : ''}`}
                onClick={(e) => { if (!changing) return; const r = e.currentTarget.getBoundingClientRect(); setPins((p) => [...p, { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, s: shot }]) }}>
                <i key={shot} style={{ backgroundImage: `url(${PICS[SHOTS[shot]]})` }} />
                {o.preview ? <Watermark round={o.rounds + 1} /> : <small>your preview shows up here</small>}
                {pins.filter((p) => p.s === shot).map((p, k) => <b key={k} className="pin" style={{ left: `${p.x}%`, top: `${p.y}%` }}>{pins.indexOf(p) + 1}</b>)}
                {changing && <span className="hintpin">tap the photo to pin what to change</span>}
              </div>
              {o.preview && (
                <div className="thumbs">
                  {SHOTS.map((s, k) => <button key={k} className={k === shot ? 'on' : ''} onClick={() => setShot(k)} style={{ backgroundImage: `url(${PICS[s]})` }} aria-label={`photo ${k + 1}`}>{pins.some((p) => p.s === k) && <em>{pins.filter((p) => p.s === k).length}</em>}</button>)}
                  <span>{shot + 1} / {SHOTS.length} · low-res, watermarked</span>
                </div>
              )}
              {o.preview && !o.delivered && !changing && (
                <div className="choose">
                  <button className="love" onClick={() => { setLoved(true); setPose('blush'); say('yay ♡'); setTab('pay') }}>{loved ? 'loved ♡' : 'love it ♡'}</button>
                  {!loved && <button className="ghostb" onClick={() => setChanging(true)}>{extra ? 'ask for changes · +€8' : 'ask for changes'}</button>}
                </div>
              )}
              {changing && (
                <div className="changes">
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="what should change? pins help her find it" />
                  {extra && <label><input type="checkbox" defaultChecked /> i accept +€8 for this extra round</label>}
                  <div className="choose">
                    <button className="love" disabled={!note.trim() && !pins.length} onClick={sendChanges}>send changes</button>
                    <button className="ghostb" onClick={() => { setChanging(false); setPins([]) }}>never mind</button>
                  </div>
                </div>
              )}
            </>
          )}
          {tab === 'files' && (
            <>
              <h4>your files</h4>
              {o.delivered ? (
                <>
                  <span className="kick">redeem code</span>
                  <button className={`code ${fx === 'code' ? 'land' : ''}`} onClick={() => copy('code', 'RK-0043-MANGO')}>RK-0043-MANGO <em>{copied === 'code' ? 'copied ♡' : 'copy'}</em></button>
                  <small className="calm">only works on your account · redeem it on reokiy.com</small>
                  <span className="kick">full size</span>
                  <div className="cards"><LinkCard l={sniff('https://drive.google.com/drive/folders/1a2b3c')!} /></div>
                  <div className="review">
                    <b>how was it?</b>
                    <div className="rate">{[1, 2, 3, 4, 5].map((s) => <button key={s} className={s <= stars ? 'on' : ''} onClick={() => { setStars(s); setPose('blush') }} aria-label={`${s} of 5`}>♡</button>)}</div>
                    <textarea placeholder="a few words for the next client…" rows={2} />
                    <label><input type="checkbox" /> show my name and avatar</label>
                  </div>
                </>
              ) : (
                <>
                  <p className="calm">your redeem code and full-size files land here once the rest is paid.</p>
                  <span className="kick">what you sent her</span>
                  <div className="refs">{REFS.map((r, k) => <i key={k} style={{ backgroundImage: `url(${r})` }} />)}</div>
                </>
              )}
            </>
          )}
        </div>

        <aside className="osum">
          <span className="kick">order #0043</span>
          <b className="t">photo set</b>
          <ul>
            <li><span>base · 6 photos</span><em>€25</em></li>
            <li><span>rush, 48 h</span><em>+€15</em></li>
            <li><span>code SPRING</span><em>−€15</em></li>
            {extra && <li><span>extra round</span><em>+€8</em></li>}
          </ul>
          <div className="tot"><span>total</span><b>€{extra ? 33 : 25}</b></div>
          <div className="paid"><span>paid</span><em>€{paid}</em></div>
          <div className="due"><span>due now</span><em>€{!o.deposit || (loved && !o.rest) ? 12.5 : 0}</em></div>
          <a className="tos" href="#tos">tos · refunds</a>
        </aside>
      </div>

      <div className="osim">
        <span>mockup · simulate</span>
        {(Object.keys(ACTS) as Ev[]).map((e) => <button key={e} disabled={playing} onClick={() => play([e])}>{e}</button>)}
        <button disabled={playing} onClick={() => { setO(START); setLoved(false); setPaidNote(null); void play(['queue', 'deposit', 'msg']) }}>replay a visit</button>
      </div>
    </dialog>
  )
}
