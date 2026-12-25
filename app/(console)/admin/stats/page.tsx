'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Wall, Mods, useShell } from '../ui/Shell'
import { usePoll } from '../ui/usePoll'
import { LineChart, fmtNum } from '../ui/LineChart'
import { Bars } from '../ui/Bars'
import type { Range, StatsData } from '../lib/types'

type Metric = 'visits' | 'people' | 'codes'
const METRICS: Metric[] = ['visits', 'people', 'codes']
const RANGES: Range[] = ['7d', '30d', '90d']
const RANGE_LABEL: Record<Range, string> = { '7d': '7 days', '30d': '30 days', '90d': '90 days' }
const COLORS: Record<string, string> = { x: '#f0a0b8', discord: '#8b95ff', fansly: '#3fb6ff', youtube: '#ff5a5a', bluesky: '#0085ff' }
const ORDER = ['x', 'discord', 'fansly', 'youtube', 'bluesky']

/** A follower count that falls to a fraction of the next one is a typo or test value, not a real day: it is left out of the lines and the totals. */
function cleanSeries(vals: (number | null)[]): (number | null)[] {
  const out = vals.map(v => (v != null && Number.isFinite(v) && v >= 0 ? v : null))
  for (let i = 0; i < out.length; i++) {
    const v = out[i]
    if (v == null) continue
    const next = out.slice(i + 1).find((x): x is number => x != null)
    if (next != null && v > Math.max(next, 1) * 20) out[i] = null
  }
  return out
}

function ageLabel(platform: string, updated: string | null): string {
  if (!updated) return `${platform} · update me`
  const t = Date.parse(updated)
  if (!Number.isFinite(t)) return `${platform} · update me`
  const d = Math.max(0, Math.floor((Date.now() - t) / 86_400_000))
  return d === 0 ? `${platform} · updated today` : `${platform} · ${d}d old`
}

export default function ConsoleStats() {
  const { say, toast } = useShell()
  const [metric, setMetric] = useState<Metric>('visits')
  const [range, setRange] = useState<Range>('30d')
  const [hide, setHide] = useState<Record<string, boolean>>({})
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [statsOn, setStatsOn] = useState<boolean | null>(null)
  useEffect(() => {
    fetch('/api/admin/settings').then(r => (r.ok ? r.json() : null))
      .then(j => { if (j?.settings) setStatsOn(j.settings.trackingEnabled !== false) }).catch(() => {})
  }, [])
  const toggleStats = async () => {
    if (statsOn == null) return
    const next = !statsOn
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trackingEnabled: next }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setStatsOn(next)
      say(next ? 'statistics are on again ♡' : "statistics are off. i'm not counting anyone ♡")
    } catch { toast("that didn't work, try again") }
  }
  const { data, error, refresh } = usePoll<StatsData>(`/api/admin/console/stats?range=${range}`, 60_000)

  const view = data && data.range === range ? data : null

  const web = useMemo(() => {
    if (!view) return null
    const values = view.days.map(d => (metric === 'people' ? d.people : d[metric]))
    const total = values.reduce<number>((a, v) => a + (v ?? 0), 0)
    const prev = view.prev[metric] ?? 0
    const delta = prev > 0 ? (() => { const p = Math.round(((total - prev) / prev) * 100); return p >= 0 ? `▲${p}%` : `▼${Math.abs(p)}%` })() : '·'
    const labels = view.days.map((_, i) => (view.days.length - 1 - i === 0 ? 'today' : `${view.days.length - 1 - i}d ago`))
    return { values, total, delta, labels }
  }, [view, metric])

  const social = useMemo(() => {
    if (!data) return null
    const plats = ORDER.filter(p => data.socials.some(s => s.platform === p) || data.manual.some(m => m.platform === p))
    const dates = [...new Set(data.socials.flatMap(s => s.points.map(p => p.date)))].sort()
    const series = plats.map(p => {
      const pts = data.socials.find(s => s.platform === p)?.points ?? []
      const byDate = new Map(pts.map(q => [q.date, q.count]))
      let last: number | null = null
      const values = cleanSeries(dates.map(dt => { const v = byDate.get(dt); if (v != null) last = v; return last }))
      const man = data.manual.find(m => m.platform === p)
      const known = values.filter((v): v is number => v != null)
      const latest = man?.count ?? (known.length ? known[known.length - 1] : null)
      return { key: p, color: COLORS[p] ?? '#f0a0b8', values, hidden: !!hide[p], latest, hasLine: pts.length > 0 }
    })
    // followers now: the latest known count of every platform that has one. growth: only platforms with two real days to compare
    let total = 0, counted = 0, grown = 0, compared = 0
    for (const s of series) {
      if (s.latest != null) { total += s.latest; counted++ }
      const known = s.values.filter((v): v is number => v != null)
      if (known.length > 1) { grown += known[known.length - 1] - known[0]; compared++ }
    }
    return { series, dates, total: counted ? total : null, counted, grown: compared ? grown : null }
  }, [data, hide])

  const staleCount = data ? data.manual.filter(m => m.stale || m.count == null).length : 0
  const staleKey = data ? data.manual.filter(m => m.stale || m.count == null).map(m => m.platform).join(',') : null
  const sayRef = useRef(say)
  sayRef.current = say
  useEffect(() => {
    if (staleKey == null) return
    sayRef.current(staleKey ? `${staleKey.split(',').join(' and ')} numbers are old. feed me ♡` : 'yum, fresh numbers ♡')
  }, [staleKey])

  const save = async (platform: string) => {
    const v = parseInt(String(inputs[platform] ?? '').replace(/[^0-9]/g, ''), 10)
    if (!v) { toast('type a number first ♡'); return }
    setBusy(platform)
    try {
      const res = await fetch('/api/admin/console/socials', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform, count: v }),
      })
      if (!res.ok) throw new Error(String(res.status))
      toast('saved ♡')
      setInputs(i => ({ ...i, [platform]: '' }))
      refresh()
    } catch {
      toast("that didn't work, try again")
    } finally { setBusy(null) }
  }

  return (
    <>
      <Wall>
        <div className="pane statspane">
          <div className="statscol">
            <div>
              <div className="kick">the web · last {RANGE_LABEL[range]}</div>
              <div className="sh">
                <em>{web ? fmtNum(web.total) : '·'}</em> {metric}{' '}
                {web && <small className={web.delta.startsWith('▼') ? 'down' : 'up'} style={{ fontSize: 16, letterSpacing: 0 }}>{web.delta}</small>}
              </div>
            </div>
          <div className="box statsbox">
            <div className="row" style={{ gap: 6 }}>
              {METRICS.map(m => (
                <button type="button" key={m} className={`chip${m === metric ? ' on' : ''}`} aria-pressed={m === metric} onClick={() => setMetric(m)}>{m}</button>
              ))}
              <span style={{ width: 12 }} />
              {RANGES.map(r => (
                <button type="button" key={r} className={`chip${r === range ? ' on' : ''}`} aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>
              ))}
              {statsOn != null && (
                <button type="button" className={`chip${statsOn ? ' on' : ' warn'}`} role="switch" aria-checked={statsOn} style={{ marginLeft: 'auto' }} onClick={toggleStats}>
                  statistics: {statsOn ? 'on' : 'off'}
                </button>
              )}
              <small className="dim">{error && !view ? "can't reach the server" : 'hover the line ♡'}</small>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              {web && view && (
                <LineChart
                  key={`${metric}-${view.range}`}
                  series={[{ key: metric, color: '#f0a0b8', values: web.values }]}
                  labels={web.labels}
                  height={220}
                  ariaLabel={`${metric} per day over ${view.days.length} days`}
                  unit={metric}
                />
              )}
            </div>
          </div>
          </div>
          <div className="statscol">
            <div>
              <div className="kick">your people · all platforms</div>
              <div className="sh">
                <em>{social?.total != null ? fmtNum(social.total) : '·'}</em> followers{' '}
                {social?.grown != null && social.grown !== 0 && <small className={social.grown < 0 ? 'down' : 'up'} style={{ fontSize: 16, letterSpacing: 0 }}>{social.grown < 0 ? '▼' : '▲'}{fmtNum(Math.abs(social.grown))} this year</small>}
              </div>
              {social && social.total == null && <small className="dim">no numbers fed yet. add them below ♡</small>}
              {social && social.total != null && social.counted < social.series.length && <small className="dim">{social.series.length - social.counted} platform{social.series.length - social.counted > 1 ? 's' : ''} still waiting for a number</small>}
            </div>
          <div className="box statsbox">
            <div className="row" style={{ gap: 6 }}>
              {social?.series.map(s => (
                <button type="button" key={s.key} className={`chip${s.hidden ? '' : ' on'}`} aria-pressed={!s.hidden}
                  style={s.hidden ? { opacity: 0.5 } : undefined}
                  onClick={() => setHide(h => ({ ...h, [s.key]: !h[s.key] }))}>
                  <i style={{ display: 'inline-block', width: 10, height: 3, borderRadius: 2, background: s.color }} />
                  {s.key}{s.latest != null ? ` ${fmtNum(s.latest)}` : ' update me'}
                </button>
              ))}
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              {social && (
                <LineChart
                  series={social.series.map(s => ({ key: s.key, color: s.color, values: s.values, hidden: s.hidden }))}
                  labels={social.dates}
                  height={220}
                  ariaLabel="growth since january per platform"
                  unit="followers"
                  normalize
                />
              )}
            </div>
            <small className="dim">growth since january, each line from its own start · tap a name to hide it</small>
          </div>
          </div>
        </div>
      </Wall>
      {data && (
        <Mods>
          <div className="mod statsmod">
            <div className="kick"><span>automatic stats</span></div>
            {data.automatic?.map((metric) => (
              <div className="manualrow" key={metric.platform}>
                <span className={metric.stale ? 'chip warn' : 'chip on'}>{ageLabel(metric.platform === 'youtubeViews' ? 'YouTube views' : metric.platform === 'steamHours' ? 'VRChat hours (Steam)' : metric.platform, metric.updated).replace('update me', 'awaiting sync')}</span>
                <span>{metric.count == null ? '—' : metric.count.toLocaleString()}</span>
              </div>
            ))}
          </div>
          {data.manual.length > 0 && <div className="mod statsmod">
            <div className="kick"><span>manual stats</span><span>{staleCount ? `${staleCount} old` : 'all fresh ♡'}</span></div>
            {[...data.manual].sort((a, b) => ((ORDER.indexOf(a.platform) + 1) || 99) - ((ORDER.indexOf(b.platform) + 1) || 99)).map(m => (
              <div className="manualrow" key={m.platform}>
                <span className={`chip ${m.stale || m.count == null ? 'warn' : 'on'}`}>{ageLabel(m.platform, m.updated)}</span>
                <label className="box">
                  <input
                    aria-label={m.platform === 'hours' ? 'hours in VRChat' : m.platform === 'views' ? 'total views' : `${m.platform} followers`} inputMode="numeric" placeholder="new number…"
                    value={inputs[m.platform] ?? ''}
                    onChange={e => setInputs(i => ({ ...i, [m.platform]: e.target.value }))}
                    onKeyDown={e => { if (e.key === 'Enter') save(m.platform) }}
                  />
                </label>
                <button type="button" className="pbtn" disabled={busy === m.platform} onClick={() => save(m.platform)}>save</button>
              </div>
            ))}
            <small className="dim" style={{ display: 'block' }}>manual entries are available for sources you haven’t connected</small>
          </div>}
          <div className="mod">
            <div className="kick"><span>where they come from</span></div>
            <Bars rows={data.sources.map(s => ({ label: s.source, pct: s.pct }))} empty="nobody yet ♡" />
          </div>
          <div className="mod">
            <div className="kick"><span>most looked at</span></div>
            <Bars rows={data.sections.map(s => ({ label: s.section, pct: s.pct }))} empty="nothing yet ♡" />
          </div>
        </Mods>
      )}
    </>
  )
}
