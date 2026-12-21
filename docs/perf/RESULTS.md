# Perf results (prod build, Chrome real GPU, S1 cold load of `/`, `NOGL=1`)

Raw data: `docs/perf/data/s1_final_x1_cold.*`, `s1_final_x4_cold.*` (after); `s1_prodnogl_x1_cold.*`, `s1_prodnogl_x4_cold.*` (before).

| Metric | Before 1x | After 1x | Before 4x | After 4x |
|---|---|---|---|---|
| Worst long task at first stage frame | 3664-5120 ms | ~600 ms (largest single task of the stage start; the rest of the 41 programs are spread over 20+ tasks of 50-250 ms) | ~5177 ms | ~1209 ms |
| Worst long task of the whole load | 3664 ms (4191 with GL hooks) | 683-756 ms (that one is React hydration, 0.7-1.0 s, unchanged) | 5177 ms | 1209 ms |
| Long tasks > 50 ms (count) | 11 | 22-25 | 242 | 239 |
| Long task total | 6919 ms | ~4700-4900 ms | 27891 ms | 21660 ms |
| Twin build, long tasks | 1285-1367 ms (one) | 446 + 145 + 52 ms | ~1.2 s class | not built inside the 12 s window |
| Stage frame render of her first frame | all 41 programs introspected + shadow pass created in it | none: program count is 41 before and after the first real frame | | |

The count of long tasks went up on purpose: one 3.7-5 s freeze became many short tasks.

## What changed

- A. `app/(site)/mascot/stage.ts`
  - `renderer.debug.checkShaderErrors = false` in production (also on the twin renderer). Dev keeps it on.
  - `compileChunked()`: replaces one `compileAsync(root)` burst with one mesh per task.
  - `warmPrograms()`: `getUniforms()/getAttributes()` of each program in its own task, then `warmDraw()`: one mesh at a time into a 64 px buffer, each on its own task, before `setLoad('ready')`. This creates the 12 shadow-pass depth programs, morph/skin textures and geometry buffers up front. Verified: `renderer.info.programs` stays at 41 through the first real frame.
  - Skipped: starting the stage later than the gate entrance (the gate waits for her), reducing program count.
- B. Twin kept as a second renderer. Built the same way (chunked compile, per-program warm, per-mesh warm draw). Her own frames keep running between those tasks: the visibility swap (her / twin) only spans the single render call. Not merged into one renderer: a scissored drawImage copy would change antialiasing/buffer sizing and risk the look.
- C. `pick()` now skips slots that IntersectionObserver reports as off screen (`known/inView/offscreen` in stage.ts), so `getBoundingClientRect` + clipping-ancestor walk happens only for slots in view. A slot the observer has not reported yet is measured as before.
  Skipped (visual risk): lower shadow rate, 30 fps cap, merging SkinnedMeshes, outline skip.
- E. `app/(site)/Portfolio.tsx` + `app/(site)/styles/base.css`: one IntersectionObserver (rootMargin 300px) sets `data-off` on `main > section`; `section[data-off] *` gets `animation-play-state: paused`. Off-screen infinite animations stop; on screen nothing changes.
  Skipped: `.glass` backdrop-filter (blur 18 + saturate 1.5) and content-visibility, they change the look.
- F. Favicons: new `public/images/icon-64.png` (6 KB) and `icon-192.png` (34 KB) used for icon/apple in `(site)`, `(commissions)`, `(door)`, `(legacy)` layouts and `global-not-found.tsx`. OG image still `logo.png`.

## Tried and reverted

- D (`next/dynamic` for below-the-fold sections): no measurable change. The 0.7-1.0 s hydration task is the commit/effect phase, not render slices. Reverted to keep the HTML/CSS path identical.
- Pre-compiling the shadow depth programs async via swapped materials: the cache keys did not match the shadow pass (still 12 new programs), so reverted. The remaining per-mesh stalls (up to ~600 ms at 1x for the body meshes) are morph/skin texture uploads and cannot be split further.

## Scroll (S2/S6) caveat

The monitor refresh in this session is 60 Hz; the baseline was recorded at roughly 100 Hz (stats no-backdrop 10.6 ms). With the CPU profiler attached, S2 now counts every 33 ms frame, so S2 and S6 averages are not comparable with the old data. A no-profiler wheel scroll through collabs and stats holds 60 fps (avg 16.7-17.6 ms, 4-15 frames over 24 ms per 250). Frames in the 5 s stats window: 295 (before 264).
Not measured: the effect of the IO prefilter in isolation (no baseline build).

## Visual risk to eyeball

- Her first appearance: she is warmed with off-screen draws before reveal. No visual path changed, but check the gate/loader hand-off and the hero drop-in once.
- Slot selection with IO prefilter: gag slots (`data-overlay`) and section slots should still win in the same order.
- Paused off-screen animations resume from where they stopped (collabs drift, stats marquee).

## 2026-12-21: first visit weight (prod build, Chrome, 1400x800, localhost)

| Home | Before | After |
|---|---|---|
| Downloaded until usable | 39.6 MB | 5.2 MB |
| Worst long task of the load | 775 ms | 203 ms |
| Usable at | 8.3 s | 7.0 s |
| One extra outfit, asked for -> on screen | ~4.8 s | ~1 s |

- Outfits load when #avatars comes on screen (first ones), or when a sheet opens (the rest of that wardrobe). Before: all ten under the loader.
- `tools/mascot/share-tex.mjs`: byte-identical textures of different outfits have one url (10.4 MB of repeats). Re-run after any outfit export.
- WebGL probe and the raffle machine set-up moved out of hydration.
- Not fixed: the first scroll of a first visit still drops frames (50-300 ms) while the browser compiles GPU pipelines for each section's CSS effects. A second visit in the same browser had 3 such frames instead of 17.
