import type { Metadata } from 'next'
import { getConfig } from '../../../lib/commissions/config'
import { SHOP_TERMS_URL } from '../../../lib/seo'
import Tos from './Tos'

export const metadata: Metadata = {
  title: 'terms • reokiy commissions',
  description: 'the rules and the model license for reokiy commissions.',
  alternates: { canonical: SHOP_TERMS_URL },
}
export const dynamic = 'force-dynamic'

/** the terms and the model license, from the shop config (markdown). ?from=order shows the way back to the order */
export default async function TosPage({ searchParams }: { searchParams: Promise<{ from?: string; embed?: string }> }) {
  const [cfg, q] = await Promise.all([getConfig(), searchParams])
  return <Tos tos={cfg.tos} license={cfg.license} fromOrder={q.from === 'order'} embed={q.embed === '1'} />
}
