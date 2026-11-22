import { cookies } from 'next/headers'
import { getBackgroundImages } from '../lib/backgrounds'
import { readLive } from '../lib/fansly-live'
import Portfolio from './Portfolio'

export default async function Page() {
  const gated = (await cookies()).get('rk_age')?.value !== '1'
  // Only what the hero needs goes to the client (not the schedule/history). Any failure counts as offline.
  let live = { isLive: false, title: '' }
  try {
    const s = await readLive()
    live = { isLive: !!s.isLive, title: s.title }
  } catch {}
  return <Portfolio gated={gated} images={getBackgroundImages()} live={live} />
}
