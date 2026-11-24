# Mascot polish · she moves with the page and never looks cut out

Status: approved by owner in chat · 2026-11-25 · follows `2026-11-24-mascot-role-design.md`.

## Why

The owner reviewed the built mascot role work in the browser. The new behaviors work, but the way she is drawn hides them:

- she shakes while scrolling, more the faster you scroll;
- she reads as a small sticker clipped by a rectangle ("no quiero que se note que está recortada");
- she pops between places: some seconds of nothing, then an abrupt jump;
- loading → hero, and section → section, have no continuity ("asegúrate de que las secciones tengan cierta continuidad");
- in `#music` the sleeping variant shows her lying tiny and cut beside the turntable;
- the idle "hellooo? still there??" gag and the nav swing gag still use mockup placeholders.

Owner feedback still binding (memory): she is too small and insignificant; use close-ups; no white outline.

## Root causes found

| Symptom | Cause |
|---|---|
| Shake on scroll | `stage.ts` draws into one `position:fixed` full-viewport canvas and repositions her from `getBoundingClientRect()` in rAF. The page scrolls on the compositor thread first, so she lags a frame behind the slot. |
| Visible crop | The render is scissored to the slot's box (`visible()`), and slots are small (links 180×200, music 160×310). Bust shots end on a hard horizontal line. |
| Pops and jumps | Changing slot = fade to 0 (100 ms), switch, fade in, with the camera framing (`data-shot`) snapping. The arrival delay (0.6–1.2 s, by design) adds empty time on top. Pose weights already blend (`life.ts` damping), so poses themselves are not the jump. |
| No continuity | Every handoff between slots is a fade, never a movement. Gate → loader → hero uses three separate slots. |
| Music sleep | The sleep variant reuses the small `#mm` slot beside the deck with `shot="full"`. |
| Knock / nav gags | `RhythmBreakers.tsx` was never ported to the 3D model. |

## Goals

1. **Glued to the page.** At rest she scrolls exactly with her section, with zero lag at any scroll speed.
2. **Never visibly cut.** Any crop lands behind an object, at the screen edge, or under a soft fade. No hard rectangle edge is ever visible.
3. **Bigger.** Every section slot gives her real presence: close-ups where she is a bust, full body where she acts.
4. **One continuous girl.** Moving between slots is a movement (she travels, jumps or falls), never a fade-out and fade-in. This applies to gate → loader → hero and to every section → section handoff.
5. **The two leftover gags use the model.** The knock is a huge close-up rising from the bottom of the screen. The nav swing has her hanging from the nav.
6. **Music sleep looks right.** She lies on the platter itself, big enough to read.

## Non-goals

- New models, paid assets, animation libraries, mocap.
- Mobile: still no mascot under 768 px.
- Changing the age gate interaction (owner: "déjalo como está").

## Anti-goals

- Smoothing that makes her lag or float behind the page ("rubber banding").
- A travel so long that it delays the content. Travel is under about 700 ms.
- Huge slots that cover controls. The role spec rule stands: no variant covers a control.

## Approaches considered for the shake

- **A · Canvas lives in the slot (picked).** At rest, the single WebGL canvas is moved into the shown slot's element, sized to the slot plus a bleed margin. The browser scrolls it natively, so there is no lag. During a travel between slots it sits in a fixed layer, which is invisible because she is moving anyway.
- **B · Keep the fixed canvas and predict scroll.** It cannot beat the compositor, and fast flicks still shake.
- **C · One canvas per slot.** Many WebGL contexts, and the model is loaded once per context. Too heavy.

## Design

### Drawing (A)

- One renderer, one canvas, as today. A new "host" concept: the element the canvas is appended to.
  - At rest: the shown slot. The canvas is `position:absolute`, centered on the slot and larger than it by a bleed (builder's call, about 35% per side). It ignores pointer events.
  - Traveling: a fixed full-viewport layer, as today.
- Renderer size follows the host canvas size. Device pixel ratio as today.
- Clipping by ancestors stays: if a section clips her (an `overflow:hidden` parent), that clip is a real edge in the design, so place the slot so it reads as "behind" that edge.
- A slot may ask for a soft edge with `data-fade="bottom|left|right|top"`, which becomes a CSS mask gradient on the canvas edge. Use it wherever a bust crop cannot hide behind an object.

### Travel (continuity)

- When the picked slot changes and both the old and the new are known:
  - compute both slot rects;
  - move the canvas to the travel layer;
  - animate her screen box from the old rect to the new one along a short arc (WAAPI or rAF, about 450–700 ms, `--expo`) while playing a travel pose (`runSkid` sideways, `dropSquash` downward, a jump otherwise);
  - interpolate the camera framing between the two shots instead of snapping;
  - land in the new slot and hand the canvas to it.
- If the old slot is off screen, start from the screen edge nearest to it (the direction she leaves in).
- Reduced motion: no travel. She appears in place, as today's reduced path.
- The arrival delay from the role spec stays, but the travel replaces the fade, so there is never an empty moment plus a pop.
- Gate → loader → hero: the same travel. She is launched, stays up while the page loads, and falls into the hero slot. The hero fall gag starts from where the travel lands.

### Sizes and placement

Builder's call per section, with these floors at 1440×900:

| Shot | Floor |
|---|---|
| bust | about 300 px wide |
| full | about 460 px tall |
| face | about 360 px wide |

- Every slot must still clear every control (the role spec rule).
- Check each section × variant at 1440×900 and 1280×800.
- Commissions, raffles and links variants keep their concept from the role spec. Only size and position change.

### Music sleep

The sleep variant uses a slot on the platter, lying across it, big enough to read the pose. The sleep ends on first play as today. When she wakes she travels out to her normal spot.

### The two gags

- **Knock (idle 9 s).**
  - An overlay slot marked `data-overlay` wins `pick()` while active.
  - Huge `face` shot rising from the bottom edge, about 60% of the viewport height.
  - Knock pose (a new procedural `knockScreen`), screen shake as today, and the bubble says "hellooo? still there??" (the existing line).
  - On any input she drops back down (travel), and the section slot gets her back.
- **Nav swing** (entering `#collabs`, once):
  - an overlay slot hanging under the nav;
  - `hangNav` pose, swing, then drop;
  - the nav bend stays.
- Both gags keep the cancel-token rule and are off with reduced motion and on mobile.
- New poses get cards in `docs/mocap/mocap-guide.md`.

### Mockup leftovers

Done before this spec (commit cac4fc8): dashed capsules and the hero story bar only render with `?mockup`, and the bubble is readable in the dark theme.

## Left to the builder

- Exact bleed, sizes, positions, travel durations and arcs (within the floors and anti-goals).
- How the travel pose is picked per direction.
- The mask gradient length.

## Verification

- A scroll-lag test: at rest, the canvas's parent is the shown slot. While scrolling at several speeds, the canvas rect minus the slot rect stays constant, sampled per frame.
- A handoff test: between any two slots, the canvas opacity never drops to 0 when motion is allowed.
- Screenshots of each section × variant, before and after, for the owner.
- Every existing mascot-role and mascot-intro test still passes. `npm run scope` adds no violations.
