# Portfolio Frontend (v11 → Next.js) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved v11 portfolio mockup as the real `/` page of the Next.js app, pixel- and motion-faithful on desktop, with its own mobile version, while every existing route (admin, raffles, redeem…) keeps working untouched.

**Architecture:** Two route groups with separate root layouts: `app/(site)` (new portfolio) and `app/(legacy)` (everything that exists today, moved as-is). Each portfolio section is one client component plus one global CSS file whose selectors all hang off the section id. Placeholder copy lives in typed content files; live data goes through one typed `backend.ts` interface with a mock implementation until plan 2 (backend) lands.

**Tech Stack:** Next.js 16.2.6 App Router, React 19, TypeScript 5.8, plain CSS, Web Animations API, `requestAnimationFrame`; `playwright` (dev only) for visual review.

**Spec:** `docs/superpowers/specs/2026-11-22-portfolio-redesign-design.md` (read §5–§7b, §10, §11). Visual source of truth: `docs/mockups/v11.html`, served by `python -m http.server 3481 -d docs/mockups` (`.claude/launch.json` config `mockups`).

## Global Constraints

- All site copy in **English**. Anchors: `#home #avatars #journey #collabs #stats #commissions #raffles #music #links`, in that order.
- Visual changes vs `v11.html` are **not allowed** without the user's explicit approval (spec §10.1). Allowed: mascot captions only visible with `?mockup`; dashed capsules stay as mascot placeholders at the same size and position.
- Fonts: Gabarito 500/700/900 (display), Onest 400/500/600 (body), via `next/font/google`.
- Tokens copied verbatim from the mockup `:root` and `:root[data-theme=light]` (spec §5 table). Dark is default; `data-theme` on `<html>`; localStorage key `rk-theme`; theme switch uses `document.startViewTransition` with a circle clip from the click point, 700 ms, `cubic-bezier(.76,0,.24,1)`.
- Always-dark sections (`#journey`, `#music`) redefine `--ink`/`--milk` locally, as in the mockup.
- Age gate: localStorage `rk-age` = timestamp (ms), cookie `rk_age=1; max-age=2592000; path=/; SameSite=Lax`, valid 30 days, `?gate` forces it.
- Nav glide: eased cubic in-out, duration `clamp(600 + |Δy|/innerHeight·110, 600, 1500)` ms, cancelled by wheel/touch; heading bump on arrival; active link = section containing the viewport centre.
- Every selector in `app/(site)/styles/sections/<name>.css` starts with `#<name>` (or the popup's dialog id). Shared tokens/utilities only in `app/(site)/styles/base.css`.
- No new runtime dependencies. Project convention: no unit tests; verification = type check, build, scope check, layout scan and the visual review below. One commit per finished task.
- Discord user id `1152931582567526431` (Lanyard); pfp fallback `/images/logo.png`.
- Subagents: Sonnet only, max 2 at once (implementer + visual reviewer).

## Review Focus

1. **Small desktop heights (1280×720)**: no text overlaps or off-screen text. `tools/layout-scan.js` must report 0 issues at every checkpoint (owned by Task 1, run in every task).
2. **Theme switched mid-scroll or mid-animation**: always-dark sections stay dark, light-theme text keeps contrast (popup titles use `--cherry` in light). Visual check runs both themes (Task 1 script, every task).
3. **Jumping via nav or resizing while inside a pinned section**: state is recomputed from scroll position only, nothing stays half-animated (Tasks 6, 7, 8: checkpoint list includes a nav jump into the middle of the section).
4. **Storage or network unavailable** (private mode, Lanyard down): age gate shows each visit without crashing, theme falls back to system, pfp falls back to logo, presence hidden (Tasks 2, 3, 4, 13: each wraps storage/fetch in try/catch and the visual script runs once with `--offline`).
5. **`prefers-reduced-motion`**: no physics, no Ken Burns, no gags; pinned sections show their final state (Task 15, checked with the script's `--reduced` flag).

---

## File Structure

```
app/
  (legacy)/layout.tsx            ← current app/layout.tsx, moved unchanged
  (legacy)/{admin,aboutme,forreo,lets-fix-this,maintenance,raffles,redeem}/  ← moved unchanged
  (legacy)/not-found.tsx         ← moved
  api/, robots.ts, sitemap.ts    ← stay where they are
  (site)/layout.tsx              ← html/body, fonts, theme no-flash script, metadata
  (site)/page.tsx                ← server: reads rk_age cookie, bg images, live state → <Portfolio/>
  (site)/Portfolio.tsx           ← client root: gate, loader, nav, sections, popups
  (site)/styles/base.css         ← tokens, reset, .glass, .split, .m capsule, shared bits
  (site)/styles/sections/*.css   ← one per section/popup, id-scoped
  (site)/components/             ← AgeGate, Loader, Nav, ThemeToggle, MascotSlot, Chibi, Hero, Family,
                                    Journey, Collabs, Stats, Commissions, Raffles, Music, Links,
                                    Popup, RafflePopup, RedeemPopup, CommissionPopup, RhythmBreakers
  (site)/lib/motion.ts           ← wait, anim, confetti, dust, glideTo, reducedMotion
  (site)/lib/useScrollProgress.ts
  (site)/lib/useMockupMode.ts
  (site)/lib/backend.ts          ← typed interface + live/mock switch
  (site)/lib/backend.mock.ts
  (site)/content/{family,journey,collabs,stats,commissions,links,songs}.ts
tools/visual-check.mjs           ← playwright: mockup vs app screenshots + layout scan
tools/layout-scan.js             ← overlap/off-screen scanner (from the QA pass)
tools/css-scope.mjs              ← enforces id-scoped selectors
docs/visual-check/<task>/        ← screenshot pairs (gitignored)
```

---

### Task 0: Branch and route groups

**Files:**
- Move: `app/layout.tsx` → `app/(legacy)/layout.tsx`; `app/{admin,aboutme,forreo,lets-fix-this,maintenance,raffles,redeem}` → `app/(legacy)/…`; `app/not-found.tsx`, `app/HomeClient.tsx`, `app/components`, `app/hooks`, `app/lib` stay in place (imports keep working)
- Create: `app/(site)/layout.tsx`, `app/(site)/page.tsx` (temporary "portfolio" text)
- Modify: `.gitignore` (add `docs/visual-check/`, `docs/mockups/*` except `v11.html` and the assets it references)

**Interfaces:**
- Produces: route `/` served by `(site)`; every legacy URL unchanged.

- [ ] **Step 1:** `git switch -c portfolio-redesign`
- [ ] **Step 2:** Move the files with `git mv`; fix only relative imports that break (`./globals.css` → `../globals.css`, `./components/…` → `../components/…`).
- [ ] **Step 3:** Create the minimal `(site)` layout (own `<html lang="en">`/`<body>`) and page.
- [ ] **Step 4:** Run `npx tsc --noEmit` and `npm run build`. Expected: both pass; build output lists `/`, `/admin`, `/raffles`, `/redeem`, `/aboutme`.
- [ ] **Step 5:** `npm run dev`, open `/admin`, `/raffles`, `/redeem`: they render exactly as on `main`.
- [ ] **Step 6:** Commit `feat: split app into (site) and (legacy) route groups` including `docs/mockups/v11.html`, its assets (`bg1-7.jpg`, `s_bg1-7.jpg`, `hero-a.jpg`, `hero-b.jpg`, `logo.png`, `audio/1-4.mp3`) and the spec.

### Task 1: Review tooling

**Files:**
- Create: `tools/layout-scan.js`, `tools/visual-check.mjs`, `tools/css-scope.mjs`
- Modify: `package.json` (devDependency `playwright`, scripts `"visual": "node tools/visual-check.mjs"`, `"scope": "node tools/css-scope.mjs"`)

**Interfaces:**
- Produces:
  - `node tools/visual-check.mjs --section <id|all> [--theme dark|light|both] [--offline] [--reduced] [--out docs/visual-check/<name>]`: for each checkpoint, at 1440×900 and 1280×720, screenshots `mockup.png` (http://localhost:3481/v11.html?mockup) and `app.png` (http://localhost:3000/?mockup), sets `rk-age` first so the gate is skipped, runs `layout-scan.js` on the app page and writes `report.json` `{checkpoint, viewport, theme, issues: string[]}[]`. Exit code 1 if any `issues`.
  - Checkpoints (shared by both pages): `home@end-of-story`, `avatars@closed`, `avatars@sheet0…5`, `journey@0.08/0.22/0.5/0.95`, `journey@navjump`, `collabs@0.3/0.6/0.95`, `stats@0.1/0.35/0.6/0.85`, `stats@navjump`, `commissions@0`, `commissions@tag2`, `raffles@0`, `raffles@popup-confirm`, `music@0`, `links@0`, `popup-redeem@gift`, `popup-comm@form`, `gate`.
  - `layout-scan.js` exports `scan(): string[]`. Port the clip-aware scanner from the QA pass: text leaf elements, skip `.m .act` captions, `.knock`, `.hang`, the 3D card's back face, the nav, giant decorative type (`.big .yr .g18 .bigword`); report `OFFX <text>` and `OVER "<a>" x "<b>"` (overlap > 4 px both axes, using rects clipped by `overflow`/`clip-path` ancestors).
  - `css-scope.mjs`: fails if any selector in `app/(site)/styles/sections/<name>.css` does not start with `#<name>` (popups: `#pRaffle`, `#pRedeem`, `#pComm`; `@keyframes` names must be prefixed `<name>-`).

- [ ] **Step 1:** Write the three tools.
- [ ] **Step 2:** Run `npm run visual -- --section all` with the mockup server and dev server running. Expected: `mockup.png` files exist for every checkpoint; app checkpoints fail (no sections yet), which proves the script detects missing content.
- [ ] **Step 3:** Run the scanner against the mockup only (`--self-test` flag that scans mockup pages). Expected: 0 issues (spec §11 state).
- [ ] **Step 4:** Commit `chore: add visual review and layout scan tooling`.

### Task 2: Foundation — tokens, theme, nav, motion lib, mascot slot

**Files:**
- Create: `app/(site)/styles/base.css`, `app/(site)/styles/sections/nav.css`, `components/{Nav,ThemeToggle,MascotSlot}.tsx`, `lib/{motion.ts,useScrollProgress.ts,useMockupMode.ts}`, `Portfolio.tsx` (empty sections with ids and min-heights from the mockup)
- Modify: `app/(site)/layout.tsx` (fonts, inline no-flash theme script reading `rk-theme` then `prefers-color-scheme`)

**Interfaces:**
- Produces:
  - `wait(ms: number): Promise<void>`; `anim(el: Element, kf: Keyframe[], o?: KeyframeAnimationOptions): Promise<void>` (default `fill:'forwards'`); `confetti(host: HTMLElement, x: number, y: number, n = 26): void`; `dust(host: HTMLElement, x: number, y: number, n = 9): void`; `glideTo(target: HTMLElement): void`; `reducedMotion(): boolean`.
  - `useScrollProgress(ref: RefObject<HTMLElement>): number`: 0..1 over `offsetHeight - innerHeight`, rAF-throttled, recomputed on resize.
  - `useMockupMode(): boolean`: true when the URL has `?mockup`.
  - `<MascotSlot id: string; w: number; h: number; caption?: string; label?: string; className?: string; style?: CSSProperties; bodyRef?: Ref<HTMLDivElement>; captionRef?: Ref<HTMLDivElement>/>` renders `.m > .body + .act` exactly like the mockup; `.act` only renders in mockup mode.
  - `<ThemeToggle/>` inside `<Nav/>`.
- Source in mockup: CSS `NAV`, `v10: LIGHT THEME`, `v11: anchor nav`, `v11: shared section bits`, `:root`; JS `THEME`, `v11 → nav`.

- [ ] **Step 1:** Port tokens, reset, `.glass`, `.split` reveal, `.m` capsule, `.kick`, `.sh2`, `.btnp`, `.wcap`, keyframes shared by several sections into `base.css`.
- [ ] **Step 2:** Implement nav (links, glide, active state, arrival bump) and theme toggle.
- [ ] **Step 3:** `npx tsc --noEmit && npm run build && npm run scope`. Expected: pass.
- [ ] **Step 4:** `npm run visual -- --section nav --theme both`. Expected: nav pixel-matches in both themes; theme toggle circle reveal recorded in a manual check; 0 scan issues.
- [ ] **Step 5:** Commit `feat(site): tokens, theme toggle, nav glide, motion helpers`.

### Task 3: Age gate and loader

**Files:** Create `components/{AgeGate,Loader}.tsx`, `styles/sections/{gate,loader}.css`; modify `page.tsx` (read `rk_age` cookie via `cookies()`; pass `gated: boolean`), `Portfolio.tsx`.

**Interfaces:**
- Consumes: `anim`, `wait`.
- Produces: `<AgeGate onPass={() => void}/>`; `<Loader onDone={() => void} heroTitle: RefObject<HTMLElement> heroPanel: RefObject<HTMLElement>/>` (counter 00→100, letter drop, sheet shrinks into the hero panel FLIP, word travels into `#htitle`).
- Copy (verbatim): "hold up ✋", "This place is 18+ only.", "Lewd elf content ahead. Are you old enough to come in?", "yes, I’m 18+ ♡", "no, get me out", "We’ll remember your answer on this device for 30 days.", "bye bye ♡", "Come back when you’re older. She’ll wait (not really).", loader hint "loading her world…".
- "no" redirects to `https://www.google.com` after 1.6 s. Below 700 px the gate hides the mascot slot.

- [ ] **Step 1:** Implement gate (storage writes wrapped in try/catch) and loader.
- [ ] **Step 2:** `npx tsc --noEmit && npm run build && npm run scope` → pass.
- [ ] **Step 3:** `npm run visual -- --section gate --theme both` and `--offline` → match, 0 issues; with cookie set, server HTML contains no gate markup.
- [ ] **Step 4:** Commit `feat(site): age gate and loader`.

### Task 4: Hero

**Files:** Create `components/Hero.tsx`, `styles/sections/home.css`; modify `page.tsx` (pass `getBackgroundImages()` and Fansly live state).

**Interfaces:**
- Consumes: `useDiscord()` from `app/hooks/useDiscord.ts` (`avatarUrl`, `data.discord_status`), `MascotSlot`, motion helpers.
- Produces: `heroStart(): Promise<void>` exposed via ref for the story bar replay.
- Behaviour from mockup: Ken Burns carousel (pause hidden slides), glass panel with cursor glare and parallax, jelly letters, pfp **behind** the name (rises `translateY(-34%) scale(1.12) rotate(-6deg)` on hover, status ring colour online `#3ba55d` / idle `#faa61a` / dnd `#ed4245` / else `#747f8d`), headpats (hand cursor, rub side to side > 18 px per direction change or click = pat, hearts, counter "♡ N headpat(s)", ≥10 "she’s melting"), throwable stickers without `backdrop-filter`, mascot choreography with landing `lx = min(ex+150, heroWidth*.5 - W/2)`, story bar.
- Source: CSS `HERO`, `v7: HERO extras`, `v11: Discord pfp…`, `v11b` pfbig rules, headpats rules; JS `HERO`, `v7 helpers`, mascot choreography, `HEADPATS`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** type check, build, scope → pass.
- [ ] **Step 3:** `npm run visual -- --section home --theme both` and `--offline` (pfp = logo) → match, 0 issues; measure ≥ 55 fps over 5 s of idle hero with the Performance panel (record in the commit body).
- [ ] **Step 4:** Commit `feat(site): hero`.

### Task 5: Family strips, sheets and chibis

**Files:** Create `components/{Family,Chibi}.tsx`, `styles/sections/avatars.css`, `content/family.ts`.

**Interfaces:**
- Produces: `type Personality = 'sit'|'lie'|'fall'|'peek'|'run'|'hang'`; `interface FamilyMember { name: string; color: 'straw'|'lilac'|'amber'|'dusk'|'rose'; height: string; age: string; likes: string; story: string; photos: string[]; personality: Personality; habit: string }`; `<Chibi name personality onPoke?/>` (host = info box for sit/fall/run/hang, photo grid for lie/peek).
- Content (placeholder, from mockup): Airi straw sit "sits on everything"; Mira lilac lie "naps on the photos. always."; Noa amber fall "falls in. trips. gets up. repeat."; Yuki dusk peek "too shy to come out"; Rin rose run "has the zoomies"; Hana rose hang "hangs off ledges for fun".
- Must include the §11 fixes: sheet info box auto width, `the family` chip as a pill (not the vinyl label), names at `top:150px`, chip and `No.0x` hidden while a sheet is open, sheet `row-gap: clamp(56px,11vh,96px)`.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** type check, build, scope → pass.
- [ ] **Step 3:** `npm run visual -- --section avatars --theme both` (closed + 6 sheets) → match, 0 issues.
- [ ] **Step 4:** Commit `feat(site): family strips, sheets and chibis`.

### Task 6: Journey (Unity "Load Game")

**Files:** Create `components/Journey.tsx`, `styles/sections/journey.css`, `content/journey.ts`.

**Interfaces:**
- Consumes: `useScrollProgress`, `MascotSlot`, `anim`, `wait`.
- Produces: `interface SaveSlot { title: string; date: string; level: number; image: string; stats: [string, string][]; achievements: string[]; corrupted?: boolean; respawn: string }`.
- Behaviour: 700vh pinned; active save = `floor(p * saves.length)`; clicking a save glides to `(i + .5) / n`; each load = loading bar (550 ms, 900 ms if corrupted) with tips, screenshot, stats, achievements in 160 ms steps, beam + respawn; corrupted save glitch → error text (verbatim from mockup) → BONK smack after 1.8 s → fixed. A newer load cancels an older one (token).

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** type check, build, scope → pass.
- [ ] **Step 3:** `npm run visual -- --section journey --theme both` incl. `navjump` → match, 0 issues.
- [ ] **Step 4:** Commit `feat(site): journey load-game section`.

### Task 7: Collabs

**Files:** Create `components/Collabs.tsx`, `styles/sections/collabs.css`, `content/collabs.ts`.

**Interfaces:** `interface Collaborator { name: string; handle: string; kind: string; avatar: string; links: { label: string; href: string }[] }` (24 placeholders from the mockup). 420vh pinned, 5 phases, glass hover tip, BONK at the end.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** `npm run visual -- --section collabs --theme both` → match, 0 issues. **Step 4:** Commit `feat(site): collabs`.

### Task 8: Stats

**Files:** Create `components/{Stats,Odometer}.tsx`, `styles/sections/stats.css`, `content/stats.ts`.

**Interfaces:** `interface StatStep { name: string; bg: string; items: { label: string; value: number; decimals?: number; suffix?: string; deltaPct: number }[] }`; `<Odometer value decimals suffix/>` (digit columns, `line-height:1`, `1em` cells); a negative `deltaPct` triggers the pout-and-throw gag once per pass with "we don't talk about that one". 560vh pinned, tilted marquee tinted per step.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** `npm run visual -- --section stats --theme both` incl. `navjump` → digits visible (not "●k"), match, 0 issues. **Step 4:** Commit `feat(site): stats`.

### Task 9: Backend interface (mock) and popup base

**Files:** Create `lib/backend.ts`, `lib/backend.mock.ts`, `components/Popup.tsx`, `styles/sections/popup.css` (shared `#pRaffle,#pRedeem,#pComm` rules).

**Interfaces:**
- Produces (exact):
```ts
export interface RaffleView { id: string; prize: string; endsAt: string; entries: number; winners: { name: string; prize: string; month: string }[] }
export interface RaffleSession { user: { id: string; username: string; avatarUrl: string } | null; inServer: boolean; entered: boolean; entryNumber?: number }
export type EnterResult = { ok: true; entryNumber: number } | { ok: false; error: 'unauthenticated' | 'not_in_server' | 'already_entered' | 'ended' }
export interface ShopStatus { open: boolean; slotsTotal: number; slotsLeft: number; working: number; queued: number }
export interface CommissionRequest { tier: string; idea: string; references: string[]; discord: string; neededBy?: string; adult: true }
export type CommissionResult = { ok: true; number: number; position: number } | { ok: false; error: string }
export interface Backend {
  getActiveRaffle(): Promise<RaffleView | null>
  discordLoginUrl(returnTo: string): string
  getRaffleSession(): Promise<RaffleSession>
  enterRaffle(id: string): Promise<EnterResult>
  getShopStatus(): Promise<ShopStatus>
  submitCommission(r: CommissionRequest): Promise<CommissionResult>
  joinWaitlist(discord: string): Promise<{ ok: boolean }>
  redeem(code: string): Promise<Response>   // existing POST /api/redeem
}
export const backend: Backend  // mock unless process.env.NEXT_PUBLIC_BACKEND === 'live'
```
  - Mock values = mockup values (318 entries, ends in 2 d 14 h 33 m 8 s from load, 3 working, 4 queued, 2 of 5 slots, next request #0043 position 5).
  - `<Popup id open onClose origin: HTMLElement | null>`: native `<dialog>`, scales from `origin` centre (520 ms, `cubic-bezier(.34,1.56,.64,1)`), close on ✕/Esc/backdrop (220 ms), peeking mini mascot slot on the top edge (hidden < 600 px), steps API `step(name)`.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** temporary test button opens an empty popup; Esc, ✕ and backdrop close it; focus returns to the button. **Step 4:** Commit `feat(site): backend interface with mock and popup base`.

### Task 10: Commissions section and request popup

**Files:** Create `components/{Commissions,CommissionPopup}.tsx`, `styles/sections/{commissions,pComm}.css`, `content/commissions.ts`.

**Interfaces:**
- Consumes: `backend.getShopStatus`, `backend.submitCommission`, `backend.joinWaitlist`, `Popup`.
- Produces: `interface CommissionTier { name: string; price: number; blurb: string; includes: string[] }` (Photo set 25, Avatar edit 40, Custom video 60; includes verbatim from mockup).
- Behaviour: sign flips by click and reflects `open`; tags swing on hover; selecting a tag **reprints the receipt** with the tier (no drawer); bell gag (5th ring yeet, 4.2 s later falls on her head); receipt "request a slot →"/"request this →" opens the popup preselecting the tier; closed shop → waitlist step; submit → stapled slip, queue counter +1. Layout per §11 fixes (sign under title left of receipt, tags `right:46vw`, bell `50vw`, mascot `55vw`).

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** `npm run visual -- --section commissions --theme both` (incl. `tag2`, `popup-comm@form`) → match, 0 issues; submitting with an empty idea shows the native required message. **Step 4:** Commit `feat(site): commissions shop and request popup`.

### Task 11: Raffles section, raffle popup, redeem popup

**Files:** Create `components/{Raffles,CapsuleMachine,RafflePopup,RedeemPopup}.tsx`, `styles/sections/{raffles,pRaffle,pRedeem}.css`.

**Interfaces:**
- Consumes: `backend.*` raffle methods, `backend.redeem`, `Popup`, `confetti`.
- Behaviour: dome physics (14 capsules, gravity .45, restitution ~.55, pairwise collisions) only while visible; crank → capsule out of chute → "You're in! ♡" ticket; 3rd turn → shake gag and spill, refill after ~6 s; countdown from `endsAt`; winners row. "enter the raffle" opens the raffle popup: login → checking → (out → re-check) → confirm → done/already. Redeem field and the links ticket open the redeem popup: code (≥4 chars or shake + message) → gift box → reward. Reward rendering must use the real `/api/redeem` response fields (`rewardType`, `rewardContent`, `rewardTitle`, gift/scratch options); scratch cards may link to `/redeem?code=` for now.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** `npm run visual -- --section raffles --theme both` (incl. `popup-confirm`, `popup-redeem@gift`) → match, 0 issues; a real code created in `/admin/codes` redeems through the popup. **Step 4:** Commit `feat(site): raffles machine and popups`.

### Task 12: Music

**Files:** Create `components/{Music,Turntable,Visualizer}.tsx`, `styles/sections/music.css`, `content/songs.ts`.

**Interfaces:** Consumes `/api/songs` (track list) with `content/songs.ts` covers/titles; Web Audio `AnalyserNode` for bars + waveform; sleeves on the left edge; load sequence (sleeve out, disc out, arc, bounce); tonearm rest -8°, 20→28° with progress; climb gag (two fails, ride, speed-up with `playbackRate`, wall splat). Mascot at `right:3vw; bottom:calc(5vh + 56px)` (§11). Always-dark tokens.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** `npm run visual -- --section music --theme both` → match, 0 issues; audio plays, pauses, visualiser moves. **Step 4:** Commit `feat(site): music turntable`.

### Task 13: Links

**Files:** Create `components/Links.tsx`, `styles/sections/links.css`, `content/links.ts`.

**Interfaces:**
- Consumes: `useDiscord()` (pfp, status, activities), Fansly live state from `page.tsx`, `RedeemPopup` opener.
- Produces: `interface LinkItem { key: string; label: string; sub: string; color: string; href: string; featured?: boolean; confirm?: string; mascot: string }` with the real URLs from `app/HomeClient.tsx` (discord invite, x @reoki14, bluesky @reokiy.bsky.social, fansly, ko-fi reokiy14, throne reokiy14, lovense `https://www.lovense.com/r/q8xwnc` with confirm "I partnered with Lovense. Please use this link to support me ♡").
- Behaviour: profile card, rotating presence, socials row, LIVE banner and "LIVE NOW" row when live (Fansly link goes to the live URL), brand sweep rows, inline Lovense confirm, **redeem ticket only** (no raffles ticket), mascot reactions per link.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** `npm run visual -- --section links --theme both` and `--offline` → match, 0 issues. **Step 4:** Commit `feat(site): links`.

### Task 14: Rhythm breakers

**Files:** Create `components/RhythmBreakers.tsx`, `styles/sections/breakers.css` (scoped under `#breakers` wrapper).

**Interfaces:** idle knock after 9 s without input (hidden at `bottom:-560px` when idle), nav hang once on entering `#collabs`. BONK lives in Task 7. All three disabled under reduced motion and below 768 px.

- [ ] **Step 1:** Implement. **Step 2:** type check, build, scope → pass. **Step 3:** visual run of all sections → nothing peeks at the bottom of any checkpoint. **Step 4:** Commit `feat(site): rhythm breakers`.

### Task 15: Mobile, reduced motion, final pass

**Files:** Modify every `styles/sections/*.css` (add `@media (max-width: 767px)` blocks) and components that branch on `matchMedia('(max-width: 767px)')`.

**Interfaces:** spec §10.3 and §10.4 exactly.

- [ ] **Step 1:** Implement mobile layouts (no mascot, unpinned vertical lists, stacked family cards, single-column machine/turntable/counter, full-width popups with 16 px gutters, no horizontal scroll).
- [ ] **Step 2:** Implement reduced-motion branches.
- [ ] **Step 3:** type check, build, scope → pass.
- [ ] **Step 4:** `npm run visual -- --section all --theme both` (desktop must still match), plus a 390×844 run (`--mobile`, scan only: 0 issues, `scrollWidth === innerWidth`) and `--reduced` (pinned sections show final state).
- [ ] **Step 5:** Lighthouse desktop on `/`: performance ≥ 85, accessibility ≥ 95 (record in commit body).
- [ ] **Step 6:** Commit `feat(site): mobile and reduced-motion versions`.

---

## Execution model (as requested by the user)

- One **Sonnet implementer** subagent works task by task.
- A second **Sonnet visual reviewer** runs after every task with big visual changes: Tasks 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13 and 15 (Task 14 is reviewed together with 15). Tasks 0, 1 and 9 only need the type check, build and scope check (never more than 2 agents at once). It runs `npm run visual -- --section <task's sections> --theme both`, opens every `mockup.png`/`app.png` pair and the `report.json`, and does an exhaustive side-by-side review: layout, spacing, colour, type, copy, states and motion (hover, click and scroll sequences replayed manually in the browser against the mockup). Any difference not covered by spec §10.1 exceptions is reported as **unauthorised** with the checkpoint, viewport, theme and a crop; the implementer fixes it before the next task starts.
- The coordinating session (this one) only dispatches, relays and asks the user when a difference might be a deliberate improvement.
