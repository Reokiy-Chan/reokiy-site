'use client'
// Your order, as a popup over the commissions site. Top: her stage, where she acts out what
// changed since your last visit. Bottom: the same panel language as the configurator.
import { mainUrl } from '../../../(site)/lib/commissionsUrl'
import { openTerms } from './TermsSheet'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { usePoll } from '../../../(console)/admin/ui/usePoll'
import MascotSlot from '../../../(site)/components/MascotSlot'
import { setPose, say, type Pose } from './kit'
import { confetti } from '../../../(site)/lib/motion'
import { fold, unfold } from '../../../(site)/lib/popFx'
import { sniff, LinkCard, Rich, URL_RE, eur, type Link } from './links'
import PushButton from './PushButton'
import { StepBody, OrderSum, stepNames, useCfg } from './cine2'
import type { ActiveOrderSummary, orderView } from '../../../lib/commissions/orders'
import type { Ev, Order } from '../../../lib/commissions/queue'
import type { Draft } from '../../../lib/commissions/types'
import { art } from '../../../(site)/content/art'
import './orderpop.css'

const LOGO = '/images/logo-1024.webp'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ROUNDS = 2
const day = (t: number) => new Date(t).toLocaleDateString('en', { month: 'short', day: 'numeric' }).toLowerCase()
const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const euro = (c: number) => `€${eur(c)}`

type Tab = 'pay' | 'chat' | 'mine' | 'preview' | 'files'
const TABS: [Tab, string][] = [['pay', 'payments'], ['chat', 'chat'], ['mine', 'your order'], ['preview', 'preview'], ['files', 'your files']]
const GLY: Record<string, string> = { pay: '€', chat: '✉', mine: '#', preview: '◐', files: '↓' }
// each act (the status's own act name): what she does on the stage, which panel it opens, its effect
const ACTS: Record<string, { pose: Pose; line: string; tab: Tab; fx: string }> = {
  kick: { pose: 'footFlick', line: 'move it, move it!', tab: 'pay', fx: 'kick' },
  stamp: { pose: 'slamDrawer', line: 'paid! *slam*', tab: 'pay', fx: 'stamp' },
  mail: { pose: 'paperPlane', line: 'you’ve got mail ♡', tab: 'chat', fx: 'plane' },
  push: { pose: 'reachRow', line: 'next step!', tab: 'mine', fx: 'push' },
  curtain: { pose: 'takeTag', line: 'ta-da!', tab: 'preview', fx: 'curtain' },
  throw: { pose: 'paperPlane', line: 'catch! ♡', tab: 'files', fx: 'code' },
}
type View = Awaited<ReturnType<typeof orderView>> & { news: Ev[] }
type Pin = { x: number; y: number; s: number }

export default function OrderPopup({ id, open, from, onClose, onRead, orders, onSelect }: { id: string | null; open: boolean; from: DOMRect | null; onClose: () => void; onRead: (id: string, closed: boolean) => void; orders: ActiveOrderSummary[]; onSelect: (id: string | null) => void }) {
  const { config } = useCfg()
  const [redeemUrl, setRedeemUrl] = useState('https://reokiy.s7lver.xyz/#redeem-code')
  useEffect(() => { setRedeemUrl(mainUrl() + '/#redeem-code') }, [])
  const dlg = useRef<HTMLDialogElement>(null)
  const poll = usePoll<View>(`/api/c/orders/${id}`, 2000, !!id && open)
  useEffect(() => {
    if (!open || !id) return
    const refresh = poll.refresh
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('online', refresh) }
  }, [open, id, poll.refresh])
  const v = open && poll.data?.order.id === id ? poll.data : null
  const [tab, setTab] = useState<Tab>('pay')
  const [fx, setFx] = useState<string | null>(null)
  const [label, setLabel] = useState<string | null>(null)
  const [unread, setUnread] = useState(0)
  const [copied, setCopied] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [shot, setShot] = useState(0)
  const [pins, setPins] = useState<Pin[]>([])
  const [changing, setChanging] = useState(false)
  const [note, setNote] = useState('')
  const [accept, setAccept] = useState(false)
  const [edit, setEdit] = useState<Draft | null>(null)
  const [sure, setSure] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const alive = useRef(false)
  const playing = useRef(false)
  const generation = useRef(0)
  const handled = useRef<View | null>(null)
  const pending = useRef<Ev[]>([])
  const msgsEnd = useRef<HTMLDivElement>(null)

  const play = useCallback(async (evs: Ev[], statuses: typeof config.statuses) => {
    const acts = evs.flatMap((e) => { const a = e.act ?? statuses.find((s) => s.id === e.status)?.act; return a && ACTS[a] ? [{ a, text: e.text }] : [] })
    if (!acts.length) return
    const run = generation.current
    playing.current = true
    setUnread((n) => n + acts.filter((x) => x.a === 'mail').length)
    for (const { a, text } of acts) {
      if (!alive.current || generation.current !== run) return
      const act = ACTS[a]
      setLabel(text); setPose(act.pose)
      await wait(650)
      if (!alive.current || generation.current !== run) return
      setFx(act.fx); say(act.line)
      if ((a === 'stamp' || a === 'throw' || a === 'curtain') && dlg.current) { const r = dlg.current.getBoundingClientRect(); confetti(dlg.current, r.width / 2, r.height * 0.3, a === 'throw' ? 40 : 22) }
      await wait(1700)
      if (!alive.current || generation.current !== run) return
      setFx(null)
    }
    setLabel(null)
    playing.current = false
    if (alive.current) setPose('sitWave')
  }, [])

  // Reset the selected order's local interaction and animation state when switching.
  useEffect(() => {
    generation.current++
    playing.current = false
    pending.current = []
    setTab('pay'); setFx(null); setLabel(null); setUnread(0); setText(''); setShot(0)
    setPins([]); setChanging(false); setNote(''); setAccept(false); setEdit(null)
    setSure(false); setErr(''); setCopied(null); setBusy(false)
  }, [id])

  // A single snapshot updates every tab, even while the mascot is animating.
  useEffect(() => {
    if (!v || !alive.current || handled.current === v) return
    const first = handled.current?.order.id !== v.order.id
    const finished = !!v.statuses.find((s) => s.id === v.order.status)?.finished
    handled.current = v
    onRead(v.order.id, finished || v.order.status === 'cancelled')
    if (first && finished && v.delivery) setTab('files')
    pending.current.push(...v.news)
    if (!playing.current && pending.current.length) {
      const run = generation.current
      const drain = async () => {
        while (alive.current && run === generation.current && pending.current.length) {
          await play(pending.current.splice(0), v.statuses)
        }
      }
      void drain()
    }
  }, [v, onRead, play])

  // open: pop out of the button that opened it; the page's own slots step aside for hers
  useEffect(() => {
    const d = dlg.current
    if (!d) return
    const others = [...document.querySelectorAll<HTMLElement>('.m')].filter((m) => !d.contains(m))
    if (open && !d.open) {
      d.showModal()
      others.forEach((m) => m.setAttribute('data-away', ''))
      alive.current = true
      unfold(d, from ?? null)
      setPose('sitWave')
    }
    if (!open && d.open) {
      alive.current = false; generation.current++; playing.current = false; pending.current = []; setFx(null); setLabel(null); setUnread(0)
      setEdit(null); setChanging(false); setPins([]); setSure(false); setErr('')
      void fold(d, from ?? null).then(() => { d.close(); others.forEach((m) => m.removeAttribute('data-away')) })
    }
  }, [open, from])

  // while it is open the page behind does not scroll: the wheel stays in the popup
  useEffect(() => {
    if (!open) return
    document.body.classList.add('ck-noscroll')
    return () => document.body.classList.remove('ck-noscroll')
  }, [open])

  const o = v?.order
  const thread = o?.thread
  useEffect(() => { if (tab === 'chat') msgsEnd.current?.scrollIntoView({ block: 'end' }) }, [tab, thread?.length, thread?.at(-1)?.at])

  const post = async (path: string, body?: unknown) => {
    setBusy(true); setErr('')
    const r = await fetch(`/api/c/orders/${id}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) }).then((x) => x.json()).catch(() => ({ ok: false, error: 'could not reach the shop, try again' }))
    setBusy(false)
    if (!r.ok) setErr(r.error ?? 'something went wrong')
    else poll.refresh()
    return r as { ok: boolean; waitlisted?: boolean; place?: number }
  }
  const copy = (k: string, val: string) => { void navigator.clipboard?.writeText(val).catch(() => {}); setCopied(k); setTimeout(() => setCopied((c) => (c === k ? null : c)), 1600) }

  const close = () => onClose()
  const statuses = (v?.statuses ?? config.statuses).filter((s) => s.id !== 'cancelled') // a cancelled order is off the rail
  const live = text.match(URL_RE)?.map(sniff).filter(Boolean) as Link[] | undefined

  let body = null
  let stage = null
  if (o && v) {
    const idx = statuses.findIndex((s) => s.id === o.status)
    const cancelled = o.status === 'cancelled'
    const cur = statuses[idx]
    const finished = !!cur?.finished
    const workAt = statuses.findIndex((s) => s.act === 'push')
    const t = config.types.find((x) => x.key === o.type)
    const quoteWait = t?.pricing === 'quote' && o.quote?.state !== 'accepted'
    const waitlisted = quoteWait && v.waitlist !== null
    const dep = o.payments.deposit, rest = o.payments.rest
    const depPaid = dep.paid, restPaid = rest.paid
    const previewOpen = o.previews.length > 0
    const extra = o.rounds >= ROUNDS
    const roundCents = t?.roundCents ?? 0
    const paid = (depPaid ? dep.cents : 0) + (restPaid ? rest.cents : 0)
    const target = !dep.paid ? 'deposit' : o.loved && !rest.paid ? 'rest' : null
    const due = quoteWait || cancelled ? 0 : target ? o.payments[target].cents : 0
    const num = `#${String(o.number).padStart(4, '0')}`
    const first = statuses[0]?.id
    const canEdit = o.status === first && !dep.paid
    const names = stepNames(config, o.draft)
    const msgs = thread ?? o.thread
    const shown = o.previews[Math.min(shot, o.previews.length - 1)]
    const doneAt = o.events.find((e) => e.status && statuses.find((s) => s.id === e.status)?.finished)?.at
    const word = cancelled ? 'cancelled' : cur?.label ?? o.status
    const pos = Math.max(0, idx) / Math.max(1, statuses.length - 1)

    stage = (
      <div className="ostage" data-fx={fx ?? undefined}>
        {poll.error && <button className="orderretry" onClick={poll.refresh}>updates paused · retry</button>}
        <span className="motes" aria-hidden="true">{Array.from({ length: 16 }, (_, k) => <i key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${-(k * 1.7) % 9}s`, animationDuration: `${8 + (k % 5) * 2}s` }} />)}</span>
        <span className="sword" aria-hidden="true" key={word}>{word}</span>
        <div className="sid">
          <span className="kick">{t?.name ?? o.type} · ordered {day(o.createdAt)}</span>
          <b>{num}</b>
          <span className="eta">{cancelled ? 'cancelled' : finished ? `delivered ${doneAt ? day(doneAt) : ''}` : quoteWait ? o.quote?.state === 'sent' ? 'your quote is ready' : 'waiting for her quote' : v.customerDeadline ? `estimated completion · ${day(v.customerDeadline)}` : v.eta ? `eta · about ${v.eta} days${o.type === 'edit' ? ' after deposit' : ''}` : ''}</span>
        </div>
        <div className={`spot ${fx === 'kick' ? 'hit' : ''}`} key={`${v.spot}-${depPaid}`}>
          <span className="kick">your spot</span>
          <b>{cancelled ? '·' : waitlisted ? '#' + v.waitlist : quoteWait ? '·' : finished ? '♡' : idx >= workAt && workAt >= 0 ? '★' : v.spot ? `#${v.spot}` : '·'}</b>
          <small>{cancelled ? 'not in line' : waitlisted ? v.slotAvailable ? 'slot available · accept your quote' : 'on the waitlist' : quoteWait ? 'no slot yet' : finished ? 'all done' : idx >= workAt && workAt >= 0 ? 'you’re up' : v.spot ? `${v.spot - 1} ahead` : 'waiting'}</small>
        </div>
        {fx === 'stamp' && <span className="bigstamp">paid ♡</span>}
        {fx === 'plane' && <span className="plane" />}
        {fx === 'code' && <span className="flycode">{v.delivery?.code ?? num}</span>}
        <div className={`curtain ${previewOpen ? 'open' : ''}`} style={{ backgroundImage: `url(${art(5)})` }}><i /><i /></div>
        <MascotSlot id="cs-pop" w={190} h={268} shot="full" className="popm" style={{ left: `${34 + pos * 34}%` }} />
        <ol className="horizon">
          {statuses.map((s, k) => <li key={s.id} className={k < idx ? 'done' : k === idx ? 'now' : ''} style={{ left: `${8 + (k / Math.max(1, statuses.length - 1)) * 76}%` }}><i /><span>{s.label}</span></li>)}
          <span className="fill" style={{ width: `${pos * 76}%` }} />
        </ol>
        {label && <span className="news" role="status" key={label}><small>since your last visit</small>{label}</span>}
        <button className="x" onClick={close} aria-label="close">✕</button>
        <button className="orderback" disabled={busy} onClick={() => onSelect(null)}>← all orders</button>
      </div>
    )

    const pick = (k: Tab) => { setTab(k); setErr(''); if (k === 'chat') setUnread(0) }
    const sendMsg = async () => { const m = text.trim(); if (!m) return; setText(''); setPose('readTag'); await post('message', { text: m }) }
    body = (
      <div className="cfg opbody">
        <ol className="rail">
          {TABS.map(([k, name]) => (
            <li key={k} className={tab === k ? 'now' : ''} role="button" tabIndex={0} onClick={() => pick(k)} onKeyDown={(e) => { if (e.key === 'Enter') pick(k) }}>
              <i>{GLY[k]}</i>
              <span className="tl">{name}{k === 'pay' && !!due && <small>{euro(due)} due</small>}</span>
              {k === 'chat' && unread > 0 && tab !== 'chat' && <em>{unread}</em>}
              {k === 'preview' && previewOpen && !o.loved && !finished && <em className="dot" />}
            </li>
          ))}
          <li className="railfoot">updates also reach your discord dms<PushButton /></li>
        </ol>

        <div className="pane opane" key={tab}>
          {tab === 'pay' && (
            <>
              <h4>payments <small>{paid ? `${euro(paid)} of ${euro(o.totalCents)} paid` : 'nothing paid yet'}</small></h4>
              {quoteWait && !cancelled && (
                <div className="methods">
                  <span className="kick">{o.quote ? 'her quote' : 'your quote'}</span>
                  {o.quote?.state === 'sent' ? (
                    <>
                      <p className="calm">she looked at your model: <b>{euro(o.quote.cents)}</b> in total. accept it and your order takes a slot.</p>
                      <div className="choose">
                        <button className="love" disabled={busy} onClick={() => void post('quote', { accept: true, cents: o.quote?.cents })}>accept the quote</button>
                        <button className="ghostb" disabled={busy} onClick={() => void post('quote', { accept: false, cents: o.quote?.cents })}>decline</button>
                      </div>
                    </>
                  ) : <p className="calm">{o.quote?.state === 'declined' ? 'you declined the quote.' : 'she’s looking at your model. her quote shows up here, and nothing is due until you accept it.'}</p>}
                </div>
              )}
              {(!quoteWait || o.quote?.state === 'sent') && <>
              <div className="meter" aria-hidden="true"><i className={depPaid ? 'on' : ''} /><i className={restPaid ? 'on' : ''} /></div>
              <div className={`prow ${fx === 'stamp' ? 'hit' : ''}`}>
                <div><b>deposit</b><small>{depPaid ? `paid${dep.paidAt ? ` ${day(dep.paidAt)}` : ''}${dep.method ? ` · ${dep.method}` : ''}` : 'half up front, it starts your order'}</small></div>
                <span>{euro(dep.cents)}</span>
                <em className={depPaid ? 'ok' : dep.claimed ? 'wait' : ''}>{depPaid ? 'paid' : cancelled ? 'cancelled' : dep.claimed ? 'checking' : quoteWait ? 'after acceptance' : 'to pay'}</em>
                {depPaid && <span className="mini">paid ♡</span>}
              </div>
              <div className="prow">
                <div><b>the rest</b><small>{restPaid ? `paid${rest.paidAt ? ` ${day(rest.paidAt)}` : ''}${rest.method ? ` · ${rest.method}` : ''}` : dep.paid ? 'when you love the preview' : 'after the deposit'}</small></div>
                <span>{euro(rest.cents)}</span>
                <em className={restPaid ? 'ok' : rest.claimed ? 'wait' : ''}>{restPaid ? 'paid' : cancelled ? 'cancelled' : rest.claimed ? 'checking' : 'later'}</em>
                {restPaid && <span className="mini">paid ♡</span>}
              </div>
              </>}
              {!cancelled && !finished && (
                <div role="region" className="payment-methods" aria-labelledby="payment-methods-title">
                  <h5 id="payment-methods-title">payment methods</h5>
                  {v.payMethods.length ? (
                    <ul>
                      {v.payMethods.map((method, index) => {
                        const link = /^https?:\/\//i.test(method.link) ? method.link : null
                        return (
                          <li key={index}>
                            <span className="payment-icon" aria-hidden="true">{link ? '↗' : '€'}</span>
                            <div>
                              <b>{method.name}</b>
                              {method.note && <small>{method.note}</small>}
                            </div>
                            {link && <a href={link} target="_blank" rel="noopener noreferrer" aria-label={'open payment link for ' + method.name}>open payment link ↗</a>}
                          </li>
                        )
                      })}
                    </ul>
                  ) : <p className="calm">no payment methods are listed yet. ask in the order chat.</p>}
                </div>
              )}
              {target && !quoteWait && !cancelled && !finished ? (
                <div className="methods">
                  <div className="ref">
                    <span>put this in the note so she knows it&apos;s you</span>
                    <button onClick={() => copy('ref', num)}>{num} <em>{copied === 'ref' ? 'copied ♡' : 'copy'}</em></button>
                  </div>
                  <button className="ghostb" disabled={busy || !!o.payments[target].claimed} onClick={async () => { const r = await post('paid', { which: target }); if (r.ok) { setPose('countCash'); say('i’ll check it ♡') } }}>{o.payments[target].claimed ? 'sent! she checks within a day ♡' : 'i’ve paid'}</button>
                </div>
              ) : (cancelled || !quoteWait) && <p className="calm">{cancelled ? 'this order was cancelled.' : rest.paid ? 'all paid. thank you ♡' : 'all set for now. the rest comes when you love the preview.'}</p>}
              {err && <p className="calm" role="alert">{err}</p>}
            </>
          )}
          {tab === 'chat' && (
            <>
              <h4>chat <small>same thread as your discord dms</small></h4>
              <div className="msgs">
                {msgs.length === 0 && <p className="calm">nothing yet. write to her here, or paste a booth link and it turns into a card.</p>}
                {msgs.map((m, k) => (
                  <Fragment key={k}>
                    {(k === 0 || day(msgs[k - 1].at) !== day(m.at)) && <span className="day">{day(m.at) === day(Date.now()) ? 'today' : day(m.at)}</span>}
                    <div className={`msg ${m.from === 'client' ? 'you' : 'her'}`}>
                      {m.from === 'owner' && <i className="av" style={{ backgroundImage: `url(${LOGO})` }} />}
                      <p><b>{m.from === 'client' ? 'you' : 'reokiy'}<small>{clock(m.at)}</small></b><Rich text={m.text} />{m.images?.map((f) => <img key={f} src={`/api/c/files/${f}`} alt="" style={{ maxWidth: '100%', borderRadius: 10 }} />)}</p>
                    </div>
                  </Fragment>
                ))}
                <div ref={msgsEnd} />
              </div>
              <form className="reply" onSubmit={(e) => { e.preventDefault(); void sendMsg() }}>
                {live && live.length > 0 && <div className="detect"><small>she&apos;ll see this as</small>{live.map((l, k) => <LinkCard key={k} l={l} />)}</div>}
                <div className="row">
                  <input value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="write to her… paste a booth link and it turns into a card" />
                  <button disabled={!text.trim() || busy}>send</button>
                </div>
                {err && <small className="calm" role="alert">{err}</small>}
              </form>
            </>
          )}
          {tab === 'mine' && (
            <>
              <h4>your order <small>{canEdit ? 'editable until she accepts it' : 'locked · ask in the chat for changes'}</small></h4>
              <div className="steps">
                {names.slice(1).map((nm, i) => (
                  <section key={nm + i} className="rstep">
                    <span className="rk"><i>{i + 2}</i>{nm}</span>
                    <StepBody d={edit ?? o.draft} k={i + 1} set={edit ? (f) => setEdit((x) => x && f(x)) : undefined} review />
                  </section>
                ))}
              </div>
              {err && <p className="calm" role="alert">{err}</p>}
              <div className="acts">
                {edit ? (
                  <>
                    <button className="ghostb" disabled={busy} onClick={async () => { const r = await post('edit', edit); if (r.ok) setEdit(null) }}>save changes</button>
                    <button className="ghostb" disabled={busy} onClick={() => { setEdit(null); setErr('') }}>never mind</button>
                  </>
                ) : (
                  <>
                    <button className="ghostb" disabled={!canEdit} onClick={() => setEdit(o.draft)}>edit</button>
                    <button className="ghostb danger" disabled={dep.paid || dep.claimed || cancelled || finished || busy} onClick={() => { if (!sure) { setSure(true); return } setSure(false); void post('cancel') }} onBlur={() => setSure(false)}>{sure ? 'really cancel?' : 'cancel order'}</button>
                  </>
                )}
                <small>{dep.paid || dep.claimed ? 'paid orders are cancelled by asking her (see the tos)' : 'you can cancel until the deposit is paid'}</small>
              </div>
            </>
          )}
          {tab === 'preview' && (
            <>
              <h4>
                preview
                <small className="rounds">{Array.from({ length: ROUNDS }, (_, k) => <i key={k} className={k < o.rounds ? 'used' : ''} />)}{extra ? `round ${o.rounds + 1}${roundCents ? ` · +${euro(roundCents)}` : ''}` : `${ROUNDS - o.rounds} change round${ROUNDS - o.rounds === 1 ? '' : 's'} included`}</small>
              </h4>
              <div className={`pv ${previewOpen ? 'open' : ''} ${changing ? 'pinning' : ''}`}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => { if (!changing) return; const r = e.currentTarget.getBoundingClientRect(); setPins((p) => [...p, { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, s: shot }]) }}>
                {shown?.kind === 'video'
                  ? <video src={`/api/c/files/${shown.id}`} controls controlsList="nodownload noplaybackrate" disablePictureInPicture playsInline style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <i key={shown?.id ?? 'none'} style={shown ? { backgroundImage: `url(/api/c/files/${shown.id})` } : undefined} />}
                {!previewOpen && <small>your preview shows up here</small>}
                {pins.filter((p) => p.s === shot).map((p, k) => <b key={k} className="pin" style={{ left: `${p.x}%`, top: `${p.y}%` }}>{pins.indexOf(p) + 1}</b>)}
                {changing && <span className="hintpin">tap the photo to pin what to change</span>}
              </div>
              {previewOpen && (
                <div className="thumbs">
                  {o.previews.map((p, k) => <button key={p.id} className={k === shot ? 'on' : ''} onClick={() => setShot(k)} style={{ backgroundImage: `url(/api/c/files/${p.id})` }} aria-label={`preview ${k + 1}`}>{pins.some((x) => x.s === k) && <em>{pins.filter((x) => x.s === k).length}</em>}</button>)}
                  <span>{Math.min(shot, o.previews.length - 1) + 1} / {o.previews.length} · low-res, watermarked</span>
                </div>
              )}
              {previewOpen && !finished && !cancelled && !changing && (
                <div className="choose">
                  <button className="love" disabled={busy || !!o.loved} onClick={async (e) => {
                    const b = e.currentTarget.getBoundingClientRect()
                    const r = await post('preview', { action: 'love' })
                    if (!r.ok) return
                    setPose('blush'); say('yay ♡')
                    const d = dlg.current; if (d) { const dr = d.getBoundingClientRect(); confetti(d, b.left - dr.left + b.width / 2, b.top - dr.top, 30) }
                    setTimeout(() => setTab('pay'), 900)
                  }}>{o.loved ? 'loved ♡' : 'love it ♡'}</button>
                  {!o.loved && <button className="ghostb" onClick={() => setChanging(true)}>{extra && roundCents ? `ask for changes · +${euro(roundCents)}` : 'ask for changes'}</button>}
                </div>
              )}
              {changing && (
                <div className="changes">
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000} placeholder="what should change? pins help her find it" />
                  {extra && roundCents > 0 && <label><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> i accept +{euro(roundCents)} for this extra round</label>}
                  <div className="choose">
                    <button className="love" disabled={busy || (!note.trim() && !pins.length) || (extra && roundCents > 0 && !accept)} onClick={async () => {
                      const r = await post('preview', { action: 'changes', note, pins, accept })
                      if (r.ok) { setChanging(false); setNote(''); setPins([]); setAccept(false); setTab('chat') }
                    }}>send changes</button>
                    <button className="ghostb" onClick={() => { setChanging(false); setPins([]) }}>never mind</button>
                  </div>
                </div>
              )}
              {err && <p className="calm" role="alert">{err}</p>}
            </>
          )}
          {tab === 'files' && (
            <>
              <h4>your files</h4>
              {v.delivery ? (
                <>
                  <span className="kick">redeem code</span>
                  <button className={`code ${fx === 'code' ? 'land' : ''}`} onClick={() => copy('code', v.delivery!.code)}>{v.delivery.code} <em>{copied === 'code' ? 'copied ♡' : 'copy'}</em></button>
                  <small className="calm">sign in with the Discord account you ordered with, then paste the code on the main site</small>
                  {v.delivery.reward ? (
                    <>
                      <span className="kick">{v.delivery.reward.title || 'full size'}</span>
                      <div className="cards">{v.delivery.reward.type === 'link' && sniff(v.delivery.reward.content) ? <LinkCard l={sniff(v.delivery.reward.content)!} /> : <p className="calm"><Rich text={v.delivery.reward.content} /></p>}</div>
                    </>
                  ) : <a className="ghostb" href={redeemUrl} onClick={async (e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                    e.preventDefault()
                    let copied = false
                    try { await navigator.clipboard.writeText(v.delivery!.code); copied = true } catch {}
                    if (copied) location.assign(redeemUrl)
                    else setErr('could not copy the code. copy it above, then use the link below.')
                  }}>copy code &amp; redeem ↗</a>}
                  {err && <p className="calm" role="alert">{err} <a href={redeemUrl}>open redeem ↗</a></p>}
                </>
              ) : (
                <>
                  <p className="calm">your redeem code and full-size files land here once the rest is paid.</p>
                  {o.draft.refs.some((r) => r.length > 8) && (
                    <>
                      <span className="kick">what you sent her</span>
                      <div className="refs">{o.draft.refs.filter((r) => r.length > 8).map((r) => <i key={r} style={{ backgroundImage: `url(/api/c/files/${r})` }} />)}</div>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>

        <OrderSum d={o.draft} label={`order ${num}`} lines={o.lines} note={<a className="tos" href="/c/tos" onClick={(e) => { e.preventDefault(); openTerms('cancelling-and-refunds') }}>tos · refunds</a>}>
          <div className="paid"><span>paid</span><em key={paid}>{euro(paid)}</em></div>
          <div className="due"><span>due now</span><em>{euro(due)}</em></div>
        </OrderSum>
      </div>
    )
  }

  return (
    <dialog ref={dlg} className={id ? "opop" : "opop pickorders"} onCancel={(e) => { e.preventDefault(); close() }} onClick={(e) => { if (e.target === dlg.current) close() }} aria-label={id ? "your order" : "your orders"}>
      {!id ? (
        <div className="orderpicker">
          <button className="x" onClick={close} aria-label="close">✕</button>
          <header><span className="kick">your commissions</span><h2>your orders</h2></header>
          {orders.length ? <ul>{orders.map((order) => <li key={order.id}><button onClick={() => onSelect(order.id)}><b>#{String(order.number).padStart(4, '0')}</b><span>{order.what}<small>{order.status}</small></span>{order.news > 0 && <em>{order.news} new</em>}<span aria-hidden="true">→</span></button></li>)}</ul> : <p>no active orders right now ♡</p>}
        </div>
      ) : <>
      {stage ?? <div className="ostage"><button className="x" onClick={close} aria-label="close">✕</button></div>}
      {body ?? <div className="cfg opbody">{poll.error && <button className="orderretry" onClick={poll.refresh}>couldn’t load your order · retry</button>}</div>}
      </>}
    </dialog>
  )
}
