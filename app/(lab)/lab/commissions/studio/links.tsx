// Pasted urls become cards. Shared by the configurator, the order popup and (later) the admin.
import type { ReactNode } from 'react'

const PICS = [1, 2, 3, 4, 5, 6, 7].map((n) => `/images/journey/bg${n}.jpg`)

/* ------------------------------------------------------------------ */
/* links: pasted urls become cards (same recognizer as the admin)      */
/* ------------------------------------------------------------------ */
export type Kind = 'booth' | 'drive' | 'mega' | 'world' | 'avatar' | 'image' | 'web'
export type Link = { kind: Kind; url: string; title: string; sub?: string; price?: string; img?: string; eur?: number; id?: string }
// mockup stand-in for booth's public item json (booth.pm/ja/items/<id>.json, fetched server-side later)
const BOOTH: Record<string, { name: string; shop: string; price: string; eur: number; img: string }> = {
  '5123877': { name: 'Pastel Hoodie', shop: 'mochi atelier', price: '¥1,500', eur: 9, img: PICS[1] },
  '4410023': { name: 'Bunny Ears', shop: 'usagi works', price: '¥800', eur: 5, img: PICS[3] },
}
// unknown items get a mock price until the real booth lookup exists
const BOOTH_FALLBACK_EUR = 6
export const URL_RE = /https?:\/\/[^\s]+/g
export function sniff(raw: string): Link | null {
  let u: URL
  try { u = new URL(raw) } catch { return null }
  const h = u.hostname.replace(/^www\./, '')
  const item = /booth\.pm$/.test(h) && u.pathname.match(/items\/(\d+)/)
  if (item) {
    const b = BOOTH[item[1]]
    return { kind: 'booth', url: raw, title: b?.name ?? 'booth item', sub: b ? `${b.shop} · #${item[1]}` : `#${item[1]}`, price: b?.price, img: b?.img, eur: b?.eur ?? BOOTH_FALLBACK_EUR, id: item[1] }
  }
  if (h === 'drive.google.com') return { kind: 'drive', url: raw, title: 'google drive', sub: u.pathname.includes('folders') ? 'folder' : 'file' }
  if (h === 'mega.nz') return { kind: 'mega', url: raw, title: 'mega', sub: u.pathname.startsWith('/folder') ? 'folder' : 'file' }
  const w = h.endsWith('vrchat.com') && raw.match(/wrld_[\w-]+/)
  if (w) return { kind: 'world', url: raw, title: 'vrchat world', sub: w[0].slice(0, 13) + '…' }
  const av = h.endsWith('vrchat.com') && raw.match(/avtr_[\w-]+/)
  if (av) return { kind: 'avatar', url: raw, title: 'vrchat avatar', sub: av[0].slice(0, 13) + '…' }
  if (/\.(jpe?g|png|webp|gif)$/i.test(u.pathname)) return { kind: 'image', url: raw, title: u.pathname.split('/').pop() ?? 'image', sub: h, img: raw }
  return { kind: 'web', url: raw, title: h, sub: u.pathname.length > 1 ? u.pathname.slice(0, 24) : undefined }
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
