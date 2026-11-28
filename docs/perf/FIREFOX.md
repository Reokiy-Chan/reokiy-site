# Firefox perf (prod build, headed Playwright Firefox 159, hardware WebGL)

Harness: `docs/perf/scripts/ff_s1.mjs <base> <label> headed` (env `WARMGPU=1` opens a throwaway WebGL context first so the GPU process is already up, `NOGLHOOK=1` drops the GL call timing). Raw data `docs/perf/data/ff_*.json`. Machine: GTX 980 (ANGLE D3D11), monitor refresh 60-144 Hz, so absolute fps varies; compare worst frames and stall counts. Frame sampler = rAF deltas; main-thread stalls = setTimeout(0) heartbeat (`hbWorst`).

Scenario: `/` cold, age gate, click "yes", loader, unlock, 8 s on the hero, wait (twin build window), scroll to `#raffles`, 5 s on the capsule machine.

## Before / after (3 runs before, 2-3 after, worst-case shown as range)

| Phase | Metric | Before | After |
|---|---|---|---|
| Hero, first 8 s after the loader | worst frame / main-thread stall | 4584-4695 ms (one freeze) | 83-128 ms |
| Hero, first 8 s | frames > 50 ms | 2 | 1 |
| Twin build window (10 s after) | worst frame | 3323-3473 ms | 489-522 ms (still 20-27 fps while it builds) |
| Scroll to #raffles | worst frame | 1267-1362 ms, heartbeat up to 4.6 s | 334-368 ms, heartbeat < 115 ms |
| Capsule machine idle (5 s) | worst frame / p95 | 22-33 ms / 11 ms | 39-45 ms / 17-33 ms (twin build is paused while it is visible, see below; 50-77 fps on this 60-144 Hz screen) |
| Loader (click to unlock) | worst frame | 94-506 ms | 1.2-1.3 s (see "not fixed") |
| Age gate (first 3 s) | worst frame | 33-199 ms | 111-200 ms (unchanged, hydration) |
| Twin WebGL context created | after unlock | +1.5-2 s | +9-10 s |

The capsule machine itself was never the problem: its physics only runs while `#raffles` is on screen (IntersectionObserver, 14 capsules, transform writes) and it holds the display rate when nothing else is going on. The hero stickers and idle loops are fine too (hero phase after: 58-87 fps, p95 17-28 ms).

Chrome regression check (`s1_load.mjs`, 1x, cold): worst long task 786 ms, total long tasks 3508 ms (before: 683-756 ms worst, ~4700-4900 ms total). No regression.

An earlier set of Firefox numbers in this task was taken against a stale build (the prod copy's `node_modules` was damaged, builds failed silently) and was discarded; every table above is from builds verified to contain the changes (before = same tree with `gpuIdle` short-circuited and `FIREFOX=false`).

## Root causes (evidence)

1. **Firefox has no `KHR_parallel_shader_compile`** (checked: `getExtension` is null; `scheduler.yield` and `requestIdleCallback` exist). `linkProgram` is queued to the GPU process; the first synchronous call afterwards blocks until the whole queue is compiled. With GL call timing: `getProgramParameter` 164 calls, ~10-12 s total blocked, single calls of 2.1, 5.1 and 6.0 s; even a 20 KB `bufferData` blocked 1.8 s, and `getParameter` 2.5-3.2 s right behind the first compile. Those were the freezes during the loader and right after it. The earlier Chrome-era chunking (one mesh per task) cannot help here: the links are asynchronous, the wait lands on whichever call syncs next.
2. **The twin (second WebGL context)** recompiles all 41 programs and re-uploads geometry/textures. It started 1.5-2 s after unlock, i.e. exactly "after the loading finishes": 4.6 s main-thread freeze plus 3.3 s of frames starved by the GPU process (no main-thread stall at all in those frames: the single GPU process links and composites).
3. Not causes (measured): `#mascot3d` 5x `drop-shadow` filter chain (A/B with `filter:none`: 57.7 vs 55.5 fps, p95 22 ms both), gate and loader CSS, hero sticker physics, capsule machine physics while off screen (gated), `console.log`-free idle loops.

## What changed (all in `app/(site)/mascot/stage.ts`, visuals untouched)

- `gpuIdle(renderer)`: a `fenceSync` + `getSyncParameter` poll on a 6 ms timer. Resolves when the GPU has finished everything queued, without blocking the main thread (verified in a standalone test: 8 heavy programs, fence signalled after 1.2 s with a worst heartbeat of 17 ms, the status query afterwards cost 4 ms).
  - After `compileChunked` (all links done before the uniform lookups).
  - Before the texture uploads (`await compiled` moved ahead of `initTexture`), and after them (mipmaps/uploads drained under the loader, not in her first frames).
  - Between meshes in `warmDraw`.
- Twin, Firefox only (`FIREFOX` = UA contains `Firefox/`): built 9 s after unlock instead of 1.2 s, never while scrolling (700 ms quiet) and its compile/warm-draw steps are paced one mesh at a time with two frames in between (`twinPace`), and held while `#raffles` is on screen (`section[data-off]` absent), so the capsule machine is never competing with it. The knock gag already skips when the twin is not ready, so nothing breaks if the user scrolls early.
- Chrome and other browsers: same twin timing as before; only the fences were added (Chrome not regressed).

## Not fixed / honest caveats

- The twin build still costs ~10-15 s of reduced fps (20-27 fps with frames of 100-500 ms) in Firefox because the GPU process links on the thread that composites. Only avoiding the second context (shared renderer + copy, or an OffscreenCanvas worker) would remove it; skipped for look-fidelity risk. If the owner still feels it, the simplest lever is to not build the twin in Firefox at all (the knock gag then skips).
- Loader phase: ~1.2 s stall remains (the 12 shadow-pass depth programs are created inside `render`, whose own `getUniforms` blocks for each link: 40-280 ms each, plus one ~1.2 s). Pre-compiling those was already tried and reverted (cache keys do not match). In the before runs these stalls were smaller only because the big wait landed later.
- Hydration stalls at the gate (0.3-0.6 s chunks) unchanged.
- First WebGL context creation in a cold Firefox can take 2.5-3 s (seen with and without a warm GPU process in this Playwright build; the owner's long-lived GPU process may be faster).
- Playwright's Firefox is a patched build (rv:159), headed, hardware WebGL via ANGLE D3D11 on a GTX 980. The owner's Firefox version, GPU and monitor differ; WebRender software fallback was not measured. Not measured: `/c`, mobile, 4x CPU throttle (Firefox has none), repeat visits (shader cache).

## To eyeball in the owner's Firefox

- Age gate -> loader -> her arrival: any remaining hitch while the loader plays (expected: a few 100-300 ms steps).
- Hero for the first ~10 s after the loader: should be smooth now.
- At ~10-25 s after unlock, scrolling: the page may be slightly choppy while the twin builds in the background; scrolling pauses the build.
- Capsule machine: should be smooth on entry; the knock gag at the breakers section may appear a bit later than before.
