import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { publicShowcase } from '../../lib/commissions/showcase'
import { toPublicPromos } from '../../lib/commissions/promos'
import { getConfig } from '../../lib/commissions/config'
import { getClient } from '../../lib/commissions/session'
import { getDraft } from '../../lib/commissions/drafts'
import { defaultValues, emptyDraft } from '../../lib/commissions/price'
import { gateInfo, listOrders, estimateDays } from '../../lib/commissions/queue'
import { latestOrder, unseen } from '../../lib/commissions/orders'
import Landing from './ui/Landing'
import { SHOP_DESCRIPTION, SHOP_TITLE, SHOP_URL, SITE_URL, jsonLd } from '../../lib/seo'

// ?type= and ?o= open the same page, so they share this canonical
export const metadata: Metadata = { alternates: { canonical: SHOP_URL } }

// no prices or FAQ here: prices come from the owner's live config and the answers only show after a click
const LD = {
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: SHOP_TITLE,
  description: SHOP_DESCRIPTION,
  url: SHOP_URL,
  serviceType: ['custom avatar', 'photo set', 'custom video'],
  provider: { '@type': 'Person', '@id': `${SITE_URL}/#reokiy`, name: 'reokiy', url: SITE_URL },
}

export default async function CommissionsHome({ searchParams }: { searchParams: Promise<{ type?: string; order?: string; o?: string }> }) {
  // the rk_age cookie lives 30 minutes (AGE_TTL), so the gate comes back after that
  const gated = (await cookies()).get('rk_age')?.value !== '1'
  const [config, client, q] = await Promise.all([getConfig(), getClient(), searchParams])
  let draft = client ? await getDraft(client.id) : emptyDraft()
  // ?type= picks that type in the draft; either param opens the configurator
  const picked = config.types.find((t) => t.key === q.type)
  if (picked && draft.type !== picked.key) draft = { ...draft, type: picked.key, values: defaultValues(picked), extras: [] }
  const [gate, orders] = await Promise.all([gateInfo(config, client?.id ?? null), listOrders()])
  const estimates = Object.fromEntries(config.types.map((t) => [t.key, estimateDays(config, orders, t.key, 0)]))
  const last = client ? await latestOrder(client.id) : null
  const mine = last && client ? { id: last.id, number: last.number, unread: (await unseen(last, client.id)).length } : null
  const requestedOrderId = client ? orders.find((o) => o.id === q.o && o.clientId === client.id)?.id ?? null : null
  return <><script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(LD)} /><Landing config={{ ...config, ...publicShowcase(config), promos: toPublicPromos(config.promos, Date.now()) }} gated={gated} client={client && { id: client.id, name: client.name, avatar: client.avatar }} draft={draft} startOpen={!!(picked || q.order !== undefined)} estimates={estimates} gate={gate} mine={mine} requestedOrderId={requestedOrderId} /></>
}
