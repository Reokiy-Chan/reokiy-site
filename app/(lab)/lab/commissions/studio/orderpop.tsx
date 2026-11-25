'use client'
// Your order, as a popup over the commissions site. Top: her stage, where she acts out what
// changed since your last visit. Bottom: the same panel language as the configurator.
import { useCallback, useEffect, useRef, useState } from 'react'
import MascotSlot from '../../../../(site)/components/MascotSlot'
import { setPose, say, type Pose } from '../kit'
import './orderpop.css'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.jpg`)
const STATUSES = ['new', 'in line', 'deposit paid', 'in work', 'preview', 'delivered']
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

type Msg = { who: 'shop bot' | 'reokiy' | 'you'; t: string; at: string }
type Order = { status: number; spot: number; deposit: boolean; rest: boolean; preview: boolean; rounds: number; delivered: boolean; msgs: Msg[]; unread: number }
export type Ev = 'queue' | 'deposit' | 'msg' | 'work' | 'preview' | 'delivered'
const START: Order = {
  status: 1, spot: 3, deposit: false, rest: false, preview: false, rounds: 0, delivered: false, unread: 0,
  msgs: [
    { who: 'shop bot', t: 'order #0043 is in. i’ll dm you every step.', at: 'nov 18' },
    { who: 'shop bot', t: 'you’re #3 in line · eta about 9 days', at: 'nov 18' },
  ],
}
type Tab = 'pay' | 'chat' | 'mine' | 'preview' | 'files'
const TABS: [Tab, string][] = [['pay', 'payments'], ['chat', 'chat'], ['mine', 'your order'], ['preview', 'preview'], ['files', 'your files']]
// each change: what she does on the stage, which panel it opens, what it changes
const ACTS: Record<Ev, { label: string; pose: Pose; line: string; tab: Tab; fx: string; apply: (o: Order) => Order }> = {
  queue: { label: 'you moved up in line', pose: 'footFlick', line: 'move it, move it!', tab: 'pay', fx: 'kick', apply: (o) => ({ ...o, spot: Math.max(1, o.spot - 1) }) },
  deposit: { label: 'your deposit is in', pose: 'slamDrawer', line: 'paid! *slam*', tab: 'pay', fx: 'stamp', apply: (o) => ({ ...o, deposit: true, status: Math.max(o.status, 2), spot: 1 }) },
  msg: { label: 'she wrote to you', pose: 'paperPlane', line: 'you’ve got mail ♡', tab: 'chat', fx: 'plane', apply: (o) => ({ ...o, unread: o.unread + 1, msgs: [...o.msgs, { who: 'reokiy', t: 'starting your shoot tonight! rooftop world okay?', at: 'today' }] }) },
  work: { label: 'it’s in work', pose: 'reachRow', line: 'next step!', tab: 'mine', fx: 'push', apply: (o) => ({ ...o, status: Math.max(o.status, 3) }) },
  preview: { label: 'your preview is ready', pose: 'takeTag', line: 'ta-da!', tab: 'preview', fx: 'curtain', apply: (o) => ({ ...o, preview: true, status: Math.max(o.status, 4) }) },
  delivered: { label: 'it’s yours', pose: 'paperPlane', line: 'catch! ♡', tab: 'files', fx: 'code', apply: (o) => ({ ...o, rest: true, delivered: true, status: 5 }) },
}

export function OrderPopup({ open, from, onClose, news }: { open: boolean; from: DOMRect | null; onClose: () => void; news: Ev[] }) {
  const dlg = useRef<HTMLDialogElement>(null)
  const [o, setO] = useState<Order>(START)
  const [tab, setTab] = useState<Tab>('pay')
  const [fx, setFx] = useState<string | null>(null)
  const [label, setLabel] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [paidNote, setPaidNote] = useState(false)
  const alive = useRef(false)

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

  const close = () => onClose()
  const word = STATUSES[o.status]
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
              {t}{k === 'chat' && o.unread > 0 && tab !== 'chat' && <em>{o.unread}</em>}
            </button>
          ))}
        </nav>

        <div className="opane" key={tab}>
          {tab === 'pay' && (
            <>
              <h4>payments</h4>
              <div className={`prow ${fx === 'stamp' ? 'hit' : ''}`}><div><b>deposit</b><small>half up front</small></div><span>€12.50</span><em className={o.deposit ? 'ok' : ''}>{o.deposit ? 'paid' : 'to pay'}</em></div>
              <div className="prow"><div><b>the rest</b><small>{o.deposit ? 'before delivery' : 'after the deposit'}</small></div><span>€12.50</span><em className={o.rest ? 'ok' : ''}>{o.rest ? 'paid' : 'later'}</em></div>
              {!o.deposit ? (
                <div className="methods">
                  <a href="#paypal"><b>paypal</b><small>paypal.me/[handle]</small><span>€12.50 →</span></a>
                  <a href="#kofi"><b>ko-fi</b><small>ko-fi.com/[handle]</small><span>€12.50 →</span></a>
                  <p>put <b>#0043</b> in the note so she knows it&apos;s you.</p>
                  <button className="ghostb" onClick={() => setPaidNote(true)}>{paidNote ? 'thanks! she’ll check it soon ♡' : 'i’ve paid'}</button>
                </div>
              ) : <p className="calm">all set for now. the rest comes when you approve the preview.</p>}
            </>
          )}
          {tab === 'chat' && (
            <>
              <h4>chat <small>also in your discord dms</small></h4>
              <div className="msgs">{o.msgs.map((m, k) => <p key={k} className={m.who === 'you' ? 'you' : m.who === 'reokiy' ? 'her' : ''}><b>{m.who}<small>{m.at}</small></b>{m.t}</p>)}</div>
              <form className="reply" onSubmit={(e) => e.preventDefault()}><input placeholder="write to her…" /><button>send</button></form>
            </>
          )}
          {tab === 'mine' && (
            <>
              <h4>your order</h4>
              <dl>
                <dt>type</dt><dd>photo set</dd>
                <dt>your idea</dt><dd>a sunset on a rooftop, me sitting on the edge with my legs hanging, soft and a little sad ♡</dd>
                <dt>world</dt><dd>mine</dd>
                <dt>extras</dt><dd>rush, 48 h</dd>
              </dl>
              <div className="refs">{[1, 4, 6].map((n) => <i key={n} style={{ backgroundImage: `url(${PICS[n]})` }} />)}</div>
              <div className="acts">
                <button className="ghostb" disabled={o.status > 0}>edit</button>
                <button className="ghostb danger" disabled={o.deposit}>cancel order</button>
                <small>{o.status > 0 ? 'locked now: ask in the chat for changes' : 'editable until she accepts it'}</small>
              </div>
            </>
          )}
          {tab === 'preview' && (
            <>
              <h4>preview <small>round {o.rounds + 1} · 2 included</small></h4>
              <div className={`pv ${o.preview ? 'open' : ''}`}>
                <i style={{ backgroundImage: `url(${PICS[5]})` }} />
                {o.preview ? <span className="wm" aria-hidden="true">{Array.from({ length: 12 }, (_, k) => <b key={k}>reokiy ♡ preview</b>)}</span> : <small>your preview shows up here</small>}
              </div>
              {o.preview && !o.delivered && (
                <div className="choose">
                  <button className="love">love it ♡</button>
                  <button className="ghostb" onClick={() => setO((x) => ({ ...x, rounds: x.rounds + 1 }))}>{o.rounds >= 2 ? 'changes · +€8' : 'ask for changes'}</button>
                </div>
              )}
            </>
          )}
          {tab === 'files' && (
            <>
              <h4>your files</h4>
              {o.delivered ? (
                <>
                  <button className={`code ${fx === 'code' ? 'land' : ''}`} onClick={() => setCopied(true)}>RK-0043-MANGO <em>{copied ? 'copied ♡' : 'copy'}</em></button>
                  <small className="calm">only works on your account · redeem it on reokiy.com</small>
                  <div className="review">
                    <b>how was it?</b>
                    <div className="rate">{[1, 2, 3, 4, 5].map((s) => <button key={s}>♡</button>)}</div>
                    <textarea placeholder="a few words for the next client…" rows={2} />
                    <label><input type="checkbox" /> show my name and avatar</label>
                  </div>
                </>
              ) : <p className="calm">your redeem code lands here once the rest is paid.</p>}
            </>
          )}
        </div>

        <aside className="osum">
          <span className="kick">order #0043</span>
          <b className="t">photo set</b>
          <ul>
            <li><span>base</span><em>€25</em></li>
            <li><span>rush, 48 h</span><em>+€15</em></li>
            <li><span>code SPRING</span><em>−€15</em></li>
          </ul>
          <div className="tot"><span>total</span><b>€25</b></div>
          <div className="paid"><span>paid</span><em>€{(o.deposit ? 12.5 : 0) + (o.rest ? 12.5 : 0)}</em></div>
        </aside>
      </div>

      <div className="osim">
        <span>mockup · simulate</span>
        {(Object.keys(ACTS) as Ev[]).map((e) => <button key={e} disabled={playing} onClick={() => play([e])}>{e}</button>)}
        <button disabled={playing} onClick={() => { setO(START); void play(['queue', 'deposit', 'msg']) }}>replay a visit</button>
      </div>
    </dialog>
  )
}
