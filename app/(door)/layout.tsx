import type { Metadata, Viewport } from 'next'
import { Gabarito, Onest } from 'next/font/google'
import ScrollBars from '../components/ScrollBars'

const gabarito = Gabarito({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--font-gabarito', display: 'swap' })
const onest = Onest({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-onest', display: 'swap' })

export const metadata: Metadata = {
  title: 'sign in • reokiy',
  robots: { index: false, follow: false },
  icons: { icon: '/images/icon-64.png' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5 }

// same no-flash theme as the site layout
const THEME_SCRIPT = `try{var t=localStorage.getItem('rk-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: light)').matches)document.documentElement.dataset.theme='light'}catch(e){}`

/** The admin login lives outside the console shell and the legacy chrome, with the site fonts and mascot. */
export default function DoorLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${gabarito.variable} ${onest.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body><ScrollBars />{children}</body>
    </html>
  )
}
