'use client'

export function Bars({ rows, empty }: { rows: { label: string; pct: number }[]; empty: string }) {
  if (!rows.length) return <small className="dim" style={{ display: 'block' }}>{empty}</small>
  const max = Math.max(1, ...rows.map(r => r.pct))
  return (
    <>
      {rows.map(b => (
        <div key={b.label} style={{ marginBottom: 7 }}>
          <div className="row" style={{ justifyContent: 'space-between', font: '500 12px ui-monospace,Consolas,monospace' }}>
            <span>{b.label}</span><span className="dim">{b.pct}%</span>
          </div>
          <div className="bar" style={{ width: `${(b.pct / max) * 100}%` }} />
        </div>
      ))}
    </>
  )
}
