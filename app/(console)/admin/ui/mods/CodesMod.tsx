'use client'

import type { HomeData } from '../../lib/types'

const HHMM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false })

export default function CodesMod({ codes }: { codes: HomeData['codesToday'] }) {
  return (
    <div className="mod">
      <div className="kick"><span>codes</span><span>+{codes.length} today</span></div>
      <div className="slot" />
      <div className="receipt">
        <h4>redeemed ♡</h4>
        <div style={{ textAlign: 'center' }}>today</div>
        {codes.length === 0 ? (
          <div className="empty" style={{ textAlign: 'center', padding: '8px 0' }}>nothing redeemed yet today</div>
        ) : (
          <div className="lines">
            {codes.map((c, i) => (
              <div className="ln" key={`${c.ts}-${c.code}-${i}`}>
                <span>{c.code}</span><span>{c.cc ?? '··'}</span><span>{HHMM.format(c.ts)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
