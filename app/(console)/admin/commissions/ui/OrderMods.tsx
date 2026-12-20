'use client'
// The deck for the selected order: price, payments, thread, preview, delivery (and the client).
// Every button here is one op of PATCH /api/admin/commissions/orders/[id]; the server does the money and the checks.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { usePoll } from '../../ui/usePoll'
import { useShell } from '../../ui/Shell'
import { API, call, eur, clock, day, tag, paidCents, waitingQuote, ROUNDS_INCLUDED, type BoardOrder, type Detail, type ShopConfig } from './lib'

const MB = 1024 * 1024

export default function OrderMods({ o, cfg, refresh }: { o: BoardOrder; cfg: ShopConfig | undefined; refresh: () => void }) {
  const { say, toast } = useShell()
  const detail = usePoll<Detail>(`${API}/orders/${o.id}`, 8000)
  const d = detail.data?.order.id === o.id ? detail.data : null
  const url = `${API}/orders/${o.id}`
  const t = cfg?.types.find((x) => x.key === o.type)
  const closed = o.status === 'cancelled'
  const fin = cfg?.statuses.find((s) => s.finished)
  const finished = o.status === fin?.id
  const quoteWait = waitingQuote(cfg, o)
  const dep = o.payments.deposit, rest = o.payments.rest
  const [stamp, setStamp] = useState<'deposit' | 'rest' | null>(null)
  const [method, setMethod] = useState('')
  const [target, setTarget] = useState(''), [why, setWhy] = useState(''), [quote, setQuote] = useState('')
  const [msg, setMsg] = useState('')
  const [link, setLink] = useState(''), [file, setFile] = useState<File | null>(null)
  const [banning, setBanning] = useState(false), [days, setDays] = useState('')
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hot, setHot] = useState(false)
  // the how-it-works help: on the first visit, then remembered
  const [help, setHelp] = useState(false)
  useEffect(() => { setHelp(localStorage.getItem('cm-help') !== 'off') }, [])
  const toggleHelp = () => setHelp((h) => { localStorage.setItem('cm-help', h ? 'off' : 'on'); return !h })
  const tip = (n: string, text: string) => help && <p className="tip"><b>{n}</b>{text}</p>
  const thread = useRef<HTMLDivElement>(null)

  useEffect(() => { setTarget(''); setWhy(''); setQuote(''); setMsg(''); setLink(''); setFile(null); setBanning(false); setSure(false) }, [o.id])
  useEffect(() => { thread.current?.scrollTo({ top: thread.current.scrollHeight }) }, [o.id, o.thread.length])

  // one request at a time: the button waits, the answer goes to her bubble, a refusal to a toast
  const run = async (p: Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) => {
    setBusy(true)
    const r = await p
    setBusy(false)
    if (!r.ok) { toast(r.error ?? 'that did not work'); return false }
    say(ok); after?.(); refresh(); detail.refresh()
    return true
  }
  const op = (body: Record<string, unknown> | FormData) => call(url, 'PATCH', body)

  const pay = (which: 'deposit' | 'rest') => run(op({ op: 'pay', which, method }), 'paid! *stamp*', () => { setStamp(which); setTimeout(() => setStamp(null), 900) })
  const adjust = (e: FormEvent) => {
    e.preventDefault()
    const to = Math.round(Number(target.replace(',', '.')) * 100)
    if (!Number.isFinite(to) || target.trim() === '') return toast('type the new total, like 45')
    if (to - o.totalCents === 0) return toast('that is the total already')
    run(op({ op: 'price', cents: to - o.totalCents, reason: why.trim() }), `total is ${eur(to)} now`, () => { setTarget(''); setWhy('') })
  }
  const sendQuote = (e: FormEvent) => {
    e.preventDefault()
    const c = Math.round(Number(quote.replace(',', '.')) * 100)
    if (!Number.isFinite(c) || quote.trim() === '') return toast('type the quote, like 55')
    run(op({ op: 'quote', cents: c }), 'quote sent. she will tell them ♡', () => setQuote(''))
  }
  const write = (e: FormEvent) => {
    e.preventDefault()
    if (msg.trim()) run(op({ op: 'message', text: msg.trim() }), 'sent to their dms and the order page', () => setMsg(''))
  }
  const preview = (files: FileList | null) => {
    const list = [...(files ?? [])]
    if (!list.length) return
    if (list.length > 6) return toast('up to 6 images at a time')
    if (list.some((f) => f.size > 4 * MB)) return toast('4 MB each, shrink the big ones first')
    const f = new FormData()
    f.append('op', 'preview')
    list.forEach((x) => f.append('files', x))
    run(op(f), 'preview sent, watermarked and lowered ♡')
  }
  const deliver = (e: FormEvent) => {
    e.preventDefault()
    if (file && file.size > 4 * MB) return toast('up to 4 MB here, use a link for bigger files')
    const f = new FormData()
    f.append('op', 'deliver')
    if (link.trim()) f.append('link', link.trim())
    if (file) f.append('files', file)
    run(op(f), 'catch! ♡', () => { setLink(''); setFile(null) })
  }
  const ban = (e: FormEvent) => { e.preventDefault(); run(op({ op: 'ban', days: days.trim() === '' ? null : Number(days) }), days.trim() ? `banned for ${days} days` : 'banned for good', () => setBanning(false)) }
  const cancel = () => (sure ? run(op({ op: 'cancel' }), `${tag(o.number)} is cancelled`, () => setSure(false)) : (setSure(true), say('really? press again to cancel it')))

  const lines = o.lines
  const rounds = Math.max(ROUNDS_INCLUDED, o.rounds)
  const banned = d?.client.ban && (d.client.ban.until === null || d.client.ban.until > Date.now())
  const restOpen = rest.cents <= 0 || rest.paid
  const prices = quoteWait ? 'quote' : t?.pricing ?? 'fixed'
  const dis = busy || closed
  const sum = lines.reduce((a, l) => a + l.cents, 0)

  return (
    <div className="cmr cmmodsc">
      <div className="helpbar">
        <button type="button" className={help ? 'on' : ''} onClick={toggleHelp}>{help ? 'hide the guide' : '? how this panel works'}</button>
        {help && <span>work left to right: <b>1</b> price · <b>2</b> deposit · <b>3</b> preview · <b>4</b> rest · <b>5</b> deliver. the yellow line above the order says which one is next. the thread is always open.</span>}
      </div>
      <div className="mod">
        <span className="kick"><span>{help && <i className="stepn">1</i>}price · {tag(o.number)}</span><span>{prices}</span></span>
        {tip('what you charge', quoteWait ? 'this is what the options add up to. type your own price below and send it: they accept or decline on their page. the deposit (half) opens after they accept.' : 'fixed price from the options they picked. nothing to do here unless you want to adjust it.')}
        <div className="receipt">
          <h4>{quoteWait && !o.quote ? 'no price yet' : eur(quoteWait && o.quote ? o.quote.cents : o.totalCents)}</h4>
          <div className="lns">{lines.map((l, i) => <div key={i} className="ln"><span>{l.label}{l.flag ? ' · ?' : ''}</span><span>{eur(l.cents)}</span></div>)}</div>
          <div className="ln tot"><span>lines add up to</span><span>{eur(sum)}</span></div>
        </div>
        {quoteWait
          ? <form className="adj" onSubmit={sendQuote}>{!quote && sum > 0 && <button type="button" className="use" onClick={() => setQuote(String(sum / 100))}>use {eur(sum)}</button>}<input value={quote} onChange={(e) => setQuote(e.target.value)} placeholder={o.quote ? `sent ${eur(o.quote.cents)} · ${o.quote.state}` : 'quote €…'} inputMode="decimal" /><button disabled={dis}>{o.quote ? 'resend' : 'send quote'}</button></form>
          : <form className="adj" onSubmit={adjust}><input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="adjust to €…" inputMode="decimal" disabled={dis || finished} /><input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="why" maxLength={80} disabled={dis || finished} /><button disabled={dis || finished || !why.trim()}>set</button></form>}
      </div>

      <div className="mod">
        <span className="kick"><span>{help && <i className="stepn">2 · 4</i>}payments</span><span>{eur(paidCents(o))} paid</span></span>
        {tip('did the money arrive?', 'they pay you outside the site. when you see it in your account press "mark paid". the deposit comes first (it starts the work), the rest comes after they have seen the preview.')}
        {([['deposit', dep], ['rest', rest]] as const).map(([k, p]) => (
          <div key={k} className={`pay ${p.paid ? 'ok' : ''}`}>
            <div>
              <b>{k === 'deposit' ? 'deposit' : 'the rest'}</b>
              <small>{p.paid ? `${p.method ?? 'paid'}${p.paidAt ? ` · ${day(p.paidAt)}` : ''}` : p.claimed ? 'they said they paid' : quoteWait ? (o.quote?.state === 'sent' ? 'waiting for them to accept the quote' : 'send the quote first') : k === 'deposit' ? 'not yet' : 'after the preview'}</small>
            </div>
            <span>{eur(p.cents)}</span>
            {p.paid ? <span className={`stamp ${stamp === k ? 'hit' : ''}`}>paid</span> : <button onClick={() => pay(k)} disabled={dis || quoteWait || (k === 'rest' && !dep.paid)} title={quoteWait ? 'send the quote and wait for them to accept it' : k === 'rest' && !dep.paid ? 'the deposit comes first' : undefined}>mark paid</button>}
          </div>
        ))}
        {!!cfg?.payMethods.length && <select className="via" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="paid with"><option value="">paid with…</option>{cfg.payMethods.map((m) => <option key={m.name}>{m.name}</option>)}</select>}
      </div>

      <div className="mod">
        <span className="kick"><span>thread</span><span>{o.thread.length} message{o.thread.length === 1 ? '' : 's'}</span></span>
        {tip('talk to them', 'this is the chat with the client. what you write here also reaches them as a Discord DM. what they answer in Discord shows up here.')}
        <div className="thread" ref={thread}>
          {o.thread.length === 0 && <p className="you"><b>{o.client.name}</b>nothing yet</p>}
          {o.thread.map((m, i) => (
            <p key={i} className={m.from === 'owner' ? 'me' : 'you'}><b>{m.from === 'owner' ? 'you' : o.client.name}</b>{m.text}{m.images?.length ? ` · ${m.images.length} image${m.images.length > 1 ? 's' : ''}` : ''}<small>{clock(m.at)}</small></p>
          ))}
        </div>
        <form onSubmit={write}><input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="write to them…" maxLength={2000} disabled={closed} /><button disabled={dis || !msg.trim()}>send</button></form>
      </div>

      <div className="mod">
        <span className="kick"><span>{help && <i className="stepn">3</i>}preview</span><span>round {o.rounds + 1} of {ROUNDS_INCLUDED}</span></span>
        {tip('show your progress', 'drag images onto the box (or click it). they are watermarked and made smaller automatically before the client sees them. two rounds of changes are included.')}
        <label className={`dz${hot ? ' hot' : ''}${busy ? ' busy' : ''}${dis || finished ? ' off' : ''}`}
          onDragEnter={(e) => { e.preventDefault(); setHot(true) }} onDragOver={(e) => { e.preventDefault(); setHot(true) }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHot(false) }}
          onDrop={(e) => { e.preventDefault(); setHot(false); if (!dis && !finished) preview(e.dataTransfer.files) }}>
          <span>{busy ? 'sending, watermarking…' : hot ? 'let go to send them' : 'drop photos here'}</span><small>jpg, png or webp, up to 6 · watermarked and lowered before they see it</small>
          <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" disabled={dis || finished} onChange={(e) => { preview(e.target.files); e.target.value = '' }} />
        </label>
        {o.previews.length > 0 && <div className="pv">{o.previews.slice(-6).map((p) => <a key={p.id} href={`/api/c/files/${p.id}`} target="_blank" rel="noreferrer" style={{ backgroundImage: `url(/api/c/files/${p.id})` }} aria-label="open preview" />)}</div>}
        <div className="rounds">{Array.from({ length: rounds }, (_, i) => <i key={i} className={i < o.rounds ? 'used' : ''} />)}<small>{rounds > ROUNDS_INCLUDED || o.rounds >= ROUNDS_INCLUDED ? 'more rounds ' : 'third round '}{t ? `+${eur(t.roundCents)}` : ''}</small></div>
      </div>

      <div className="mod">
        <span className="kick"><span>{help && <i className="stepn">5</i>}deliver</span><span>{o.delivery ? 'sent' : 'not yet'}</span></span>
        {tip('give them the files', 'once everything is paid: paste a link to the full-size files (or attach one) and press "make the code". they get a redeem code that opens the download.')}
        {o.delivery
          ? <div className="lcd"><b>{d?.delivery?.code ?? '…'}</b>bound to {o.client.name} · single use{d?.delivery?.redeemed ? ' · redeemed' : ''}</div>
          : (
            <form className="dlv" onSubmit={deliver}>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="full-size link (drive, mega)" disabled={dis || !restOpen} />
              <label className="pick" title="one file, up to 4 MB">{file ? file.name.slice(0, 10) : 'file'}<input type="file" hidden disabled={dis || !restOpen} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
              <button disabled={dis || !restOpen || (!link.trim() && !file)}>make the code</button>
            </form>
          )}
        {!o.delivery && !restOpen && <small className="hint">mark the rest as paid first, the files only reach them then</small>}
        <div className="client">
          <span className="kick">client</span>
          <small>{d ? `${d.client.orders} order${d.client.orders === 1 ? '' : 's'} · last ${day(d.client.last)}` : '…'}</small>
          {banned
            ? <button className="ban" onClick={() => run(op({ op: 'ban', unban: true }), 'ban lifted')}>lift ban</button>
            : <button className="ban" onClick={() => setBanning((v) => !v)}>ban…</button>}
        </div>
        {banning && <form className="adj" onSubmit={ban}><input value={days} onChange={(e) => setDays(e.target.value)} placeholder="days, empty for good" inputMode="numeric" /><button disabled={busy}>ban</button></form>}
        {!closed && !finished && <button className="cancel" onClick={cancel} disabled={busy}>{sure ? 'yes, cancel it' : 'cancel order…'}</button>}
      </div>
    </div>
  )
}
