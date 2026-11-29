/** Links section data. Real URLs carried over from the legacy home page. */
export interface LinkItem {
  key: string
  label: string
  sub: string
  color: string
  href: string
  featured?: boolean
  confirm?: string
  mascot: string
}

export const FANSLY_LIVE_URL = 'https://fansly.com/Reokiy/live'

export const ICONS: Record<string, string> = {
  Discord: 'M20.3 4.4a19.8 19.8 0 0 0-4.9-1.5l-.6 1.3a18.3 18.3 0 0 0-5.5 0l-.6-1.3a19.7 19.7 0 0 0-4.9 1.5C.5 9-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.2-2a13 13 0 0 1-1.9-.9l.4-.3c3.9 1.8 8.2 1.8 12.1 0l.4.3-1.9.9 1.2 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.7zM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z',
  X: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  Bluesky: 'M12 10.8C10.9 8.7 8 4.8 5.2 2.8 2.6.9 1.6 1.3.9 1.6.1 1.9 0 3.1 0 3.8c0 .7.4 5.6.6 6.5.8 2.7 3.7 3.7 6.4 3.4-3.9.6-7.4 2-2.8 7.1 5 5.2 6.9-1.1 7.8-4.3.9 3.2 2 9.3 7.7 4.3 4.3-4.3 1.2-6.5-2.7-7.1 2.7.3 5.6-.6 6.4-3.4.2-.8.6-5.8.6-6.5 0-.7-.1-1.9-.9-2.2-.7-.3-1.7-.6-4.3 1.2C16 4.7 13.1 8.7 12 10.8z',
  Fansly: 'M12 21.6c-.4 0-.8-.2-1.1-.4l-8.4-8.4a6 6 0 0 1 8.5-8.5l1 1 1-1a6 6 0 0 1 8.4 8.5l-8.4 8.4c-.3.3-.6.4-1 .4z',
  Kofi: 'M23.9 8.9c-.8-4.1-4.9-4.6-4.9-4.6H.7c-.6 0-.7.8-.7.8s-.1 7.3 0 11.8c.2 2.4 2.6 2.7 2.6 2.7s8.3 0 12 0c2.4-.4 2.7-2.6 2.7-3.7 4.4.2 7.4-2.8 6.6-6.9zm-11.1 3.5c-1.2 1.5-4 4-4 4s-.1.1-.3 0l-.1-.1c-.4-.4-3.4-3-4-4-.7-1-1-2.7-.1-3.7 1-1 3-1.1 4.4.4 0 0 1.6-1.8 3.5-1 1.9.8 1.8 3 .7 4.3zm6.2.5c-.9.1-1.7 0-1.7 0V7.3h1.8s2 .6 2 2.6c0 1.9-1 2.7-2 3z',
  Throne: 'M12 1 3 5v6c0 5.25 3.75 10.15 9 11.35C17.25 21.15 21 16.25 21 11V5l-9-4zm0 4 5 2.18V11c0 3.5-2.33 6.79-5 7.93-2.67-1.14-5-4.43-5-7.93V7.18L12 5z',
  Lovense: 'M12 21.35c-.34 0-.68-.13-.94-.39l-1.06-1.03C5.4 15.66 2 12.36 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.86-3.4 7.16-7.99 11.44l-1.07 1.02c-.26.26-.6.39-.94.39z',
}

export const SOCIALS: { key: string; label: string; color: string; href: string }[] = [
  { key: 'Discord', label: 'Discord', color: '#5865F2', href: 'https://discord.com/invite/CSxbWqjsaC' },
  { key: 'X', label: 'X', color: '#e8195c', href: 'https://x.com/Reoki14' },
  { key: 'Bluesky', label: 'Bluesky', color: '#0085ff', href: 'https://bsky.app/profile/reokiy.bsky.social' },
  { key: 'Fansly', label: 'Fansly', color: '#ff5fa0', href: 'https://fansly.com/Reokiy/posts' },
]

export const LINKS: LinkItem[] = [
  { key: 'Fansly', label: 'fansly', sub: '18+ content ♥', color: '#e8195c', href: 'https://fansly.com/Reokiy/posts', featured: true, mascot: 'Covers her eyes… peeks through her fingers ///' },
  { key: 'Discord', label: 'discord', sub: 'join the server', color: '#5865F2', href: 'https://discord.com/invite/CSxbWqjsaC', mascot: 'Waves you in: "come hang out!"' },
  { key: 'X', label: 'twitter / x', sub: '@reoki14', color: '#e8195c', href: 'https://x.com/Reoki14', mascot: 'Taps an imaginary phone, scrolling.' },
  { key: 'Bluesky', label: 'bluesky', sub: '@reokiy.bsky.social', color: '#0085ff', href: 'https://bsky.app/profile/reokiy.bsky.social', mascot: 'Flaps her arms like a butterfly.' },
  { key: 'Kofi', label: 'ko-fi', sub: 'support me ♡', color: '#FF5E5B', href: 'https://ko-fi.com/reokiy14', mascot: 'Mimes sipping coffee, pinky up.' },
  { key: 'Throne', label: 'throne', sub: 'my wishlist', color: '#9b59b6', href: 'https://throne.com/reokiy14', mascot: 'Points at the wishlist. Puppy eyes.' },
  { key: 'Lovense', label: 'lovense', sub: 'partner ♥', color: '#ff2d78', href: 'https://www.lovense.com/r/q8xwnc', confirm: 'I partnered with Lovense. Please use this link to support me ♡', mascot: 'Blushes. Looks away. Whistles innocently.' },
]

export const MASCOT_IDLE = 'Sits on the list, swinging her legs.'
export const MASCOT_LEAVE = 'Blows a kiss as you leave ♡ (link would open here)'
export const MASCOT_THANKS = 'Thank you!! Happy dance ✧'
export const MASCOT_LIVE = 'Jumps up and points at the LIVE banner, bouncing!'
export const MASCOT_SIT = 'Sits back down.'
export const FALLBACK_ACTIVITIES = ['playing VRChat', 'listening to Lost Woods', 'editing avatar #7']

/** What she does and says when the visitor hovers a row (keyed by LINKS key). Rows without an entry only reach. */
export const ROW_LINES: Record<string, { pose: 'cheekyCover' | 'blush' | 'reachRow' | 'holdCup'; line: string }> = {
  Fansly: { pose: 'cheekyCover', line: 'oh? that one ♡' },
  Lovense: { pose: 'blush', line: "…don't look at me" },
  Discord: { pose: 'reachRow', line: 'come say hi' },
  Kofi: { pose: 'holdCup', line: 'a coffee for me?' },
  Throne: { pose: 'reachRow', line: 'the wishlist ♡' },
}
