import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { getBackgroundImages } from '../lib/backgrounds'
import { readLive } from '../lib/fansly-live'
import Portfolio from './Portfolio'
import { PREVIEW_COOKIE, validToken } from '../lib/preview'
import { OG_IMAGE, SITE_DESCRIPTION, SITE_TITLE, SITE_URL, jsonLd } from '../lib/seo'
import { LINKS } from './content/links'

export const metadata: Metadata = { alternates: { canonical: '/' } }

// her own profiles only (the lovense entry is a partner referral, not a profile)
const PERSON = {
  '@type': 'Person',
  '@id': `${SITE_URL}/#reokiy`,
  name: 'reokiy',
  url: SITE_URL,
  image: SITE_URL + OG_IMAGE.url,
  description: 'VRChat content creator',
  sameAs: LINKS.filter((l) => l.key !== 'Lovense').map((l) => l.href),
}
const LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: 'reokiy', inLanguage: 'en', publisher: { '@id': PERSON['@id'] } },
    { '@type': 'ProfilePage', url: SITE_URL, name: SITE_TITLE, description: SITE_DESCRIPTION, isPartOf: { '@id': `${SITE_URL}/#website` }, mainEntity: PERSON },
  ],
}

/**
 * Launch countdown end (ms) from NEXT_PUBLIC_COUNTDOWN_END (ISO 8601). Unset, invalid or already past: null, the site as usual.
 * Outside production, ?end=<ISO> or ?end=<seconds from now> overrides it for testing (never in production, so it cannot skip a real one).
 */
function countdownEnd(override: string | undefined, now: number): number | null {
  let raw = process.env.NEXT_PUBLIC_COUNTDOWN_END
  if (override && process.env.NODE_ENV !== 'production') raw = /^[+ ]?\d+$/.test(override) ? new Date(now + parseInt(override.trim(), 10) * 1000).toISOString() : override
  const t = raw ? Date.parse(raw) : NaN
  return Number.isFinite(t) && t > now ? t : null
}

async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const now = Date.now()
  const end = (await searchParams).end
  // someone with the early-access key (see app/lib/preview.ts) skips the countdown
  const early = validToken((await cookies()).get(PREVIEW_COOKIE)?.value, now)
  const countdown = early ? null : countdownEnd(typeof end === 'string' ? end : undefined, now)
  // the rk_age cookie lives 30 minutes (AGE_TTL), so the gate comes back after that
  const gated = (await cookies()).get('rk_age')?.value !== '1'
  // Before launch the server sends the countdown and nothing of the site: there is nothing to unlock from the browser.
  if (countdown) return <Portfolio gated={gated} images={[]} live={{ isLive: false, title: '', url: '' }} countdown={{ end: countdown, now }} />
  // Only what the hero needs goes to the client (not the schedule/history). Any failure counts as offline.
  let live: { isLive: boolean; title: string; url?: string } = { isLive: false, title: '' }
  try {
    const s = await readLive()
    live = { isLive: !!s.isLive, title: s.title, url: s.url }
  } catch {}
  return <Portfolio gated={gated} images={getBackgroundImages().filter((s) => !/\/bg\d+\.webp$/.test(s))} live={live} countdown={countdown ? { end: countdown, now } : null} />
}

export default function Page(props: Parameters<typeof Home>[0]) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(LD)} />
      <Home {...props} />
    </>
  )
}
