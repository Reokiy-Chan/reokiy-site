// "paste anything": what a pasted reward is, so the creator can pick the kind and the label for her.
import type { RewardType } from '@/app/lib/codes'

export type Detected = { kind: 'drive' | 'mega' | 'fansly' | 'booth' | 'vrcplus' | 'image' | 'link' | 'text' | 'empty'; type: RewardType; title: string; meta: string }

const host = (u: URL) => u.hostname.replace(/^www\./, '').toLowerCase()

export function detect(raw: string): Detected {
  const s = raw.trim()
  if (!s) return { kind: 'empty', type: 'text', title: '', meta: '' }
  let u: URL | null = null
  try { u = /^https?:\/\//i.test(s) ? new URL(s) : null } catch { u = null }
  if (!u) return { kind: 'text', type: 'text', title: 'a code or message', meta: 'shown as text, with a copy button' }
  const h = host(u)
  if (h === 'drive.google.com' || h === 'docs.google.com') return { kind: 'drive', type: 'link', title: 'google drive file', meta: 'opens in drive' }
  if (h === 'mega.nz' || h === 'mega.io') return { kind: 'mega', type: 'link', title: 'mega download', meta: 'opens on mega' }
  if (h === 'fansly.com' || h.endsWith('.fansly.com')) return { kind: 'fansly', type: 'link', title: 'fansly link', meta: 'opens on fansly' }
  if ((h === 'vrchat.com' || h.endsWith('.vrchat.com')) && /gift|plus|redeem/i.test(u.pathname + u.search)) return { kind: 'vrcplus', type: 'vrcplus', title: 'vrchat plus gift', meta: 'shown as a gift card with a claim button' }
  if (h === 'booth.pm' || h.endsWith('.booth.pm')) return { kind: 'booth', type: 'link', title: 'booth item', meta: 'a booth link, shown as a link for now' }
  if (/\.(png|jpe?g|gif|webp|avif)$/i.test(u.pathname)) return { kind: 'image', type: 'image', title: 'an image', meta: 'shown as a picture' }
  return { kind: 'link', type: 'link', title: h, meta: 'opens in a new tab' }
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** a code people can read out loud: no 0/O or 1/I */
export function makeCode(len = 8, rand: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  let s = ''
  for (let i = 0; i < len; i++) s += ALPHABET[rand(ALPHABET.length)]
  return `${s.slice(0, len / 2)}-${s.slice(len / 2)}`
}
