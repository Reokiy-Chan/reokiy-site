# Mascot intro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 3D Airi appears in the 18+ notice, breaks the fourth wall, gets launched by the visitor, hangs from the ceiling during a loader that shows real progress, and falls into the hero.

**Architecture:**
- The existing single fixed canvas (`app/(site)/mascot/stage.ts`) gains an **intro mode**. While `body.locked` is set, it draws only slots marked `data-intro` and sits above the gate and loader overlays.
- Two tiny module stores carry state between the React components and the stage: `progress.ts` (load progress and readiness) and `director.ts` (the current pose).
- Poses are procedural bone deltas in `life.ts`. Movement comes from WAAPI on the slot elements, because the stage draws her inside each slot's box every frame.

**Tech Stack:** Next.js 16, React 19, three.js 0.170, WAAPI. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-23-mascot-intro-design.md`. Visual system: skill `reokiy-design`, sections 6 (motion and the gag rules) and 10 (mobile).

## Global Constraints

- **Desktop 3D only.** The gate for 3D is `(min-width:768px) and (hover:hover) and (pointer:fine)` plus hardware WebGL, as in `MascotLayer.tsx`.
  - Mobile, touch, no WebGL, `prefers-reduced-motion: reduce` and `NEXT_PUBLIC_MASCOT=0` all keep today's intro exactly: dashed placeholder, sign throw, letter loader.
  - The loader counter becomes real progress only when 3D is running.
- **Every gag uses a cancellation path.** Unmount, `visibilitychange` to hidden, or a failed model load ends the act cleanly and continues the flow (`onPass` / loader finish). The flow never gets stuck.
- **Never block the visitor:**
  - "yes" always leads into the site within **10 s**, even with no input. The auto-launch is at **6 s** after the glass act starts.
  - The loader always finishes within **12 s**, even if the model hangs.
- **Copy:**
  - lowercase English, no em dashes;
  - cue text `flick her away ↑`;
  - the button for keyboard and screen readers is labelled `launch her`.
- **CSS:**
  - rules scoped under `#gate`, `#loader` or `#mascot3d`;
  - keyframes prefixed `gate-`, `loader-` or `mascot-`;
  - put them in the existing `app/(site)/styles/sections/gate.css`, `loader.css` and `base.css`.
- **Performance:** keep 60 fps on a mid desktop. The canvas renders only while a slot is shown, as today.
- **Verification:**
  - no test suite;
  - `npx tsc --noEmit` and Playwright scripts in `.superpowers/mascot-intro/` (gitignored) against the file-mode dev server `http://localhost:3475`, which is already running. Never start or stop servers;
  - Playwright needs `--use-angle=d3d11 --ignore-gpu-blocklist`, a desktop UA, and `localStorage['rk-age']` cleared (or `?gate`) to see the gate;
  - a context per shot, and allow up to 120 s for the first load (the dev server compiles slowly).
- **One commit per task.** Each commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Visitor presses "yes" before the model is ready.**
   - Expected: no glass act; straight to the loader, which waits for her.
   - Pinned in Task 3 (`early-yes.mjs`).
2. **Model load fails or the tab is hidden mid-act.**
   - Expected: the flow continues to the site with no stuck overlay.
   - Pinned in Task 3 (`hidden-midact.mjs`) and Task 4 (`load-fail.mjs`, using `NEXT_PUBLIC_MASCOT` unaffected; simulate the failure by blocking `**/airi.glb` with `page.route`).
3. **A returning visitor (age remembered).**
   - Expected: the loader shows her legs already in the ceiling, then the hero fall.
   - Pinned in Task 4 (`returning.mjs`).
4. **A keyboard-only visitor.**
   - Expected: after "yes", focus lands on `launch her`, and Enter or Space launches her.
   - Pinned in Task 3 (`keyboard.mjs`).
5. **Reduced motion or a mobile viewport.**
   - Expected: exactly today's intro: no canvas above the gate and no glass act.
   - Pinned in Task 4 (`fallbacks.mjs`).

---

### Task 1: Stage intro mode, stores, early start, new frames

**Files:**
- Create: `app/(site)/mascot/progress.ts`, `app/(site)/mascot/director.ts`.
- Modify:
  - `app/(site)/mascot/stage.ts`;
  - `app/(site)/components/MascotLayer.tsx`;
  - `app/(site)/components/MascotSlot.tsx` (prop `intro?: boolean` → `data-intro=""`; `shot` gains `'legs' | 'glass'`);
  - `app/(site)/Portfolio.tsx` (`<MascotLayer ready />` always);
  - `app/(site)/styles/base.css`.

**Interfaces:**
- Produces:

```ts
// progress.ts — 'off' = no 3D this visit (mobile, reduced motion, no WebGL, kill switch, failed load)
export type MascotLoad = { state: 'pending' | 'loading' | 'ready' | 'off'; pct: number }  // pct 0..100
export function getLoad(): MascotLoad
export function setLoad(next: Partial<MascotLoad>): void
export function onLoad(cb: (l: MascotLoad) => void): () => void

// director.ts
export type Pose = 'idle' | 'holdSign' | 'leanIn' | 'tapGlass' | 'flail' | 'kickLegs'
export function setPose(p: Pose): void
export function getPose(): Pose
export function onPose(cb: (p: Pose) => void): () => void
```

- **Stage contract:**
  - **Load state:**
    - `startStage` sets `loading`;
    - texture and GLB progress go through `LoadingManager.onProgress` (GLB weighted 50%, textures 50%) into `pct`;
    - `ready` is set after `compileAsync`;
    - any failure sets `off`.
    - `MascotLayer` sets `off` when it decides not to show (the media query is false, there is no WebGL, `prefers-reduced-motion` is on, or the kill switch is set).
  - **Intro mode:** while `document.body.classList.contains('locked')`:
    - `blocked()` is false;
    - only slots with `data-intro` are eligible;
    - the canvas gets class `intro` (CSS: `#mascot3d.intro{z-index:450}`; the gate is 400).
    - Outside intro mode, `data-intro` slots are never eligible.
  - **New frames:** `legs` with `vh: modelH*0.55, cy: box.min.y + modelH*0.28`, and `glass` with `vh: modelH*0.16, cy: top - modelH*0.11`.
  - **Poses:** the stage subscribes to `onPose` and calls `life.setPose(p)` (Task 2 adds it; in this task call it only if present).

- [ ] **Step 1:** Implement the stores, the stage changes, the MascotLayer `off` reporting and the always-on start, the slot props and the CSS.
- [ ] **Step 2:** Write `.superpowers/mascot-intro/stage-intro.mjs`. Open `/?gate` at 1440×900 and wait for `getLoad().state === 'ready'` (expose `window.__mascotLoad = getLoad` in dev only, `process.env.NODE_ENV !== 'production'`).

  Expected:
  - `pct` rose monotonically to 100;
  - a temporary `data-intro` slot injected by the script inside `#gate` gets class `has-3d`, and the canvas has class `intro`;
  - after `document.body.classList.remove('locked')`, the intro slot loses `has-3d`.
- [ ] **Step 3:** Run `npx tsc --noEmit` and the script. Expected: both pass.
- [ ] **Step 4: Commit** `feat(mascot): stage intro mode, load progress and pose stores`.

---

### Task 2: Procedural poses in life.ts

**Files:**
- Modify: `app/(site)/mascot/life.ts`.

**Interfaces:**
- Consumes: `Pose` from `director.ts`.
- Produces: `Life` gains `setPose(p: Pose): void`. Transitions blend over **0.25 s** (critically damped, reuse `damp`), with `flail` at 0.08 s. Breathing, blink and look-at keep running on top. Look-at is disabled in `flail` and `kickLegs`.
- **Pose targets** (world-space deltas over the rest pose; angles are the starting values, tune by eye):
  - `holdSign`: both upper arms raised forward and up about 80°, elbows bent 60°, head tilted 8° toward the sign side (screen right).
  - `leanIn`: spine and chest pitched toward the camera 18°, head pitched up 10° so she looks into the lens; hands near the face.
  - `tapGlass`: `leanIn`, with the right forearm tapping. A 0.18 s knock cycle runs while the pose is active.
  - `flail`: arms up and out 120° with a ±25° flapping at 6 Hz, legs apart 20° (UpperLeg bones), head back 15°.
  - `kickLegs`: legs alternate ±35° at 2.5 Hz about world X, arms up 160° as if hanging.
- Bones come from the humanoid map, as `resolve` already does. Missing bones are skipped silently.

- [ ] **Step 1:** Implement `setPose` and the blending.
- [ ] **Step 2:** Add `?pose=<name>` to the lab page `app/(lab)/lab/sticker/StickerLab.tsx`, which calls `life.setPose` after the first frame. Write `.superpowers/mascot-intro/poses.mjs`: shoot the full shot for each pose into `.superpowers/mascot-intro/shots/pose-<name>.png`.

  Expected: 6 images, each clearly distinct from idle. The reviewer looks at them.
- [ ] **Step 3:** Run `npx tsc --noEmit` and the script. Expected: both pass.
- [ ] **Step 4: Commit** `feat(mascot): procedural poses for the intro`.

---

### Task 3: Gate: 3D sign holder, fourth wall, flick launch

**Files:**
- Modify: `app/(site)/components/AgeGate.tsx`, `app/(site)/styles/sections/gate.css`.

**Interfaces:**
- Consumes: `MascotSlot` (`intro`, `shot`), `getLoad` and `onLoad`, `setPose`, `anim`, `reducedMotion` and `wait` from `app/(site)/lib/motion.ts`.
- Produces: `AgeGate` calls `onPass()` only after the launch finishes (or immediately on the fallback paths).

**Behaviour:**
- **Sign holder:**
  - the placeholder `div.m.gm` becomes `<MascotSlot id="gm" intro shot="bust" w={240} h={300} />` in the same place;
  - when `getLoad().state` becomes `ready`, the slot rises from `translateY(110%)` with `--back` easing over 700 ms, then `setPose('holdSign')`;
  - after 8 s with no answer, an impatience loop runs: a small slot hop every 4 s plus the bubble line `hurry up ♡` (a `.gbub` element).
- **"yes"** with `ready` and no reduced motion:
  1. Run the existing sign throw.
  2. Mount a fixed full-viewport `<MascotSlot id="gglass" intro shot="glass" w={innerWidth} h={innerHeight} />`; the gm slot is hidden at the same moment.
  3. `setPose('leanIn')`, then animate `gglass` from `scale(.35) translateY(30%)` to `none` over 650 ms with `--back` easing.
  4. Two knocks: `setPose('tapGlass')`. Each knock shakes `#gate` (WAAPI, ±6 px, 120 ms) and adds a `.smudge` element (a radial-gradient print, scoped CSS) where the hand hits.
  5. Show the cue `flick her away ↑` and the button `launch her`, which gets focus.
- **Launch:**
  - pointer drag on `#gglass`: track the last 120 ms of movement;
  - release with `vy < -0.5 px/ms`, a click without movement (< 6 px), Enter or Space on the button, or **6 s** with no input → `launch(vx, vy)`;
  - `launch`: `setPose('flail')`, then WAAPI on `#gglass` to `translate(${vx*400}px, -140vh) rotate(${sign(vx)*540}deg) scale(.6)` over 700 ms with easing `cubic-bezier(.3,-0.3,.7,.4)`, then `onPass()`.
- **Fallbacks:**
  - not `ready` at "yes", or reduced motion → today's behaviour (sign throw, hop, `onPass`);
  - `visibilitychange` to hidden during the glass act → immediate `launch(0, -1)` without animation, then `onPass()`;
  - unmount → cancel all timers and animations.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Write the scripts (shots in `.superpowers/mascot-intro/shots/`):
  - `gate-flow.mjs`: open `/?gate`, wait for ready, screenshot `gate-hold.png`; click yes, screenshot `gate-glass.png` after 2.5 s; drag from the centre upward 300 px within 80 ms, then wait for the loader. Expected: `#loader` exists within 1.5 s of the release.
  - `keyboard.mjs`: same flow, but press Enter on yes, then expect `document.activeElement` text `launch her`, then press Space. Expected: the loader appears.
  - `early-yes.mjs`: block `**/airi.glb` with a 20 s delay (`page.route` plus a timeout), click yes immediately. Expected: no `#gglass`, and the loader appears within 1.5 s.
  - `hidden-midact.mjs`: at the glass act, dispatch `visibilitychange` with `document.visibilityState` overridden to `'hidden'`. Expected: the loader appears within 1 s.
  - Auto-launch: in `gate-flow.mjs`, a second context that does nothing after yes. Expected: the loader appears within 9 s.
- [ ] **Step 3:** Run `npx tsc --noEmit` and the scripts. Expected: all pass.
- [ ] **Step 4: Commit** `feat(mascot): gate fourth-wall act with flick launch`.

---

### Task 4: Loader: real progress, legs in the ceiling, drop into the hero

**Files:**
- Modify: `app/(site)/components/Loader.tsx`, `app/(site)/styles/sections/loader.css`.

**Interfaces:**
- Consumes: `getLoad`, `onLoad`, `setPose`, `MascotSlot`.

**Behaviour:**
- **Counter:**
  - when `getLoad().state` is `pending`, `loading` or `ready`, the counter shows `max(shown, pct)`, eased by 6% per tick (45 ms interval as today);
  - completion requires `state === 'ready'` **and** at least **1.2 s** elapsed;
  - `off` → today's random counter;
  - a hard cap at **12 s** finishes anyway.
- **Legs:**
  - when `ready`, mount `<MascotSlot id="lgm" intro shot="legs" w={260} h={360} />`, fixed at the top centre with `translateY(-35%)` (her upper body hidden above the viewport), then `setPose('kickLegs')`;
  - a jolt every 1.8 s: WAAPI `translateY(-35%)` → `-31%` → `-35%` over 220 ms;
  - the hint text changes to `she's stuck. one sec…`.
- **Drop:** at completion, if the legs are shown: `setPose('flail')`, then animate `lgm` to `translateY(130vh)` over 520 ms with easing `cubic-bezier(.5,0,.9,.6)`, then run the existing `morph()`. The hero's existing fall gag then plays when it is revealed.
- **Returning visitors** (no gate): the same legs flow, since the stage starts at mount.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** Write the scripts:
  - `returning.mjs`: `rk-age` set, open `/`. Expected: `#lgm.has-3d` within 15 s, `shots/loader-legs.png`, then the loader is gone and the hero is revealed within 14 s of load.
  - `load-fail.mjs`: abort `**/airi.glb`. Expected: no `#lgm`, and the loader finishes within 12 s.
  - `fallbacks.mjs`:
    - a viewport of 390×844 with touch, and separately `reducedMotion: 'reduce'` at 1440×900;
    - Expected: no `#mascot3d.intro`, no `#gglass` after yes, and the loader runs its own counter.
- [ ] **Step 3:** Run `npx tsc --noEmit`, `npm run build` and the scripts. Expected: all pass.
- [ ] **Step 4: Commit** `feat(mascot): loader with real progress and legs in the ceiling`.

---

### Task 5: End-to-end pass

- [ ] **Step 1:** Run every script in `.superpowers/mascot-intro/` in task order. Expected: all pass.
- [ ] **Step 2:** Record the full flow as screenshots every 500 ms from `/?gate` to hero revealed, at 1440×900 (`shots/flow-XX.png`), for the user.
- [ ] **Step 3:** Commit fixes only if any are needed: `fix(mascot): intro sweep`.
