import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { withAuthError, redirectUri, newDiscordState, unpackState, matchesDiscordState, packState } from './discord'
import { GET as login } from '../../api/auth/discord/login/route'
import { GET as callback } from '../../api/auth/discord/callback/route'
import { POST as logout } from '../../api/auth/discord/logout/route'

test('auth errors ride on the return url and keep the rest', () => {
  assert.equal(withAuthError('/c?order#top', 'config'), '/c?order=&autherr=config#top')
  assert.equal(withAuthError('http://commissions.localhost:3475/', 'denied'), 'http://commissions.localhost:3475/?autherr=denied')
})

test('redirect uri follows the host unless overridden', () => {
  delete process.env.DISCORD_REDIRECT_URI
  assert.equal(redirectUri('http://localhost:3475'), 'http://localhost:3475/api/auth/discord/callback')
})

test('signed OAuth state requires the matching independent browser secret and expires', () => {
  process.env.CLIENT_SESSION_SECRET = 'local-oauth-state-test-secret-0123456789'
  const first = newDiscordState('/c')
  const second = newDiscordState('/c')
  const state = unpackState(first.state)!
  assert.ok(state)
  assert.equal(matchesDiscordState(state, first.browserSecret), true)
  assert.equal(matchesDiscordState(state, second.browserSecret), false)
  assert.equal(matchesDiscordState(state, undefined), false)
  assert.equal(unpackState(first.state.slice(0, -1) + '!'), null)
  assert.equal(unpackState(packState(first.nonce, '/c', first.browserSecret, Date.now() - 601_000)), null)
  assert.equal(unpackState(packState(first.nonce, '/c', first.browserSecret, Date.now() + 61_000)), null)
})

test('parallel sign-ins on the alternate domain and preview authenticate without sharing OAuth cookies', async (t) => {
  process.env.DISCORD_CLIENT_ID = '123456789012345678'
  process.env.DISCORD_CLIENT_SECRET = 'local-test-client-secret'
  process.env.CLIENT_SESSION_SECRET = 'local-oauth-state-test-secret-0123456789'
  process.env.DISCORD_GUILD_ID = ''
  process.env.DISCORD_BOT_TOKEN = ''
  delete process.env.DISCORD_REDIRECT_URI
  let exchanges = 0
  const redirects: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string, init?: RequestInit) => {
    if (input === 'https://discord.com/api/oauth2/token') {
      exchanges++
      redirects.push((init?.body as URLSearchParams).get('redirect_uri') ?? '')
      return Response.json({ access_token: 'local-token' })
    }
    if (input === 'https://discord.com/api/users/@me') return Response.json({ id: '223456789012345678', username: 'test-client', avatar: null })
    throw new Error('unexpected network request')
  })

  const start = async (origin: string, returnTo: string) => {
    const response = await login(new NextRequest(`${origin}/api/auth/discord/login?returnTo=${encodeURIComponent(returnTo)}`))
    const authorization = new URL(response.headers.get('location')!)
    const cookie = response.cookies.getAll().find((c) => c.name.startsWith('__Host-rk_dstate_'))!
    assert.ok(cookie)
    assert.equal(cookie.domain, undefined)
    assert.equal(cookie.secure, true)
    assert.equal(cookie.httpOnly, true)
    assert.equal(cookie.sameSite, 'lax')
    assert.equal(cookie.path, '/')
    return { state: authorization.searchParams.get('state')!, cookie, authorization }
  }
  const finish = (origin: string, state: string, cookies = '') => callback(new NextRequest(`${origin}/api/auth/discord/callback?code=local-code&state=${encodeURIComponent(state)}`, { headers: { cookie: cookies } }))

  const origin = 'https://reokiy.s7lver.xyz'
  const first = await start(origin, '/c?order')
  const second = await start(origin, '/#avatars')
  assert.notEqual(first.cookie.name, second.cookie.name)
  const both = `${first.cookie.name}=${first.cookie.value}; ${second.cookie.name}=${second.cookie.value}`
  const missing = await finish(origin, first.state)
  assert.match(missing.headers.get('location')!, /autherr=state/)
  const wrong = await finish(origin, first.state, `${first.cookie.name}=${second.cookie.value}`)
  assert.match(wrong.headers.get('location')!, /autherr=state/)
  assert.equal(exchanges, 0)
  const a = await finish(origin, first.state, both)
  assert.equal(a.headers.get('location'), `${origin}/c?order`)
  assert.equal(a.cookies.get('rk_client')?.domain, '.reokiy.s7lver.xyz')
  assert.equal(a.cookies.get(first.cookie.name)?.maxAge, 0)
  assert.equal(a.cookies.get(second.cookie.name), undefined)
  const b = await finish(origin, second.state, both)
  assert.equal(b.headers.get('location'), `${origin}/#avatars`)
  assert.equal(exchanges, 2)

  const preview = 'https://reokiy-site.vercel.app'
  const p = await start(preview, '/c')
  const pResult = await finish(preview, p.state, `${p.cookie.name}=${p.cookie.value}`)
  assert.equal(pResult.headers.get('location'), `${preview}/c`)
  assert.equal(pResult.cookies.get('rk_client')?.domain, undefined)
  const out = await logout(new NextRequest(`${preview}/api/auth/discord/logout`, { method: 'POST' }))
  assert.equal(out.cookies.get('rk_client')?.domain, undefined)
  assert.equal(out.cookies.get('rk_client')?.maxAge, 0)

  process.env.DISCORD_REDIRECT_URI = 'https://commissions.reokiy.com/api/auth/discord/callback'
  const handoff = await login(new NextRequest('https://reokiy.com/api/auth/discord/login?returnTo=%2F%23avatars'))
  const canonical = new URL(handoff.headers.get('location')!)
  assert.equal(canonical.origin, 'https://commissions.reokiy.com')
  assert.equal(canonical.searchParams.get('returnTo'), 'https://reokiy.com/#avatars')
  assert.equal(handoff.cookies.getAll().length, 0)
  const redirected = await login(new NextRequest(canonical))
  const state = new URL(redirected.headers.get('location')!).searchParams.get('state')!
  const cookie = redirected.cookies.getAll()[0]
  const result = await finish(canonical.origin, state, `${cookie.name}=${cookie.value}`)
  assert.equal(result.headers.get('location'), 'https://reokiy.com/#avatars')
  assert.equal(result.cookies.get('rk_client')?.domain, '.reokiy.com')
  assert.equal(redirects.at(-1), process.env.DISCORD_REDIRECT_URI)
  delete process.env.DISCORD_REDIRECT_URI
})
