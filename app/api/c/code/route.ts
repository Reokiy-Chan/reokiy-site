import { NextRequest, NextResponse } from 'next/server'
import { readSettings, attackRateLimit, getTrueClientIp } from '@/app/lib/settings'
import { getClient } from '@/app/lib/commissions/session'
import { cleanDraft } from '@/app/lib/commissions/drafts'
import { getConfig } from '@/app/lib/commissions/config'
import { boothItem, toEurCents } from '@/app/lib/commissions/booth'
import { priceLines, pricedBoothIds, totalCents } from '@/app/lib/commissions/price'
import { previewDiscount } from '@/app/lib/codes'

/** what a discount code would take off this draft. nothing is used up here */
export async function POST(req: NextRequest) {
  const [c, settings] = await Promise.all([getClient(req), readSettings()])
  if (!c) return NextResponse.json({ error: 'sign in first' }, { status: 401 })
  if (settings.attackMode && !attackRateLimit(getTrueClientIp(req.headers))) return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  const d = cleanDraft(await req.json().catch(() => null))
  if (!d?.code || !d.type) return NextResponse.json({ error: 'unknown' }, { status: 400 })
  const cfg = await getConfig()
  const booth: Record<string, number | null> = {}
  for (const id of pricedBoothIds(cfg, d)) { const it = await boothItem(id); booth[id] = it?.priceJpy == null ? null : toEurCents(it.priceJpy, cfg.jpyToEur) }
  const r = await previewDiscount(d.code, d.type, totalCents(priceLines(cfg, d, booth)))
  return r.ok ? NextResponse.json({ line: r.line }) : NextResponse.json({ error: r.error }, { status: 404 })
}
