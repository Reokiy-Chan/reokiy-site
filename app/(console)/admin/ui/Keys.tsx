'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const KEYS: { label: string; href: string }[] = [
  { label: 'home', href: '/admin' },
  { label: 'rewards', href: '/admin/rewards' },
  { label: 'raffles', href: '/admin/raffles' },
  { label: 'collabs', href: '/admin/collabs' },
  { label: 'accounts', href: '/admin/accounts' },
  { label: 'commissions', href: '/admin/commissions' },
  { label: 'calendar', href: '/admin/calendar' },
  { label: 'stats', href: '/admin/stats' },
  { label: 'security', href: '/admin/security' },
  { label: 'crew & alerts', href: '/admin/crew' },
]

export default function Keys() {
  const path = usePathname()
  return (
    <nav className="keys" aria-label="sections">
      {KEYS.map(k => {
        const on = k.href === '/admin' ? path === '/admin' : path === k.href || path.startsWith(k.href + '/')
        return <Link key={k.label} className="key" href={k.href} aria-current={on ? 'page' : undefined}>{k.label}</Link>
      })}
    </nav>
  )
}
