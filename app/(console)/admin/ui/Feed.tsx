'use client'

import { useRef } from 'react'
import type { ConsoleEvent } from '@/app/lib/events'

export default function Feed({ events }: { events: ConsoleEvent[] }) {
  // events present on first render do not animate in
  const initial = useRef<Set<string> | null>(null)
  if (!initial.current) initial.current = new Set(events.map(e => e.id))
  return (
    <div className="feed" aria-label="latest activity">
      {events.map(e => {
        const [a, b = ''] = e.text.split('{obj}')
        const cls = `ev${e.kind === 'threat' ? ' bad' : ''}${initial.current!.has(e.id) ? ' still' : ''}`
        return (
          <div className={cls} key={e.id} data-kind={e.kind}>
            {a}{e.obj ? <b>{e.obj}</b> : null}{b}
          </div>
        )
      })}
    </div>
  )
}
