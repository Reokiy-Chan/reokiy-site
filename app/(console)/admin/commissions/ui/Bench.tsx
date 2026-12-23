'use client'
// The bench under the belt: what they asked for, the one thing to do now, and the chat.
// Every button is one op of PATCH /api/admin/commissions/orders/[id]; the server does the money and the checks.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { usePoll } from '../../ui/usePoll'
import { useShell } from '../../ui/Shell'
import { IMAGE_UPLOAD_BUDGET, shrinkImage } from '@/app/lib/commissions/shrink-image'
import { avatarDeadlines, AVATAR_INTERNAL_DAYS, AVATAR_PUBLIC_DAYS } from '@/app/lib/commissions/deadlines'
import FactValue from './FactValue'
import { tint } from './Line'
import { API, ago, call, clock, day, eur, facts, lastNews, refUrl, stage, tag, typeName, ROUNDS_INCLUDED, type BoardOrder, type Detail, type Order, type Res, type ShopConfig } from './lib'

const MB = 1024 * 1024
const cents = (t: string) => { const n = Math.round(Number(t.replace(',', '.')) * 100); return t.trim() && Number.isFinite(n) ? n : null }
type Tool = 'price' | 'move' | 'note' | 'cancel' | 'ban' | null

export default function Bench({ o, cfg, done, changed }: {
  o: BoardOrder; cfg: ShopConfig | undefined
  /** a step was finished: stamp the slip, send the ticket down the belt. `after` is the order as the server left it */
  done: (o: BoardOrder, after: Order, stamp: string, line: string) => void
  /** something changed that does not move the ticket */
  changed: (closed?: boolean) => void
}) {
  const { say, act } = useShell()
  const url = `${API}/orders/${o.id}`
  const detail = usePoll<Detail>(url, 8000)
  const chat = usePoll<{ orderId: string; thread: Order['thread'] }>(`${url}?thread=1`, 2000)
  const d = detail.data?.order.id === o.id ? detail.data : null
  const thread = chat.data?.orderId === o.id ? chat.data.thread : o.thread
  const st = stage(cfg, o)
  const who = o.client.name
  const { deposit, rest } = o.payments
  const finished = st.step === 5
  const [tool, setTool] = useState<Tool>(null)
  const [menu, setMenu] = useState(false)
  const [force, setForce] = useState(false) // it is their turn, but she says it happened anyway
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [a, setA] = useState('') // the one or two fields of whatever is on the bench
  const [b, setB] = useState('')
  const [method, setMethod] = useState('')
  const [pics, setPics] = useState<{ f: File; url: string }[]>([])
  const [file, setFile] = useState<File | null>(null)
  const [hot, setHot] = useState(false)
  const [msg, setMsg] = useState('')
  const log = useRef<HTMLDivElement>(null)

  const sum = o.lines.reduce((n, l) => n + l.cents, 0)
  const pricing = st.step === 0 && st.turn === 'you' && !tool
  useEffect(() => {
    setErr(''); setB(''); setMenu(false); setFile(null)
    setPics((p) => { p.forEach((x) => URL.revokeObjectURL(x.url)); return [] })
    setA(tool === 'note' ? o.note : tool === 'move' ? o.status : pricing ? String(sum / 100) : '')
  }, [o.id, st.step, tool]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTool(null); setForce(false); setMsg('') }, [o.id, st.step, st.turn])
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }) }, [o.id, thread.length, thread.at(-1)?.at])

  const op = async (body: Record<string, unknown> | FormData): Promise<(Res & { order?: Order }) | null> => {
    if (busy) return null
    setBusy(true); setErr('')
    const r = await call(url, 'PATCH', body)
    setBusy(false)
    if (!r.ok) { setErr(r.error ?? 'that did not work, try again'); return null }
    detail.refresh()
    return r as Res & { order?: Order }
  }
  const step = async (body: Record<string, unknown> | FormData, stamp: string, line: string) => { const r = await op(body); if (r) done(o, r.order ?? o, stamp, line) }
  const side = async (body: Record<string, unknown>, line: string) => { const r = await op(body); if (r) { setTool(null); say(line); changed(body.op === 'cancel') } }

  const write = async (text: string) => { const r = await op({ op: 'message', text }); if (r) { setMsg(''); chat.refresh(); changed() } return !!r }
  const ask = async (text: string) => { if (await write(text)) say(`asked ${who} ♡`) }

  // ---- the five jobs ----
  const price = (e: FormEvent) => {
    e.preventDefault()
    const c = cents(a)
    if (!c || c < 100) return setErr('type a price first, like 55')
    step({ op: 'quote', cents: c }, eur(c), `sent to ${who} ♡`)
  }
  const pay = (which: 'deposit' | 'rest') => step({ op: 'pay', which, method }, 'paid', `${who} paid ♡`)
  const take = (l: FileList | null) => {
    const list = [...(l ?? [])]
    if (!list.length) return
    if (list.length > 6) return setErr('up to 6 images at a time')
    if (list.some((f) => !/^image\/(jpeg|png|webp)$/.test(f.type))) return setErr('jpg, png or webp')
    setErr(''); pics.forEach((x) => URL.revokeObjectURL(x.url)); setPics(list.map((f) => ({ f, url: URL.createObjectURL(f) })))
  }
  const show = async () => {
    if (busy || !pics.length) return
    setBusy(true); setErr('')
    const form = new FormData(); form.append('op', 'preview')
    const needsShrink = pics.reduce((total, x) => total + x.f.size, 0) > IMAGE_UPLOAD_BUDGET
    let total = 0
    try {
      for (const { f } of pics) {
        const image = needsShrink ? await shrinkImage(f, Math.floor(IMAGE_UPLOAD_BUDGET / pics.length)) : f
        total += image.size
        form.append('files', image, image === f ? f.name : 'preview.jpg')
      }
    } finally { setBusy(false) }
    if (total > IMAGE_UPLOAD_BUDGET) return setErr('these images are too large together, choose smaller previews')
    await step(form, 'sent', `${who} is looking at it ♡`)
  }
  const deliver = (e: FormEvent) => {
    e.preventDefault()
    if (!a.trim() && !file) return setErr('paste the link, or attach a file')
    if (a.trim() && !/^https?:\/\//i.test(a.trim())) return setErr('the link has to start with https://')
    if (file && file.size > 4 * MB) return setErr('up to 4 MB here, use a link for bigger files')
    const f = new FormData(); f.append('op', 'deliver'); if (a.trim()) f.append('link', a.trim()); if (file) f.append('files', file)
    step(f, 'done ♡', `${who} has everything ♡`)
  }

  const oops = <div className="err" role="alert">{err}</div>
  const paidJob = (which: 'deposit' | 'rest') => {
    const p = o.payments[which]
    return (
      <>
        <h3>did {which === 'rest' ? 'the other ' : ''}{eur(p.cents)} arrive?</h3>
        <p>{p.claimed ? `${who} says it is paid. ` : ''}look in your account first.</p>
        {!!cfg?.payMethods.length && <div className="chips">{cfg.payMethods.map((m) => <button key={m.name} className={method === m.name ? 'on' : ''} aria-pressed={method === m.name} onClick={() => setMethod(method === m.name ? '' : m.name)}>{m.name}</button>)}</div>}
        <div className="row"><button className="big" onClick={() => pay(which)} disabled={busy}>yes, it&apos;s here</button>{p.claimed && <button className="lnk" onClick={() => ask(`the ${eur(p.cents)} have not arrived yet, can you check? ♡`)} disabled={busy}>not yet, ask {who}</button>}</div>
        {oops}
      </>
    )
  }
  const start = cfg?.statuses.find((s) => s.act === 'push') // «in work»
  const order = cfg?.statuses.map((s) => s.id) ?? []
  const pins = o.previews.length ? thread.findLast((m) => m.from === 'client' && m.pins)?.pins ?? [] : [] // where on the photos they want something changed
  const showJob = (
    <>
      <h3>{pics.length ? 'show it?' : o.previews.length ? 'make the changes, then show it again' : `make it, then show ${who}`}</h3>
      <div className="pair">
      {!pics.length && pins.length > 0 && <div className="shots">{[...new Set(pins.map((p) => p.s))].filter((k) => o.previews[k]).map((k) => <a key={k} className="pinned" href={`/api/c/files/${o.previews[k].id}`} target="_blank" rel="noreferrer" aria-label="photo with their marks"><img src={`/api/c/files/${o.previews[k].id}`} alt="" />{pins.map((p, n) => p.s === k && <b key={n} style={{ left: `${p.x}%`, top: `${p.y}%` }}>{n + 1}</b>)}</a>)}</div>}
      <label className={`drop ${hot ? 'hot' : ''}`} onDragOver={(e) => { e.preventDefault(); setHot(true) }} onDragLeave={() => setHot(false)} onDrop={(e) => { e.preventDefault(); setHot(false); take(e.dataTransfer.files) }}>
        {pics.length ? pics.map((x) => <i key={x.url} style={{ backgroundImage: `url(${x.url})` }} />) : 'drop photos here, or press to pick them'}
        <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => { take(e.target.files); e.target.value = '' }} />
      </label>
      </div>
      <div className="row">
        {pics.length
          ? <><button className="big" onClick={show} disabled={busy}>{busy ? 'sending…' : 'send preview'}</button><button className="lnk" onClick={() => setPics([])}>pick others</button></>
          : <p>they get a small version with your mark on it. {o.rounds > 0 ? `changes asked: ${o.rounds} of ${ROUNDS_INCLUDED} included.` : ''}</p>}
        {!pics.length && start && order.indexOf(o.status) < order.indexOf(start.id) && <button className="lnk" onClick={() => side({ op: 'move', status: start.id }, `told ${who} you started ♡`)} disabled={busy}>tell {who} i started</button>}
      </div>
      {oops}
    </>
  )
  const theirs: Record<number, [string, string, string]> = { // what they are at, the nudge, and what she can say happened anyway
    0: [`has your price, ${eur(o.quote?.cents ?? 0)}`, 'did you see the price? ♡', 'change the price'],
    1: [`has to pay the first half, ${eur(deposit.cents)}`, `whenever you can, the first half is ${eur(deposit.cents)} ♡`, 'it arrived already'],
    2: ['is looking at your preview', 'did you see the preview? ♡', 'send another one'],
    3: [`liked it, and has to pay the other ${eur(rest.cents)}`, `the other half is ${eur(rest.cents)}, then the files are yours ♡`, 'it arrived already'],
  }
  const priceJob = (
    <>
      <h3>{o.quote?.state === 'declined' ? `${who} said no to ${eur(o.quote.cents)}` : `how much for ${who}?`}</h3>
      <p>{o.quote?.state === 'declined' ? 'send another price, or write to them.' : `what they picked adds up to ${eur(sum)}. enter the final total, including all extras and discounts.`}</p>
      <form className="row" onSubmit={price}><label className="eur">€<input value={a} onChange={(e) => { setA(e.target.value); setErr('') }} inputMode="decimal" aria-label="final total in euros" /></label><button className="big" disabled={busy}>send price</button></form>
      {oops}
    </>
  )

  let job: ReactNode
  if (tool) {
    const total = eur(o.totalCents)
    job = (
      <>
        {tool === 'price' && <><h3>the total is {total}</h3><p>type the new total and why. {who} sees both.</p><form className="row" onSubmit={(e) => { e.preventDefault(); const c = cents(a); if (c === null || c === o.totalCents) return setErr('type the new total, like 45'); if (!b.trim()) return setErr('say why it changes'); side({ op: 'price', cents: c - o.totalCents, reason: b.trim() }, `the total is ${eur(c)} now`) }}><label className="eur">€<input autoFocus value={a} onChange={(e) => setA(e.target.value)} inputMode="decimal" aria-label="new total in euros" /></label><input className="fld" value={b} onChange={(e) => setB(e.target.value)} placeholder="why, like: second outfit" maxLength={80} aria-label="reason" /><button className="big" disabled={busy}>change it</button></form></>}
        {tool === 'move' && <><h3>what should {who} see?</h3><p>the status moves by itself as you work. use this only to correct it. {who} gets a message.</p><div className="chips">{cfg?.statuses.filter((s) => s.id !== 'cancelled' && !s.finished).map((s) => <button key={s.id} className={o.status === s.id ? 'on' : ''} disabled={busy || o.status === s.id} onClick={() => side({ op: 'move', status: s.id }, `${who} sees «${s.label}» now`)}>{s.label}</button>)}</div></>}
        {tool === 'note' && <><h3>a note for yourself</h3><p>only you see it.</p><form className="row" onSubmit={(e) => { e.preventDefault(); side({ op: 'note', text: a }, a.trim() ? 'noted ♡' : 'note cleared') }}><input autoFocus className="fld" value={a} onChange={(e) => setA(e.target.value)} maxLength={2000} aria-label="private note" /><button className="big" disabled={busy}>keep it</button></form></>}
        {tool === 'cancel' && <><h3>cancel {who}&apos;s order?</h3><p>they are told, and the slot is free again. it cannot be undone.{deposit.paid ? ` they already paid ${eur(deposit.cents + (rest.paid ? rest.cents : 0))}: giving it back is up to you.` : ''}</p><div className="row"><button className="big bad" disabled={busy} onClick={() => side({ op: 'cancel' }, `${tag(o.number)} is cancelled`)}>yes, cancel it</button></div></>}
        {tool === 'ban' && (d?.client.ban && (d.client.ban.until === null || d.client.ban.until > Date.now())
          ? <><h3>{who} is banned</h3><p>{d.client.ban.until ? `until ${day(d.client.ban.until)}` : 'for good'}.</p><div className="row"><button className="big" disabled={busy} onClick={() => side({ op: 'ban', unban: true }, 'ban lifted')}>lift the ban</button></div></>
          : <><h3>ban {who}?</h3><p>they cannot order again. this order stays as it is.</p><form className="row" onSubmit={(e) => { e.preventDefault(); side({ op: 'ban', days: a.trim() ? Number(a) : null }, a.trim() ? `banned for ${a} days` : 'banned for good') }}><input autoFocus className="fld" value={a} onChange={(e) => setA(e.target.value)} placeholder="days, empty for good" inputMode="numeric" aria-label="days" /><button className="big bad" disabled={busy}>ban</button></form></>)}
        {oops}
        <button className="lnk back" onClick={() => setTool(null)}>← back to the order</button>
      </>
    )
  } else if (finished) {
    job = o.status === 'cancelled'
      ? <><h3>cancelled</h3><p>nothing to do here.</p></>
      : <><h3>{who} has it ♡</h3><p>the code opens the files once, only for them.{d?.delivery?.redeemed ? ' it was used already.' : ''}</p>{d?.delivery && <code className="code">{d.delivery.code}</code>}</>
  } else if (st.turn === 'them' && !force) {
    const [what, nudge, anyway] = theirs[st.step]
    job = (
      <>
        <h3>it&apos;s {who}&apos;s turn</h3>
        <p>{who} {what}. last news {ago(lastNews(o))} ago. it comes back to you by itself.</p>
        {st.step === 2 && <div className="shots">{o.previews.slice(-6).map((p) => <a key={p.id} href={`/api/c/files/${p.id}`} target="_blank" rel="noreferrer" aria-label="open preview" style={{ backgroundImage: `url(/api/c/files/${p.id})` }} />)}</div>}
        <div className="row"><button className="big" onClick={() => ask(nudge)} disabled={busy}>nudge {who}</button><button className="lnk" onClick={() => { setForce(true); if (st.step === 0) setA(String((o.quote?.cents ?? sum) / 100)) }}>{anyway}</button></div>
        {oops}
      </>
    )
  } else job = [
    priceJob, paidJob('deposit'), showJob, paidJob('rest'),
    <>
      <h3>send it to {who}</h3>
      <p>all paid. paste the link to the files and they get a code to open them.</p>
      <form className="row" onSubmit={deliver}>
        <input className="fld" value={a} onChange={(e) => { setA(e.target.value); setErr('') }} placeholder="drive or mega link" aria-label="link to the files" />
        <button className="big" disabled={busy}>{busy ? 'sending…' : 'deliver ♡'}</button>
        <label className="lnk">{file ? file.name.slice(0, 24) : 'or attach a small file'}<input type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      </form>
      {oops}
    </>,
  ][st.step]

  const rows = facts(o, cfg)
  const deadlines = avatarDeadlines(o)
  const refs = o.draft.refs
  const pick = (t: Tool) => { setMenu(false); setForce(false); setTool(t) }
  return (
    <div className="bench" style={{ ['--ty' as string]: tint(cfg, o.type) }}>
      <section>
        <div className="paper">
          <h2>{who}<small>{tag(o.number)} · {typeName(cfg, o.type)}</small></h2>
          <div className="want">
            <q>{o.draft.idea || 'no words, only references'}</q>
            <dl>
              {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd><FactValue v={v} /></dd></div>)}
              {o.type === 'edit' && o.status !== 'cancelled' && !finished && <>
                <div><dt>internal target</dt><dd>{deadlines ? day(deadlines.internal) : `${AVATAR_INTERNAL_DAYS} days after deposit`}</dd></div>
                <div><dt>customer estimate</dt><dd>{deadlines ? day(deadlines.customer) : `${AVATAR_PUBLIC_DAYS} days after deposit`}</dd></div>
              </>}
              <div><dt>total</dt><dd><details><summary>{st.step === 0 ? (o.quote ? `your price: ${eur(o.quote.cents)}` : 'you decide') : eur(o.totalCents)}</summary>{o.lines.map((l, i) => <span key={i} className="ln">{l.label}<b>{eur(l.cents)}</b></span>)}</details></dd></div>
              {o.note && <div><dt>your note</dt><dd>{o.note}</dd></div>}
            </dl>
          </div>
          {refs.length > 0 && <div className="refs">{refs.slice(0, 4).map((r, i) => <a key={r + i} href={refUrl(r, i)} target="_blank" rel="noreferrer" aria-label={`reference ${i + 1}`} style={{ backgroundImage: `url(${refUrl(r, i)})` }}>{i === 3 && refs.length > 4 ? `+${refs.length - 3}` : ''}</a>)}</div>}
          {!finished && <button className="opt" onClick={() => setMenu((v) => !v)} aria-expanded={menu}>more</button>}
          {menu && (
            <div className="menu">
              {st.step > 0 && !rest.paid && <button onClick={() => pick('price')}>change the total</button>}
              <button onClick={() => pick('note')}>private note</button>
              <button onClick={() => pick('move')}>correct the status</button>
              <button className="bad" onClick={() => pick('cancel')}>cancel order</button>
              <button className="bad" onClick={() => pick('ban')}>ban {who}</button>
            </div>
          )}
        </div>
      </section>
      <section className="job" key={`${o.id}${st.step}${st.turn}${tool}${force}`}>{job}</section>
      <section className="talk">
        <div className="log" ref={log}>
          {!thread.length && <p className="sys">nothing said yet</p>}
          {thread.map((m, i) => (
            <p key={i} className={m.from === 'owner' ? 'me' : ''} title={`${day(m.at)} ${clock(m.at)}`}>{m.text}
              {!!m.images?.length && <span className="ims">{m.images.map((id) => <a key={id} href={`/api/c/files/${id}`} target="_blank" rel="noreferrer" aria-label="open image" style={{ backgroundImage: `url(/api/c/files/${id})` }} />)}</span>}
            </p>
          ))}
        </div>
        {o.status !== 'cancelled' && <form className="say" onSubmit={async (e) => { e.preventDefault(); if (msg.trim() && await write(msg.trim())) act('waveHero', 1200) }}><input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={`write to ${who}`} maxLength={2000} aria-label={`message to ${who}`} /><button disabled={busy || !msg.trim()}>send</button></form>}
      </section>
    </div>
  )
}
