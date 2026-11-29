'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Wall, Mods, useShell } from './ui/Shell'
import { usePoll } from './ui/usePoll'
import WorldMap from './ui/WorldMap'
import Feed from './ui/Feed'
import RafflesMod from './ui/mods/RafflesMod'
import CodesMod from './ui/mods/CodesMod'
import PeopleMod from './ui/mods/PeopleMod'
import RightNowMod from './ui/mods/RightNowMod'
import TodoMod from './ui/mods/TodoMod'
import { MAP_VIEWS, type HomeData, type MapView } from './lib/types'

const SILENCE_KEY = 'rk-console-silence'
const TEN_MIN = 10 * 60_000
const THRESHOLD = 20

function readSilence(): number | null {
  try {
    const v = Number(localStorage.getItem(SILENCE_KEY))
    return Number.isFinite(v) && v > 0 ? v : null
  } catch { return null }
}
function writeSilence(v: number | null) {
  try {
    if (v == null) localStorage.removeItem(SILENCE_KEY)
    else localStorage.setItem(SILENCE_KEY, String(v))
  } catch {}
}

export default function ConsoleHome() {
  const { say, toast, setStatus } = useShell()
  const { data, error, refresh } = usePoll<HomeData>('/api/admin/console/home', 5000)
  const [view, setView] = useState<MapView>('live')
  const [silencedAt, setSilencedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const wasAlarm = useRef(false)

  useEffect(() => { setSilencedAt(readSilence()) }, [])

  // keep a threshold silence alive while the threshold is exceeded; drop it after 10 quiet minutes
  const silRef = useRef<number | null>(null)
  silRef.current = silencedAt
  useEffect(() => {
    const at = silRef.current
    if (!data || at == null) return
    if (data.status.threats10m >= THRESHOLD) {
      const now = Date.now()
      writeSilence(now)
      setSilencedAt(now)
    } else if (Date.now() - at >= TEN_MIN) {
      writeSilence(null)
      setSilencedAt(null)
    }
  }, [data])

  const st = data?.status
  const suppressed = !!st && st.mode === 'attack' && !st.attackMode && silencedAt != null
  const alarm = !!st && st.mode === 'attack' && !suppressed
  const mode = !st ? 'quiet' : suppressed ? 'quiet' : st.mode
  const attackMode = !!st?.attackMode
  const threats10m = st?.threats10m ?? 0

  useEffect(() => { if (st) setStatus({ mode, attackMode, threats10m }) }, [st, mode, attackMode, threats10m, setStatus])

  // once per alarm start: jump to threats and say so
  useEffect(() => {
    if (alarm && !wasAlarm.current) {
      setView('threats')
      say(attackMode
        ? "attack mode is on. i'm slowing everyone down, stay close ♡"
        : `alert! ${threats10m} threats in 10 minutes. i'm on it ♡`)
    }
    wasAlarm.current = alarm
  }, [alarm, attackMode, threats10m, say])

  const pick = (v: MapView) => {
    setView(v)
    if (data) say(data.views[v].say)
  }

  const toggleAttack = useCallback(async () => {
    if (busy) return
    setBusy(true)
    const next = !attackMode
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ attackMode: next }),
      })
      if (!res.ok) throw new Error(String(res.status))
      say(next ? "attack mode on. i'm slowing everyone down ♡" : 'attack mode off. back to normal ♡')
      refresh()
    } catch {
      toast("that didn't work, try again")
    } finally { setBusy(false) }
  }, [busy, attackMode, say, toast, refresh])

  const falseAlarm = () => {
    const now = Date.now()
    writeSilence(now)
    setSilencedAt(now)
    say("ok, false alarm. i'll stay quiet unless it keeps growing ♡")
  }

  const v = data?.views[view] ?? null
  return (
    <>
      <Wall>
        <WorldMap view={v} viewKey={view} live={view === 'live'} />
        <div className="hud">
          <div className="kick row hk">
            <span className="led" />
            {v ? v.kick : error ? "can't reach the server, retrying" : 'tuning in ♡'}
          </div>
          {data && <Feed events={data.events} />}
          <div className="sp" />
          <div className="bot">
            <div className="now">
              <div className="g">{v ? v.big.toLocaleString('en-US') : '·'}</div>
              <div className="kick">{v?.label ?? ''}</div>
            </div>
            {alarm && (
              <div className="row alarmrow">
                <span className="cnt" role="status">{threats10m} threats in 10 min</span>
                <button type="button" className={`pbtn${attackMode ? '' : ' ghost'}`} aria-pressed={attackMode} disabled={busy} onClick={toggleAttack}>
                  attack mode: {attackMode ? 'on' : 'off'}
                </button>
                <button type="button" className="pbtn ghost" disabled={attackMode} title={attackMode ? 'attack mode is on' : undefined} onClick={falseAlarm}>
                  false alarm
                </button>
              </div>
            )}
            <div className="views" role="group" aria-label="map view">
              {MAP_VIEWS.map(k => (
                <button type="button" key={k} className={k === view ? 'on' : ''} aria-pressed={k === view} onClick={() => pick(k)}>{k}</button>
              ))}
            </div>
          </div>
        </div>
      </Wall>
      {data && (
        <Mods>
          <RafflesMod raffles={data.raffles} now={data.now} />
          <CodesMod codes={data.codesToday} />
          <PeopleMod people={data.people} />
          <RightNowMod rightNow={data.rightNow} />
          <TodoMod todo={data.todo} />
        </Mods>
      )}
    </>
  )
}
