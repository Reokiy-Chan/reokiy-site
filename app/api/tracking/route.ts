import { allowsSameOriginWrite } from '@/app/lib/request-origin'
import { captchaRequired } from '@/app/lib/captcha'
import { NextRequest, NextResponse, after } from 'next/server'
import { addVisit, updateVisitDuration, parseUA, detectBot, pseudonymizeIp } from '@/app/lib/data'
import { touchPresence, dropPresence } from '@/app/lib/presence'
import { geoFromHeaders, placeLabel } from '@/app/lib/geo'
import { classifySource, recordVisit, recordSection, ensureBackfill, SECTIONS, type Section } from '@/app/lib/daily'
import { appendEvent, recordThreat, noTok } from '@/app/lib/events'
import { hit } from '@/app/lib/ratelimit'
import { readSettings, attackRateLimit, getTrueClientIp } from '@/app/lib/settings'

export async function POST(request: NextRequest) {
  if (!allowsSameOriginWrite(request.method, request.nextUrl, request.headers)) return NextResponse.json({ ok: false }, { status: 403 })
  try {
    const body = await request.json().catch(() => ({})) as { page?: string; referrer?: string; sessionId?: string; type?: string; duration?: number; section?: string }
    if (!body || typeof body !== 'object') return NextResponse.json({ ok: false }, { status: 400 })
    // untrusted input: types and lengths are forced before anything is stored
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined)
    const page = text(body.page, 300) || '/'
    if (!page.startsWith('/') || page.startsWith('//')) return NextResponse.json({ ok: false }, { status: 400 })
    const referrer = text(body.referrer, 500) ?? ''
    const sid = text(body.sessionId, 80)
    const sessionId = sid && /^[\w.-]{8,80}$/.test(sid) ? sid : undefined
    const type = body.type
    if (!type || !['pageview', 'heartbeat', 'leave', 'duration', 'section'].includes(type)) return NextResponse.json({ ok: false }, { status: 400 })
    if (type === 'pageview' && !sessionId) return NextResponse.json({ ok: false }, { status: 400 })
    const duration = typeof body.duration === 'number' && Number.isFinite(body.duration) ? Math.min(Math.max(body.duration, 0), 86_400) : undefined
    const section = text(body.section, 40)

    if (page.startsWith('/admin')) return NextResponse.json({ ok: true })

    const settings = await readSettings()
    // Stats switched off from the admin console: accept and drop, store nothing.
    if (!settings.trackingEnabled) return new NextResponse(null, { status: 204 })
    const ip = getTrueClientIp(request.headers)

    if (settings.attackMode) {
      // Rate limit check
      if (!attackRateLimit(ip)) {
        recordThreat(pseudonymizeIp(ip) ?? 'unknown', 'flood', geoFromHeaders(request.headers)).catch(() => {})
        return NextResponse.json({ ok: false }, { status: 429 })
      }
      if (captchaRequired(request, true)) {
        return NextResponse.json({ ok: false, captchaRequired: true }, { status: 403 })
      }
    }

    // Presence is keyed by the visitor cookie, falling back to the client session id
    const presenceKey = request.cookies.get('rk_vid')?.value ?? sessionId

    // Heartbeat — keeps the visitor marked as online
    if (type === 'heartbeat') {
      if (!presenceKey) return NextResponse.json({ ok: true })
      const sec = section && (SECTIONS as readonly string[]).includes(section) ? section : undefined
      await touchPresence(presenceKey, { page, section: sec })
      return NextResponse.json({ ok: true })
    }

    // Explicit disconnect (sendBeacon on pagehide)
    if (type === 'leave') {
      if (presenceKey) await dropPresence(presenceKey)
      return NextResponse.json({ ok: true })
    }

    // Duration update request
    if (type === 'duration') {
      if (sessionId && duration != null) await updateVisitDuration(sessionId, page, duration)
      return NextResponse.json({ ok: true })
    }

    const ua = request.headers.get('user-agent') ?? ''
    const { browser, os, device } = parseUA(ua)
    const { isBot, reason: botReason } = detectBot(ua, request.headers)

    // Geo comes from Vercel's own edge headers: the visitor IP never leaves our infra (no ip-api.com).
    const { cc: countryCode, country, city, lat, lon } = geoFromHeaders(request.headers)

    const existingRk = request.cookies.get('rk_vid')?.value
    const existingLegacy = request.cookies.get('visitor_session')?.value
    // Cookie-less clients: fall back to the client session id, and count a new visitor once per session
    const cookieless = !existingRk && !existingLegacy
    const visitorId = existingRk ?? existingLegacy ?? sessionId ?? crypto.randomUUID()
    const isNewVisitor = cookieless && (sessionId ? (await hit('nv:' + sessionId, 1800).catch(() => 1)) === 1 : true)
    const geoInfo = geoFromHeaders(request.headers)

    // Bot swarm detection: a burst of bot requests from one pseudonymised ip
    if (isBot) {
      const ipKey = pseudonymizeIp(ip) ?? 'unknown'
      const n = await hit('botb:' + ipKey, 60).catch(() => 0)
      if (n === 10) await recordThreat(ipKey, 'bot swarm', geoInfo).catch(() => {})
    }

    // Section reached (humans only)
    if (type === 'section') {
      if (!isBot && section && (SECTIONS as readonly string[]).includes(section)) {
        await recordSection(section as Section).catch(() => {})
      }
      return NextResponse.json({ ok: true })
    }

    // Match the beacon's one pageview per session and path, including duplicate deliveries.
    if (!isBot && sessionId && (await hit('pageview:' + JSON.stringify([sessionId, page]), 1800).catch(() => 1)) > 1) {
      return NextResponse.json({ ok: true })
    }

    after(() => ensureBackfill().catch(() => {}))

    await addVisit({
      page, timestamp: new Date().toISOString(),
      country, countryCode, city, lat, lon,
      referrer: referrer || undefined, ip: pseudonymizeIp(ip),
      ua, browser, os, device,
      sessionId: sessionId ?? visitorId, visitorId, isNew: isNewVisitor,
      isBot, botReason,
    })

    // Aggregates, events and presence are for real users only
    if (!isBot) {
      const source = classifySource(referrer, request.headers.get('host') ?? undefined)
      const isNewSession = sessionId ? (await hit('ses:' + sessionId, 1800).catch(() => 1)) === 1 : true
      await recordVisit({ visitorId, isNewVisitor, isNewSession, geo: geoInfo, source }).catch(() => {})
      if (isNewVisitor) {
        const place = noTok(placeLabel(geoInfo))
        await appendEvent({
          kind: 'visit',
          text: 'new visitor' + (place ? ' · ' + place : '') + ' · came from {obj}',
          obj: source,
          cc: geoInfo.cc, city: geoInfo.city, lat: geoInfo.lat, lon: geoInfo.lon,
        }).catch(() => {})
      }
      await touchPresence(visitorId, { page, countryCode, country, city, lat, lon })
    }

    const response = NextResponse.json({ ok: true })
    if (!existingRk && !isBot) {
      response.cookies.set('rk_vid', visitorId, {
        httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24 * 365, path: '/',
      })
    }
    return response
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}