# commissions.reokiy.com · Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship phase 1 of commissions.reokiy.com:
- the landing page;
- a configurator with real drafts and sending;
- the closed/full gates and the waitlist;
- the order popup;
- the TOS page;
- the admin room;
- discount codes;
- real Discord login;
- order-page and Web Push notifications;
- private references and previews;
- the main-site link.

**Architecture:**
- **Same Next 16 app.** `proxy.ts` rewrites the host `commissions.reokiy.com` (and `commissions.localhost` in dev) to a new route group `app/(commissions)/c/`.
- **Logic and storage.** All shop logic lives in `app/lib/commissions/`:
  - pure modules: price, fields, queue rules;
  - storage modules, using the repo's `USE_KV` + file fallback, so `npm run dev:safe` never touches production Redis.
- **Driven by config.** The configurator is driven by a `ShopConfig` (types, custom steps, fields, rights, statuses). The default config reproduces the lab mockup exactly.
- **UI.** It is the lab mockup (`app/(lab)/lab/commissions/studio/`) ported, not redrawn.

**Tech Stack:** Next 16 (read `node_modules/next/dist/docs/` before Next code; middleware is `proxy.ts`), React 19, @upstash/redis, @vercel/blob (private), web-push, sharp (already in node_modules via next), tsx (new devDependency, test runner only), Playwright (existing).

**Spec:** `docs/superpowers/specs/2026-11-25-commissions-site-design.md`. Read in full, especially "Builder calls", "Configurator", "Order page", "Round 2", "Admin commissions area", "Pages not mocked yet", "Phase 1 scope".

## Global Constraints

- **Dev server:** never run `npm run dev` (it uses production Redis). Use `npm run dev:safe` (:3475, file mode) or `npm run prod:safe` (:3476).
- **Storage:** every storage module keeps the `USE_KV` / file fallback. Files go under `data/commissions/`.
- **Redis keys:** all start with `reokiy:commissions:`.
- **Money:** euros as integer cents in storage and APIs. The UI shows `€25`, or `€27.50` when there are cents.
- **Server-side prices:** the server always recomputes prices from config. Client-sent prices are ignored.
- **Copy:** lowercase English, ♡ sparingly, no em dashes, no emoji icons. The voice is the one in the lab mockup.
- **CSS:** commissions CSS is scoped under `.ck` with `ck-` keyframes. Tokens come from `app/(site)/styles/base.css`. Both themes.
- **Design:** UI matches the lab mockup. If a screen has no mockup (admin room, gate, TOS), the main session mocks it first and the owner approves it. Subagents never design.
- **Git:**
  - Branch `portfolio-redesign`, local only, never push.
  - The repo is public: never commit `.superpowers/` or `.env*`.
  - Leave `.claude/launch.json`, `next-env.d.ts`, `public/sitemap-0.xml` and `tsconfig.tsbuildinfo` alone.
- **Commits:** one commit per task, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Tests:** only for the pure money, capacity and auth logic: `npx tsx --test app/lib/commissions/`. Test files are `*.test.ts` next to the module. Everything else is verified with `npx tsc --noEmit -p .` and one short Playwright script per task in `.superpowers/commissions/`, using `.superpowers/lib/browser.mjs`.
- **Subagents:** sonnet only, at most 2 at once. Review every 2 tasks.

## Review Focus

1. **Two clients send for the last slot at the same moment.** One gets the order, the other lands on the waitlist, and the slot count never goes over capacity. Test in Task 8.
2. **A tampered draft.** Prices, totals, unknown option ids, or a quote type sent as fixed. The server prices it from config and rejects unknown fields. Test in Task 2.
3. **Booth item lookup fails.** 404, timeout, a non-yen price, or a link that isn't an item. The order still sends, the asset counts €0, and it's flagged `priceUnknown` for the owner. Test in Task 3.
4. **A signed-in client asks for someone else's order, reference or preview by id.** 404, never the file. Test in Task 11.
5. **A discount code with `maxUses: 1` applied by two orders at once.** It's consumed once, and the second order is told the code is used up. Test in Task 9.

---

## File structure

```
app/lib/commissions/
  types.ts        ShopConfig, TypeConfig, Step, Field, Draft, Order, Status, Line (no runtime code)
  defaults.ts     DEFAULT_CONFIG reproducing the mockup (photo set, avatar edit, custom video)
  store.ts        kv/file adapter: hget, hset, hdel, hgetall, get, set, incr, lock
  config.ts       getConfig(), saveConfig()
  price.ts        priceLines(), totalCents(), canReach(), validateDraft()   (pure)
  booth.ts        boothItem(), toEurCents()
  session.ts      client session: signClient(), verifyClient(), getClient(req)
  discord.ts      OAuth url, code exchange, guilds.join
  drafts.ts       getDraft(), saveDraft(), listDrafts()
  queue.ts        canOrder() (pure), submitOrder(), claimSlot(), joinWaitlist()
  orders.ts       getOrder(), listOrders(), patchOrder(), addMessage(), seen()
  files.ts        putPrivate(), streamPrivate(), watermark()
  notify.ts       notifyClient(), sendPush(), DM queue (filled now, read by the phase 2 bot)
  can.ts          canCommissions(session)
app/(commissions)/layout.tsx           root <html> for the commissions host
app/(commissions)/c/page.tsx           landing
app/(commissions)/c/tos/page.tsx       TOS + license
app/(commissions)/c/ui/*               ported mockup components
app/api/c/*                            client APIs (draft, order, booth, waitlist, push, files)
app/api/auth/discord/{login,callback,logout}/route.ts
app/api/admin/commissions/*            admin APIs
app/(console)/admin/commissions/page.tsx   admin room
public/commissions-sw.js               push service worker for the commissions origin
```

---

### Task 1: Storage, types and default config

**Files:**
- Create: `app/lib/commissions/{types,defaults,store,config}.ts`, `app/lib/commissions/store.test.ts`
- Modify: `package.json` (devDependency `tsx`)

**Interfaces:**
- Produces:
  - `store`, with:
    - `hget<T>(key, field): Promise<T|null>`, `hset(key, field, value): Promise<void>`, `hdel(key, field)`, `hgetall<T>(key): Promise<Record<string,T>>`
    - `get<T>(key)`, `set(key, value)`
    - `incr(key): Promise<number>`
    - `lock(name, ttlSec): Promise<(() => Promise<void>) | null>`, using Redis `set nx ex`, or an in-process map in file mode.
  - `getConfig(): Promise<ShopConfig>`, which returns `DEFAULT_CONFIG` when nothing is stored.
  - `saveConfig(c: ShopConfig): Promise<void>`.
- Types, in `types.ts`:
  - `Field = { id, kind: 'text'|'choice'|'multi'|'number'|'date'|'link'|'links'|'file'|'checkbox', label, hint?, required?, options?: {id,label,sub?,color?,priceCents?}[], look?: 'seg'|'tall'|'ratio'|'cast'|'grid2'|'slots', accept?: LinkKind[], number?: {unit,included,step,max,eachCents}, boothPriced?: boolean, priceCents?: number }`
  - `Step = { id, title, fields: Field[] }`
  - `TypeConfig = { key: 'photo'|'edit'|'video'|string, name, pricing: 'fixed'|'quote', baseCents, time, steps: Step[], extras: {id,label,priceCents,skipLine?:boolean}[], roundCents, rights: { usage: boolean, license: boolean } }`
  - `ShopConfig = { types: TypeConfig[], statuses: Status[], usage: Opt[], gallery: Opt[], licenses: {id,label,sub}[], capacity: {max, perClient, autoClose: boolean, open: boolean, estimate: 'auto'|Record<string,number>}, payMethods: {name,link,note}[], jpyToEur: number, faq: {q,a,keys:string[]}[], tos: string, license: string }`
  - `Status = { id, label, client: string, act: 'kick'|'stamp'|'mail'|'push'|'curtain'|'throw'|null, active: boolean, finished: boolean }`
  - `Draft = { type: string|null, idea: string, values: Record<string, unknown>, refs: string[], extras: string[], date: string, rights: { usage: string, gallery: string, credit: string, gift: boolean, giftTo: string }, code?: string, adult: boolean, terms: boolean }`
  - `Line = { label: string, cents: number, flag?: 'priceUnknown' }`

- [ ] **Step 1:** `npm i -D tsx`. Then write `store.test.ts`, which runs with the KV env vars blank:
  - an `hset`/`hget` round trip;
  - a second `lock('x', 5)` returns null while the first is held, and works after release;
  - two `incr('seq')` calls return 1 then 2.
- [ ] **Step 2:** Run `npx tsx --test app/lib/commissions/`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `store.ts`. Copy the `USE_KV` + `DATA_DIR` pattern from `app/lib/codes.ts`, with files at `data/commissions/<key-without-prefix>.json`.
- [ ] **Step 4:** Implement `types.ts`, `defaults.ts` and `config.ts`. `DEFAULT_CONFIG` copies the values in `cine2.tsx` (`PRODUCTS`, `QTY`, `FORMATS`, `CAST`, `SLOTS`, `MODEL_OPTS`, `LICENSES`, `USAGE`, `GALLERY`, addons with "skip the line"). Statuses are the mockup's `STATUSES`, with their acts from `ACTS`. `jpyToEur: 0.0062`.
  - Photo set: base 2500, quantity 5 included, +300 per photo, max 20.
  - Video: base 6000, 15 s included, step 15, +1500 per step, max 60.
  - Avatar edit: pricing `quote`, base 4000, steps `the model` (base `link` required, accepting booth; options `multi` with prices; assets `links` accepting booth, `boothPriced`; files `link` accepting drive or mega; license `choice` with look `tall`), `rights.usage: false`, `rights.license: true`.
- [ ] **Step 5:** Tests pass, and `npx tsc --noEmit -p .` is clean.
- [ ] **Step 6:** Commit: `feat(commissions): storage adapter, types and default config`.

### Task 2: Pricing, step rules and draft validation

**Files:**
- Create: `app/lib/commissions/price.ts`, `price.test.ts`

**Interfaces:**
- Consumes: the types from Task 1.
- Produces:
  - `priceLines(cfg: ShopConfig, d: Draft, booth: Record<string, number|null>): Line[]`. The `booth` map goes from item id to euro cents, or null when the price is unknown.
  - `totalCents(lines: Line[]): number`
  - `canReach(cfg, d, k: number): boolean`. Step k counts over `['type','idea', ...type.steps, 'references', 'extras', 'send']`.
  - `validateDraft(cfg, d): { ok: true } | { ok: false, error: string, field?: string }`
  - `ideaBoothIds(idea: string): string[]`

- [ ] **Step 1: Write the failing tests** (the totals match the mockup):
  - Photo, 8 photos, extras skip the line and raw files, usage socials: lines `base · 5 photos` 2500, `+3 photos` 900, `skip the line` 1500, `raw files` 600. Total 5500.
  - Edit, sps and toggles, base booth link, idea containing `https://booth.pm/ja/items/4410023`, booth map `{4410023: 500}`: total 8000, with an `asset · …` line of 500.
  - An edit with the usage `commercial` adds no usage line (`rights.usage: false`). A photo with the usage `commercial` adds 2000.
  - Gallery `never` adds `keep it private` 1000.
  - An asset with a null price adds a line with cents 0 and `flag: 'priceUnknown'`.
  - `canReach` is false for k=2 when the idea is empty. For an edit it's false for k=3 while the base model isn't a booth link.
  - `validateDraft` rejects: an unknown option id; a `number` value above max; a non-booth link in a booth-only field; `adult` false.
  - `priceLines` ignores any `price`/`total` keys put into `values`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement. Link kinds come from moving `sniff` out of `app/(lab)/lab/commissions/studio/links.tsx` into `app/lib/commissions/links.ts` (pure, no JSX). `links.tsx` then re-exports it, so the lab keeps working.
- [ ] **Step 4:** Tests pass, and tsc is clean.
- [ ] **Step 5:** Commit: `feat(commissions): pricing and draft rules`.

### Task 3: Booth lookup

**Files:**
- Create: `app/lib/commissions/booth.ts`, `booth.test.ts`, `app/api/c/booth/[id]/route.ts`

**Interfaces:**
- Produces:
  - `boothItem(id: string, fetcher = fetch): Promise<{ id, name, shop, priceJpy: number|null, img: string|null } | null>`. It reads `https://booth.pm/ja/items/<id>.json` with a 4 s timeout and caches it in `reokiy:commissions:booth` for 24 h.
  - `toEurCents(jpy: number, rate: number): number` rounds up to a whole euro: `Math.ceil(jpy * rate) * 100`.
  - `GET /api/c/booth/[id]` returns `{ id, name, shop, img, eurCents|null }`. It is public, with the attack-mode limiter.
- [ ] **Step 1:** Write the tests:
  - `toEurCents(1500, 0.0062)` is 1000;
  - a fetcher that returns a 404 gives null;
  - a timeout gives null;
  - a price field that isn't a number gives `priceJpy: null`;
  - a non-numeric id gives null without fetching.
- [ ] **Step 2:** Fail, implement, pass. Then curl `localhost:3475/api/c/booth/5123877` on dev:safe and check the JSON shape.
- [ ] **Step 3:** Commit: `feat(commissions): booth item lookup`.

### Task 4: Discord client login

**Files:**
- Create: `app/lib/commissions/session.ts`, `session.test.ts`, `app/lib/commissions/discord.ts`, `app/api/auth/discord/{login,callback,logout}/route.ts`
- Modify: `.env.example` (`DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`, `DISCORD_GUILD_ID`, `DISCORD_BOT_TOKEN`, `CLIENT_SESSION_SECRET`), and `app/(site)/lib/backend.ts` (live `discordLoginUrl`)

**Interfaces:**
- Produces:
  - `ClientSession = { id: string, name: string, avatar: string|null, iat: number }`
  - `signClient(s, secret): string` and `verifyClient(token, secret, maxAgeSec = 30*86400): ClientSession | null`. Same HMAC shape as `app/lib/auth.ts`.
  - `getClient(req?): Promise<ClientSession|null>`
  - The cookie is `rk_client`: httpOnly, sameSite lax, secure in prod, `Domain=.reokiy.com` in production only.
  - `GET /api/auth/discord/login?returnTo=` and `/callback`. Scopes are `identify guilds.join`. If there's no bot token, the guild join is skipped and logged. `returnTo` must be a path or a `*.reokiy.com` url; otherwise it falls back to `/`.
  - **Dev:** when `DISCORD_CLIENT_ID` is unset and `NODE_ENV !== 'production'`, `/login` signs in `{id:'dev-client', name:'mochi.vr'}`. `?as=<id>` signs in another fake client, for the two-client tests.
- [ ] **Step 1:** Write the tests:
  - sign and verify round trip;
  - a tampered payload gives null;
  - an expired token gives null;
  - a `returnTo` of `https://evil.com` is rejected.
- [ ] **Step 2:** Fail, implement, pass. In dev:safe, `/api/auth/discord/login?returnTo=/c` sets the cookie and redirects.
- [ ] **Step 3:** Commit: `feat(commissions): discord client login`.

### Task 5: Host routing and the commissions route group

**Files:**
- Modify: `proxy.ts`
- Create: `app/(commissions)/layout.tsx`, `app/(commissions)/c/page.tsx` (placeholder)

**Interfaces:**
- Produces: any request whose host starts with `commissions.` is rewritten to `/c/...`. On that host, `/admin*` returns a 404, and the maintenance rule still applies. In dev, `/c` also works on localhost. The layout renders `<html>` with the site fonts and `base.css`. The 18+ gate cookie is set with `Domain=.reokiy.com` in production (see "Age gate" in the spec), so accepting on either site counts for both.
- [ ] **Step 1:** Implement it. Read `node_modules/next/dist/docs/` on proxy and rewrites first.
- [ ] **Step 2:** Verify:
  - `curl -H "Host: commissions.localhost:3475" localhost:3475/` returns the placeholder;
  - `curl -H "Host: commissions.localhost:3475" localhost:3475/admin` returns a 404;
  - `localhost:3475/` is still the main site.
- [ ] **Step 3:** Commit: `feat(commissions): host routing`.

### Task 6: Port the landing page

**Files:**
- Create: `app/(commissions)/c/ui/` (from the lab's `cine.tsx`, `cine2.tsx` Products/OrderRoom/Footer, `scenes.tsx` Pat, `kit.tsx` hooks, `links.tsx`, plus their CSS). Make `app/(commissions)/c/page.tsx` real.

**Interfaces:**
- Consumes: `getConfig()`. Prices, extras and product copy come from config, passed from the server page as props.
- Produces: `/c` renders the same as `/lab/commissions/studio`: nav, hero, models, process, products, ordering demo, reviews (static placeholder data stays), ask me (FAQ from config), footer.
- [ ] **Step 1:** Copy the files, then delete the dead `scenes.tsx` pieces (only `Pat` is used). Fix the class collisions noted in the handoff (`.flip`, `.stars`, `.ticket`, `.stage`).
- [ ] **Step 2:** Verify with Playwright: screenshot `/c` and `/lab/commissions/studio` at 1440×900 at 5 scroll points. They must look the same, with no page errors.
- [ ] **Step 3:** Commit: `feat(commissions): landing page`.

### Task 7: Drafts and the live configurator

**Files:**
- Create: `app/lib/commissions/drafts.ts`, `app/api/c/draft/route.ts`, `app/(commissions)/c/ui/FieldInput.tsx`
- Modify: the ported `Configurator` / `StepBody`, so they render `TypeConfig.steps` generically

**Interfaces:**
- Consumes: `canReach`, `priceLines` and `validateDraft` (Task 2); `getClient` (Task 4); `/api/c/booth` (Task 3).
- Produces:
  - `GET` and `PUT /api/c/draft`. Signed in only. One draft per client, in `reokiy:commissions:drafts`, keyed by the Discord id. Autosave is debounced to 800 ms.
  - `FieldInput({ field, value, onChange, readOnly })` renders each `kind` with its `look`, using the mockup's styles: the qty stepper, ratio tiles, cast chips, tall seg, grid2 checkboxes, link with card, links list with ✕, slots in the local timezone.
  - A "need it by" date earlier than `estimateDays` shows a warning that suggests skip the line (spec "Price").
  - "skip, let me do it" and `?type=` open the configurator. When signed out, the first step asks to sign in with Discord (spec "Entry").
- [ ] **Step 1:** Implement it.
- [ ] **Step 2:** Verify with Playwright on dev:safe, signed in as the dev client:
  - fill a photo set and an avatar edit;
  - reload, and the draft is still there;
  - the rail locks match `canReach`;
  - a booth link in the idea shows in the edit's assets;
  - the summary total matches the Task 2 numbers.
- [ ] **Step 3:** Commit: `feat(commissions): live configurator with drafts`.

### Task 8: Sending, capacity, gates and waitlist

**Files:**
- Create: `app/lib/commissions/queue.ts`, `queue.test.ts`, `app/api/c/order/route.ts` (POST send), `app/api/c/waitlist/route.ts`, `app/(commissions)/c/ui/Gate.tsx`

**Interfaces:**
- Produces:
  - `canOrder(cfg, state: { activeCount, clientActive, banned: {until: number|null}|null, open: boolean }): 'ok'|'closed'|'full'|'banned'|'limit'` (pure).
  - `submitOrder(clientId, draft): Promise<{ ok: true, id: string, number: number, waitlisted: false } | { ok: true, waitlisted: true, place: number } | { ok: false, error }>`. In order, it:
    1. validates;
    2. prices on the server, with booth cents from Task 3;
    3. takes `lock('slots', 10)`;
    4. counts the orders in `active` statuses, where quotes waiting for acceptance don't count;
    5. creates the order with `incr('reokiy:commissions:seq')`. Order numbers start at 43, to match the mockup.
  - `Order = { id, number, clientId, client: {name, avatar}, type, draft, lines: Line[], totalCents, status, quote?: {cents, state: 'sent'|'accepted'|'declined'}, payments: { deposit: Pay, rest: Pay }, thread: Msg[], previews: Preview[], rounds, delivery?: { codeId }, createdAt, events: Ev[], skipLine: boolean }`
  - Queue order: skip-the-line orders that haven't started come first, keeping their own order between them. Everything else is first in, first out.
  - `estimateDays(cfg, orders: Order[], type: string, ahead: number): number`. Manual per type, or automatic: the average days from creation to the first `finished` status over the last 10 finished orders of that type, times (`ahead` + 1). Defaults to 7 with no history. Shown on the gate, the sent screen and the popup.
  - `joinWaitlist(clientId)` and `leaveWaitlist(clientId)`, first in, first out, in `reokiy:commissions:waitlist`.
  - `Gate` shows closed / full / banned / limit, with the copy in the spec's "Pages not mocked yet". The main session mocks it before this task starts.
- [ ] **Step 1:** Write the tests:
  - `canOrder` covers every branch;
  - two `submitOrder` calls fired with `Promise.all` at `capacity.max - 1` active give exactly one order and one waitlisted (Review Focus 1);
  - a quote type doesn't take a slot until it's accepted;
  - a client at `perClient` gets `limit`;
  - a submitted `values.price` changes nothing (Review Focus 2).
- [ ] **Step 2:** Fail, implement, pass. Then a Playwright run: with capacity set to 1 in `data/commissions/config.json`, send one order as dev-client, then open as `?as=other`. The gate shows "full", and joining the waitlist shows place 1.
- [ ] **Step 3:** Commit: `feat(commissions): sending, capacity and waitlist`.

### Task 9: Discount codes

**Files:**
- Modify: `app/lib/codes.ts`, `app/api/admin/codes/route.ts`, `app/api/admin/codes/[id]/route.ts`, `app/(legacy)/admin/classic/codes/page.tsx`, `app/(site)/components/RedeemPopup.tsx`, `app/(legacy)/redeem/RedeemClient.tsx`, `app/lib/commissions/queue.ts`
- Create: `app/lib/commissions/discount.test.ts`

**Interfaces:**
- Produces:
  - `RewardType` gains `'discount'`.
  - `RedeemCode` gains `discount?: { cents?: number, percent?: number, type?: string }`.
  - `previewDiscount(code, typeKey, subtotalCents): Promise<{ ok: true, line: Line } | { ok: false, error: 'unknown'|'used'|'wrong_type' }>`
  - `consumeCode(id): Promise<boolean>`: atomic, under `lock('code:'+id)`. `submitOrder` calls it last and adds the `code X` line.
  - The public redeem route answers a discount code with "use it on commissions.reokiy.com" and doesn't consume it.
- [ ] **Step 1:** Write the tests:
  - percent and cents math, with the discount never taking the total below 0;
  - a wrong type gives `wrong_type`;
  - two concurrent `consumeCode` calls on a `maxUses: 1` code give `[true, false]` (Review Focus 5).
- [ ] **Step 2:** Fail, implement, pass. The classic codes editor gets a "commission discount" kind with its fields.
- [ ] **Step 3:** Commit: `feat(codes): commission discount kind`.

### Task 10: Private files, references and watermarked previews

**Files:**
- Create: `app/lib/commissions/files.ts`, `files.test.ts`, `app/api/c/files/[id]/route.ts`, `app/api/c/refs/route.ts`

**Interfaces:**
- Produces:
  - `putPrivate(buf, contentType, owner: { orderId?: string, clientId: string }): Promise<string>` returns a file id. It uses Blob `access: 'private'`, or `data/commissions/files/` when `BLOB_READ_WRITE_TOKEN` is unset. Metadata lives in `reokiy:commissions:files`.
  - `GET /api/c/files/[id]` streams the file only to its client, or to an admin with the commissions permission. Anyone else gets a 404.
  - `POST /api/c/refs`: images only (jpg, png, webp), at most 10 MB, at most 8 per draft.
  - `watermark(buf, round: number): Promise<Buffer>`:
    - sharp resizes it to 1600 px wide, as jpeg quality 62;
    - it composites the logo `public/images/logo-1024.webp`, scattered with the same seeded jittered grid as `scatter()` in `orderpop.tsx` (48 marks, 8 columns), plus the center seal "preview · round N".
- [ ] **Step 1:** Write the tests:
  - `watermark` returns a jpeg no wider than 1600;
  - the same round gives the same bytes;
  - a different round gives different bytes.
- [ ] **Step 2:** Fail, implement, pass. Check by hand that a reference from dev-client gives a 404 for `?as=other`.
- [ ] **Step 3:** Commit: `feat(commissions): private files and watermark`.

### Task 11: The order popup, live

**Files:**
- Create: `app/lib/commissions/orders.ts`, `app/api/c/orders/[id]/route.ts` (GET), `app/api/c/orders/[id]/{paid,message,preview,cancel,edit,redeem}/route.ts`
- Modify: the ported `OrderPopup`, and the nav pill

**Interfaces:**
- Produces:
  - `getOrder(id)`, `listOrders(filter?)`, `patchOrder(id, fn: (o: Order) => Order)` (under `lock('order:'+id)`), `addMessage(id, msg)`, and `seen(id, clientId): Ev[]`, which returns the events since the last visit and marks them seen.
  - The popup GETs the order. The `news` it plays are the events returned by `seen`, mapped to the status `act`.
  - Client actions:
    - "i've paid": notifies the owner.
    - Accept or decline a quote: accepting takes a slot with `claimSlot`, or joins the waitlist when full.
    - Message.
    - Love or changes, with pins. From round 3, the client must accept `roundCents`.
    - Edit: only while the status is the first one.
    - Cancel: only before the deposit.
    - Redeem the delivery code: only by the client it's bound to.
  - The nav pill shows `#<number>` with the unread count for the signed-in client's latest open order.
- [ ] **Step 1:** Implement it.
- [ ] **Step 2:** Verify with Playwright:
  - dev-client opens its order and every tab renders;
  - `?as=other` opening `/api/c/orders/<id>` gets a 404 (Review Focus 4);
  - "i've paid" appears in the admin API from Task 13. Check this after Task 13, in Task 15.
- [ ] **Step 3:** Commit: `feat(commissions): live order popup`.

### Task 12: Notifications

**Files:**
- Create: `app/lib/commissions/notify.ts`, `public/commissions-sw.js`, `app/api/c/push/route.ts`

**Interfaces:**
- Produces:
  - `notifyClient(order, { title, body, act? })`. It:
    1. appends an `Ev` to the order;
    2. sends Web Push to every subscription of the client, in `reokiy:commissions:push`, a hash keyed by the client id holding `PushSub[]`;
    3. pushes `{ clientId, text, orderId }` to the list `reokiy:commissions:dmq`, for the phase 2 bot.
  - `sendPush(sub, { title, body, url })` is a generic sender. Take the VAPID setup from `fansly-notify.ts` (a 404 or 410 removes the subscription).
  - The service worker is a copy of `fansly-sw.js` with the commissions title and icon. The popup offers "get updates" after sending.
- [ ] **Step 1:** Implement it. Verify by moving an order with the Task 13 API in dev:safe, which needs the VAPID keys. Check the event shows on the popup and the push arrives in a Playwright context that granted notifications.
- [ ] **Step 2:** Commit: `feat(commissions): order notifications and push`.

### Task 13: Admin permission and admin API

**Files:**
- Modify: `app/lib/users.ts` (`PERMISSIONS` gains `'commissions'`), `app/(legacy)/admin/classic/users/page.tsx`, `app/(legacy)/admin/classic/components/AdminSidebar.tsx`, `proxy.ts` (`hasAccess` lets a commissions-only user into `/admin/commissions`), `app/lib/audit.ts` (`commission.*` actions), `app/lib/events.ts` and the console `Feed` (`commission` kind)
- Create: `app/lib/commissions/can.ts`, `app/api/admin/commissions/{board,orders/[id],config,waitlist,drafts}/route.ts`

**Interfaces:**
- Produces:
  - `canCommissions(s: SessionPayload): boolean` is true for root, `'all'`, `owner`, or `commissions`.
  - Every admin route: `getSession`, then 401 if `!s || s.setup`, 403 if `!canCommissions`, plus `dynamic = 'force-dynamic'` and `no-store`.
  - `PATCH /api/admin/commissions/orders/[id]` takes `{ op: 'move'|'pay'|'price'|'quote'|'message'|'preview'|'deliver'|'ban'|'note'|'cancel', ... }`:
    - every op writes an audit entry;
    - `move`, `pay`, `quote`, `message`, `preview` and `deliver` call `notifyClient`;
    - `deliver` creates a `link` code bound to the client id, with `maxUses: 1`.
  - `GET /board` returns the shop sign (open, used out of max, waitlist count, bot state `'offline'` in phase 1) and the orders grouped by status.
- [ ] **Step 1:** Implement it.
- [ ] **Step 2:** Verify with curl on dev:safe, with an admin session: move an order, mark the deposit paid. The client's popup shows both events, and `reokiy:commissions:dmq` has 2 items in `data/commissions/`.
- [ ] **Step 3:** Commit: `feat(commissions): admin api and permission`.

### Task 14: Admin room mockup (main session only)

- [ ] The main session designs the room in the console's own style (`app/(console)/admin/console.css`): board, order, settings, people waiting, content. It's a lab page at `app/(lab)/lab/commissions/admin/`, and the owner approves it.
- [ ] Commit the mockup: `feat(lab): commissions admin mockup`. The owner's notes go into the spec under "Admin commissions area".

### Task 15: Admin room

**Files:**
- Create: `app/(console)/admin/commissions/page.tsx` and its parts in `app/(console)/admin/commissions/ui/`
- Modify: `app/(console)/admin/ui/Keys.tsx` (the commissions key gets `href: '/admin/commissions'`)

**Interfaces:**
- Consumes: the Task 13 APIs, `StepBody`/`FieldInput` (the order view reuses them, editable), and `usePoll`, `Wall`, `Mods` and `useShell` from the console shell.
- Produces: the approved mockup, wired up:
  - the board, with drag between status columns and "next step";
  - the order view;
  - the settings editors for statuses, types, steps and fields, rights, capacity, payment methods and the booth rate;
  - the waitlist and abandoned drafts;
  - the FAQ and TOS editors.
- [ ] **Step 1:** Implement it.
- [ ] **Step 2:** Verify with Playwright, running the full loop:
  1. the client sends an order;
  2. the admin moves it to "in line" and marks the deposit;
  3. the admin uploads a preview, which arrives watermarked;
  4. the client loves it;
  5. the admin delivers;
  6. the client redeems the code.

  No page errors.
- [ ] **Step 3:** Commit: `feat(commissions): admin room`.

### Task 16: TOS page and FAQ

**Files:**
- Create: `app/(commissions)/c/tos/page.tsx` (markdown from `cfg.tos` and `cfg.license`, with an index and anchors `#license`)
- Modify: "ask me" (it matches the FAQ `keys`), and the send-step terms link

The main session mocks the TOS page before this task.

- [ ] **Step 1:** Implement it. Add a minimal markdown renderer, headings, lists, links and bold only, since no markdown dependency exists.
- [ ] **Step 2:** Verify: `/c/tos#license` scrolls to the license. "ask me" with "how do i pay" answers from the FAQ.
- [ ] **Step 3:** Commit: `feat(commissions): tos and faq`.

### Task 17: Main-site change

**Files:**
- Modify: `app/(site)/components/Commissions.tsx` and `app/(site)/content/commissions.ts`
- Delete: `app/(site)/components/CommissionPopup.tsx`, `app/(site)/styles/sections/pComm.css`, and the mock `submitCommission`/`joinWaitlist` in `backend*.ts`

**Interfaces:**
- Produces: "request a slot" and "request this" call `window.open(`${COMMISSIONS_URL}/?type=${KINDS[i]}`, '_blank')` synchronously in the click handler, then play the "hands you the ticket" act as in `#links`. `COMMISSIONS_URL` is `https://commissions.reokiy.com` in production and `http://commissions.localhost:3475` in dev. `getShopStatus` reads `/api/c/status`, a new public route that returns the shop sign.
- [ ] **Step 1:** Implement it. Verify with Playwright that clicking opens a new page with the right `?type`, and that the configurator opens on that type.
- [ ] **Step 2:** Commit: `feat(site): request a slot opens the commissions site`.

### Task 18: Whole-branch check

- [ ] `npx tsx --test app/lib/commissions/`, `npx tsc --noEmit -p .`, `npm run scope` (the CSS scope check).
- [ ] `npm run prod:safe`, then run the Task 15 loop against :3476, in both themes and at 375 px width (no horizontal scroll).
- [ ] Update `docs/superpowers/HANDOFF.md`: phase 1 done, phase 2 (the bot) next, and the env vars the owner must set (Discord app, Blob token, `CLIENT_SESSION_SECRET`, the `commissions.reokiy.com` domain on Vercel).
