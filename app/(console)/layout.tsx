import type { Metadata, Viewport } from 'next'
import { Gabarito, Onest } from 'next/font/google'

const gabarito = Gabarito({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--fd', display: 'swap' })
const onest = Onest({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--fb', display: 'swap' })

export const metadata: Metadata = {
  title: 'console • reokiy',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${gabarito.variable} ${onest.variable}`} suppressHydrationWarning>
      <body style={{ margin: 0, background: '#0c0209' }}>{children}</body>
    </html>
  )
}
