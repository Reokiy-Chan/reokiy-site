# Mascot Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The 3D mascot scrolls glued to the page, is never visibly cut, is bigger, travels between slots instead of fading, sleeps on the platter, and drives the knock and nav-swing gags.

**Architecture:**
- `stage.ts` keeps one renderer and one canvas, but the canvas gets a *host*:
  - at rest, the shown slot (absolute, with a bleed margin), so the browser scrolls it natively;
  - while travelling between slots, a fixed layer.
- A travel animates her screen box and the camera framing from the old slot to the new one, replacing the fade.
- Gags use overlay slots (`data-overlay`) that win `pick()` while present.

**Tech Stack:** Next.js 16 App Router (read `node_modules/next/dist/docs/` before Next code), React 19, three.js, WAAPI/rAF/CSS only.

**Spec:** `docs/superpowers/specs/2026-11-25-mascot-polish-design.md`

## Global Constraints

- No animation libraries, no new dependencies, no paid assets.
- No mascot under 768 px or with `prefers-reduced-motion`. Reduced motion has no travel: she appears in place.
- CSS scope: every section selector starts with `#<id>`, and keyframes are prefixed `<id>-`. `npm run scope` must stay at the 11 baseline violations. Shared mascot rules live in `app/(site)/styles/base.css` or `mascot-bubble.css`.
- Travel lasts about 450–700 ms and uses `--expo` (`cubic-bezier(.16,1,.3,1)`). The canvas opacity never drops to 0 during a handoff while motion is allowed.
- Size floors at 1440×900: bust about 300 px wide, full about 460 px tall, face about 360 px wide.
- No slot covers a control (link rows, tags, buttons, the crank, the play button) at 1440×900 or 1280×800, in any variant.
- Copy: lowercase English, ♡ sparingly, no em dashes.
- Gags keep cancel tokens. They abort cleanly on input or scroll.
- Tests are Playwright scripts in `.superpowers/mascot-polish/*.mjs` using `.superpowers/mascot-intro/lib.mjs`. Never commit `.superpowers/`.
- Dev server: `npm run dev:safe` on 3475, already running. Never run `npm run dev`. Never write production Redis. Never push.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Window resize or theme switch while she rests in a slot: the canvas re-sizes to its host and does not stretch. (Task 1 test.)
2. The slot unmounts while it hosts the canvas (HMR, section re-render): the canvas returns to the fixed layer, not removed from the DOM. (Task 1 test.)
3. Travel interrupted by a new pick mid-flight, from a fast scroll across 3 sections: she retargets from her current box, never snaps back to the start. (Task 2 test.)
4. A slot inside an ancestor with `transform` or `overflow:hidden`: the absolute canvas is clipped as a real edge, and the bleed does not create a hard visible line. (Task 3 screenshots.)
5. The knock firing while a popup `<dialog>` is open, or during a travel: the knock waits for both to finish. (Task 6 test.)

---

### Task 1: Canvas lives in the shown slot

**Files:**
- Modify: `app/(site)/mascot/stage.ts` (frame loop, resize, `setShown`)
- Modify: `app/(site)/components/MascotLayer.tsx` (the fixed travel layer element)
- Modify: `app/(site)/styles/base.css` (canvas rules: `.m > canvas` absolute, pointer-events none)
- Test: `.superpowers/mascot-polish/host.mjs`

**Interfaces:**
- Produces, in `stage.ts`:
  - `const BLEED = 0.35` (fraction of the slot size added on each side);
  - an internal `host(el: HTMLElement | null): void` that appends the canvas to `el` (sized to the slot box plus BLEED and centered) or to the fixed layer when `el` is null;
  - `renderer.setSize` follows the canvas CSS size.
- Rendering at rest: the viewport is the whole canvas. Her framing fits the slot box inside it, so the bleed area shows the parts of her that the old scissor cut.
- Clipping by ancestors stays as the browser does it, with no manual scissor at rest.

- [ ] **Step 1: Write the failing test** (`host.mjs`, 1440×900; scroll to `#links` and wait for `#lm.has-3d`)
  - assert `document.querySelector('#mascot3d').parentElement.id === 'lm'`;
  - sample 30 frames while `window.scrollBy(0, 40)` runs each frame, and assert `canvasRect.top - slotRect.top` is the same value (±0.5 px) in every frame;
  - resize to 1280×800: the canvas `width/height` attributes match its CSS box × DPR;
  - Review Focus 2: call `document.querySelector('#lm').remove()`, then assert `#mascot3d` is still in the document.
- [ ] **Step 2:** Run `node .superpowers/mascot-polish/host.mjs`. Expected: FAIL (the parent is not `lm`).
- [ ] **Step 3: Implement** the host. Keep the intro path working: while `body.locked`, intro slots host her the same way.
- [ ] **Step 4:** Run `host.mjs`, then every `.superpowers/mascot-role/*.mjs` and `.superpowers/mascot-intro/variants.mjs` / `gate-flow.mjs`. Expected: all PASS.
- [ ] **Step 5: Commit** `fix(mascot): she scrolls with her slot`

---

### Task 2: Travel between slots

**Files:**
- Create: `app/(site)/mascot/travel.ts`
- Modify: `app/(site)/mascot/stage.ts` (replace the fade handoff)
- Test: `.superpowers/mascot-polish/travel.mjs`

**Interfaces:**
- Consumes: Task 1 `host()`.
- Produces, in `travel.ts`:
  - `travel(from: DOMRect | null, to: DOMRect, opts: { fromShot?: string; toShot?: string; onFrame(box: DOMRect, shotT: number): void; signal: AbortSignal }): Promise<void>`
  - Duration `clamp(450 + dist / 3, 450, 700)` ms; `--expo`; arc height `min(120, dist / 4)` px.
  - `from === null`: she starts just outside the screen edge nearest to the old slot.
- In stage: during a travel the canvas is in the fixed layer; the camera framing lerps between shots by `shotT`; the travel pose is `runSkid` for mostly horizontal moves, `dropSquash` for downward ones and `rideIn` otherwise, followed by idle. A new pick mid-travel aborts the travel and starts a new one from the current box (Review Focus 3).
- Reduced motion: no travel. The canvas is hosted directly.

- [ ] **Step 1: Write the failing test** (`travel.mjs`)
  - scroll from `#raffles` to `#links`; sample `#mascot3d` opacity every frame for 1.5 s and assert it is never `0`;
  - the canvas reaches `#lm` within 900 ms of `#lm` being picked;
  - Review Focus 3: glide via the nav from `#commissions` to `#links`, sample the canvas box every frame, and assert no frame moves more than 25% of the viewport away from the previous one (no snap back).
- [ ] **Step 2:** Run it. Expected: FAIL (opacity hits 0).
- [ ] **Step 3: Implement** `travel.ts` and wire it into stage.
- [ ] **Step 4:** Run `travel.mjs`, `host.mjs` and the mascot-role scripts. Expected: PASS.
- [ ] **Step 5: Commit** `feat(mascot): she travels between slots`

---

### Task 3: Bigger slots, soft edges

**Files:**
- Modify: slot sizes and positions in `Hero.tsx`, `Journey.tsx` (`jm`), `Collabs.tsx` (`cm`), `Stats.tsx` (`sm`), `Commissions.tsx` (`shm`), `Raffles.tsx` (`rm`), `Music.tsx` (`mm`), `Links.tsx` (`lm`), plus their section CSS for each variant
- Modify: `app/(site)/components/MascotSlot.tsx` (new prop `fade?: 'bottom' | 'left' | 'right' | 'top'` → `data-fade`)
- Modify: `app/(site)/styles/base.css` (`.m[data-fade=bottom] > canvas { mask-image: linear-gradient(to bottom, #000 70%, transparent) }`, and the same for the other edges)
- Create: `.superpowers/mascot-polish/sizes.mjs`, `.superpowers/mascot-polish/shots.mjs`
- Create: `docs/mocap/img/polish-<slot>-<variant>.jpg` (960 px, q 4)

**Interfaces:**
- Produces: `MascotSlot` `fade` prop.

- [ ] **Step 1: Write the failing test** (`sizes.mjs`) for each slot and variant at 1440×900:
  - the slot body meets the floor for its shot (bust ≥ 300 px wide, full ≥ 460 px tall, face ≥ 360 px wide);
  - the slot body rect does not intersect any `a, button, [role=button], input` rect inside its section;
  - every bust or face slot has `data-fade`, or a note in the test's allow-list naming the object that hides the crop.
- [ ] **Step 2:** Run it. Expected: FAIL (`lm` is 180 px).
- [ ] **Step 3: Implement** the sizes, positions and fades. Re-check 1280×800 for overlaps.
- [ ] **Step 4:** Run `sizes.mjs` and the mascot-role scripts. Take `shots.mjs` screenshots of every section × variant and convert them with ffmpeg (path in the dispatch).
- [ ] **Step 5: Commit** `feat(mascot): bigger, never visibly cut`

---

### Task 4: Gate → loader → hero continuity

**Files:**
- Modify: `app/(site)/mascot/stage.ts` (the pick when `body.locked` flips)
- Modify: `app/(site)/components/AgeGate.tsx`, `Loader.tsx` (or the loader component that holds the ceiling slot), `Hero.tsx`
- Test: `.superpowers/mascot-polish/intro-travel.mjs`

**Interfaces:**
- Consumes: Task 2 `travel`.
- Behavior:
  - the launch → the ceiling slot is a travel (upward);
  - the loader ending → the hero slot is a travel (falling), and the hero fall gag starts from her landing point;
  - when the lock flips, there is no frame where the canvas opacity is 0.

- [ ] **Step 1: Write the failing test.** Run the full gate flow (`?gate`, click `#gyes`, click `.glaunch`) and sample the canvas opacity every frame from the launch to 2 s after the unlock. Assert never `0`. Assert `#mascot3d` ends hosted in `#hm`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run it, plus `.superpowers/mascot-intro/*.mjs`. Expected: PASS. The gate interaction is unchanged (owner).
- [ ] **Step 5: Commit** `feat(mascot): one continuous intro`

---

### Task 5: Music sleep on the platter

**Files:**
- Modify: `app/(site)/components/Music.tsx`, `app/(site)/styles/sections/music.css`
- Test: `.superpowers/mascot-polish/music-sleep.mjs`

**Interfaces:**
- Behavior:
  - with `?var=sleepy:1`, a slot `mms` (shot `full`) lies across the platter, at least 70% of the platter width, with pose `sleepTurntable`;
  - on first play she travels (Task 2) from `mms` to `mm`, and `mms` unmounts;
  - the normal spot `mm` follows the Task 3 floors.

- [ ] **Step 1: Write the failing test.**
  - With `sleepy:1` at `#music`: `#mms.has-3d`, the `#mms` width is ≥ 0.7 × the platter width, and its rect lies inside the platter rect.
  - Click play: within 1 s the canvas is hosted in `#mm`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run it plus `presence.mjs` from mascot-role. Expected: PASS.
- [ ] **Step 5: Commit** `fix(music): she sleeps on the platter`

---

### Task 6: Knock gag with the model

**Files:**
- Modify: `app/(site)/components/RhythmBreakers.tsx` (knock part)
- Modify: `app/(site)/mascot/stage.ts` (`pick()`: a slot with `data-overlay` wins while it is registered and visible)
- Modify: `app/(site)/mascot/director.ts` / `life.ts` (new pose `knockScreen`)
- Modify: `app/(site)/components/MascotSlot.tsx` (prop `overlay?: boolean`)
- Modify: `docs/mocap/mocap-guide.md` (a card for `knockScreen`)
- Test: `.superpowers/mascot-polish/knock.mjs`

**Interfaces:**
- Produces: the `MascotSlot` `overlay` prop and the `knockScreen` pose.
- Behavior, after 9 s idle:
  - overlay slot `kn`: shot `face`, about 60% of the viewport height, rising from the bottom edge (Task 2 travel);
  - pose `knockScreen`, the existing screen shake, and `say('hellooo? still there??')`;
  - any input aborts: she drops back down and the section slot gets her back;
  - the knock waits while `dialog[open]` exists or a travel is running (Review Focus 5).

- [ ] **Step 1: Write the failing test.**
  - Idle 9.5 s: `#kn.has-3d`, the canvas is hosted in `#kn`, and `#mbubble` reads `hellooo? still there??`.
  - Move the mouse: within 1 s the canvas is back in the section slot.
  - With a popup open, idle 12 s: `#kn` never gets `has-3d`.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.** Delete the placeholder markup.
- [ ] **Step 4:** Run it plus the mascot-role scripts. Expected: PASS.
- [ ] **Step 5: Commit** `feat(mascot): she knocks on the screen`

---

### Task 7: Nav swing with the model

**Files:**
- Modify: `app/(site)/components/RhythmBreakers.tsx` (the swing part)
- Modify: `app/(site)/mascot/director.ts` / `life.ts` (new poses `hangNav`, `dropFall`)
- Modify: `docs/mocap/mocap-guide.md` (cards)
- Test: `.superpowers/mascot-polish/swing.mjs`

**Interfaces:**
- Consumes: Task 6 `overlay` slot.
- Behavior, on entering `#collabs` (once per page load):
  - overlay slot `nv` under the nav, shot `full`, pose `hangNav`;
  - the existing nav bend and swing stay;
  - then `dropFall` and travel to `#cm`;
  - the placeholder markup is deleted.

- [ ] **Step 1: Write the failing test.**
  - Scroll to `#collabs`: within 1.5 s `#nv.has-3d`, and `__pose() === 'hangNav'`.
  - Within 4 s the canvas is hosted in `#cm`.
  - A second visit to `#collabs` in the same load: no swing.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5: Commit** `feat(mascot): she hangs from the nav`

---

### Task 8: Full check and screenshots

**Files:**
- Modify: `docs/mocap/mocap-guide.md` (update the role screenshots with the polish shots from Task 3, taken again now)

- [ ] **Step 1:** Run every `.superpowers/mascot-polish/*.mjs`, `.superpowers/mascot-role/*.mjs` and `.superpowers/mascot-intro/*.mjs`, then `npx tsc --noEmit` and `npm run scope`. Expected: all PASS, scope at 11.
- [ ] **Step 2:** Retake the section × variant screenshots in light and dark themes into `docs/mocap/img/`, and update the guide's "Section roles" images.
- [ ] **Step 3: Commit** `docs(mocap): polish screenshots`
