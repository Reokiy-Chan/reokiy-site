import { NextRequest, NextResponse } from 'next/server'
import { readSettings, attackRateLimit, getTrueClientIp } from '@/app/lib/settings'
import { boothItem, toEurCents } from '@/app/lib/commissions/booth'
import { getConfig } from '@/app/lib/commissions/config'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const [settings, { id }] = await Promise.all([readSettings(), params])
  if (settings.attackMode && !attackRateLimit(getTrueClientIp(req.headers))) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const item = await boothItem(id)
  if (!item) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const { jpyToEur } = await getConfig()
  return NextResponse.json({
    id: item.id,
    name: item.name,
    shop: item.shop,
    img: item.img,
    eurCents: item.priceJpy === null ? null : toEurCents(item.priceJpy, jpyToEur),
  })
}
