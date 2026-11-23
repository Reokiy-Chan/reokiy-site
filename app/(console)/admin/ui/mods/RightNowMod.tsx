'use client'

import type { HomeData } from '../../lib/types'

export default function RightNowMod({ rightNow }: { rightNow: HomeData['rightNow'] }) {
  const total = rightNow.reduce((a, r) => a + r.n, 0)
  return (
    <div className="mod">
      <div className="kick"><span>right now</span><span>{total} here</span></div>
      {total === 0 ? (
        <div className="lcd">nobody&apos;s here right now. go post something ♡</div>
      ) : (
        <div className="lcd caps">
          <b>{total}</b>
          {rightNow.map(r => (r.section === 'somewhere' ? `${r.n} somewhere` : `${r.n} on ${r.section}`)).join(' · ')}
        </div>
      )}
    </div>
  )
}
