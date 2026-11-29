# Airi's intro: 18+ notice, fourth wall, launch and loader

> Status: **short design, pending user approval**.
> Builds on the 3D mascot in its sticker style (`app/(site)/mascot/`, commit 814af14) and the existing intro: `AgeGate.tsx` → `Loader.tsx` → the fall gag in `Hero.tsx`.

## Intention

The intro tells one story: Airi asks for your age → she comes up to the "glass" and breaks the fourth wall → **you** launch her into the air → she's stuck in the ceiling while the site loads → she falls into the hero, where today's fall gag picks up.

The user wants her presence to be **big** and her interactions to break the fourth wall.

## Decisions taken (user, 23-11-2026)

- She appears in 3D in the **18+ notice** and in the **loader**, and the loader is improved.
- At the start she gets **huge in front of the visitor**, then she is **launched into the air**, linking with the hero fall.
- **The visitor launches her** (option 1): drag or flick upward, or click. If nothing happens, she launches herself.

## Sequence (desktop with 3D only)

1. **18+ notice.**
   - The sign appears at once, as it does today.
   - When the model is ready, 3D Airi rises from below the sign holding it (an arms-up pose), alternating her gaze between the visitor and the "yes" button.
   - After 8 s without an answer, she gets impatient: taps her foot, sighs.
2. **"yes".**
   - She throws the sign away, as today.
   - She turns to the camera and comes forward until her face **fills the screen** (a slot that covers the viewport with a `face` frame), looking at the visitor.
   - Two taps on the glass: the screen shakes and a mark is left on the "glass".
   - Text cue: "flick her away ↑".
3. **Launch** (the visitor).
   - Dragging or flicking upward launches her with the speed of the gesture.
   - A click, Enter or Space launches her straight up.
   - With no input, she launches herself after **6 s**.
   - She leaves through the top of the screen, spinning and with a "flailing" pose, accompanied by the cartoon squash.
4. **Loader** (improved).
   - She is **stuck in the ceiling**: a `legs` frame at the top edge with her legs kicking (procedural pose), and a jolt every so often.
   - The **percentage is real**: the download progress of her model and textures, plus a minimum of 1.2 s so the gag can be read.
   - At 100, the ceiling gives way: she falls and lands in the hero slot. From there **today's fall gag continues** (lands, sits, plays…).
5. **Returning visitors**, when the notice is skipped thanks to the 30-day memory: they go straight to the loader, with her already in the ceiling. "Stuck up there again" fits.

## Fallbacks

- **Mobile (< 768 px), touch screens without fine hover, no WebGL, and `prefers-reduced-motion`:** today's intro without 3D (the dashed placeholder and the current gags). The fake counter is replaced by the real progress whenever that information is available.
- **Model not ready:**
  - If she isn't loaded when the visitor presses "yes", acts 2 and 3 are skipped and we go straight to the loader. The loader then waits for her, and her legs appear as soon as she exists.
  - If loading fails, the loader finishes on its own and the site works as it does today.
- **Cancel:** if the visitor scrolls or leaves the tab in the middle, the gag is aborted cleanly (cancellation token, as with the other gags).

## How it's built

- **Poses:** procedural, by extending `life.ts` with named poses (`holdSign`, `leanIn`, `tapGlass`, `flail`, `kickLegs`) applied as world-space deltas, blended over the breathing idle. No external animation clips are needed.
- **Movement and framing:**
  - Intro slots (`MascotSlot` with `shot`) are moved with WAAPI. The stage already draws her inside each slot's box every frame.
  - New frames in `stage.ts`: `legs` and an extra-tight `face` for the glass.
- **The canvas during the intro:** while `body.locked` is set, the canvas rises above the notice and the loader (z-index above 400) and does **not** hide itself. Only the intro slots are eligible.
- **Real progress:** the stage publishes its `LoadingManager` progress to a small store (`mascot/progress.ts`) that the loader reads. Without 3D, the loader keeps its own counter.
- **Interaction:** pointer events on the glass slot (drag velocity), a "flick her away" button for keyboard and screen readers, and auto-launch at 6 s.

## Approaches considered

| Option | Verdict |
|---|---|
| **Procedural poses + WAAPI on slots** (chosen) | Reuses `life.ts` and the existing slot system, with no assets of its own. Expressiveness is limited to what can be built with bones by code |
| Animation clips (Mixamo or Blender → glTF) | More natural, but Mixamo is only a plan B and depends on assets the user can't retouch |
| 2D video/sprite of the intro | Loses the interactive launch and the visual continuity with the 3D |

## Left to the builder

- Exact angles and durations of each pose.
- The look of the mark on the glass.
- The copy of the cue (lowercase English, no dashes).
- The speed threshold that counts as a flick.
