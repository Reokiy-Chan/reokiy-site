# Mascot Role Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In `#commissions`, `#raffles` and `#links` the mascot does the job herself, in 3 variants per section, and travels between the sections, remembering what the visitor did this visit.

**Architecture:**
- One three.js canvas already draws her into whichever registered `MascotSlot` has the largest visible area (`mascot/stage.ts` `pick()`). "Travelling" means a slot is marked `data-away` (the stage skips it) until she arrives; arrivals and exits are WAAPI moves of the slot element, which the canvas follows.
- Three small client modules carry the new state:
  - `trip.ts`: what you did this visit, in sessionStorage;
  - `bubble.ts`: one visible speech bubble;
  - `presence.ts`: arrive, leave, and whether the mascot is on at all.
- Each section calls them and `setPose`.

**Tech Stack:** Next.js 16 App Router (read `node_modules/next/dist/docs/` before Next-specific code), React 19, three.js, WAAPI/CSS, Playwright scripts for verification.

**Spec:** `docs/superpowers/specs/2026-11-24-mascot-role-design.md`

## Global Constraints

- **Mascot off.** With `prefers-reduced-motion`, or under 768 px, every section works exactly as today without her: links open directly, the machine cranks itself, tags open the popup. The same applies when the model load state is `off`.
- **Links open instantly.** `window.open` stays synchronous in the click handler; her throw plays at the same moment.
- **Cancel tokens.** Gags keep the cancel-token rule: if you scroll away, the act aborts cleanly.
- **Bubble copy.** Lowercase, English, ♡ sparingly, no em dashes.
- **Bubble size.** About 6 words, shown about 2.2 s, then it fades. One at a time, in an `aria-live="polite"` region, never covering the control in use.
- **Memory.** `sessionStorage` key `rk-trip`, forgotten when the tab closes.
- **Variant keys.** `links`, `comm`, `raffle` (3 each), via `pickVariant` in `app/(site)/mascot/variant.ts`. The `?var=links:2,comm:1,raffle:0` override must work.
- **Arrivals.** About 0.6–1.2 s after the section is half on screen. 3 arrival variants: run+skid, drop+squash, ride in.
- **Sleeping in music.** 1 time in 4 she sleeps in `#music`; `#links` starts without her, and she arrives late yawning.
- **Remembered lines.** At most one remembered line per section.
- **CSS scope.** Every selector starts with `#<id>` and keyframes are prefixed `<id>-` (`npm run scope` checks). No new dependencies, no animation libraries.
- **Production data.** Never run `npm run dev` (`.env.local` holds production Redis). Use `npm run dev:safe` (port 3475) or `npm run prod:safe` (port 3476).
- **Mockup captions.** The `?mockup` captions (`MascotSlot` `.act`) stay as they are; bubbles are separate.

## Review Focus

1. **Pop-up blocker.** A link click must open the new tab even when the act has a delay: no `await` before `window.open`. Test in Task 7.
2. **Scrolling away mid-act.** Scroll out of a section while she is cranking, stapling or throwing: the act stops, the pose returns to `idle`, and there is no stuck bubble or stuck `data-away` on return. Tests in Tasks 3 and 6.
3. **Model never loads** (load state `off`, or the GLB fails): all three sections still work, no bubble appears, and nothing waits on her. Test in Task 8.
4. **Fast nav glide across several sections.** Only the section you land in plays an arrival, it uses the `wait up ♡` line, and there are never two arrivals at once. Test in Task 3.
5. **Bubble while a popup is open.** The bubble hides while any `<dialog open>` is showing, so it never covers the form. Test in Task 2.

## Running checks

- **Server.** Start `npm run dev:safe` in the background once (port 3475); restart it only if it dies.
- **Scripts.** Live in `.superpowers/mascot-role/`. They import `open`, `ready`, `fail` from `../mascot-intro/lib.mjs` and pass the intro with the same steps as `.superpowers/mascot-intro/sections.mjs`, lines 4–9.
- **Before each commit.** Every task also runs `npx tsc --noEmit` and `npm run scope`; both must print no errors.

---

### Task 1: Trip memory

**Files:**
- Create: `app/(site)/mascot/trip.ts`
- Test: `.superpowers/mascot-role/trip.test.mjs`

**Interfaces:**
- Produces:
  - `type Trip = { commissioned?: string; rafflEntered?: boolean; won?: boolean; redeemed?: boolean; linksOpened: string[]; musicPlayed?: boolean; last?: string; sleepy?: boolean }`
  - `getTrip(): Trip`
  - `markTrip(patch: Partial<Trip>): Trip` (merges; `linksOpened` is appended and de-duplicated, never replaced)
  - `isSleepy(): boolean`: decided once per tab, true with probability 1/4, stored as `sleepy`. `?var=sleepy:1` forces true and `sleepy:0` forces false.
  - `rememberedLine(section: 'raffles' | 'links'): string | null`

  The remembered lines, in priority order (first match wins):

  | Section | Condition | Line |
  |---|---|---|
  | raffles | `commissioned` | `a commission AND luck? greedy ♡` |
  | links | `won` | `told you` |
  | links | `sleepy || musicPlayed` | `that song put me to sleep` |
  | links | `rafflEntered && !won` | `next time ♡` |
  | any | otherwise | `null` |

- No imports from React or the DOM beyond `sessionStorage`/`location`, each wrapped in try/catch so it works when storage throws.

- [ ] **Step 1: Write the failing test**

  `trip.test.mjs` shims `globalThis.sessionStorage` with a Map-backed object and `globalThis.location = { search: '' }`, then imports `../../app/(site)/mascot/trip.ts` and asserts:
  - `getTrip()` deep-equals `{ linksOpened: [] }` on empty storage.
  - `markTrip({ linksOpened: ['discord'] }); markTrip({ linksOpened: ['discord', 'kofi'] })` leaves `getTrip().linksOpened` equal to `['discord', 'kofi']`.
  - After `markTrip({ commissioned: 'photo' })`, `rememberedLine('raffles')` equals `a commission AND luck? greedy ♡`.
  - With `won: true` and `sleepy: true`, `rememberedLine('links')` equals `told you` (priority).
  - `isSleepy()` returns the same value on 10 consecutive calls.
  - With `location.search = '?var=sleepy:1'` on fresh storage, `isSleepy()` is `true`.
  - With a `sessionStorage` whose methods throw, `getTrip()` still returns `{ linksOpened: [] }`.

- [ ] **Step 2: Run it and see it fail**

  Run `node --experimental-strip-types .superpowers/mascot-role/trip.test.mjs`. Expected: an import error (module missing).

- [ ] **Step 3: Implement `app/(site)/mascot/trip.ts`**

  Use the exports listed under Interfaces.

- [ ] **Step 4: Run it and see it pass**

  Same command. Expected: `PASS`, exit code 0.

- [ ] **Step 5: Commit**

  `feat(mascot): trip memory`

---

### Task 2: Speech bubble

**Files:**
- Create: `app/(site)/mascot/bubble.ts`
- Create: `app/(site)/components/MascotBubble.tsx`
- Create: `app/(site)/styles/mascot-bubble.css` (scoped `#mbubble`)
- Modify: `app/(site)/components/MascotLayer.tsx` (render `<MascotBubble />` once)
- Test: `.superpowers/mascot-role/bubble.mjs`

**Interfaces:**
- Produces from `bubble.ts`:
  - `say(text: string, opts?: { ms?: number }): void`, with a default `ms` of 2200. A new `say` replaces the current bubble.
  - `hush(): void`
  - `onSay(cb: (b: { text: string; until: number } | null) => void): () => void`
  - In development only, `window.__say = say`.
- Behavior of `MascotBubble`:
  - It is a `div#mbubble` inside a visually-hidden-safe `aria-live="polite"` wrapper.
  - It is positioned above the slot currently shown by the stage. Read it as the slot element carrying the class `has-3d`, which the stage already toggles.
  - It is clamped inside the viewport with a 16 px margin.
  - It is hidden while `document.querySelector('dialog[open]')` exists.
  - It renders nothing while `mascotOn()` from Task 3 is false. Until Task 3 lands, use a local `matchMedia` and reduced-motion check that Task 3 replaces.

- [ ] **Step 1: Write the failing test**

  `bubble.mjs` passes the intro, scrolls to `#commissions`, waits 3 s, and calls `window.__say('hello there ♡')`. It asserts:
  - `#mbubble` is visible with that text;
  - its bounding box lies inside the viewport;
  - the box is above the top of `#cm`;
  - after 3 s it is not visible.

  It then opens the commission popup (click the first tag), calls `__say('x')`, and asserts `#mbubble` is not visible.

- [ ] **Step 2: Run it and see it fail**

  Run `node .superpowers/mascot-role/bubble.mjs`. Expected: `FAIL` (`__say` is not a function).

- [ ] **Step 3: Implement `bubble.ts`, `MascotBubble.tsx` and the CSS**

  Entry uses the `--back` curve at 320 ms; exit is a 200 ms fade.

- [ ] **Step 4: Run it and see it pass**

  Same command. Expected: `PASS`.

- [ ] **Step 5: Commit**

  `feat(mascot): visible speech bubble`

---

### Task 3: Presence: arrive, leave, sleep

**Files:**
- Create: `app/(site)/mascot/presence.ts`
- Create: `app/(site)/lib/useArrival.ts`
- Modify: `app/(site)/mascot/stage.ts` (`pick()` skips slots with `data-away`)
- Modify: `app/(site)/components/MascotBubble.tsx` (use `mascotOn`)
- Modify: `app/(site)/components/Music.tsx` (`markTrip({ musicPlayed: true })` when a song starts playing)
- Test: `.superpowers/mascot-role/presence.mjs`

**Interfaces:**
- Consumes:
  - `pickVariant` from `mascot/variant.ts`;
  - `isSleepy`, `markTrip`, `rememberedLine` from Task 1;
  - `say` from Task 2;
  - `getLoad` and `onLoad` from `mascot/progress.ts`;
  - `reducedMotion` from `lib/motion.ts`;
  - the existing nav glide (`glideTo` in `lib/motion.ts`).
- Produces:
  - From `presence.ts`:
    - `mascotOn(): boolean`, which is true only when: not reduced motion, `matchMedia('(min-width: 768px)')` matches, and `getLoad().state === 'ready'`.
    - `onMascotOn(cb: (on: boolean) => void): () => void`
  - From `useArrival.ts`:
    - `useArrival(sectionId: 'commissions' | 'raffles' | 'links', slot: RefObject<HTMLElement | null>, opts?: { exitTo?: 'left' | 'right' | 'down'; line?: () => string | null }): { here: boolean; cancel: AbortSignal | null }`
    - `here` turns true when she has arrived.
    - `cancel` is a fresh `AbortSignal` per stay, aborted when she leaves. Section acts pass it into their awaits.
- How `useArrival` behaves:
  - **Before arrival.** The slot starts with `data-away`.
  - **Arriving.**
    - When the section's visible ratio first reaches 0.5, wait a random 600–1200 ms.
    - Then play arrival variant `pickVariant('arrive-' + sectionId, 3)`:
      - 0: translateX from -60vw with a skid overshoot;
      - 1: translateY from -80vh with a squash on land;
      - 2: translateX from 60vw while sitting.
    - Remove `data-away`, set `trip.last`, and say `opts.line?.()` if it is non-null.
  - **Leaving.** When the ratio drops under 0.15, play the exit toward `exitTo` (default `right`), set `data-away`, and abort `cancel`.
  - **Nav glide.** If the glide passed through 2 or more sections to land here, only this section arrives and it says `wait up ♡`. A glide-in-progress flag is read from the module where `glideTo` lives; add an exported `isGliding(): boolean` there if it is missing.
  - **Sleeping.** With `sectionId === 'links'` and `isSleepy()`:
    - wait 4000 ms extra;
    - set pose `yawnArrive`;
    - say the remembered line;
    - `#music`'s slot holds pose `sleepTurntable` while it is the shown slot (Task 4 provides the pose).
  - **Mascot off.** When `mascotOn()` is false: no `data-away`, `here` stays false, nothing animates.

- [ ] **Step 1: Write the failing test**

  `presence.mjs` (with `?var=sleepy:0`) asserts:
  - **Arrival.** Scroll to `#raffles`: at +200 ms `#rm` has `data-away`; within 2000 ms it does not.
  - **Leaving.** Scroll back to `#commissions`: within 1500 ms `#rm` has `data-away` again.
  - **Glide.** Click the nav link `links` from `#home`: only `#lm` loses `data-away` and the bubble text is `wait up ♡`.
  - **Sleeping.** A second run with `?var=sleepy:1` scrolls to `#links`: `#lm` keeps `data-away` for at least 4000 ms, then loses it.
  - **Mid-act scroll.** Scroll away from `#raffles` 300 ms after arrival: no element keeps `data-away` inside the section you land in, after 2 s.

- [ ] **Step 2: Run it and see it fail**

  Run `node .superpowers/mascot-role/presence.mjs`. Expected: `FAIL` (no `data-away`).

- [ ] **Step 3: Implement**

  Implement `presence.ts` and `useArrival.ts`, plus the one-line `data-away` skip in `stage.ts` `pick()`. Wire `useArrival` into `Commissions.tsx`, `Raffles.tsx` and `Links.tsx`, with `line` set to `() => rememberedLine('raffles')` and `() => rememberedLine('links')` respectively. Commissions gets no line.

- [ ] **Step 4: Run it and see it pass**

  Same command. Expected: `PASS`.

- [ ] **Step 5: Commit**

  `feat(mascot): she travels between sections`

---

### Task 4: New procedural poses

**Files:**
- Modify: `app/(site)/mascot/director.ts` (extend `Pose`)
- Modify: `app/(site)/mascot/life.ts` (one procedural pose per name, same style as `leanSign` and `pressGlass`)
- Test: extend `.superpowers/mascot-intro/poses.mjs` to accept a list argument, or create `.superpowers/mascot-role/poses.mjs` that does the same for these names

**Interfaces:**
- Produces: these exact `Pose` names, which later tasks pass to `setPose`:

  | Group | Poses |
  |---|---|
  | Trip | `runSkid`, `dropSquash`, `rideIn`, `outOfBreath`, `walkOff`, `sleepTurntable`, `yawnArrive` |
  | Commissions | `takeTag`, `readTag`, `ladderDown`, `countCash`, `slamDrawer`, `staple`, `dozeCounter` |
  | Raffles | `crank`, `catchCapsule`, `openCapsule`, `magnifier`, `digDome`, `kickCrank`, `rollAway` |
  | Links | `reachRow`, `plugCord`, `paperPlane`, `footFlick`, `cheekyCover`, `blush`, `holdCup`, `backAlready`, `sitWave` |

  The descriptions to approximate are the cards in `docs/mocap/mocap-guide.md` › "Section roles". A ▶ card plays once and returns to its last frame; a 🔁 card loops.

- [ ] **Step 1: Write the failing test**

  For each name, the script calls the dev hook that sets a pose. If `window.__setPose` is missing, add it next to `__mascotLoad` in development only. It then screenshots `#cm` after 1.5 s into `.superpowers/mascot-role/shots/pose-<name>.png` and asserts no `pageerror` was logged.

- [ ] **Step 2: Run it and see it fail**

  Run `node .superpowers/mascot-role/poses.mjs`. Expected: a type or pageerror failure for an unknown pose.

- [ ] **Step 3: Implement**

  Implement the 30 poses in `life.ts` and add the names to `Pose`.

- [ ] **Step 4: Run it and check**

  Expected: `PASS`. Then build a contact sheet with ffmpeg (path in `.superpowers/sdd/2026-11-23-mascot-intro/progress.md` notes) and check by eye that no pose leaves the frame or breaks a limb.

- [ ] **Step 5: Commit**

  `feat(mascot): poses for section roles`

---

### Task 5: Commissions: she is the shopkeeper

**Files:**
- Modify: `app/(site)/components/Commissions.tsx`
- Modify: `app/(site)/styles/sections/commissions.css`
- Modify: `app/(site)/components/CommissionPopup.tsx` (accept an `origin` element: her slot)
- Test: `.superpowers/mascot-role/commissions.mjs`

**Interfaces:**
- Consumes:
  - `useArrival` (Task 3);
  - `say` (Task 2);
  - `markTrip` (Task 1);
  - `setPose` with the Task 4 names;
  - `pickVariant('comm', 3)`.
- Produces: `markTrip({ commissioned: tier.kind })` on a successful submit. This happens in the existing `onSubmitted`.

**Behavior** (only while `here && mascotOn()`; otherwise today's behavior):
- **Tag click:**
  - pose `takeTag` then `readTag`;
  - say the tier's line:

    | Tier | Line |
    |---|---|
    | photo | `ooh, a photo set ♡` |
    | edit | `wrench time` |
    | video | `lights, camera…` |

  - the tag element animates to the counter (WAAPI, 500 ms);
  - then the receipt reprints, as today.
- **"request a slot":** the popup's `origin` is her slot element `#cm`.
- **Submit:** pose `staple`.
- **Shop closed:** pose `dozeCounter` after the sign flip.
- **Bell gag:** unchanged.
- **Exit:** `exitTo: 'right'`.
- **Variant `data-v` on `#commissions`:**
  - 0: counter. She looks toward the hovered tag; reuse `pointer` in `life.update` as today.
  - 1: ladder. `#cm` sits up at the tag rail on arrival. On the first tag click: pose `ladderDown`, the slot moves down to the counter in 900 ms, then the tag act.
  - 2: cash. `#cm` sits by the register, pose `countCash` 🔁. On the first tag click: `slamDrawer`, then the tag act.
- **Cancel:** every act awaits on `cancel`; when aborted, `setPose('idle')` and `hush()`.

- [ ] **Step 1: Write the failing test**

  For each `?var=comm:N`, `N = 0..2`:
  - scroll to `#commissions` and wait for `#cm` without `data-away`;
  - click the first tag; assert `#mbubble` has the text `ooh, a photo set ♡` within 1500 ms;
  - click "request a slot"; assert the dialog's transform origin lies inside `#cm`'s rect. Compute it as `getComputedStyle(dialog).transformOrigin` plus the dialog rect;
  - close it.

  Then:
  - Submit a test request in file mode (dev:safe, so no production writes) and assert `JSON.parse(sessionStorage['rk-trip']).commissioned === 'photo'`.
  - A reduced-motion context (`reducedMotion: 'reduce'`): clicking a tag opens the popup directly and `#mbubble` never shows.

- [ ] **Step 2: Run it and see it fail**

  Run `node .superpowers/mascot-role/commissions.mjs`. Expected: `FAIL` (no bubble).

- [ ] **Step 3: Implement**

  Implement the behavior above.

- [ ] **Step 4: Run it and see it pass**

  Same command. Expected: `PASS`.

- [ ] **Step 5: Commit**

  `feat(commissions): the mascot runs the shop`

---

### Task 6: Raffles: she runs the machine

**Files:**
- Modify: `app/(site)/components/Raffles.tsx`
- Modify: `app/(site)/components/CapsuleMachine.tsx` (an imperative `crank(): Promise<HTMLElement>` that resolves with the dropped capsule element; expose it through the existing `ref`)
- Modify: `app/(site)/components/RafflePopup.tsx` and `RedeemPopup.tsx` (callbacks only)
- Modify: `app/(site)/styles/sections/raffles.css`
- Test: `.superpowers/mascot-role/raffles.mjs`

**Interfaces:**
- Consumes:
  - Tasks 1–4;
  - `pickVariant('raffle', 3)`.
- Produces:
  - `markTrip({ rafflEntered: true })` when `onEntered` fires;
  - `markTrip({ won: true })` when the visitor is listed among the winners (`raffle.winners` contains their entry);
  - `markTrip({ redeemed: true })` on a successful redeem.

**Behavior** (only while `here && mascotOn()`):
- **Entering.** After `onEntered`, show this sequence over the section:
  1. pose `crank` with `machine.crank()`;
  2. `catchCapsule` when the capsule element drops: it flies to her slot (WAAPI, 450 ms);
  3. `openCapsule` and say `#<entryNumber> ♡`.

  The popup's own confirmation stays as is.
- **"got a code?".** Pose `magnifier` while checking; then say `yay ♡` on success and `nope…` on failure.
- **Past winners.** Hovering a winner capsule plays `reachRow`.
- **Shake gag.** Unchanged.
- **Exit.** `exitTo: 'right'` with pose `rollAway`.
- **Variant `data-v` on `#raffles`:**
  - 0: hugging the machine; she cranks with `crank`.
  - 1: inside the dome. `#rm` is positioned over the dome. On enter: `digDome`; the slot moves to the chute in 700 ms, then catch and open.
  - 2: on top. `#rm` sits on the dome; she cranks with `kickCrank`; the capsule rolls to her.
- **Mascot off.** The machine cranks by itself on enter (today's behavior).

- [ ] **Step 1: Write the failing test**

  For each `?var=raffle:N`:
  - wait for arrival;
  - stub the entry in file mode, or call the `onEntered` path through the popup's test-visible step; follow the existing `RafflePopup` dev flow used in admin tests if present, otherwise route `/api/raffles/*` with `page.route` to a success JSON;
  - assert `#mbubble` matches `/^#\d+ ♡$/` within 5000 ms;
  - assert `sessionStorage['rk-trip']` contains `"rafflEntered":true`.

  Mid-act scroll: scroll away 500 ms after entering; after 2 s assert `window.__pose()` (dev getter, add it next to `__setPose`) is `'idle'` and `#mbubble` is hidden.

- [ ] **Step 2: Run it and see it fail**

  Expected: `FAIL`.

- [ ] **Step 3: Implement**

  Implement the behavior above.

- [ ] **Step 4: Run it and see it pass**

  Expected: `PASS`.

- [ ] **Step 5: Commit**

  `feat(raffles): the mascot runs the machine`

---

### Task 7: Links: she delivers you

**Files:**
- Modify: `app/(site)/components/Links.tsx`
- Modify: `app/(site)/styles/sections/links.css`
- Modify: `app/(site)/content/links.ts` (row lines)
- Test: `.superpowers/mascot-role/links.mjs`

**Interfaces:**
- Consumes:
  - Tasks 1–4;
  - `pickVariant('links', 3)`.
- Produces: `markTrip({ linksOpened: [key] })` on each click.

**Behavior** (only while `here && mascotOn()`):
- **Hover a row.** Pose `reachRow`; the row gets `translateX(-6px)` toward her (CSS on `#links .row[data-reach]`).
- **Row reactions on hover.** Add these lines to `content/links.ts` as `ROW_LINES`:

  | Row | Pose | Line |
  |---|---|---|
  | fansly | `cheekyCover` | `oh? that one ♡` |
  | lovense | `blush` | `…don't look at me` |
  | discord | `reachRow` | `come say hi` |
  | ko-fi | `holdCup` | `a coffee for me?` |
  | throne | `reachRow` | `the wishlist ♡` |

- **Click.**
  - `window.open` runs synchronously first. Keep the existing `EXT` anchors and the line-199 `window.open`; never put an `await` before them.
  - Then the throw act: variant 0 `plugCord` (the row glows for 600 ms), 1 `paperPlane`, 2 `footFlick`.
  - The Lovense inline confirm stays: the throw plays when the confirm is accepted.
- **Coming back.** On `visibilitychange` to visible, if a link was opened during this stay: pose `backAlready`, say `back already?`.
- **End of page.** No exit; when the last row is in view she holds `sitWave`.
- **Variant `data-v` on `#links`:**
  - 0: switchboard, sitting by the list (today's spot);
  - 1: paper plane, standing at the right edge of the list;
  - 2: lazy, `#lm` positioned on top of the profile card, lying (use `shot="full"`).

- [ ] **Step 1: Write the failing test**

  For each `?var=links:N`:
  - wait for arrival;
  - `const [popup] = await Promise.all([p.waitForEvent('popup', { timeout: 1000 }), p.click('#links a[href*="discord"]')])`; assert `popup` exists;
  - close the popup and bring the page to front; assert `#mbubble` has the text `back already?` within 1500 ms.

  Also:
  - Hover the fansly row: the bubble is `oh? that one ♡`.
  - Assert `sessionStorage['rk-trip']` lists `discord` in `linksOpened`.

- [ ] **Step 2: Run it and see it fail**

  Expected: `FAIL`.

- [ ] **Step 3: Implement**

  Implement the behavior above.

- [ ] **Step 4: Run it and see it pass**

  Expected: `PASS`.

- [ ] **Step 5: Commit**

  `feat(links): the mascot delivers you`

---

### Task 8: Fallbacks, screenshots, guide

**Files:**
- Test: `.superpowers/mascot-role/fallbacks.mjs`
- Create: `.superpowers/mascot-role/shots.mjs`
- Modify: `docs/mocap/mocap-guide.md` (add screenshots to the "Section roles" table, remove "not built yet")
- Create: `docs/mocap/img/role-comm-{0,1,2}.jpg`, `role-raffle-{0,1,2}.jpg`, `role-links-{0,1,2}.jpg`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Write the fallback test**

  Three contexts:
  - viewport 390×844;
  - `reducedMotion: 'reduce'`;
  - 1440×900 with `page.route(/airi\.glb|\.glb$/, r => r.abort())` so the load state is `off`.

  In each context:
  - no `[data-away]` exists anywhere;
  - `#mbubble` never becomes visible during the whole check;
  - clicking the first commission tag opens the popup;
  - entering the raffle with the routed success still shows a capsule;
  - clicking the discord row opens a popup.

- [ ] **Step 2: Run it**

  Run `node .superpowers/mascot-role/fallbacks.mjs`. Expected: `PASS`. If it fails, fix in the owning task's files and commit as `fix(mascot): <what>`.

- [ ] **Step 3: Take the screenshots**

  `shots.mjs` captures each section × variant mid-act (after the first click) into `.superpowers/mascot-role/shots/`. Convert them to 960 px JPGs in `docs/mocap/img/` with ffmpeg (q 4).

- [ ] **Step 4: Update the guide**

  Put the images in the guide's "Section roles" rows, the same way as the intro rows.

- [ ] **Step 5: Run the full check**

  Run every `.superpowers/mascot-role/*.mjs`, then `.superpowers/mascot-intro/variants.mjs` and `gate-flow.mjs` (intro regressions), then `npx tsc --noEmit`, `npm run scope` and `npm run prod:safe` (build must succeed, then stop the server). Expected: all `PASS`, no errors.

- [ ] **Step 6: Commit**

  `docs(mocap): section role screenshots`
