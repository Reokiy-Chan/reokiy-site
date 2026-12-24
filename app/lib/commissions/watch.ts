// Social alerts: the bot tells a Discord channel when one of her accounts posts. The site does the looking (the bot only asks every minute
// and sends what comes back), so the accounts and channels are set in the admin and nothing about them lives on the bot machine.
// Bluesky: the public API. Fansly: its public (unofficial) API, may break. X has no free API: it needs an RSS feed URL (a bridge or a Nitter-style host).
import { store } from './store'
import { scheduleBotWake } from './bot-wake'

export type WatchPlatform = 'bluesky' | 'x' | 'fansly'
export type WatchSource = { platform: WatchPlatform; enabled: boolean; handle: string; feed: string; channelId: string; message: string; /** bluesky and fansly only: DM the owner to put the link on X (X cannot be read) */ dmX: boolean }
export const PLATFORMS: WatchPlatform[] = ['bluesky', 'x', 'fansly']
export const NAMES: Record<WatchPlatform, string> = { bluesky: 'Bluesky', x: 'X', fansly: 'Fansly' }
const DEFAULT_MSG = 'new post on {platform} ♡'

export type WatchState = { seen: string[]; checkedAt: number | null; error: string | null; last: { text: string; url: string; at: number } | null }
export type Post = { id: string; url: string; text: string; at: number; image?: string }
export type Alert = { channelId: string; platform: WatchPlatform; message: string; handle: string; url: string; text: string; image?: string; test?: boolean }

const CFG = 'watch-config'
const stateKey = (p: WatchPlatform) => `watch-${p}`
const blank = (platform: WatchPlatform): WatchSource => ({ platform, enabled: false, handle: '', feed: '', channelId: '', message: DEFAULT_MSG, dmX: false })

export async function getWatch(): Promise<WatchSource[]> {
  const saved = (await store.get<WatchSource[]>(CFG)) ?? []
  return PLATFORMS.map((p) => ({ ...blank(p), ...(saved.find((s) => s.platform === p) ?? {}), platform: p }))
}

const HANDLE = /^[A-Za-z0-9_.-]{1,60}$/
const CHANNEL = /^\d{15,25}$/
const privateHost = (h: string) => /^(localhost|.*\.local|.*\.internal)$/i.test(h) || /^(\d+\.){3}\d+$/.test(h) || h.includes(':')

/** checks and cleans what the admin sent; the error says which account is wrong */
export function cleanWatch(input: unknown): { ok: true; sources: WatchSource[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: 'bad data' }
  const out: WatchSource[] = []
  for (const p of PLATFORMS) {
    const r = (input.find((x) => x?.platform === p) ?? {}) as Partial<WatchSource>
    const s: WatchSource = { platform: p, enabled: !!r.enabled, handle: String(r.handle ?? '').trim().replace(/^@/, ''), feed: String(r.feed ?? '').trim(), channelId: String(r.channelId ?? '').trim(), message: String(r.message ?? '').trim().slice(0, 200) || DEFAULT_MSG, dmX: p !== 'x' && !!r.dmX }
    if (s.handle && !HANDLE.test(s.handle)) return { ok: false, error: `${NAMES[p]}: the account name has odd characters` }
    if (s.channelId && !CHANNEL.test(s.channelId)) return { ok: false, error: `${NAMES[p]}: the channel id is the long number (right click the channel, copy id)` }
    if (s.feed) {
      let u: URL | null = null
      try { u = new URL(s.feed) } catch {}
      if (!u || u.protocol !== 'https:' || privateHost(u.hostname)) return { ok: false, error: `${NAMES[p]}: the feed must be an https address` }
    }
    if (s.enabled && !s.channelId) return { ok: false, error: `${NAMES[p]}: pick the channel it posts in` }
    if (s.enabled && !(p === 'x' ? s.feed : s.handle)) return { ok: false, error: p === 'x' ? 'X: it needs the feed address (X has no free way to read posts)' : `${NAMES[p]}: write the account name` }
    out.push(s)
  }
  return { ok: true, sources: out }
}
export const saveWatch = (sources: WatchSource[]) => store.set(CFG, sources)
/** the Discord user the bot writes to (the reminders to post on X) */
export const getOwner = async () => {
  const saved = await store.get<string>('watch-owner')
  return [saved, process.env.COMMISSIONS_OWNER_DISCORD_ID, process.env.NEXT_PUBLIC_DISCORD_USER_ID].find((id) => id && CHANNEL.test(id)) ?? ''
}
export const saveOwner = (id: string) => store.set('watch-owner', id)
const reminder = async (s: WatchSource, p: Post, test = false) => {
  const owner = await getOwner()
  if (!s.dmX || !owner) return
  await store.rpush('dmq', { clientId: owner, text: `${test ? '(test) ' : ''}new post on ${NAMES[s.platform]} ♡ put the link on X too: ${p.url}` })
}

export async function watchStates(): Promise<Record<WatchPlatform, WatchState>> {
  const out = {} as Record<WatchPlatform, WatchState>
  for (const p of PLATFORMS) out[p] = (await store.get<WatchState>(stateKey(p))) ?? { seen: [], checkedAt: null, error: null, last: null }
  return out
}

// ─── Fetchers: the latest posts, newest first ────────────────────────────────

const J = async (url: string): Promise<any> => {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store', headers: { accept: 'application/json', 'user-agent': 'reokiy-watch' } })
  if (!r.ok) throw new Error(`http ${r.status}`)
  return r.json()
}

async function bluesky(handle: string): Promise<Post[]> {
  const d = await J(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(handle)}&limit=10&filter=posts_no_replies`)
  return (d.feed ?? [])
    .filter((f: any) => !f.reason) // reposts are not her posts
    .map((f: any) => ({
      id: String(f.post.uri),
      url: `https://bsky.app/profile/${f.post.author.handle}/post/${String(f.post.uri).split('/').pop()}`,
      text: String(f.post.record?.text ?? ''),
      at: Date.parse(f.post.record?.createdAt ?? '') || Date.now(),
      image: f.post.embed?.images?.[0]?.fullsize,
    }))
}

async function fansly(handle: string): Promise<Post[]> {
  const a = await J(`https://apiv3.fansly.com/api/v1/account?usernames=${encodeURIComponent(handle)}&ngsw-bypass=true`)
  const acc = a.response?.[0]
  if (!acc?.id) throw new Error('account not found')
  const t = await J(`https://apiv3.fansly.com/api/v1/timelinenew/${acc.id}?before=0&after=0&wallId=&contentSearch=&ngsw-bypass=true`)
  return (t.response?.posts ?? [])
    .map((p: any) => ({ id: String(p.id), url: `https://fansly.com/post/${p.id}`, text: String(p.content ?? ''), at: (Number(p.createdAt) || 0) * 1000 }))
    .sort((x: Post, y: Post) => y.at - x.at)
    .slice(0, 10)
}

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'))?.[1]?.replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() ?? ''
async function xFeed(feed: string): Promise<Post[]> {
  const r = await fetch(feed, { signal: AbortSignal.timeout(8000), cache: 'no-store', headers: { 'user-agent': 'reokiy-watch' } })
  if (!r.ok) throw new Error(`http ${r.status}`)
  const xml = await r.text()
  const items = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi)].map((m) => m[0])
  return items.slice(0, 10).map((it) => {
    const link = tag(it, 'link') || it.match(/<link[^>]*href="([^"]+)"/i)?.[1] || ''
    return { id: tag(it, 'guid') || tag(it, 'id') || link, url: link.replace(/^https?:\/\/[^/]+/, 'https://x.com').replace(/#m$/, ''), text: tag(it, 'title').replace(/<[^>]+>/g, ''), at: Date.parse(tag(it, 'pubDate') || tag(it, 'updated')) || Date.now() }
  }).filter((p) => p.id)
}

const fetchPosts = (s: WatchSource) => (s.platform === 'bluesky' ? bluesky(s.handle) : s.platform === 'fansly' ? fansly(s.handle) : xFeed(s.feed))

const alertOf = (s: WatchSource, p: Post): Alert => ({
  channelId: s.channelId, platform: s.platform, handle: s.handle, url: p.url, text: p.text.slice(0, 280), image: p.image,
  message: s.message.replace(/\{platform\}/gi, NAMES[s.platform]),
})

/** looks at every switched-on account: what is new since the last look comes back as alerts. The first look of an account only learns what is already there. */
export async function pollWatch(): Promise<Alert[]> {
  const release = await store.lock('watch-poll', 50)
  if (!release) return []
  try {
    const out: Alert[] = []
    for (const s of await getWatch()) {
      if (!s.enabled || !s.channelId) continue
      const st = (await store.get<WatchState>(stateKey(s.platform))) ?? { seen: [], checkedAt: null, error: null, last: null }
      try {
        const posts = await fetchPosts(s)
        const fresh = st.checkedAt === null ? [] : posts.filter((p) => !st.seen.includes(p.id) && p.at > (st.checkedAt ?? 0) - 6 * 3600_000)
        for (const p of fresh.sort((a, b) => a.at - b.at).slice(-3)) { out.push(alertOf(s, p)); await reminder(s, p) }
        const top = posts[0]
        await store.set(stateKey(s.platform), {
          seen: [...new Set([...posts.map((p) => p.id), ...st.seen])].slice(0, 60), checkedAt: Date.now(), error: null,
          last: fresh.length ? { text: fresh[fresh.length - 1].text.slice(0, 120), url: fresh[fresh.length - 1].url, at: Date.now() } : st.last ?? (top ? { text: top.text.slice(0, 120), url: top.url, at: top.at } : null),
        } satisfies WatchState)
      } catch (e) {
        await store.set(stateKey(s.platform), { ...st, checkedAt: st.checkedAt, error: (e instanceof Error ? e.message : 'failed').slice(0, 100) })
      }
    }
    return out
  } finally { await release() }
}

/** a message the admin asked for, sent to the platform's channel on the bot's next visit */
export async function queueTest(platform: WatchPlatform): Promise<string | null> {
  const s = (await getWatch()).find((x) => x.platform === platform)
  if (!s?.channelId) return 'pick the channel first and save'
  const post = { id: 'test', url: 'https://reokiy.com', text: 'this is a test, nothing was posted ♡', at: Date.now() }
  await store.rpush('watch-out', { ...alertOf(s, post), test: true } satisfies Alert)
  await reminder(s, post, true)
  scheduleBotWake()
  return null
}
export const takeQueued = () => store.lpop<Alert>('watch-out', 10)
