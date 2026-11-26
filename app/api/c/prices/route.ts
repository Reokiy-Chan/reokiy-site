import { NextResponse } from 'next/server'
import { getConfig } from '@/app/lib/commissions/config'
import { toPublicPromos } from '@/app/lib/commissions/promos'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the live price list, public: what the owner sets in the admin, read by `/` and the commissions site. Short cache so an edit shows within seconds.
 *  Promotions that are running come along; a code is only shown when the promotion has a popup that hands it out */
export async function GET() {
  const c = await getConfig()
  const now = Date.now()
  const promos = toPublicPromos(c.promos, now)
  return NextResponse.json(
    { types: c.types, usage: c.usage, gallery: c.gallery, open: c.capacity.open, promos, now },
    { headers: { 'Cache-Control': 'public, s-maxage=3, stale-while-revalidate=10' } },
  )
}
