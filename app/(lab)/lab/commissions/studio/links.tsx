// Pasted urls become cards. Shared by the configurator, the order popup and (later) the admin.
import type { ReactNode } from 'react'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.webp`)

/* ------------------------------------------------------------------ */
/* links: pasted urls become cards (same recognizer as the admin)      */
/* ------------------------------------------------------------------ */
import { sniff as sniffPure, URL_RE, type LinkKind, type SniffedLink } from '../../../../lib/commissions/links'
export { URL_RE }
export type Kind = LinkKind
export type Link = SniffedLink & { price?: string; eur?: number }
// mockup stand-in for booth's public item json (the real lookup is app/lib/commissions/booth.ts)
const BOOTH: Record<string, { name: string; shop: string; price: string; eur: number; img: string }> = {
  '5123877': { name: 'Pastel Hoodie', shop: 'mochi atelier', price: '¥1,500', eur: 9, img: PICS[1] },
  '4410023': { name: 'Bunny Ears', shop: 'usagi works', price: '¥800', eur: 5, img: PICS[3] },
}
// unknown items get a mock price until the real booth lookup exists
const BOOTH_FALLBACK_EUR = 6
/** the pure recognizer, plus the mockup's booth names, prices and images */
export function sniff(raw: string): Link | null {
  const l = sniffPure(raw)
  if (!l || l.kind !== 'booth') return l
  const b = BOOTH[l.id ?? '']
  return { ...l, title: b?.name ?? l.title, sub: b ? `${b.shop} · #${l.id}` : l.sub, price: b?.price, img: b?.img, eur: b?.eur ?? BOOTH_FALLBACK_EUR }
}
export const GLYPH: Record<Kind, string> = { booth: 'booth', drive: 'drive', mega: 'mega', world: 'world', avatar: 'avi', image: 'img', web: 'link' }
export function LinkCard({ l }: { l: Link }) {
  return (
    <a className={`lnk ${l.kind}`} href={l.url} target="_blank" rel="noreferrer">
      {l.img ? <i style={{ backgroundImage: `url(${l.img})` }} /> : <i><span>{GLYPH[l.kind]}</span></i>}
      <span className="lt"><b>{l.title}</b>{l.sub && <small>{l.sub}</small>}</span>
      {l.price ? <em>{l.price}</em> : l.kind === 'booth' && <em className="tag">booth</em>}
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
