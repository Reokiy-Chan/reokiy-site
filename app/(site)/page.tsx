import { cookies } from 'next/headers'
import { getBackgroundImages } from '../lib/backgrounds'
import { readLive } from '../lib/fansly-live'
import Portfolio from './Portfolio'

export default async function Page() {
  // Temporary (owner's request): ask on every visit. Restore with REMEMBER_AGE in AgeGate.tsx.
  const REMEMBER_AGE = false
  const gated = !REMEMBER_AGE || (await cookies()).get('rk_age')?.value !== '1'
  // Only what the hero needs goes to the client (not the schedule/history). Any failure counts as offline.
  let live: { isLive: boolean; title: string; url?: string } = { isLive: false, title: '' }
  try {
    const s = await readLive()
    live = { isLive: !!s.isLive, title: s.title, url: s.url }
  } catch {}
  return <Portfolio gated={gated} images={getBackgroundImages().filter((s) => !/\.png$/i.test(s))} live={live} />
}
