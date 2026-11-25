import { cookies } from 'next/headers'
import { getConfig } from '../../lib/commissions/config'
import Landing from './ui/Landing'

export default async function CommissionsHome() {
  // Same as the main site: temporarily ask on every visit. Restore with REMEMBER_AGE in AgeGate.tsx.
  const REMEMBER_AGE = false
  const gated = !REMEMBER_AGE || (await cookies()).get('rk_age')?.value !== '1'
  return <Landing config={await getConfig()} gated={gated} />
}
