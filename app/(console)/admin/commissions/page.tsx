'use client'
// The commissions room: the workshop. A belt with five machines (the five things there are to do with an order), the bench with the order in hand,
// and everything that is set up once behind one door, «shop settings».
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Wall, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { API, call, eur, day, stage, tag, typeName, unanswered, type Board as BoardData, type BoardOrder, type Order, type ShopConfig } from './ui/lib'
import Line, { tint } from './ui/Line'
import Bench from './ui/Bench'
import ShopPane from './ui/ShopPane'
import WaitingPane from './ui/WaitingPane'
import ContentPane from './ui/ContentPane'
import ShowPane from './ui/ShowPane'
import PromosPane from './ui/PromosPane'
import WatchPane from './ui/WatchPane'
import Guide from './ui/Guide'
import type { Tab } from './ui/guideData'
import './commissions.css'
import './workshop.css'

const DOOR: { tab: Exclude<Tab, 'line'>; name: string; what: string }[] = [
  { tab: 'prices', name: 'prices', what: 'what each type costs, and the extras' },
  { tab: 'rules', name: 'slots & payments', what: 'how many at once, and how people pay you' },
  { tab: 'waiting', name: 'waitlist', what: 'who is waiting for a free slot' },
  { tab: 'content', name: 'texts', what: 'the questions, the terms, the license' },
  { tab: 'show', name: 'past work & reviews', what: 'what you made and what clients said' },
  { tab: 'promos', name: 'discounts', what: 'codes, gifts and the welcome popup' },
  { tab: 'watch', name: 'social alerts', what: 'the bot tells discord when you post' },
  { tab: 'past', name: 'finished orders', what: 'everything delivered or cancelled' },
]
const rank = (step: number) => (step === 2 ? -1 : step)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, still() ? 0 : ms))

export default function CommissionsRoom() {
  const { say, toast, act } = useShell()
  const board = usePoll<BoardData>(`${API}/board`, 4000)
  const conf = usePoll<{ config: ShopConfig }>(`${API}/config`, 30000)
  const cfg = conf.data?.config
  const data = board.data
  const [sel, setSel] = useState<string | null>(null)
  const [door, setDoor] = useState<'menu' | Exclude<Tab, 'line'> | null>(null)
  const [book, setBook] = useState(false)
  const [run, setRun] = useState(false) // the belt is moving
  const [hit, setHit] = useState(-1) // the machine that just thumped
  const [ahead, setAhead] = useState<Record<string, Order>>({}) // orders as the server answered, until the next board read has them
  const root = useRef<HTMLDivElement>(null)
  const greeted = useRef(false)
  const flying = useRef(false)

  useEffect(() => setAhead({}), [data])
  const orders = useMemo(() => (data?.columns.flatMap((c) => c.orders) ?? []).map((o) => (ahead[o.id] ? { ...o, ...ahead[o.id] } : o)), [data, ahead])
  const live = useMemo(() => orders.filter((o) => stage(cfg, o).step < 5), [orders, cfg])
  const past = useMemo(() => orders.filter((o) => stage(cfg, o).step === 5).sort((a, b) => b.number - a.number), [orders, cfg])
  // hers: the quick ones first (closest to finished), and the ones to make last: those take days, a payment to confirm should not wait behind them
  const queue = useCallback((list: BoardOrder[]) => list.filter((o) => stage(cfg, o).turn === 'you').sort((a, b) => rank(stage(cfg, b).step) - rank(stage(cfg, a).step) || a.number - b.number), [cfg])
  const mine = useMemo(() => queue(live), [queue, live])
  const o = orders.find((x) => x.id === sel) ?? null

  // the first thing to do is always on the bench
  useEffect(() => { if (cfg && !o && mine.length && !flying.current) setSel(mine[0].id) }, [cfg, o, mine])
  useEffect(() => {
    if (!data || !cfg || greeted.current) return
    greeted.current = true
    say(mine.length ? `${mine.length} thing${mine.length > 1 ? 's' : ''}. start with ${mine[0].client.name} ♡` : 'nothing to do. nap time ♡')
  }, [data, cfg, mine, say])
  const why = board.status === 401 ? 'out' : board.status === 403 ? 'denied' : 'down' // signed out, not allowed, or a server that does not answer
  useEffect(() => { if (board.error && !data && why === 'down') toast("can't reach the board, retrying") }, [board.error, data, why, toast])
  const { refresh: refreshBoard } = board, { refresh: refreshConf } = conf
  const refresh = useCallback(() => { refreshBoard(); refreshConf() }, [refreshBoard, refreshConf])
  const saved = (text: string) => { say(text); refresh() }

  /** a step is done: the slip is stamped, shrinks to a ticket and rides to where it waits next; then the next job comes to the bench */
  const done = async (x: BoardOrder, after: Order, stamp: string, line: string) => {
    const from = stage(cfg, x).step, to = stage(cfg, after)
    flying.current = true
    const paper = root.current?.querySelector<HTMLElement>('.paper')
    const target = root.current?.querySelector<HTMLElement>(`.st[data-step="${Math.min(4, to.step)}"]`)
    if (paper && target && innerWidth > 767) {
      const ink = document.createElement('span')
      ink.className = 'stamp'
      ink.textContent = stamp
      paper.append(ink)
      setHit(from); act('staple', 1800)
      await sleep(620)
      const a = paper.getBoundingClientRect(), b = target.getBoundingClientRect()
      const fly = document.createElement('div')
      fly.className = 'fly tk'
      fly.style.setProperty('--ty', tint(cfg, x.type))
      const av = document.createElement('span'), nm = document.createElement('b')
      av.className = 'av'; av.textContent = x.client.name[0]; nm.textContent = x.client.name
      fly.append(av, nm)
      root.current?.append(fly)
      setRun(true)
      paper.classList.add('gone')
      const x0 = a.left + a.width / 2 - 68, y0 = a.top + 60, y1 = b.top + 142
      const x1 = to.step > 4 ? innerWidth + 40 : b.left + b.width / 2 - 68
      if (!still()) await fly.animate([
        { transform: `translate(${x0}px,${y0}px) rotate(-3deg) scale(1.3)` },
        { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - 60}px) rotate(5deg) scale(1.1)`, offset: 0.45, easing: 'cubic-bezier(.5,0,.8,.6)' },
        { transform: `translate(${x1}px,${y1}px)` },
      ], { duration: 760, easing: 'cubic-bezier(.2,.7,.4,1)' }).finished.catch(() => {})
      fly.remove(); ink.remove(); paper.classList.remove('gone')
      setRun(false); setHit(Math.min(4, to.step)); setTimeout(() => setHit(-1), 600)
    }
    const next = orders.map((y) => (y.id === x.id ? { ...y, ...after } : y))
    const q = queue(next)
    setAhead((m) => ({ ...m, [x.id]: after }))
    setSel(q[0]?.id ?? null)
    flying.current = false
    say(line + (q.length ? ` ${q.length} left` : ' all done, go nap'))
    refresh()
  }

  const flip = async () => {
    if (!data) return
    const next = !data.shop.open
    const r = await call(`${API}/config`, 'PATCH', { capacity: { open: next } })
    if (!r.ok) return void toast(r.error ?? 'that did not work')
    say(next ? 'open again ♡' : 'closed. new people go to the waitlist')
    refresh()
  }
  const inside = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!door) return
    inside.current?.querySelector<HTMLElement>('button')?.focus()
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !book && !(e.target as Element).closest?.('input,textarea,select')) setDoor((d) => (d === 'menu' ? null : 'menu')) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [door, book])

  const shop = data?.shop
  const theirs = live.length - mine.length
  const wrote = live.filter((x) => stage(cfg, x).turn === 'them' && unanswered(x)).length
  const pane = DOOR.find((d) => d.tab === door)
  return (
    <Wall>
      <div className="cmr ws" ref={root}>
        <header className="hd" inert={!!door}>
          <h1>the workshop</h1>
          {data && cfg && <p>{mine.length ? <b>{mine.length} thing{mine.length > 1 ? 's' : ''} for you</b> : <b>nothing for you</b>} · {theirs} waiting for them{wrote > 0 && <> · {wrote} wrote to you</>}</p>}
          <span className="sp" />
          {shop && (
            <button className={`sgn ${shop.open ? '' : 'shut'}`} onClick={flip} aria-pressed={shop.open}>
              <b>{shop.open ? 'open' : 'closed'}</b>
              <span>{shop.used} of {shop.max} slots taken<br />{shop.bot === 'offline' ? 'the discord bot is off' : `press to ${shop.open ? 'close' : 'open'}`}</span>
            </button>
          )}
          <button className="gear" onClick={() => setDoor('menu')}>shop settings{!!shop?.waiting && <em title={`${shop.waiting} on the waitlist`}>{shop.waiting}</em>}</button>
        </header>

        {!data && board.error && why === 'denied' && <p className="none wait0">this account can open the console but not the commissions room. an owner can give it the &quot;commissions&quot; permission in crew &amp; alerts.</p>}
        {!data && board.error && why === 'out' && <p className="none wait0">your session ended. <a className="open" href="/admin/login?next=/admin/commissions">sign in again</a></p>}
        {(!data || !cfg) && (!board.error || why === 'down') && <p className="none wait0">{board.error ? "can't reach the server, retrying" : 'tuning in ♡'}</p>}
        {data && cfg && (
          <div className="floor" inert={!!door}>
            <Line orders={live} cfg={cfg} sel={o && stage(cfg, o).step < 5 ? o : null} hit={hit} run={run} pick={setSel} />
            {o
              ? <Bench key={o.id} o={o} cfg={cfg} done={done} changed={(closed) => { if (closed) setSel(mine.find((x) => x.id !== o.id)?.id ?? null); refresh() }} />
              : <div className="bench nap"><h3>all done</h3><p>nothing needs you. new orders drop onto the belt by themselves ♡</p></div>}
          </div>
        )}

        <div className={`door ${door ? 'open' : ''}`} ref={inside} inert={!door}>
          {pane
            ? <div className="room">
                <div className="rh"><button className="lnk" onClick={() => setDoor('menu')}>← shop settings</button><h2>{pane.name}</h2><button className="big sm" onClick={() => setDoor(null)}>back to work</button></div>
                <div className="rb">
                  {(door === 'prices' || door === 'rules') && cfg && <ShopPane part={door} cfg={cfg} saved={saved} toast={toast} />}
                  {door === 'waiting' && <WaitingPane cfg={cfg} orders={orders} say={say} toast={toast} />}
                  {door === 'content' && cfg && <ContentPane cfg={cfg} saved={saved} toast={toast} />}
                  {door === 'show' && cfg && <ShowPane cfg={cfg} saved={saved} toast={toast} />}
                  {door === 'promos' && <PromosPane saved={saved} toast={toast} />}
                  {door === 'watch' && <WatchPane say={say} toast={toast} />}
                  {door === 'past' && <div className="past">
                    {!past.length && <p className="none">nothing finished yet</p>}
                    {past.map((x) => <button key={x.id} onClick={() => { setSel(x.id); setDoor(null) }}><b>{x.client.name}</b><span>{tag(x.number)} · {typeName(cfg, x.type)}</span><span>{x.status === 'cancelled' ? 'cancelled' : 'delivered'} · {day(x.createdAt)}</span><b>{eur(x.totalCents)}</b></button>)}
                  </div>}
                </div>
              </div>
            : <div className="menu0">
                <div><h2>shop<br />settings</h2><button className="big" onClick={() => setDoor(null)}>back to work</button><button className="lnk" onClick={() => setBook(true)}>how does this room work?</button></div>
                <ul>{DOOR.map((d) => <li key={d.tab}><button onClick={() => setDoor(d.tab)}><b>{d.name}</b><span>{d.tab === 'waiting' && shop?.waiting ? `${shop.waiting} ${shop.waiting > 1 ? 'people' : 'person'} waiting for a free slot` : d.tab === 'past' && past.length ? `${past.length} delivered or cancelled` : d.what}</span></button></li>)}</ul>
              </div>}
        </div>
      </div>
      {book && <Guide onClose={() => setBook(false)} go={(t) => { setDoor(t === 'line' ? null : t); setBook(false) }} />}
    </Wall>
  )
}
