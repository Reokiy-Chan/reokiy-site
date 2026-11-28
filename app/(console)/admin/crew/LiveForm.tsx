'use client'
// Going live, the part that used to live only in the old control panel: the title and link fans get, the button text,
// whether the site sends visitors to the stream while you are live, and where the announcement goes.
// /api/admin/fansly (GET, PATCH) keeps the permission check and the https://fansly.com link rule.
import { useEffect, useState } from 'react'
import { call } from '../ui/api'
import type { FanslyLiveState } from '@/app/lib/fansly-live'

type Channels = Record<'discord' | 'bluesky' | 'push', boolean>
const NAMES: ('discord' | 'bluesky' | 'push')[] = ['discord', 'bluesky', 'push']

export default function LiveForm({ say, toast }: { say: (t: string) => void; toast: (t: string) => void }) {
  const [st, setSt] = useState<FanslyLiveState | null>(null)
  const [ready, setReady] = useState<Channels | null>(null)
  const [f, setF] = useState<{ title: string; url: string; ctaText: string; redirectWhenLive: boolean; discord: boolean; bluesky: boolean; push: boolean; message: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const adopt = (d: { live: FanslyLiveState; channels?: Channels }) => {
    setSt(d.live); if (d.channels) setReady(d.channels)
    const n = d.live.notify
    setF({ title: d.live.title, url: d.live.url, ctaText: d.live.ctaText, redirectWhenLive: d.live.redirectWhenLive, discord: n.discord, bluesky: n.bluesky, push: n.push, message: n.message })
  }
  useEffect(() => {
    fetch('/api/admin/fansly', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d?.live ? adopt(d) : setFailed(true))).catch(() => setFailed(true))
  }, [])

  if (!f || !st) return <p className="none">{failed ? 'the live settings need the admin permission.' : 'loading ♡'}</p>
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const dirty = f.title !== st.title || f.url !== st.url || f.ctaText !== st.ctaText || f.redirectWhenLive !== st.redirectWhenLive
    || NAMES.some((k) => f[k] !== st.notify[k]) || f.message !== st.notify.message

  const save = async () => {
    setBusy(true)
    const r = await call('/api/admin/fansly', 'PATCH', {
      title: f.title, url: f.url, ctaText: f.ctaText, redirectWhenLive: f.redirectWhenLive,
      notify: { discord: f.discord, bluesky: f.bluesky, push: f.push, message: f.message },
    })
    setBusy(false)
    if (!r.ok) return toast(r.error ?? 'that did not save')
    if (r.live) adopt(r as unknown as { live: FanslyLiveState; channels?: Channels })
    say('live settings saved ♡')
  }

  return (
    <>
      <div className="tedit">
        <label>stream title<input maxLength={80} value={f.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label>button text<input maxLength={30} value={f.ctaText} placeholder="join the stream" onChange={(e) => set({ ctaText: e.target.value })} /></label>
      </div>
      <label className="tedit one" style={{ padding: 0, background: 'none' }}>stream link (https://fansly.com…)
        <input value={f.url} onChange={(e) => set({ url: e.target.value })} />
      </label>
      <div className="tgrow"><span>send visitors to the stream while live</span>
        <button className={'tg' + (f.redirectWhenLive ? ' on' : '')} aria-pressed={f.redirectWhenLive} aria-label="send visitors to the stream while live" onClick={() => set({ redirectWhenLive: !f.redirectWhenLive })} /></div>
      <span className="kick">tell fans on</span>
      <div className="chips">
        {NAMES.map((k) => (
          <button key={k} className={'chip' + (f[k] ? ' on' : '')} aria-pressed={f[k]} disabled={ready ? !ready[k] : false} title={ready && !ready[k] ? 'not set up on the server' : undefined} onClick={() => set({ [k]: !f[k] } as Partial<typeof f>)}>{k}</button>
        ))}
      </div>
      <label className="tedit one" style={{ padding: 0, background: 'none' }}>the message ({'{title}'} and {'{link}'} are filled in)
        <input maxLength={280} value={f.message} onChange={(e) => set({ message: e.target.value })} />
      </label>
      <div className="acts"><button className={'savebtn' + (dirty ? ' on' : '')} disabled={!dirty || busy} onClick={save}>{dirty ? 'save' : 'saved'}</button></div>
    </>
  )
}
