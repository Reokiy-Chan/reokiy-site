import type { Metadata, Viewport } from 'next'
import { Gabarito, Onest } from 'next/font/google'
import ScrollBars from '../components/ScrollBars'
import ArtGuard from '../components/ArtGuard'
import '../(site)/styles/base.css'
import { ADULT, OG_IMAGE, SHOP_DESCRIPTION, SHOP_TITLE, SHOP_URL, THEME_COLORS } from '../lib/seo'

const gabarito = Gabarito({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--font-gabarito', display: 'swap' })
const onest = Onest({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-onest', display: 'swap' })

export const metadata: Metadata = {
  // Use the origin as metadataBase so a shop served at /c does not duplicate its path.
  metadataBase: new URL(new URL(SHOP_URL).origin),
  title: SHOP_TITLE,
  description: SHOP_DESCRIPTION,
  openGraph: { type: 'website', locale: 'en_US', siteName: 'reokiy', title: SHOP_TITLE, description: SHOP_DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: 'summary', creator: '@Reoki14', images: [OG_IMAGE.url] },
  other: ADULT,
  icons: { icon: '/images/icon-64.png', apple: '/images/icon-192.png' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5, themeColor: THEME_COLORS }

// No-flash theme (same as the main site): stored choice, else system preference, set before the first paint so the loader and the page never flash dark in light mode
const THEME_SCRIPT = `try{var t=localStorage.getItem('rk-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: light)').matches)document.documentElement.dataset.theme='light'}catch(e){}`

export default function CommissionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${gabarito.variable} ${onest.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body><ScrollBars /><ArtGuard />{children}</body>
    </html>
  )
}
