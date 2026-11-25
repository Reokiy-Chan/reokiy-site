'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

interface KeyDef { label: string; href?: string; old?: string }

const KEYS: KeyDef[] = [
  { label: 'home', href: '/admin' },
  { label: 'rewards', old: '/admin/classic/codes' },
  { label: 'raffles', old: '/admin/classic/raffles' },
  { label: 'accounts', old: '/admin/classic/users' },
  { label: 'commissions', href: '/admin/commissions' },
  { label: 'calendar' },
  { label: 'stats', href: '/admin/stats' },
  { label: 'security', old: '/admin/classic/settings' },
  { label: 'crew & alerts', old: '/admin/classic/users' },
]

const Lock = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M3 5V4a3 3 0 0 1 6 0v1h.5A1.5 1.5 0 0 1 11 6.5v4A1.5 1.5 0 0 1 9.5 12h-7A1.5 1.5 0 0 1 1 10.5v-4A1.5 1.5 0 0 1 2.5 5H3Zm1.5 0h3V4a1.5 1.5 0 0 0-3 0v1Z" /></svg>
)

export default function Keys({ toast }: { toast: (text: string, link?: { href: string; label: string }) => void }) {
  const path = usePathname()
  const [pressed, setPressed] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const press = (k: KeyDef) => {
    setPressed(k.label)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setPressed(null), 260)
    toast(`${k.label} gets its own room soon ♡`, k.old ? { href: k.old, label: 'open the old room' } : undefined)
  }

  return (
    <nav className="keys" aria-label="sections">
      {KEYS.map(k => {
        if (k.href) {
          const on = k.href === '/admin' ? path === '/admin' : path === k.href || path.startsWith(k.href + '/')
          return <Link key={k.label} className="key" href={k.href} aria-current={on ? 'page' : undefined}>{k.label}</Link>
        }
        return (
          <button key={k.label} type="button" className={'key locked' + (pressed === k.label ? ' pressed' : '')} onClick={() => press(k)}>
            <Lock />{k.label}<small>soon</small>
          </button>
        )
      })}
    </nav>
  )
}
