import type { Metadata, Viewport } from 'next'
import { Gabarito, Onest } from 'next/font/google'
import '../(site)/styles/base.css'

const gabarito = Gabarito({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--font-gabarito', display: 'swap' })
const onest = Onest({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-onest', display: 'swap' })

export const metadata: Metadata = {
  title: 'reokiy • commissions',
  description: 'custom avatar edits, photo sets and videos by reokiy.',
  icons: { icon: '/images/icon-64.png', apple: '/images/icon-192.png' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5 }

export default function CommissionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${gabarito.variable} ${onest.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
