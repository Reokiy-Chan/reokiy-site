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
import './commissions.css'

type Ch = 'board' | 'order' | 'shop' | 'waiting' | 'content' | 'promos'
const CHANNELS: Ch[] = ['board', 'order', 'shop', 'waiting', 'content', 'promos']

export default function CommissionsRoom() {
  const { say, toast } = useShell()
  const board = usePoll<BoardData>(`${API}/board`, 4000)
  const conf = usePoll<{ config: ShopConfig }>(`${API}/config`, 30000)
  const [ch, setCh] = useState<Ch>('board')
  const [sel, setSel] = useState<string | null>(null)
  const cfg = conf.data?.config
  const data = board.data
  const orders = data?.columns.flatMap((c) => c.orders) ?? []
  const o = orders.find((x) => x.id === sel) ?? null
  const greeted = useRef(false)

  useEffect(() => {
    if (!data || greeted.current) return
    greeted.current = true
    const fresh = data.columns[0]?.orders.length ?? 0
    say(fresh ? `${fresh} new order${fresh > 1 ? 's' : ''} waiting for you ♡` : 'the board is quiet ♡')
  }, [data, say])
  useEffect(() => { if (board.error && !data) toast("can't reach the board, retrying") }, [board.error, data, toast])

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
              <button key={c} className={ch === c ? 'on' : ''} aria-pressed={ch === c} onClick={() => setCh(c)}>
                {c === 'order' ? (o ? tag(o.number) : 'order') : c}{c === 'waiting' && !!shop?.waiting && <em>{shop.waiting}</em>}
              </button>
            ))}
          </nav>
          {shop && (
            <button className={`sign ${shop.open ? '' : 'shut'}`} onClick={flip} title="flip the sign" aria-pressed={shop.open}>
              <b>{shop.open ? 'open' : 'closed'}</b>
              <span className="pills">{Array.from({ length: pills }, (_, i) => <i key={i} className={i < shop.used ? 'on' : ''} />)}</span>
              <small>{shop.used} of {shop.max} slots · bot <i className={`led ${shop.bot === 'offline' ? 'off' : ''}`} /> {shop.bot}</small>
            </button>
          )}

          {!data && <p className="none wait">{board.error ? "can't reach the server, retrying" : 'tuning in ♡'}</p>}
          {data && ch === 'board' && <Board board={data} cfg={cfg} sel={sel} onOpen={open} onMove={move} />}
          {data && ch === 'order' && (o
            ? <OrderWall o={o} cfg={cfg} onMove={move} onNote={note} />
            : <p className="none wait">pick an order on the board first ♡</p>)}
          {data && ch === 'shop' && (cfg ? <ShopPane cfg={cfg} saved={saved} toast={toast} /> : <p className="none wait">loading the shop…</p>)}
          {data && ch === 'waiting' && <WaitingPane cfg={cfg} orders={orders} say={say} toast={toast} />}
          {data && ch === 'content' && (cfg ? <ContentPane cfg={cfg} saved={saved} toast={toast} /> : <p className="none wait">loading…</p>)}
          {data && ch === 'promos' && <PromosPane saved={saved} toast={toast} />}
        </div>
      </Wall>
      <Mods>
        {o
          ? <OrderMods o={o} cfg={cfg} refresh={refresh} />
          : <div className="cmr cmmodsc"><div className="mod"><span className="kick"><span>order</span></span><p className="empty">pick an order on the board and its price, payments, thread, preview and delivery show up here.</p></div></div>}
      </Mods>
    </>
  )
}
