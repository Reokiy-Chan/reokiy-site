'use client'
// The commissions room in the admin console. Same frame as the console: the lit wall on top, the tilted deck below.
// The wall shows the board (or one order, the shop, the people waiting, the texts); the deck holds the selected order's controls.
import { useEffect, useRef, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { API, call, tag, type Board as BoardData, type BoardOrder, type ShopConfig } from './ui/lib'
import Board from './ui/Board'
import OrderWall from './ui/OrderWall'
import OrderMods from './ui/OrderMods'
import ShopPane from './ui/ShopPane'
import WaitingPane from './ui/WaitingPane'
import ContentPane from './ui/ContentPane'
import PromosPane from './ui/PromosPane'
import WatchPane from './ui/WatchPane'
import Guide from './ui/Guide'
import { BookOpenText } from '@phosphor-icons/react'
import './commissions.css'

type Ch = 'board' | 'order' | 'waiting' | 'prices' | 'rules' | 'content' | 'promos' | 'watch'
// day to day first (orders, people waiting), then what you set up once (prices, rules, texts, promos, social alerts)
// («order» is not a tab: clicking an order on the board opens it, and «all orders» comes back)
const CHANNELS: Ch[] = ['board', 'waiting', 'prices', 'rules', 'content', 'promos', 'watch']
const LABEL: Record<Ch, string> = { board: 'orders', order: 'orders', waiting: 'waitlist', prices: 'prices', rules: 'shop rules', content: 'texts', promos: 'promos', watch: 'social alerts' }
const HELP: Record<Ch, string> = {
  board: 'every order in its column. drag one to a new column to change its status, or click it to open it.',
  order: 'this order: what they asked for. the controls to price it, get paid, preview and deliver are in the panel below.',
  waiting: 'people waiting for a free slot when the shop is full, and people who left the order form halfway.',
  prices: 'what each commission type costs, the extras, and the prices of the usage and gallery rights.',
  rules: 'how many slots you have, the list of statuses an order goes through, and the ways people can pay you.',
  content: 'the questions and answers of «ask me», and the terms and model license pages.',
  promos: 'discounts, gift codes and welcome popups.',
  watch: 'the bot tells a discord channel when your bluesky, fansly or x posts something.',
}

export default function CommissionsRoom() {
  const { say, toast, act } = useShell()
  const board = usePoll<BoardData>(`${API}/board`, 4000)
  const conf = usePoll<{ config: ShopConfig }>(`${API}/config`, 30000)
  const [ch, setCh] = useState<Ch>('board')
  const [sel, setSel] = useState<string | null>(null)
  const cfg = conf.data?.config
  const data = board.data
  const orders = data?.columns.flatMap((c) => c.orders) ?? []
  const o = orders.find((x) => x.id === sel) ?? null
  const greeted = useRef(false)
  const [book, setBook] = useState(false)

  useEffect(() => {
    if (!data || greeted.current) return
    greeted.current = true
    const fresh = data.columns[0]?.orders.length ?? 0
    say(fresh ? `${fresh} new order${fresh > 1 ? 's' : ''} waiting for you ♡` : 'the board is quiet ♡')
  }, [data, say])
  // what the failure really is: signed out (401), not allowed (403) or a server that does not answer
  const why = board.status === 401 ? 'out' : board.status === 403 ? 'denied' : 'down'
  useEffect(() => { if (board.error && !data && why === 'down') toast("can't reach the board, retrying") }, [board.error, data, why, toast])

  useEffect(() => { if (ch === 'order' && !o) setCh('board') }, [ch, o])
  const refresh = () => { board.refresh(); conf.refresh() }
  const open = (x: BoardOrder) => { setSel(x.id); setCh('order'); say(`${tag(x.number)}, ${x.client.name}`) }

  const move = async (x: BoardOrder, to: string) => {
    const st = cfg?.statuses.find((s) => s.id === to)
    if (!st || st.id === x.status) return
    if (st.id === 'cancelled') {
      if (!window.confirm(`cancel ${tag(x.number)} from ${x.client.name}? they are told, and the slot is free again`)) return
      const r = await call(`${API}/orders/${x.id}`, 'PATCH', { op: 'cancel' })
      if (!r.ok) return void toast(r.error ?? 'that did not work')
      say(`${tag(x.number)} is cancelled`)
    } else if (st.finished) {
      // delivering needs the file or link and the paid rest: it happens on the deck
      setSel(x.id); setCh('order')
      return void say('delivering has its own button on the deck: the link or file, then the code ♡')
    } else {
      const r = await call(`${API}/orders/${x.id}`, 'PATCH', { op: 'move', status: to })
      if (!r.ok) return void toast(r.error ?? 'that did not work')
      act('staple', 2000)
      say(`${tag(x.number)} → ${st.label}. she'll tell them ♡`)
    }
    refresh()
  }
  const note = async (x: BoardOrder, text: string) => {
    const r = await call(`${API}/orders/${x.id}`, 'PATCH', { op: 'note', text })
    if (!r.ok) toast(r.error ?? 'the note did not save')
    else { say(text.trim() ? 'noted ♡' : 'note cleared'); board.refresh() }
  }
  const flip = async () => {
    if (!data) return
    const next = !data.shop.open
    const r = await call(`${API}/config`, 'PATCH', { capacity: { open: next } })
    if (!r.ok) return void toast(r.error ?? 'that did not work')
    say(next ? 'open again ♡' : 'closed. the waitlist takes over')
    refresh()
  }
  const saved = (text: string) => { say(text); refresh() }

  const shop = data?.shop
  const pills = Math.min(shop?.max ?? 0, 12)
  return (
    <>
      <Wall>
        <div className="cmr cmwallc">
          <nav className="chans" aria-label="commissions">
            {CHANNELS.map((c) => (
              <button key={c} className={ch === c || (c === 'board' && ch === 'order') ? 'on' : ''} aria-pressed={ch === c} onClick={() => setCh(c)}>
                {LABEL[c]}{c === 'waiting' && !!shop?.waiting && <em>{shop.waiting}</em>}
              </button>
            ))}
            <button className="bookbtn" onClick={() => setBook(true)} title="step by step: how to use this panel"><BookOpenText size={15} weight="fill" aria-hidden /> guide</button>
          </nav>
          <p className="chhelp">{ch === 'order' && <button className="back" onClick={() => setCh('board')}>← all orders</button>}{HELP[ch]}</p>
          {shop && (
            <button className={`sign ${shop.open ? '' : 'shut'}`} onClick={flip} title="open or close the shop for new orders" aria-pressed={shop.open}>
              <b>{shop.open ? 'open' : 'closed'}</b>
              <span className="pills">{Array.from({ length: pills }, (_, i) => <i key={i} className={i < shop.used ? 'on' : ''} />)}</span>
              <small>{shop.used} of {shop.max} slots · bot <i className={`led ${shop.bot === 'offline' ? 'off' : ''}`} /> {shop.bot}</small>
            </button>
          )}

          {!data && board.error && why === 'denied' && <p className="none wait">this account can open the console but not the commissions room. an owner can give it the "commissions" permission in crew &amp; alerts.</p>}
          {!data && board.error && why === 'out' && <p className="none wait">your session ended. <a className="open" href="/admin/login?next=/admin/commissions">sign in again</a></p>}
          {!data && (!board.error || why === 'down') && <p className="none wait">{board.error ? "can't reach the server, retrying" : 'tuning in ♡'}</p>}
          {data && ch === 'board' && <Board board={data} cfg={cfg} sel={sel} onOpen={open} onMove={move} />}
          {data && ch === 'order' && o && <OrderWall o={o} cfg={cfg} onMove={move} onNote={note} />}
          {data && (ch === 'prices' || ch === 'rules') && (cfg ? <ShopPane part={ch} cfg={cfg} saved={saved} toast={toast} /> : <p className="none wait">loading…</p>)}
          {data && ch === 'waiting' && <WaitingPane cfg={cfg} orders={orders} say={say} toast={toast} />}
          {data && ch === 'content' && (cfg ? <ContentPane cfg={cfg} saved={saved} toast={toast} /> : <p className="none wait">loading…</p>)}
          {data && ch === 'promos' && <PromosPane saved={saved} toast={toast} />}
          {data && ch === 'watch' && <WatchPane say={say} toast={toast} />}
        </div>
      </Wall>
      {book && <Guide onClose={() => setBook(false)} go={(c) => { setCh(c); setBook(false) }} />}
      <Mods>
        {o
          ? <OrderMods o={o} cfg={cfg} refresh={refresh} />
          : <div className="cmr cmmodsc"><div className="mod"><span className="kick"><span>order</span></span><p className="empty">pick an order on the board and its price, payments, thread, preview and delivery show up here.</p></div></div>}
      </Mods>
    </>
  )
}
