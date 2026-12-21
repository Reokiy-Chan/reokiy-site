import type { Metadata, Viewport } from 'next'
import { Gabarito, Onest } from 'next/font/google'
import ScrollBars from '../components/ScrollBars'
import ArtGuard from '../components/ArtGuard'
import { ADULT, OG_IMAGE, SITE_DESCRIPTION, SITE_TITLE, SITE_URL, THEME_COLORS } from '../lib/seo'

const gabarito = Gabarito({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--font-gabarito', display: 'swap' })
const onest = Onest({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-onest', display: 'swap' })

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  keywords: ['reokiy', 'VRChat', 'content creator', 'femboy', 'avatar', 'fansly', 'linktree'],
  authors: [{ name: 'reokiy' }],
  creator: 'reokiy',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: 'reokiy',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    creator: '@Reoki14',
    images: [OG_IMAGE.url],
  },
  icons: {
    icon: '/images/icon-64.png',
    apple: '/images/icon-192.png',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  other: ADULT,
  // Search Console's HTML tag method; unset = no tag (public/google*.html is the file method)
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5, themeColor: THEME_COLORS }

// No-flash theme: stored choice, else system preference; storage may be unavailable.
const THEME_SCRIPT = `try{var t=localStorage.getItem('rk-theme');if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: light)').matches)document.documentElement.dataset.theme='light'}catch(e){try{if(matchMedia('(prefers-color-scheme: light)').matches)document.documentElement.dataset.theme='light'}catch(_){}}`

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${gabarito.variable} ${onest.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* locked until the loader/gate hands over (Portfolio removes it), so there is no pre-hydration scroll or nav flash */}
      <body className="locked"><ScrollBars /><ArtGuard />{children}</body>
    </html>
  )
}
