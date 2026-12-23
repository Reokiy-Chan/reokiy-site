// Throwaway test environment: the whole site (main, /c commissions, /admin, /lab) on a fresh, seeded file-mode database.
//   node tools/testenv.mjs up      park the real data/ as data.real/, start the server on :3475 with fake Discord login, seed everything
//   node tools/testenv.mjs seed    seed again on the running server (adds on top; use `reset` for a clean start)
//   node tools/testenv.mjs reset   wipe the test data and seed again
//   node tools/testenv.mjs down    stop the server, drop the test data, bring data.real/ back
//   node tools/testenv.mjs status
// Nothing here touches Redis (the Upstash variables are blanked) and the real data/ is only ever renamed, never read or edited.
import { spawn, execSync } from 'node:child_process'
import { existsSync, renameSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PORT = 3475, B = `http://localhost:${PORT}`
const REAL = 'data.real'
const cmd = process.argv[2] ?? 'status'

const env = Object.fromEntries([...['.env', '.env.local']].filter(existsSync).flatMap((f) => readFileSync(f, 'utf8').split(/\r?\n/)).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')] }))
const listening = () => { try { return execSync(`netstat -ano | findstr :${PORT} | findstr LISTENING`, { encoding: 'utf8' }).trim().split(/\s+/).pop() } catch { return null } }
const stop = () => { const pid = listening(); if (pid) try { execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' }) } catch {} ; return !!pid }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(...a)

async function up() {
  if (existsSync(REAL)) { log('already in test mode (data.real/ exists). use `reset` or `down`.'); return }
  stop(); await sleep(1500)
  if (existsSync('data')) renameSync('data', REAL)
  mkdirSync('data', { recursive: true })
  // `down` kills the server, which can leave its build cache half written: the page and the server then disagree and it reloads forever ("HMR hash mismatch")
  rmSync('.next/dev', { recursive: true, force: true })
  const out = (await import('node:fs')).openSync(join(tmpdir(), 'testenv-dev.log'), 'w')
  const child = spawn(`npx next dev -p ${PORT}`, { shell: true, detached: true, stdio: ['ignore', out, out], env: {
    ...process.env,
    UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '',
    // fake sign in for visitors (only works with no Discord keys); the admin session is signed by tools/testenv.mjs
    DISCORD_CLIENT_ID: '', DISCORD_CLIENT_SECRET: '', DISCORD_DEV_LOGIN: '1', DISCORD_BOT_TOKEN: '', DISCORD_GUILD_ID: '',
  } })
  child.unref()
  for (let i = 0; i < 90; i++) { try { if ((await fetch(B + '/robots.txt')).ok) break } catch {} await sleep(1000) }
  log('server up on', B)
  await seed()
}

function down() {
  const was = stop()
  if (!existsSync(REAL)) { log(was ? 'server stopped' : 'nothing to restore'); return }
  setTimeout(() => {
    rmSync('data', { recursive: true, force: true })
    renameSync(REAL, 'data')
    log('real data restored, test data dropped')
  }, 1500)
}

// ── seed ────────────────────────────────────────────────────────────────────
function adminCookie() {
  const pl = Buffer.from(JSON.stringify({ uid: 'root', u: 'root', r: 'root', p: 'all', iat: Date.now() })).toString('base64url')
  return 'admin_session_dev=' + pl + '.' + createHmac('sha256', env.ADMIN_SECRET).update(pl).digest('hex')
}
const J = { 'content-type': 'application/json' }
async function adm(path, method = 'GET', body) {
  const r = await fetch(B + '/api/admin' + path, { method, headers: { cookie: adminCookie(), ...J }, body: body === undefined ? undefined : JSON.stringify(body) })
  return { s: r.status, ...(await r.json().catch(() => ({}))) }
}
async function client(id, name) {
  const r = await fetch(`${B}/api/auth/discord/login?as=${encodeURIComponent(id)}&returnTo=/c`, { redirect: 'manual' })
  const set = r.headers.getSetCookie().find((c) => c.startsWith('rk_client='))
  if (!set) throw new Error('fake sign in is off (are the Discord keys blank?)')
  return set.split(';')[0]
}
const cl = async (cookie, path, method = 'GET', body) => {
  const r = await fetch(B + path, { method, headers: { cookie, ...J }, body: body === undefined ? undefined : JSON.stringify(body) })
  return { s: r.status, ...(await r.json().catch(() => ({}))) }
}

const day = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10)
async function seed() {
  const n = {}
  // codes: one of every kind
  const codes = [
    { code: 'TEST-LINK', rewardType: 'link', rewardContent: 'https://example.com/reward', rewardTitle: 'a link reward' },
    { code: 'TEST-TEXT', rewardType: 'text', rewardContent: 'a secret message ♡', rewardTitle: 'a note' },
    { code: 'TEST-IMG', rewardType: 'image', rewardContent: '/mascot/og.png', rewardTitle: 'a picture' },
    { code: 'TEST-FANS', rewardType: 'fansly', rewardContent: 'FANSLY-PROMO-123' },
    { code: 'TEST-PLUS', rewardType: 'vrcplus', rewardContent: 'https://vrchat.com/home/gift/test', plusMonths: 3, rewardTitle: 'VRChat Plus · 3 months' },
    { code: 'TEST-PLUS2', rewardType: 'vrcplus', rewardContent: 'VRCP-AAAA-BBBB', plusMonths: 1, rewardTitle: 'VRChat Plus · 1 month' },
    { code: 'TEST-OFF5', rewardType: 'discount', rewardContent: '', discount: { cents: 500 } },
    { code: 'TEST-MANY', rewardType: 'text', rewardContent: 'for everyone', maxUses: 'unlimited' },
  ]
  const made = {}
  for (const c of codes) { const r = await adm('/codes', 'POST', { ...c, giftAnimation: true }); if (r.s === 201) made[c.code] = r.code.id }
  n.codes = Object.keys(made).length
  // raffles: one running with entrants and a code prize, one finished with winners
  const live = await adm('/raffles', 'POST', { title: 'spring giveaway', prizes: [{ label: 'vrchat plus · 3 months', codeId: made['TEST-PLUS2'] }, { label: 'a custom photo set' }], maxWinners: 2, endsAt: new Date(Date.now() + 5 * 864e5).toISOString() })
  for (const u of ['ana', 'bea', 'cy', 'dani', 'eli', 'fer']) await adm(`/raffles/${live.raffle.id}/participants`, 'POST', { discordUsername: u })
  const done = await adm('/raffles', 'POST', { title: 'winter giveaway', prizes: [{ label: 'vrchat plus · 3 months', codeId: made['TEST-PLUS'] }], maxWinners: 1 })
  for (const u of ['gus', 'hana', 'ivo']) await adm(`/raffles/${done.raffle.id}/participants`, 'POST', { discordUsername: u })
  await adm(`/raffles/${done.raffle.id}/pick`, 'POST', {})
  n.raffles = 2
  // todo
  for (const t of ['rotate the upstash token', 'record the stats intro', 'answer pending DMs']) await adm('/console/todo', 'POST', { label: t })
  // visits from several cities (stats, map, live feed)
  const cities = [['ES', 'Madrid', 40.4, -3.7], ['US', 'Austin', 30.3, -97.7], ['JP', 'Tokyo', 35.7, 139.7], ['DE', 'Berlin', 52.5, 13.4], ['BR', 'Sao Paulo', -23.5, -46.6], ['GB', 'London', 51.5, -0.1], ['MX', 'Mexico City', 19.4, -99.1]]
  let visits = 0
  for (let i = 0; i < 28; i++) {
    const [cc, city, lat, lon] = cities[i % cities.length]
    const r = await fetch(B + '/api/tracking', { method: 'POST', headers: { ...J, 'x-vercel-ip-country': cc, 'x-vercel-ip-city': city, 'x-vercel-ip-latitude': String(lat), 'x-vercel-ip-longitude': String(lon), 'x-forwarded-for': `203.0.113.${i + 1}`, 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36' }, body: JSON.stringify({ page: '/', referrer: i % 3 ? 'https://x.com/' : '', sessionId: 'testsess' + String(i).padStart(4, '0') + 'abcd', type: 'pageview' }) })
    if (r.ok) visits++
  }
  n.visits = visits
  // 29 earlier days of traffic for the charts (today's came from the visits above)
  {
    const f = 'data/days.json'
    const d = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}
    const places = { ES: 'Madrid', US: 'Austin', JP: 'Tokyo', DE: 'Berlin', BR: 'Sao Paulo' }
    for (let k = 1; k < 30; k++) {
      const v = 18 + Math.round(14 * Math.sin(k / 3) + k % 7 * 3 + (k < 10 ? 10 : 0))
      d[day(k)] = { visits: v, sessions: v, codes: k % 6 === 0 ? 2 : 0, raffleEntries: k % 4 === 0 ? 3 : 0, newVisitors: Math.round(v / 2),
        countries: Object.fromEntries(Object.keys(places).map((c, i) => [c, Math.max(1, Math.round(v / (i + 2)))])), cities: Object.fromEntries(Object.entries(places).map(([, c], i) => [c, Math.max(1, Math.round(v / (i + 3)))])),
        newCities: {}, sources: { x: Math.round(v * .6), direct: Math.round(v * .4) }, sections: { hero: v, links: Math.round(v * .7), commissions: Math.round(v * .3) }, du: Array.from({ length: Math.round(v * .8) }, (_, i) => `t${k}-${i}`) }
    }
    writeFileSync(f, JSON.stringify(d))
  }
  // social follower history (30 days, growing)
    const hist = (base, step) => Object.fromEntries(Array.from({ length: 30 }, (_, i) => [day(29 - i), Math.round(base + i * step)]))
  writeFileSync('data/socials.json', JSON.stringify({ x: hist(21000, 14), fansly: hist(9500, 11), discord: hist(4000, 4), bluesky: hist(1200, 3), youtube: hist(3000, 6) }))
  // commissions: three clients, orders in different states
  const draft = (type, idea, values = {}, extras = []) => ({ type, idea, values, refs: [], extras, date: '', rights: { usage: 'personal', gallery: 'yes', credit: '', gift: false, giftTo: '' }, adult: true, terms: true })
  const orders = []
  for (const [id, name, d] of [
    ['test-mochi', 'mochi.vr', draft('photo', 'a beach photo set at sunset', { photos: 5 })],
    ['test-luna', 'luna', draft('video', 'a short dance video', { seconds: 30 })],
    ['test-kai', 'kai_vrc', draft('edit', 'custom avatar from a booth base', { base: 'https://booth.pm/en/items/1234567', license: 'personal' })],
  ]) {
    const c = await client(id, name)
    const r = await cl(c, '/api/c/order', 'POST', d)
    orders.push({ id, name, cookie: c, ok: r.ok ?? r.s === 200, error: r.error, order: r.order ?? r })
  }
  n.orders = orders.filter((o) => o.ok).length
  const failed = orders.filter((o) => !o.ok).map((o) => `${o.name}: ${o.error}`)
  // move the first two along the board
  const ids = orders.filter((o) => o.ok).map((o) => o.order?.id ?? o.order?.orderId).filter(Boolean)
  if (ids[0]) { await adm(`/commissions/orders/${ids[0]}`, 'PATCH', { action: 'move', status: 'in-work' }) }
  log('seeded', JSON.stringify(n), failed.length ? 'orders not made: ' + failed.join(' | ') : '')
  log(`\nmain site   ${B}/?skipage\ncommissions ${B}/c?skipage   (fake sign in: ${B}/api/auth/discord/login?as=test-mochi&returnTo=/c)\nadmin       ${B}/admin   (session cookie admin_session_dev, signed with ADMIN_SECRET; use the browser script or log in as root)\ncodes       TEST-LINK TEST-TEXT TEST-IMG TEST-FANS TEST-PLUS TEST-PLUS2(prize) TEST-OFF5 TEST-MANY`)
}

if (cmd === 'up') await up()
else if (cmd === 'seed') await seed()
else if (cmd === 'reset') { rmSync('data', { recursive: true, force: true }); mkdirSync('data'); await seed() }
else if (cmd === 'down') down()
else log(existsSync(REAL) ? 'TEST MODE (real data parked in data.real/)' : 'real data in place', '· server', listening() ? 'running' : 'stopped')
