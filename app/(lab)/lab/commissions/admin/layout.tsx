import { Gabarito, Onest } from 'next/font/google'
import type { ReactNode } from 'react'

// the console's own fonts, as in app/(console)/layout.tsx
const gabarito = Gabarito({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--fd', display: 'swap' })
const onest = Onest({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--fb', display: 'swap' })

export default function Layout({ children }: { children: ReactNode }) {
  return <div className={`${gabarito.variable} ${onest.variable}`}>{children}</div>
}
