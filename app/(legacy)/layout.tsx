import type { Metadata } from 'next'
import dynamic from 'next/dynamic'
import '../globals.css'
import { ThemeProvider } from '../components/ThemeProvider'
import TypewriterTitle from '../components/TypewriterTitle'
import PageTransition from '../components/PageTransition'
import MusicPlayer from '../components/MusicPlayerLazy'
import { getBackgroundImages } from '../lib/backgrounds'

const TrackingBeacon = dynamic(() => import('../components/TrackingBeacon'))
const CaptchaGate = dynamic(() => import('../components/CaptchaGate'))

export const metadata: Metadata = {
  title: {
    default: 'reokiy • links',
    template: '%s • reokiy',
  },
  description: 'reokiy — VRChat content creator, lewd elf, avatar maker. Links, socials, and more.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://reokiy.vercel.app'),
  keywords: ['reokiy', 'VRChat', 'content creator', 'femboy', 'avatar', 'fansly', 'linktree'],
  authors: [{ name: 'reokiy' }],
  creator: 'reokiy',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'reokiy • links',
    description: 'VRChat content creator • your fav lewd elf',
    siteName: 'reokiy',
    images: [{ url: '/images/logo.png', width: 400, height: 400, alt: 'reokiy' }],
  },
  twitter: {
    card: 'summary',
    title: 'reokiy • links',
    description: 'VRChat content creator • your fav lewd elf',
    creator: '@Reoki14',
    images: ['/images/logo.png'],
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
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const backgroundImages = getBackgroundImages()

  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Single font load via globals.css @import — no duplicate preload */}
        <link rel="icon" href="/images/icon-64.png" type="image/png" />
      </head>
      <body>
        <ThemeProvider images={backgroundImages}>
          <TypewriterTitle />
          <TrackingBeacon />
          <CaptchaGate />
          <PageTransition>{children}</PageTransition>
          <MusicPlayer />
        </ThemeProvider>
      </body>
    </html>
  )
}