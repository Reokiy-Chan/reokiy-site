'use client'
// Social alerts: when one of her accounts posts, the bot says so in a Discord channel. One card per platform.
import { useState } from 'react'
import { usePoll } from '../../ui/usePoll'
import { API, call, ago } from './lib'
import { useDraft } from './useDraft'
import { Save } from './bits'

type Src = { platform: 'bluesky' | 'x' | 'fansly'; enabled: boolean; handle: string; feed: string; channelId: string; message: string; dmX: boolean }
type St = { checkedAt: number | null; error: string | null; last: { text: string; url: string; at: number } | null }
const NAME = { bluesky: 'Bluesky', x: 'X', fansly: 'Fansly' }
const HOW = {
  bluesky: 'her account name, like reokiy.bsky.social',
  fansly: 'her Fansly username',
  x: 'X has no free way to read posts. paste the https address of an RSS feed of the account (from an RSS bridge you trust).',
}

type Data = { sources: Src[]; states: Record<string, St>; bot: string; ownerId: string; ownerFailure?: { reason: string; at: number } | null }

export default function WatchPane({ say, toast }: { say: (t: string) => void; toast: (t: string) => void }) {
  const w = usePoll<Data>(`${API}/watch`, 15000)
  // the form mounts once the data is here: its draft starts from the saved accounts
  return w.data ? <Form data={w.data} refresh={w.refresh} say={say} toast={toast} /> : <p className="none wait">loading…</p>
}

function Form({ data, refresh, say, toast }: { data: Data; refresh: () => void; say: (t: string) => void; toast: (t: string) => void }) {
  const [form, setForm, dirty] = useDraft({ rows: data.sources, ownerId: data.ownerId })
  const rows = form.rows
  const setRows = (f: (r: Src[]) => Src[]) => setForm((x) => ({ ...x, rows: f(x.rows) }))
  const [busy, setBusy] = useState(false)
  const st = data.states
  const patch = (i: number, p: Partial<Src>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...p } : r)))
  const save = async () => {
    setBusy(true)
    const r = await call(`${API}/watch`, 'PUT', { sources: rows, ownerId: form.ownerId })
    setBusy(false)
    if (!r.ok) return void toast(r.error ?? 'that did not save')
    say('alerts saved ♡ the first look only learns what is already posted'); refresh()
  }
  const test = async (p: Src['platform'] | 'owner') => {
    const r = await call(`${API}/watch`, 'POST', { test: p })
    if (!r.ok) toast(r.error ?? 'that did not work')
    else say(`a test is queued for delivery${data.bot === 'online' ? '' : ' (the bot is offline, it goes when it is back)'}`)
  }
  return (
    <div className="shop one">
      <section>
        <p className="hint">The bot looks at her accounts every minute. When there is a new post it writes in the channel you choose. Save first, then press «send a test».</p>
        <div className="tcard on"><div className="tedit">
          <label>your discord id (for new orders and reminders)<input value={form.ownerId} inputMode="numeric" placeholder="profile, copy user id" onChange={(e) => setForm({ ...form, ownerId: e.target.value })} /></label>
          <small className="hint">The bot sends you private commission updates. Save your Discord user ID and send a test to verify that the bot can DM you.</small>
          <button className="open" onClick={() => test('owner')} disabled={dirty || !form.ownerId}>send a test DM</button>
          {data.ownerFailure && <small className="hint">Last DM failure ({ago(data.ownerFailure.at)}): {data.ownerFailure.reason}</small>}
          <small className="hint">X cannot be read, so for Bluesky and Fansly you can tick «remind me»: the bot writes you a DM with the link when something is posted, so you paste it on X.</small>
        </div></div>
        {rows.map((r, i) => {
          const s = st[r.platform]
          return (
            <div key={r.platform} className="tcard on">
              <div className="srow">
                <label className="first"><input type="checkbox" checked={r.enabled} onChange={(e) => patch(i, { enabled: e.target.checked })} /> <b>{NAME[r.platform]}</b></label>
                <span className="dim">
                  {!r.enabled ? 'off' : s?.error ? `can't read it: ${s.error}` : s?.checkedAt ? `checked ${ago(s.checkedAt)}${s.last ? ` · last post ${ago(s.last.at)}` : ''}` : 'waiting for the bot'}
                </span>
              </div>
              <div className="tedit">
                {r.platform === 'x'
                  ? <label>rss address<input value={r.feed} placeholder="https://…/user/rss" onChange={(e) => patch(i, { feed: e.target.value })} /></label>
                  : <label>account<input value={r.handle} placeholder={r.platform === 'bluesky' ? 'reokiy.bsky.social' : 'Reokiy'} onChange={(e) => patch(i, { handle: e.target.value })} /></label>}
                <label>discord channel id<input value={r.channelId} inputMode="numeric" placeholder="right click the channel, copy id" onChange={(e) => patch(i, { channelId: e.target.value })} /></label>
                {r.platform !== 'x' && <label className="first"><input type="checkbox" checked={r.dmX} onChange={(e) => patch(i, { dmX: e.target.checked })} /> remind me by DM to put the link on X</label>}
                <label>message<input value={r.message} maxLength={200} onChange={(e) => patch(i, { message: e.target.value })} /></label>
                <small className="hint">{HOW[r.platform]} · «{'{platform}'}» becomes the name.</small>
                <button className="open" onClick={() => test(r.platform)} disabled={dirty || !r.channelId}>send a test</button>
              </div>
            </div>
          )
        })}
        <div className="acts"><Save dirty={dirty} busy={busy} onClick={save} /></div>
        <p className="hint">The bot needs «view channel» and «send messages» in that channel. Fansly is read from its public page, which can stop working without warning.</p>
      </section>
    </div>
  )
}
