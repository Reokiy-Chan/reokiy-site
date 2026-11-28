# Admin console first-load perf

Scripts: `docs/perf/scripts/admin1.mjs` (login -> console, 15 s per room, steady state), `admin2.mjs` (steady-state experiments: no mascot / no CSS animations / no backdrop-filter). Chrome real GPU, 4x CPU throttle unless noted. Data: `docs/perf/data/admin_*`.

## Root causes (evidence: admin2.mjs, home steady state, dev, 4x)

| Variant | avg frame |
|---|---|
| as it was | 42 ms |
| mascot stage blocked | 7 ms |
| CSS animations off | 34 ms |
| backdrop-filter off | 45 ms |
| filter/blend off | 43 ms |
| no mascot + no animations | 5.7 ms |

1. The mascot stage renders every frame with the full site rig (shadow pass is ~50% of `WebGLRenderer.render` in the profile). It costs ~35 ms/frame at 4x. This is the lag; everything else is noise next to it.
2. The console also built the twin (second WebGL context, compile, warm draws: 0.5-1 s of long tasks at 4x) although it has no gag slots.
3. Minor: ~60 infinite CSS animations (~8 ms at 4x), `usePoll` re-rendering the whole room every 5 s with identical data (`now` changes each time).
Not culprits: backdrop-filter, filter, world map (0 pings on the test data), rooms' code size (route-split already).
Remaining and unchanged: three.js chunk evaluation (~0.8 s task at 4x) and the chunked shader compile tasks (the site's earlier work); the stage start is already deferred (idle + 120 ms) in `MascotLayer`.

## Changes
- `app/(site)/mascot/stage.ts`: `startStage(..., { lite })`. Lite: no twin, shadow map refreshed every 3rd frame (after the warm draws), 30 fps when a render call averages > 5 ms main thread, 10 fps while the window is unfocused (hidden was already parked).
- `app/(site)/components/MascotLayer.tsx`: `lite` prop. `app/(console)/admin/ui/Shell.tsx`: `<MascotLayer ready lite />`. The site is unaffected.
- `app/(console)/admin/ui/usePoll.ts`: an answer identical to the last one (ignoring a `now` field that moved < 30 s) keeps the same state object, no re-render.

## Before / after (prod build copies, home steady state and login -> console first 15 s)
| Metric | Before 4x | After 4x |
|---|---|---|
| Steady frame avg (home) | 44 ms | 25 ms |
| Steady frame p95 | 56 ms | 56 ms |
| Frames in first 15 s (home) | 471 | 439 (noise; stats room 446 -> 870) |
| WebGL contexts | 3 | 2 (twin gone) |
| Long task total, rooms | 4.8-9.2 s | 4.1-5.7 s |
| Worst long task | 0.9-1.5 s | 0.8-1.2 s |

Dev server, 4x: steady avg 47 -> 17 ms (p50 44 -> 11 ms). Prod 1x is already 60+ fps (steady avg ~6 ms both; home worst long task 506 -> 422 ms).
First vs second visit: second visit has the same JS cost (no persistent shader cache), so the first-visit penalty is dev route compile plus stage init.

## Skipped
- Pausing/virtualising CSS animations, lazy-loading rooms or the map: measured gain small (<= 8 ms at 4x) or already route-split.
- Reducing pixel ratio / shaders: would change the look.
- The three.js evaluation task and compile chunks: unchanged.
- Prod "before" differs from "after" only by `lite` (usePoll fix was in both prod copies).
