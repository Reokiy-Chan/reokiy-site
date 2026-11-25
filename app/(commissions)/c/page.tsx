import { cookies } from 'next/headers'
import { getConfig } from '../../lib/commissions/config'
import { getClient } from '../../lib/commissions/session'
import { getDraft } from '../../lib/commissions/drafts'
import { defaultValues, emptyDraft } from '../../lib/commissions/price'
import Landing from './ui/Landing'

export default async function CommissionsHome({ searchParams }: { searchParams: Promise<{ type?: string; order?: string }> }) {
  // Same as the main site: temporarily ask on every visit. Restore with REMEMBER_AGE in AgeGate.tsx.
  const REMEMBER_AGE = false
  const gated = !REMEMBER_AGE || (await cookies()).get('rk_age')?.value !== '1'
  const [config, client, q] = await Promise.all([getConfig(), getClient(), searchParams])
  let draft = client ? await getDraft(client.id) : emptyDraft()
  // ?type= picks that type in the draft; either param opens the configurator
  const picked = config.types.find((t) => t.key === q.type)
  if (picked && draft.type !== picked.key) draft = { ...draft, type: picked.key, values: defaultValues(picked), extras: [] }
  const estimates = Object.fromEntries(config.types.map((t) => [t.key, typeof config.capacity.estimate === 'object' ? config.capacity.estimate[t.key] ?? 7 : 7]))
  return <Landing config={config} gated={gated} client={client && { id: client.id, name: client.name, avatar: client.avatar }} draft={draft} startOpen={!!(picked || q.order !== undefined)} estimates={estimates} />
}
