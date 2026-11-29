// Pasted urls become cards. Shared by the configurator, the order popup and (later) the admin.
import { useEffect, useState, type ReactNode } from 'react'


/* ------------------------------------------------------------------ */
/* links: pasted urls become cards (same recognizer as the admin)      */
/* ------------------------------------------------------------------ */
import { sniff as sniffPure, URL_RE, type LinkKind, type SniffedLink } from '../../../lib/commissions/links'
export { URL_RE }
export type Kind = LinkKind
export type Link = SniffedLink
export type BoothInfo = { name: string; shop: string; img: string | null; eurCents: number | null }
const boothCache = new Map<string, BoothInfo | null>()
const boothWait = new Map<string, Promise<void>>()
const loadBooth = (id: string) => {
  let p = boothWait.get(id)
  if (!p) {
    p = fetch(`/api/c/booth/${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => { boothCache.set(id, j) })
    boothWait.set(id, p)
  }
  return p
}
/** the cents of every booth id that has loaded. an id still loading is left out */
export function useBoothCents(ids: string[]): Record<string, number | null> {
  const key = ids.join(',')
  const [, bump] = useState(0)
  useEffect(() => {
    let live = true
    for (const id of ids) if (!boothCache.has(id)) loadBooth(id).then(() => { if (live) bump((n) => n + 1) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const out: Record<string, number | null> = {}
  for (const id of ids) if (boothCache.has(id)) out[id] = boothCache.get(id)?.eurCents ?? null
  return out
}
/** booth's public item data through our own route. undefined while loading, null when unknown */
export function useBooth(id: string | undefined): BoothInfo | null | undefined {
  useBoothCents(id ? [id] : [])
  return id ? boothCache.get(id) : null
}
export const eur = (c: number) => (c % 100 === 0 ? `${c / 100}` : (c / 100).toFixed(2))
export const sniff = (raw: string): Link | null => sniffPure(raw)
export const GLYPH: Record<Kind, string> = { booth: 'booth', drive: 'drive', mega: 'mega', world: 'world', avatar: 'avi', image: 'img', web: 'link' }
export function LinkCard({ l }: { l: Link }) {
  const b = useBooth(l.kind === 'booth' ? l.id : undefined)
  if (b) l = { ...l, title: b.name, sub: `${b.shop} · #${l.id}`, img: b.img ?? undefined }
  const price = b && typeof b.eurCents === 'number' ? `€${eur(b.eurCents)}` : ''
  return (
    <a className={`lnk ${l.kind}`} href={l.url} target="_blank" rel="noreferrer">
      {l.img ? <i style={{ backgroundImage: `url(${l.img})` }} /> : <i><span>{GLYPH[l.kind]}</span></i>}
      <span className="lt"><b>{l.title}</b>{l.sub && <small>{l.sub}</small>}</span>
      {price ? <em>{price}</em> : l.kind === 'booth' && <em className="tag">booth</em>}
    </a>
  )
}
/** text with its urls swapped for cards */
export function Rich({ text }: { text: string }) {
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

export const isBooth = (u: string) => sniff(u.trim())?.kind === 'booth'
