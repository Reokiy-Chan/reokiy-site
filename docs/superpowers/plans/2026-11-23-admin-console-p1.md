# Admin console · project 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `/admin` with the "broadcast console": a home view with a live world map and modules, and a stats view. It is fed by reliable sessions, daily aggregates, an event feed, a to-do list and social follower history. The old panel moves to `/admin/classic`.

**Architecture:**
- **Server:** new storage modules in `app/lib/` (geo, events, daily, todo, socials). Each follows the existing dual-mode pattern: Upstash Redis when `USE_KV`, JSON files in `data/` otherwise. The existing routes (tracking, redeem, raffle enter, admin auth) write to them as fire-and-forget calls.
- **Client:** a new route group `app/(console)` with its own root layout renders the console. It polls two aggregate JSON endpoints.
- **Map:** a world map baked offline to SVG, with one path per country. City dots are projected on the client with the same d3-geo projection.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, @upstash/redis, d3-geo, topojson-client, world-atlas (dev dependency only), Playwright for verification scripts.

**Spec:** `docs/superpowers/specs/2026-11-23-admin-console-p1-design.md`. Read it with this plan; the spec wins on any conflict. Visual reference: `docs/mockups/admin-canvas/` (`Main.dc.html`, `Home-alarm.dc.html`, `Mobile-home.dc.html`, `Stats.dc.html`, `console.css`). These files are gitignored but present on disk.

## Global Constraints

- **Never write to production Redis.** `.env.local` holds the production Upstash credentials. Every run that can write data (dev server, verification scripts) goes through `node scripts/dev-filemode.mjs` (Task 1). It starts `next dev -p 3475` with `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `KV_REST_API_URL` and `KV_REST_API_TOKEN` all set to `''`.
- **No new runtime dependencies.** The only allowed addition is `world-atlas` in `devDependencies`. d3-geo and topojson-client are already installed.
- **No test suite** (user convention). Each task verifies with:
  - `npx tsc --noEmit` (must exit 0);
  - `npm run build` where stated;
  - the named Playwright or fetch scripts. Those live in `.superpowers/console/`, which is gitignored and never committed.
- **One commit per task.** Each commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Copy:**
  - English, lowercase, short, ♡ allowed sparingly;
  - **no em dashes (—) and no `--`** in any user-visible string.
- **CSS:**
  - every console rule is scoped under the root class `.console`;
  - keyframes are prefixed `console-`;
  - tokens come from `reokiy-design`;
  - fonts are Gabarito and Onest via `next/font/google`, exposed as `--fd` and `--fb`, copying the pattern in `app/(site)/layout.tsx`.
- **Animation:** CSS, WAAPI or rAF only. Under `prefers-reduced-motion: reduce`, nothing moves.
- **Privacy:**
  - no raw IP in any new store; only the existing `pseudonymizeIp` hash, and only as a rate-limit key;
  - events and aggregates hold country and city only.
- **Day keys:** use `Europe/Madrid` via `new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(date)` → `YYYY-MM-DD`. "24 h", "7 d" and "10 min" are rolling windows.
- **Auth:** every new `/api/admin/console/*` route starts with `const s = await getSession(req); if (!s || s.setup) return 401`. `/api/cron/socials` instead requires `Authorization: Bearer ${process.env.CRON_SECRET}` and returns 401 otherwise.
- **Storage helper failures:** writes from public routes never fail the request (`.catch(() => {})`). Reads in console APIs fall back to empty values, never a 500, for one failing source.
- **Breakpoint:** mobile is `max-width: 767px`. At 390 px wide, `document.documentElement.scrollWidth === innerWidth`.

## Review Focus

1. **A fresh store with no visits, events, socials, todo or raffles.**
   - Expected: every module shows its empty copy, and the map shows no dots and no lit countries.
   - Never `NaN`, `undefined`, `Infinity%` or a crash.
   - Pinned in Task 7 (`empty-home.mjs`) and Task 10 (`empty-stats.mjs`).
2. **Requests without Vercel geo headers** (always the case locally, and sometimes in production).
   - Expected: visits are counted under country `??` with no city dot; events show no location suffix; nothing throws.
   - Pinned in Task 3 (`geo-missing.mjs`).
3. **City names with non-ASCII or separator characters** (`são paulo`, `bogotá`, `東京`, a `|` inside the name).
   - Expected: they round-trip through `cityKey` and parse back exactly. A `|` inside a city name is replaced with `/`.
   - Pinned in Task 2 (`citykey.mjs`).
4. **A social API that is down or returns garbage.**
   - Expected: the other platforms still capture; the failed one keeps its last good value and its date.
   - Pinned in Task 5 (`socials-fail.mjs`).
5. **Burst traffic in attack mode.**
   - Expected: at most one `threat` event per pseudonymized IP per 10 min.
   - At 20 threat events in 10 min, the home status becomes `attack`.
   - Pinned in Task 4 (`threat-throttle.mjs`) and Task 9 (`alarm.mjs`).

## Parallelism

The controller may run **at most 2** implementer subagents at once, Sonnet only, and only for tasks that touch disjoint files:
- **Task 6** (map bake) can run alongside **Tasks 2 to 5**.
- All other tasks run in order.

---

### Task 1: Move the old panel to /admin/classic, add the console route group and the file-mode dev runner

**Files:**
- Move: `app/(legacy)/admin/{page.tsx, account, audit, codes, components, fansly, geography, live, raffles, sessions, settings, traffic, users}` → `app/(legacy)/admin/classic/...`.
  - `app/(legacy)/admin/layout.tsx` and `app/(legacy)/admin/login/` **stay where they are**.
- Modify:
  - every `'/admin/<x>'` href or `router.push` inside the moved files and `AdminSidebar.tsx`;
  - known targets: `/admin`, `/admin/account`, `/admin/audit`, `/admin/codes`, `/admin/fansly`, `/admin/live`, `/admin/raffles`, `/admin/sessions`, `/admin/settings`, `/admin/traffic`, `/admin/users`;
  - `/admin/login` stays unchanged.
- Modify: `proxy.ts` (redirects).
- Create:
  - `app/(console)/layout.tsx` (root layout: `<html><body>`, fonts, `robots: { index: false, follow: false }`, title `console • reokiy`, no TrackingBeacon);
  - `app/(console)/admin/page.tsx` and `app/(console)/admin/stats/page.tsx` (placeholders: `<main className="console">home</main>` and `stats`).
- Create: `scripts/dev-filemode.mjs`.
- Create: `.claude/launch.json` entry `linktree-filemode` (`node scripts/dev-filemode.mjs`, port 3475).
- Create: `.superpowers/console/session.mjs`. It prints a valid root admin cookie value by mirroring `createSessionToken` in `app/lib/auth.ts`, using `ADMIN_SECRET` read from `.env`. The verification scripts use it.

**Interfaces:**
- Produces:
  - URL `/admin` → console home;
  - `/admin/stats` → console stats;
  - `/admin/classic/**` → old panel;
  - `/admin/login` unchanged;
  - `scripts/dev-filemode.mjs` (a server on port 3475, file mode);
  - `.superpowers/console/session.mjs` exporting `rootCookie(): Promise<{ name: string; value: string }>`.

- [ ] **Step 1:** Run `git mv` for each listed folder or file into `app/(legacy)/admin/classic/`. Then fix the relative imports that broke, for example `../components/X` → `../components/X` stays valid when moved together; fix any import that reaches outside `admin/`.
- [ ] **Step 2:** Rewrite internal links. Run:

  ```
  grep -rnE "['\"\`]/admin(/[a-z]+)?" "app/(legacy)/admin/classic"
  ```

  Every match except `/admin/login` gets `/admin/classic` in place of `/admin`. The old overview link `/admin` becomes `/admin/classic`.
- [ ] **Step 3:** In `proxy.ts`, add a 308 redirect from `/admin/<x>` (and `/admin/<x>/...`) to `/admin/classic/<x>...`.
  - It applies to `x ∈ {account, audit, codes, fansly, geography, live, raffles, sessions, settings, traffic, users}`.
  - It runs before the auth check, so a logged-out user still ends at login.
  - Do not touch the matcher.
- [ ] **Step 4:** Create the console root layout and placeholder pages. The `(console)` and `(legacy)` groups each have their own root layout, so navigating between `/admin` and `/admin/classic` is a full reload. That is expected.
- [ ] **Step 5:** Write `scripts/dev-filemode.mjs`. It spawns `npx next dev -p 3475` with `shell: true`, `stdio: 'inherit'` and env `{ ...process.env, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' }`. Add the launch.json entry.
- [ ] **Step 6: Verify.**
  - Run `npx tsc --noEmit`, then `npm run build`. Expected: both pass, with no duplicate-route error.
  - Start the file-mode server. With the cookie from `session.mjs`, run `.superpowers/console/routes.mjs`, which uses fetch with `redirect: 'manual'`. Expected:
    - `GET /admin` → 200 and the body contains `home`;
    - `/admin/stats` → 200;
    - `/admin/codes` → 308 with location `/admin/classic/codes`;
    - `/admin/classic/codes` → 200;
    - `/admin/login` → 200;
    - `/admin` without the cookie → redirect to `/admin/login`.
- [ ] **Step 7: Commit** `feat(admin): move old panel to /admin/classic and add console route group`.

---

### Task 2: Storage foundations: geo, events, daily aggregates, todo

**Files:**
- Create: `app/lib/geo.ts`, `app/lib/events.ts`, `app/lib/daily.ts`, `app/lib/todo.ts`.
- Modify: `app/api/tracking/route.ts`, only to replace its inline header parsing with `geoFromHeaders`.

**Interfaces:**
- Consumes:
  - `USE_KV` and `getRedis()` from `app/lib/redis.ts`;
  - `hit(key, windowSec)` from `app/lib/ratelimit.ts`;
  - `readVisits()` from `app/lib/data.ts`.
- Produces (exact):

```ts
// geo.ts
export type Geo = { cc?: string; country?: string; city?: string; lat?: number; lon?: number }
export function geoFromHeaders(h: Headers): Geo            // x-vercel-ip-country/city(URI-decoded)/latitude/longitude, country via Intl.DisplayNames('en')
export function placeLabel(g: Geo): string                 // "tokyo, jp" (lowercase); "" when no city and no cc

// events.ts  (Redis list 'reokiy:events', LPUSH + LTRIM 0..1999; file data/events.json; reads drop ts older than 7 days)
export type EventKind = 'visit' | 'code' | 'raffle' | 'threat' | 'live'
export interface ConsoleEvent { id: string; ts: number; kind: EventKind; text: string; obj?: string; cc?: string; city?: string; lat?: number; lon?: number }
// text holds the literal token "{obj}" where the bold object goes, e.g. "someone redeemed {obj} · tokyo, jp"
export function appendEvent(e: Omit<ConsoleEvent, 'id' | 'ts'>): Promise<void>           // never throws
export function listEvents(opts?: { sinceMs?: number; kind?: EventKind; limit?: number }): Promise<ConsoleEvent[]>  // newest first
export function recordThreat(ipKey: string, label: string, geo: Geo): Promise<void>      // emits only when hit(`thr:${ipKey}`, 600) === 1; never throws

// daily.ts
export const SECTIONS = ['home','avatars','journey','collabs','stats','commissions','raffles','music','links'] as const
export type Section = typeof SECTIONS[number]
export type Source = 'x' | 'discord' | 'fansly' | 'bluesky' | 'google' | 'direct' | 'other'
export function dayKey(d?: Date | number): string                          // Europe/Madrid YYYY-MM-DD
export function classifySource(referrer: string, ownHost?: string): Source // host match: x.com|twitter.com|t.co→x, discord.com|discord.gg→discord, fansly.com→fansly, bsky.app→bluesky, google.*→google; '' or ownHost→direct
export function cityKey(g: Geo): string | null                             // `${cc}|${city with '|'→'/'}|${lat.toFixed(2)}|${lon.toFixed(2)}`; null without cc, city, lat or lon
export function parseCityKey(k: string): { cc: string; city: string; lat: number; lon: number }
export function recordVisit(v: { visitorId: string; isNewVisitor: boolean; isNewSession: boolean; geo: Geo; source: Source }): Promise<void>
export function recordSection(s: Section): Promise<void>
export function recordCode(): Promise<void>
export function recordRaffleEntry(): Promise<void>
export interface DayAgg { date: string; visits: number; sessions: number; people: number; codes: number; raffleEntries: number; newVisitors: number;
  countries: Record<string, number>; cities: Record<string, number>; newCities: Record<string, number>; sources: Record<string, number>; sections: Record<string, number>; partial?: boolean }
export function readDays(from: string, to: string): Promise<DayAgg[]>     // inclusive, one entry per day (zeros when missing), calls ensureBackfill() first
export function ensureBackfill(): Promise<void>                            // once (flag key 'reokiy:d:backfilled'): rebuild visits, countries, cities for days found in readVisits() (non-bots only); mark those days partial: true

// todo.ts  (key 'reokiy:todo', file data/todo.json)
export interface TodoItem { id: string; label: string; done: boolean; createdAt: number; doneAt?: number }
export function listTodo(): Promise<TodoItem[]>        // purges done items with doneAt older than 7 days
export function addTodo(label: string): Promise<{ ok: true; item: TodoItem } | { ok: false; error: string }>  // trims; 1..80 chars; max 30 items
export function setTodoDone(id: string, done: boolean): Promise<TodoItem | null>
export function deleteTodo(id: string): Promise<boolean>
```

- Redis keys follow spec §6.2 exactly:
  - `reokiy:d:<date>` (hash), `reokiy:du:<date>` (PFADD/PFCOUNT), `reokiy:dc:<date>`, `reokiy:dcity:<date>`, `reokiy:dnew:<date>`, `reokiy:dsrc:<date>`, `reokiy:dsec:<date>`;
  - each one is written with `EXPIRE 34560000` (400 days);
  - file mode keeps all days in `data/days.json` as `{ [date]: { ...counters, du: string[] } }`, with `people = du.length`.

- [ ] **Step 1:** Implement `geo.ts`. Move the header parsing out of `tracking/route.ts` and make the route use it, with the same behavior.
- [ ] **Step 2:** Implement `events.ts`, `daily.ts` and `todo.ts` to the interfaces above.
- [ ] **Step 3:** Create a temporary `app/api/admin/console/selftest/route.ts`, used only for this check and **deleted before the commit**. It returns the results below as JSON. Then write `.superpowers/console/citykey.mjs`, which fetches it from the file-mode server with the root cookie and compares. The route returns:
  - `cityKey({cc:'br',city:'são paulo',lat:-23.5505,lon:-46.6333})` → `'br|são paulo|-23.55|-46.63'`;
  - the round-trip of `parseCityKey` on `東京`, which must return the same `city`;
  - `cityKey({cc:'xx',city:'a|b',lat:1,lon:2})` → `'xx|a/b|1.00|2.00'`;
  - `dayKey(Date.UTC(2026,2,29,0,30))` → `'2026-03-29'` and `dayKey(Date.UTC(2026,2,28,23,30))` → `'2026-03-29'` (Madrid UTC+1, 00:30 local);
  - `classifySource('https://t.co/abc')` → `'x'`, and `classifySource('')` → `'direct'`.

  Expected: all match.
- [ ] **Step 4:** Run `npx tsc --noEmit`. Expected: exit 0.
- [ ] **Step 5: Commit** `feat(admin): storage for events, daily aggregates and todo`.

---

### Task 3: Reliable sessions and section tracking

**Files:**
- Modify: `app/components/TrackingBeacon.tsx`, `app/api/tracking/route.ts`, `app/lib/data.ts` (`Visit` gains `visitorId?: string`), `app/lib/presence.ts` (`PresenceEntry` gains `section?: string`).

**Interfaces:**
- Consumes (Task 2): `geoFromHeaders`, `classifySource`, `recordVisit`, `recordSection`, `SECTIONS`, `appendEvent`, `placeLabel`, `recordThreat`.
- Produces:
  - presence entries keyed by **visitorId**, with an optional `section`;
  - `visit` events;
  - daily visit, section, source, city and new-visitor counts.

- [ ] **Step 1: Beacon.**
  - **Session id:** keep it in `sessionStorage` key `rk-sid` as `{ id, last }`. Make a new `crypto.randomUUID()` when it is missing or when `Date.now() - last > 30 * 60_000`. Refresh `last` on every send.
  - **Pageviews:** send a pageview only when `document.visibilityState === 'visible'`; otherwise wait for the first `visibilitychange` to visible. Send once per (sessionId, pathname); remember the sent pairs in `sessionStorage` key `rk-sent`.
  - **Request body:** send `{ type, page, referrer, sessionId, section? }`. Drop the old server-returned sessionId use.
  - **Sections:** on `/` only, an `IntersectionObserver` (threshold 0.5) over `document.getElementById(id)` for each id in `SECTIONS`.
    - The first time each section is seen in this session, send `{ type: 'section', section, sessionId }`.
    - Track the most visible section as the current one, and include it in heartbeats as `section`.
  - Skip everything under `/admin`.
- [ ] **Step 2: Route.**
  - **Visitor id:**
    - `visitorId` = cookie `rk_vid`, else the legacy cookie `visitor_session`, else `crypto.randomUUID()`;
    - set `rk_vid` (httpOnly, `sameSite: 'lax'`, 1 year, path `/`) whenever it was missing, non-bots only;
    - `isNewVisitor` = neither cookie existed.
  - **Pageview** (bots per `detectBot` `definite` or `likely` skip every aggregate and event, but are still stored as today):
    - `addVisit` with both `visitorId` and `sessionId`;
    - `recordVisit({ visitorId, isNewVisitor, isNewSession, geo, source })`, where `isNewSession` comes from the first pageview of that sessionId: use `hit('ses:'+sessionId, 1800) === 1`;
    - when `isNewVisitor`, `appendEvent({ kind: 'visit', text: 'new visitor' + (place ? ' · ' + place : '') + ' · came from {obj}', obj: source, ...geo })`;
    - `touchPresence(visitorId, { ...geo fields, page, section })`.
  - **`type: 'section'`:** validate against `SECTIONS`, then `recordSection`.
  - **`type: 'heartbeat'`** and **`type: 'leave'`:** key presence by the `rk_vid` cookie value, falling back to the body `sessionId`.
  - **Bot burst:** when a bot request arrives, `hit('botb:'+ipKey, 60)`. When the result reaches 10, `recordThreat(ipKey, 'bot swarm', geo)`, where `ipKey = pseudonymizeIp(ip) ?? 'unknown'`.
- [ ] **Step 3:** Write `.superpowers/console/geo-missing.mjs` (file-mode server, Playwright):
  1. Load `/` once, scroll through every section, wait 20 s, then load `/` in a second context.
  2. Then read `data/days.json` and `data/events.json` directly. Back up `data/` before the run and restore it after.

  Expected:
  - `days[today].visits === 2`, `people === 2` and `sessions === 2`;
  - `sections` has all 9 keys `>= 1`;
  - `countries['??']` or an empty-cc bucket holds 2 and `cities` is empty;
  - 2 `visit` events, and their text has no `undefined`.
- [ ] **Step 4:** Run `npx tsc --noEmit`, then run `geo-missing.mjs`. Expected: both pass.
- [ ] **Step 5: Commit** `feat(tracking): separate visitors from sessions and track sections`.

---

### Task 4: Event hooks in redeem, raffle entry, login lockout and attack mode

**Files:**
- Modify: `app/api/redeem/route.ts`, `app/api/raffles/[id]/enter/route.ts`, `app/api/admin/auth/route.ts`, `app/api/admin/fansly/route.ts` (start and end actions).

**Interfaces:**
- Consumes (Task 2): `appendEvent`, `recordThreat`, `recordCode`, `recordRaffleEntry`, `geoFromHeaders`, `placeLabel`.
- Produces: `code`, `raffle`, `threat` and `live` events, plus the daily `codes` and `raffleEntries` counters.

- [ ] **Step 1: Redeem.** After a successful `markUsed`:
  - `appendEvent({ kind: 'code', text: 'someone redeemed {obj}' + (place ? ' · ' + place : ''), obj: entry.code, ...geo })`;
  - then `recordCode()`.

  Both are fire-and-forget.
- [ ] **Step 2: Raffle entry.** After a successful `enterRaffle`:
  - `appendEvent({ kind: 'raffle', text: '@' + name + ' entered {obj}' + (place ? ' · ' + place : ''), obj: raffle.title, ...geo })`;
  - then `recordRaffleEntry()`.

  Load the title with the existing raffle getter or list.
- [ ] **Step 3: Threats.**
  - In the auth route where `login.locked` is audited: `recordThreat(pseudonymizeIp(ip) ?? 'unknown', 'failed admin logins', geoFromHeaders(req.headers))`.
  - In redeem, raffle entry and tracking, wherever `attackRateLimit` returns false: `recordThreat(ipKey, label, geo)` with label `code guessing` (redeem), `raffle spam` (raffle) or `flood` (tracking).
- [ ] **Step 4: Live.** On a successful fansly `start` or `end`: `appendEvent({ kind: 'live', text: action === 'start' ? 'you went {obj} on fansly' : 'stream {obj}', obj: action === 'start' ? 'live' : 'ended' })`.
- [ ] **Step 5:** Write `.superpowers/console/threat-throttle.mjs` (file mode).
  1. Set `attackMode: true` through `PATCH /api/admin/settings` with the root cookie.
  2. Send 40 `POST /api/redeem` with a bogus code from the same client within 60 s.
  3. Read `data/events.json`.
  4. Restore `attackMode: false`.

  Expected: exactly **1** `threat` event with `obj` or text containing `code guessing`.
- [ ] **Step 6:** Run `npx tsc --noEmit`, then the script. Expected: both pass.
- [ ] **Step 7: Commit** `feat(admin): feed events from redeem, raffles, login and live`.

---

### Task 5: Social follower history and daily capture

**Files:**
- Create: `app/lib/socials.ts`, `app/api/cron/socials/route.ts`, `vercel.json`.

**Interfaces:**
- Produces (exact):

```ts
export type Platform = 'discord' | 'bluesky' | 'youtube' | 'twitch' | 'x' | 'fansly'
export const MANUAL: readonly Platform[] = ['x', 'fansly']
export function configuredPlatforms(): Platform[]       // discord, bluesky always; youtube iff YOUTUBE_API_KEY && YOUTUBE_CHANNEL_ID; twitch iff TWITCH_CLIENT_ID && TWITCH_CLIENT_SECRET && TWITCH_LOGIN (and auto-capture works, see step 1); x, fansly always
export function readHistory(p: Platform): Promise<Record<string, number>>   // dayKey → count; Redis hash 'reokiy:social:<p>', file data/socials.json
export function setManual(p: Platform, count: number): Promise<{ ok: boolean; error?: string }>  // only MANUAL; integer 0..100000000; writes today's dayKey
export function captureAuto(): Promise<Partial<Record<Platform, { ok: boolean; count?: number; error?: string }>>>  // each platform isolated, 8 s timeout each, writes today on success, sets 'reokiy:social:lastAuto' = Date.now()
export function maybeCapture(maxAgeMs: number): Promise<void>               // captureAuto() iff lastAuto older than maxAgeMs; never throws
```

- **Sources** (copy from spec §6.3):
  - discord: `https://discord.com/api/v10/invites/CSxbWqjsaC?with_counts=true` → `approximate_member_count`;
  - bluesky: `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=reokiy.bsky.social` → `followersCount`;
  - youtube: `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${ID}&key=${KEY}` → `items[0].statistics.subscriberCount`;
  - twitch: app token from `https://id.twitch.tv/oauth2/token` (client_credentials), then the user id by login, then `https://api.twitch.tv/helix/channels/followers?broadcaster_id=…` → `total`.
- A response that is not a finite non-negative integer counts as a failure.

- [ ] **Step 1: Twitch check.** Read the current Twitch Helix docs for `Get Channel Followers`. If an **app access token cannot** read `total`, set twitch as manual: add it to `MANUAL` and drop it from auto. Record the finding in the commit message.
- [ ] **Step 2:** Implement `socials.ts`.
- [ ] **Step 3:** Implement the cron route: check `CRON_SECRET`, run `captureAuto()`, return the JSON results. Create `vercel.json` with `{ "crons": [{ "path": "/api/cron/socials", "schedule": "0 6 * * *" }] }`.
- [ ] **Step 4:** Write `.superpowers/console/socials-fail.mjs` (file mode, with `CRON_SECRET=test` passed to the runner via env).
  1. Call the cron route once normally, then confirm `data/socials.json` has today's discord and bluesky entries.
  2. Overwrite the bluesky entry, re-run with `SOCIALS_FAKE_FAIL=bluesky` in the env, and confirm the bluesky value is unchanged while discord still captured.
  3. Confirm a request without the bearer → 401.

  The `SOCIALS_FAKE_FAIL` hook (comma list of platforms forced to throw) is allowed **only** when `process.env.NODE_ENV !== 'production'`.
- [ ] **Step 5:** Run `npx tsc --noEmit`, then the script. Expected: both pass.
- [ ] **Step 6: Commit** `feat(admin): social follower history with daily capture`.

---

### Task 6: Bake the world map (can run in parallel with Tasks 2 to 5)

**Files:**
- Create: `scripts/bake-map.mjs`, `public/admin/map-desk.svg`, `public/admin/map-phone.svg`, `app/(console)/admin/lib/map-proj.json`, `app/(console)/admin/lib/project.ts`.
- Modify: `package.json` (devDependency `world-atlas`).

**Interfaces:**
- Produces:

```ts
// map-proj.json: { desk: { w: 1396, h: 440, scale: number, translate: [number, number] }, phone: { w: 366, h: 200, scale: number, translate: [number, number] } }
// project.ts
export type MapKind = 'desk' | 'phone'
export function project(kind: MapKind, lat: number, lon: number): [xPct: number, yPct: number] | null  // geoNaturalEarth1().scale(s).translate(t); percent of w/h, 2 decimals; null if off-map
```

- **SVG contract:**
  - root `<svg viewBox="0 0 W H">`;
  - one `<path class="gr">` (graticule);
  - one `<path data-cc="xx" d="…">` per country that has dots, where `xx` is the lowercase ISO alpha-2;
  - desk only: one `<path class="coast">`.
- Paths carry **no inline stroke colors**. The console CSS styles `.gr`, `[data-cc]`, `[data-cc].hot` and `.coast`. Dot geometry stays inline: stroke-width and linecap attributes are fine.

- [ ] **Step 1:** `npm i -D world-atlas`.
- [ ] **Step 2:** Port `.superpowers/bakemap.mjs` to `scripts/bake-map.mjs` with the same projection parameters:
  - desk: `bake('map-desk', 1396, 440, 590, 83, 10, 0, 4.6, 1.25)`;
  - phone: `bake('map-phone', 366, 200, 183, 83, 6, (366-12)/(2*Math.PI*0.8707), 3.2, 0.95)`.

  Changes from the prototype:
  - group the dots by country into `data-cc` paths, mapping world-atlas numeric ids to alpha-2 with a table in the script (cover all ids in `countries-50m.json`; unknown ids → skip the country);
  - remove the VISITED and CITIES constants;
  - write `map-proj.json` with each map's final `scale` and `translate`.
- [ ] **Step 3:** Implement `project.ts` with `geoNaturalEarth1` from `d3-geo`.
- [ ] **Step 4: Verify.**
  - Run `node scripts/bake-map.mjs` and check the output sizes: `map-desk.svg` gzip (`node -e "console.log(require('zlib').gzipSync(require('fs').readFileSync('public/admin/map-desk.svg')).length)"`) must be ≤ 256000. If it is larger, raise the dot gap from 4.6 in 0.2 steps.
  - Check that the svg contains `data-cc="jp"`, `data-cc="mx"` and `data-cc="es"`.
  - Run `.superpowers/console/project.mjs`. It is plain JS: it reads `map-proj.json`, builds `geoNaturalEarth1().scale(s).translate(t)` with d3-geo the same way as `project.ts`, and projects Tokyo. Expected: desk ≈ `[67.76, 32.4]` % ±0.3, which is the Tokyo value from the approved mockup.
  - Run `npx tsc --noEmit`. Expected: exit 0.
- [ ] **Step 5: Commit** `feat(admin): bake the world dot map per country`.

---

### Task 7: Console APIs

**Files:**
- Create: `app/(console)/admin/lib/types.ts` (types only, shared by client and server), `app/api/admin/console/home/route.ts`, `app/api/admin/console/stats/route.ts`, `app/api/admin/console/socials/route.ts`, `app/api/admin/console/todo/route.ts`, `app/lib/console-home.ts` (builds `HomeData`), `app/lib/console-stats.ts` (builds `StatsData`).

**Interfaces:**
- Consumes:
  - Tasks 2 to 5;
  - `getOnlineSessions()`, `listRaffles()`, `readSettings()`, `readLive()` (fansly);
  - `ConsoleEvent`, `TodoItem`, `Platform`.
- Produces (exact, in `types.ts`):

```ts
export type MapView = 'live' | 'today' | '30d' | 'codes' | 'new faces' | 'threats'
export const MAP_VIEWS: MapView[] = ['live', 'today', '30d', 'codes', 'new faces', 'threats']
export interface MapPoint { cc: string; city: string; lat: number; lon: number; n: number; label: string; bad?: boolean }
export interface ViewData { big: number; label: string; kick: string; countries: string[]; points: MapPoint[]; say: string }
export interface PeopleCard { platform: Platform; count: number | null; deltaPct: number | null; manual: boolean; stale: boolean; updated: string | null }
export interface HomeData {
  now: number
  views: Record<MapView, ViewData>
  events: ConsoleEvent[]                                  // newest 30, ordered oldest → newest
  raffles: { totalEntries: number; active: { id: string; title: string; entries: number; endsAt?: string }[] }  // active: max 2, soonest endsAt first
  codesToday: { code: string; cc?: string; ts: number }[] // from today's 'code' events, oldest → newest
  people: PeopleCard[]                                    // configuredPlatforms() order
  rightNow: { section: string; n: number }[]              // presence grouped by section, desc; entries without section → 'somewhere'
  todo: TodoItem[]
  status: { mode: 'quiet' | 'attack' | 'maintenance'; attackMode: boolean; threats10m: number }
  live: { isLive: boolean; liveSince?: string }
}
export type Range = '7d' | '30d' | '90d'
export interface StatsData {
  range: Range
  days: { date: string; visits: number; people: number | null; codes: number }[]   // people null on partial (backfilled) days
  prev: { visits: number; people: number; codes: number }                          // totals of the previous equal-length window
  sources: { source: string; pct: number }[]                                       // desc, integer pct summing to 100 (largest-remainder)
  sections: { section: string; pct: number }[]
  socials: { platform: Platform; points: { date: string; count: number }[] }[]     // this calendar year, Madrid
  manual: { platform: Platform; count: number | null; updated: string | null; stale: boolean }[]
}
```

- **Rules:**
  - **status:** `maintenance` if `settings.maintenanceMode`, else `attack` if `settings.attackMode || threats10m >= 20`, else `quiet`.
  - **stale:** manual platforms whose latest value is older than 7 days, or that have none.
  - **deltaPct:** latest vs the value on or before 30 days ago, rounded to an integer; `null` without both values.
  - **views:**
    - `live` = online presence grouped by `cityKey`; big = online count.
    - `today` = `readDays(today, today)` cities; big = visits.
    - `30d` = the last 30 days of cities, summed and cached in memory for 60 s; big = visits.
    - `codes` = today's `code` events with lat and lon, grouped by city; big = the count of today's code events.
    - `new faces` = the last 7 days of `newCities`; big = the sum of `newVisitors`.
    - `threats` = `threat` events in the last 24 h, `bad: true`; big = their count.
    - `countries` = the distinct `cc` with `n > 0`.
  - `label`, `kick` and `say` copy per view: match the mockup's tone (`docs/mockups/admin-canvas/Main.dc.html` `VIEWS`) with real numbers. Empty views say something kind, for example `"quiet in here. go post something ♡"`.
- **POST bodies** (spec §7):
  - socials: `{ platform, count }` → `setManual`; 400 on error.
  - todo: POST `{ label }`, PATCH `{ id, done }`, DELETE `{ id }`; 400 on a bad body, 404 on an unknown id. Every todo call returns `{ todo: TodoItem[] }`.
- The stats GET calls `maybeCapture(6 * 3600_000)` without awaiting it longer than needed: fire-and-forget.

- [ ] **Step 1:** Write `types.ts`, `console-home.ts`, `console-stats.ts` and the four routes.
- [ ] **Step 2:** Write `.superpowers/console/empty-home.mjs`.
  1. Back up `data/` and run with an **empty `data/`** (restore it afterwards).
  2. `GET /api/admin/console/home` with the root cookie.

  Expected:
  - 200;
  - all 6 views present;
  - every `big` is 0, every `points` is `[]`;
  - `JSON.stringify` contains no `NaN` or `null` inside numbers where a number is typed;
  - `status.mode === 'quiet'`.

  Then POST a todo `"lunaa sketch"`, PATCH it to done and DELETE it, checking the returned list each time. A POST with a label of 81 chars → 400. Without a cookie → 401.
- [ ] **Step 3:** Run `npx tsc --noEmit`, then the script. Expected: both pass.
- [ ] **Step 4: Commit** `feat(admin): console home, stats, socials and todo APIs`.

---

### Task 8: Console shell (top bar, deck, keys, Airi, toasts, mobile)

**Files:**
- Create:
  - `app/(console)/admin/console.css` (port of `docs/mockups/admin-canvas/console.css`, scoped under `.console`);
  - `app/(console)/admin/layout.tsx` (server: wraps the children in `<div className="console">` with `<Shell>`);
  - `app/(console)/admin/ui/Shell.tsx` (client);
  - `app/(console)/admin/ui/TopBar.tsx`, `Keys.tsx`, `Airi.tsx`, `Toasts.tsx`.

**Interfaces:**
- Consumes: `GET /api/admin/me` (avatar or name), `GET /api/admin/fansly` (`{ live: FanslyLiveState }`), `POST /api/admin/fansly` `{ action: 'start' | 'end' }`, and `HomeData.status` (passed down by pages).
- Produces:

```ts
// Shell context, used by pages
export interface ShellApi { say(text: string): void; toast(text: string): void; setStatus(s: HomeData['status']): void }
export function useShell(): ShellApi
// Pages render: <Wall>…</Wall> (wall screen) and <Mods>…</Mods> (module row) as named slots exported from Shell.tsx
```

- **Keys** in this order: `home, rewards, raffles, accounts, commissions, calendar, stats, security, crew & alerts`.
  - home → `/admin` and stats → `/admin/stats`, both with `aria-current="page"` when active.
  - The rest are locked, with a lock glyph and a small "soon". Clicking a locked key: it presses, `toast('<key> gets its own room soon ♡')`, and the toast shows a link "open the old room" to the old page per spec §3 (rewards→`/admin/classic/codes`, raffles→`/admin/classic/raffles`, accounts→`/admin/classic/users`, security→`/admin/classic/settings`, crew & alerts→`/admin/classic/users`; commissions and calendar have no link).
- **Top bar:**
  - logo `reokiy · broadcast` (`reokiy` under 768 px);
  - ON AIR button: `aria-pressed` = `isLive`. Clicking it shows an inline confirm "go live and tell the fans?" with yes and no (or "end the stream?"); on yes it POSTs, then `say()` the result;
  - status LED and text `all quiet`, `under attack` or `maintenance`;
  - avatar button with a menu: `account` → `/admin/classic/account`, `old room` → `/admin/classic`, `log out` (`DELETE /api/admin/auth` if it exists, else clear the cookie via the existing logout used by the old sidebar; reuse that call).
- **Airi:** the dashed capsule plus a speech bubble. `say()` swaps the text and re-runs the bounce-in. Mobile layout per `Mobile-home.dc.html`.
- **Toasts:** rise from the bottom and auto-hide after 3.5 s, with `role="status"`.

- [ ] **Step 1:** Port the CSS. Copy only the rules the four reference boards use, prefix them with `.console`, and rename the keyframes to `console-*`. Put the `prefers-reduced-motion` block at the end.
- [ ] **Step 2:** Build Shell, TopBar, Keys, Airi and Toasts, then render them from the placeholder pages with empty slots.
- [ ] **Step 3:** Write `.superpowers/console/shell.mjs` (file mode, Playwright, root cookie). At 1440×900 and 390×844, screenshot `/admin`.

  Expected:
  - the screenshots resemble `Main.dc.html` and `Mobile-home.dc.html` in layout (the reviewer compares them);
  - clicking `rewards` shows a toast with "open the old room" pointing at `/admin/classic/codes`;
  - Tab reaches every key, with a visible focus ring;
  - at 390 px, `scrollWidth === innerWidth`;
  - with `reducedMotion: 'reduce'`, `getAnimations().length === 0` after 1 s.
- [ ] **Step 4:** Run `npx tsc --noEmit` and the script. Expected: both pass.
- [ ] **Step 5: Commit** `feat(admin): console shell with keys, top bar and airi`.

---

### Task 9: Home (wall map, views, feed, modules, polling, alarm)

**Files:**
- Modify: `app/(console)/admin/page.tsx`.
- Create: `app/(console)/admin/ui/WorldMap.tsx`, `Feed.tsx`, `mods/RafflesMod.tsx`, `mods/CodesMod.tsx`, `mods/PeopleMod.tsx`, `mods/RightNowMod.tsx`, `mods/TodoMod.tsx`, `app/(console)/admin/ui/usePoll.ts`.

**Interfaces:**
- Consumes: `HomeData`, `MAP_VIEWS`, `project()`, `useShell()`, `/api/admin/console/todo`, `/api/admin/settings` (`PATCH { attackMode }`).
- Produces:

```ts
export function usePoll<T>(url: string, ms: number): { data: T | null; error: boolean; refresh(): void }  // fetch on mount, every ms while document visible, pause when hidden, refetch on visible
```

- **WorldMap:**
  - fetch `/admin/map-desk.svg` or `/admin/map-phone.svg` once (pick by `matchMedia('(max-width: 767px)')`, re-pick on change);
  - inject it into a container;
  - toggle `.hot` on `[data-cc]` for `view.countries`;
  - render the points as absolutely positioned spans at `project(kind, lat, lon)`, with size class `s1`, `s2` or `s3` by tercile of `n` within the view, a pulsing ring and a tooltip label;
  - in `live`, points not present in the previous poll get the drop-in animation;
  - `aria-label` = the view's `kick` plus the big number.
- **Feed:** render `text` by splitting on `{obj}` and wrapping `obj` in `<b>`. New ids animate in.
- **Modules:** behaviour and copy per spec §4.3. Codes lines show `code · cc · HH:mm` (Madrid time). People cards bounce when `count` increases between polls.
- **Polling:** `usePoll<HomeData>('/api/admin/console/home', 5000)`. Changing the view calls `say(view.say)`.
- **Alarm** (spec §4.6), when `status.mode === 'attack'`:
  - switch to `threats` once per alarm start;
  - add the `.alarm` class (red, shake once);
  - `say()` the alarm line;
  - show the threats-in-10-min counter and two buttons: `attack mode on/off` (PATCH settings, then refresh) and `false alarm`.
  - `false alarm` stores `localStorage['rk-console-silence'] = now` and suppresses threshold alarms until 10 min pass without `threats10m >= 20`. It never suppresses when `attackMode` is true. Wrap the storage access in try/catch.

- [ ] **Step 1:** Build the components and the page.
- [ ] **Step 2:** Write `.superpowers/console/alarm.mjs` (file mode).
  1. Write 20 `threat` events with distinct ids and `ts = now` into `data/events.json` (back it up first).
  2. Open `/admin` and wait 6 s.

  Expected:
  - the wall has the `.alarm` class, the active view is `threats` and the status text is `under attack`.

  Then:
  1. Click `false alarm`. Expected: `.alarm` is gone after the next poll.
  2. Restore `events.json`.
  3. Set `attackMode: true`. Expected: the alarm shows despite the silence.
  4. Reset it.
- [ ] **Step 3:** Write `.superpowers/console/home.mjs`.
  1. Seed one visit with fake geo headers (`x-vercel-ip-country: jp`, `x-vercel-ip-city: Tokyo`, latitude `35.69`, longitude `139.69`) via `POST /api/tracking`.
  2. Open `/admin`.

  Expected:
  - in the `today` view, `[data-cc="jp"].hot` exists and one point is near `left: 67.76%` (±0.5);
  - the feed shows "new visitor · tokyo, jp · came from direct";
  - adding a todo through the UI shows it, and toggling it updates "N left".

  Screenshot at 1440×900 and 390×844.
- [ ] **Step 4:** Run `npx tsc --noEmit` and both scripts. Expected: all pass.
- [ ] **Step 5: Commit** `feat(admin): console home with live map, feed and modules`.

---

### Task 10: Stats page

**Files:**
- Modify: `app/(console)/admin/stats/page.tsx`.
- Create: `app/(console)/admin/ui/LineChart.tsx`, `app/(console)/admin/ui/Bars.tsx`.

**Interfaces:**
- Consumes: `StatsData`, `Range`, `/api/admin/console/socials`, `useShell()`.
- Produces:

```ts
export function LineChart(p: { series: { key: string; color: string; values: (number | null)[]; hidden?: boolean }[]; labels: string[]; height: number; ariaLabel: string; unit: string; normalize?: boolean }): JSX.Element
// SVG polyline per series (null = gap); hover/touch shows "<value> <unit> · <label>"; draws in on mount via stroke-dashoffset (skipped under reduced motion); normalize divides each series by its first non-null value
```

- **Layout** per `Stats.dc.html` and spec §4.4:
  - metric chips `visits / people / codes`; range chips `7d / 30d / 90d` (default `30d`; changing the range refetches);
  - total plus delta vs `prev` as `▲N%` or `▼N%`, or `·` when prev is 0;
  - partial days show as a gap labelled "no data yet" on hover for `people`.
- **Socials:**
  - this year, normalized lines;
  - legend chips toggle the series;
  - header `+N followers`, which is the sum over platforms of the latest minus the first count of the year.
- **Platform colors:** x `#f0a0b8`, discord `#8b95ff`, fansly `#3fb6ff`, youtube `#ff5a5a`, bluesky `#0085ff`, twitch `#9b59b6`.
- **Modules:** needs your numbers (input + save → POST, then toast `saved ♡` and refetch; the stale count is in the module header), where they come from, most looked at.

- [ ] **Step 1:** Build the components and the page.
- [ ] **Step 2:** Write `.superpowers/console/empty-stats.mjs`. With an empty `data/` (backed up), open `/admin/stats`.

  Expected:
  - no text matching `/NaN|undefined|Infinity/`;
  - the chart renders with zeros;
  - both manual platforms show `update me` or stale.

  Then save `x = 18240`. Expected: the toast appears and the legend shows `x 18.2k`. Screenshot at 1440×900 and 390×844.
- [ ] **Step 3:** Run `npx tsc --noEmit`, then `npm run build`, then the script. Expected: all pass.
- [ ] **Step 4: Commit** `feat(admin): console stats with web and social charts`.

---

### Task 11: Final sweep

**Files:** none new, unless something needs fixing.

- [ ] **Step 1:** Run every script in `.superpowers/console/` once more in file mode, in task order. Expected: all pass.
- [ ] **Step 2:** Run `npm run build`. Expected: it passes.
- [ ] **Step 3:** Check the old panel. Open `/admin/classic` and the pages codes, raffles, users and settings. Expected: each one loads, and its sidebar links stay inside `/admin/classic`.
- [ ] **Step 4:** Collect the desktop and mobile screenshots of home, home in alarm and stats, for the user.
- [ ] **Step 5: Commit** any fixes with `fix(admin): console sweep`. Skip the commit if there are no fixes.
