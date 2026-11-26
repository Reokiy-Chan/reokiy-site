import { pseudonymizeIp } from '@/app/lib/data'
import { captchaRequired } from '@/app/lib/captcha'
import { NextRequest, NextResponse } from 'next/server'
import { appendEvent, recordThreat, noTok } from '@/app/lib/events'
import { recordRaffleEntry } from '@/app/lib/daily'
import { geoFromHeaders, placeLabel } from '@/app/lib/geo'
import { enterRaffle, listRaffles } from '@/app/lib/raffles'
import { readSettings, attackRateLimit, getTrueClientIp  } from '@/app/lib/settings'

const ENTER_MSG: Record<string, string> = {
  not_found: 'Giveaway not found',
  ended: 'This giveaway has already ended',
  already_entered: 'You are already in this giveaway',
  ip_limit: 'Only one entry per IP address is allowed',
  forbidden: 'You cannot join this giveaway',
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const [settings, { id }, body] = await Promise.all([readSettings(), params, req.json().catch(() => ({}))])
  if (!settings.rafflesEnabled) {
    return NextResponse.json({ error: 'Giveaways are temporarily disabled' }, { status: 503 })
  }
  if (settings.attackMode && !attackRateLimit(getTrueClientIp(req.headers))) {
    recordThreat(pseudonymizeIp(getTrueClientIp(req.headers)) ?? 'unknown', 'raffle spam', geoFromHeaders(req.headers)).catch(() => {})
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  if (captchaRequired(req, settings.attackMode)) {
    return NextResponse.json({ error: 'Captcha required', captchaRequired: true }, { status: 403 })
  }

  const { discordUsername } = body
  if (!discordUsername || typeof discordUsername !== 'string' || !discordUsername.trim()) {
    return NextResponse.json({ error: 'Discord username requerido' }, { status: 400 })
  }
  // Discord usernames: 2-32 chars, lowercase letters, digits, '_' and '.' (legacy names may keep #1234)
  const name = discordUsername.trim()
  if (!/^[\w.]{2,32}(#\d{4})?$/.test(name)) {
    return NextResponse.json({ error: 'That does not look like a Discord username' }, { status: 400 })
  }
  // Only a keyed hash of the IP is kept (for one-per-IP raffles)
  const result = await enterRaffle(id, name, pseudonymizeIp(getTrueClientIp(req.headers)) ?? '')
  if (!result.ok) return NextResponse.json({ error: ENTER_MSG[result.error ?? ''] ?? 'Could not enter' }, { status: 400 })
  const geo = geoFromHeaders(req.headers)
  const place = noTok(placeLabel(geo))
  listRaffles().then(rs => {
    const title = rs.find(r => r.id === id)?.title ?? 'a giveaway'
    return appendEvent({ kind: 'raffle', text: '@' + noTok(name) + ' entered {obj}' + (place ? ' · ' + place : ''), obj: title, ...geo })
  }).catch(() => {})
  recordRaffleEntry().catch(() => {})
  return NextResponse.json({ ok: true })
}