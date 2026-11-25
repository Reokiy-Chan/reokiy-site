// Pasted urls recognised by kind. Pure: shared by the configurator, the server rules and the lab.
export type LinkKind = 'booth' | 'drive' | 'mega' | 'world' | 'avatar' | 'image' | 'web'
export type SniffedLink = { kind: LinkKind; url: string; title: string; sub?: string; img?: string; id?: string }
export const URL_RE = /https?:\/\/[^\s]+/g

export function sniff(raw: string): SniffedLink | null {
  let u: URL
  try { u = new URL(raw) } catch { return null }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  const h = u.hostname.replace(/^www\./, '')
  const item = /(^|\.)booth\.pm$/.test(h) && u.pathname.match(/items\/(\d+)/)
  if (item) return { kind: 'booth', url: raw, title: 'booth item', sub: `#${item[1]}`, id: item[1] }
  if (h === 'drive.google.com') return { kind: 'drive', url: raw, title: 'google drive', sub: u.pathname.includes('folders') ? 'folder' : 'file' }
  if (h === 'mega.nz') return { kind: 'mega', url: raw, title: 'mega', sub: u.pathname.startsWith('/folder') ? 'folder' : 'file' }
  const w = h.endsWith('vrchat.com') && raw.match(/wrld_[\w-]+/)
  if (w) return { kind: 'world', url: raw, title: 'vrchat world', sub: w[0].slice(0, 13) + '…' }
  const av = h.endsWith('vrchat.com') && raw.match(/avtr_[\w-]+/)
  if (av) return { kind: 'avatar', url: raw, title: 'vrchat avatar', sub: av[0].slice(0, 13) + '…' }
  if (/\.(jpe?g|png|webp|gif)$/i.test(u.pathname)) return { kind: 'image', url: raw, title: u.pathname.split('/').pop() ?? 'image', sub: h, img: raw }
  return { kind: 'web', url: raw, title: h, sub: u.pathname.length > 1 ? u.pathname.slice(0, 24) : undefined }
}
