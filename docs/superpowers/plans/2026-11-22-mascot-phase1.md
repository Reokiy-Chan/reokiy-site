# Airi mascot, phase 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Airi, a 3D model in the Serene outfit with her lilToon-like look, appears in the site's mascot slots. She breathes, sways, blinks and follows the cursor with her head. One shared WebGL canvas draws her; the model loads once.

**Architecture:** Unity exports a skinned GLB through UniGLTF, plus a `mats.json` of lilToon params and WebP textures. `tools/avatar.py publish` compresses them into `public/mascot/serene/`. On the site, `MascotLayer` mounts a fixed, pointer-transparent canvas. After the loader finishes, on ≥768 px with WebGL, it dynamically imports `stage.ts`. `stage.ts` loads `three` and the model, picks the most-visible registered `MascotSlot`, and draws Airi scissored into that slot's rect every frame.

**Tech Stack:** Next.js 16 App Router, React 19, TS. `three` is the only new runtime dependency, imported dynamically. Unity 2022.3.22f1 + UniGLTF in the work copy. `npx @gltf-transform/cli` and Pillow, used as tools.

**Spec:** `docs/superpowers/specs/2026-11-22-mascot-integration-design.md`. Background: `docs/avatar-spike/report.md`.

## Global Constraints

- **No mascot and no 3D downloads below 768 px.** Neither `three` nor any `/mascot/` file may be requested.
- `prefers-reduced-motion`: Airi stands still in the rest pose. Blink stays. Slot changes are instant, with no fade.
- If WebGL or the load fails, the capsules stay as they are today and nothing shows to the user.
- The first render must not wait for 3D. Loading starts only after the loader finishes (Portfolio `phase === 'done'`) and then `requestIdleCallback` fires.
- Budget: **≤ 8 MB transferred** per outfit (GLB, mats.json and tex together). 60 fps on a mid desktop with Airi on screen.
- Default outfit: **`serene`**, set by one constant.
- Only one Airi is drawn at a time, in the slot with the largest visible area. The fade on change is about 200 ms.
- She is always scissored to the slot rect, intersected with the nearest clipping ancestor's rect. While she is drawn, the capsule in that slot is hidden.
- The canvas sits above sections and below the nav, the `<dialog>` popups (top layer) and the gate/loader.
- Pixel ratio is capped at 2. Rendering stops when no slot is visible, the tab is hidden, or the loader/gate is up.
- Fidelity bar: the current spike look in `/lab` (`docs/avatar-spike/three/outfits.html`).
- `.act` captions still show only with `?mockup`. Section CSS stays id-scoped (`npm run scope`); shared rules go in `styles/base.css`.
- Never touch `D:/Reo1` (the original). Unity work happens in `D:/Reo1-spike`, where installing UniGLTF (`com.vrmc.gltf`) is authorised.
- No unit tests (project convention). Verification is `npx tsc --noEmit`, `npm run build`, `npm run scope`, plus browser checks. After a build, restore `public/sitemap-0.xml` and `tsconfig.tsbuildinfo` with `git checkout --`.
- One commit per task.

## Review Focus

1. **Phone or narrow window.** At 375 px wide, the network tab shows no `three` chunk and no `/mascot/` request, and the capsules stay hidden as today. Owned by Task 4, step 5.
2. **Pinned sections.** When a nav link jumps or the window resizes into the middle of `#journey` or `#music`, Airi lands on the correct slot rect, with no lag frame showing her in the old spot. Owned by Task 4, step 6.
3. **Popup open.** With a raffle or commission dialog open, the dialog covers Airi. Owned by Task 4, step 6.
4. **WebGL unavailable or a 404 on the GLB.** The capsules stay and the console shows no uncaught error. Owned by Task 4, step 7.
5. **Light theme.** Airi is not a dark blob on a light section; the ambient light gets lifted. Owned by Task 5, step 2.

---

### Task 1: Skinned export and publish

**Files:**
- Modify: `tools/unity/WebSpikePrepare.cs` (add the `ExportSkinned` batchmode method)
- Modify: `tools/avatar.py` (add the `publish` subcommand)
- Create: `public/mascot/serene/airi.glb`, `public/mascot/serene/mats.json`, `public/mascot/serene/tex/*.webp`
- Modify: `.gitignore` so `public/mascot/` is **not** ignored. Only `public/lab/` stays ignored.

**Interfaces:**
- Produces:
  - `public/mascot/<slug>/airi.glb`: glTF with one skin (humanoid bone names kept as in Unity, e.g. `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `LeftUpperArm`…) and the face morph targets. Each mesh `extras.id = "<group>|<name>"`, as in the spike.
  - `mats.json`: `Array<{ name: string; shader: string; origShader?: string; queue: number; props: Record<string, number | number[] | { tex: string }> }>`, with `tex` paths relative to `public/mascot/<slug>/`.
  - `python tools/avatar.py publish --outfit <slug> [--src docs/avatar-spike/export-<slug>]`

- [ ] **Step 1:** Install UniGLTF in `D:/Reo1-spike`. Add `com.vrmc.gltf` (latest release compatible with Unity 2022.3) from the VRM GitHub releases via a git URL in `Packages/manifest.json`. Wait for the import, then check the log for compile errors.
- [ ] **Step 2:** Implement `WebSpikePrepare.ExportSkinned` (args `-outfit <slug> -out <dir>`):
  - Reuse the existing per-outfit bake (NDMF, strip, unique material names, cutout-per-mesh, and Serene's `High heels_OFF`=100 + platform raise + tights instep flatten).
  - Do **not** bake the pose: keep SkinnedMeshRenderers and bones.
  - Export with UniGLTF's exporter and keep blendshapes (morph targets).
  - Write `mats.json` and the extra lilToon textures as PNGs into `<dir>/tex/`. These are textures the glTF material doesn't carry: shadow masks, matcap, AO, outline mask, normal maps if UniGLTF drops them.
  - Log the morph target names whose name matches `/blink|まばたき|eye_close|close/i`.
- [ ] **Step 3:** Implement `publish`:
  1. `npx @gltf-transform/cli optimize <src>/airi.glb public/mascot/<slug>/airi.glb --compress meshopt --texture-compress webp --texture-size 1024`.
  2. Convert `<src>/tex/*.png` to WebP (max 1024, quality 85) with Pillow, run as `python -I`.
  3. Rewrite the `tex` paths in `mats.json` to `.webp`.
  4. Print the per-file and total size, and **exit 1 if the total is > 8 MB**.
- [ ] **Step 4: Verify.**
  - `python tools/avatar.py publish --outfit serene` exits 0 with total ≤ 8 MB.
  - `node -e` with `@gltf-transform/core` via npx, or `npx @gltf-transform/cli inspect public/mascot/serene/airi.glb`, shows ≥1 skin and morph targets including a blink shape.
  - Load the GLB in `docs/avatar-spike/three/outfits.html`, or in a scratch copy pointed at it: Serene's feet sit flat on the footbed and nothing pokes through.
- [ ] **Step 5: Commit.** Include the tools and `public/mascot/serene/`. Message: `feat(mascot): skinned serene export + publish pipeline`.

### Task 2: lilToon-like material module

**Files:**
- Create: `app/(site)/mascot/material.ts`
- Create: `app/(lab)/lab/mascot/page.tsx` (dev-only, same gating as `/lab`)
- Modify: `package.json` (add `three` and `@types/three` with exact versions; use the version the spike pinned, `0.170.0`)

**Interfaces:**
- Produces:
  - `type LightRig = { dir: THREE.Vector3; ambient: THREE.Color; shadow: THREE.DirectionalLight }`
  - `function applyLilMaterials(root: THREE.Object3D, mats: MatsJson, base: string, rig: LightRig): void`. It replaces every mesh material in `root` with the lilToon-like `ShaderMaterial`, adds inverted-hull outline meshes where `_OutlineWidth > 0` (or the hair override), sets cast/receive shadow and customDepth for cutout, and must work with **SkinnedMesh and morph targets**: include three's `skinning_pars_vertex`/`morphtarget_pars_vertex` chunks.
  - `type MatsJson` matching Task 1's `mats.json`.

- [ ] **Step 1:** Port the shader and material logic from `docs/avatar-spike/three/outfits.html`: toon shadow, 2nd shadow, rim, matcap, normal maps, hair matte step, PCSS, outline, and the cutout/transparent handling. Move it into `material.ts` as typed functions. Behaviour must not change.
- [ ] **Step 2:** Add the skinning and morph support to the vertex shader and to the outline hull.
- [ ] **Step 3:** Build `/lab/mascot`, a dev-only client page. It loads `/mascot/serene/airi.glb` and `mats.json` with `GLTFLoader` and `MeshoptDecoder`, calls `applyLilMaterials`, and renders at 360×520 with the spike camera (`docs/avatar-spike/three/camera.json` values inlined as constants).
- [ ] **Step 4: Verify.**
  - `npx tsc --noEmit` is clean.
  - Screenshot `/lab/mascot` next to `docs/avatar-spike/outfit-serene.png`. They match apart from the pose, which is still T-pose here. Look at both.
  - The console has no shader compile errors. `renderer.capabilities.maxTextures` is logged; if any material exceeds it, drop its 3rd layer, then its 2nd layer, then its matcap, and log which.
- [ ] **Step 5: Commit.** `feat(mascot): lilToon-like material module with skinning`.

### Task 3: Procedural life

**Files:**
- Create: `app/(site)/mascot/life.ts`
- Modify: `app/(lab)/lab/mascot/page.tsx` (drive it; add a "reduced" checkbox)

**Interfaces:**
- Consumes: the skinned root from Task 2.
- Produces: `function createLife(root: THREE.Object3D, opts: { reduced: boolean }): { update(dt: number, pointer: { x: number; y: number } | null): void }`. `pointer` is in −1..1 relative to the slot centre, or `null` when unknown.

- [ ] **Step 1:** **Rest pose.** On creation, rotate `LeftUpperArm`/`RightUpperArm` down about 70° and the elbows about 10° (tune visually), so she stands arms-down. Check that the Serene garters, gloves and tights deform cleanly.
- [ ] **Step 2:** **Life**, all frame-rate independent:
  - breathing: `Chest` scale y 1 ± 0.012, period 4 s;
  - sway: `Hips` rotation z ± 1.5°, period 7 s, plus `Spine` counter-rotation;
  - blink: the blink morph to 1 over 60 ms, held 40 ms, back over 90 ms, at random 2–6 s intervals;
  - head and neck look-at: the pointer target is clamped to ±35° yaw and ±20° pitch, split 60 % `Head` / 40 % `Neck`, with critically damped smoothing (~0.25 s).
- [ ] **Step 3:** `reduced: true` keeps only the rest pose and the blink.
- [ ] **Step 4: Verify** in `/lab/mascot`:
  - She stands arms-down and breathes.
  - The head follows the mouse inside the limits.
  - She blinks.
  - "Reduced" stops everything except the blink.
  - No clipping of hair through the shoulders from the arm pose. If there is some, lower the arm angle.
- [ ] **Step 5: Commit.** `feat(mascot): rest pose, breathing, sway, blink, look-at`.

### Task 4: Shared canvas on the site

**Files:**
- Create: `app/(site)/mascot/registry.ts`
- Create: `app/(site)/mascot/stage.ts`
- Create: `app/(site)/mascot/config.ts`
- Create: `app/(site)/components/MascotLayer.tsx`
- Modify: `app/(site)/components/MascotSlot.tsx` (register the `.m` element)
- Modify: `app/(site)/Portfolio.tsx` (mount `<MascotLayer ready={phase === 'done'} />`)
- Modify: `app/(site)/styles/base.css` (`.m.has-3d .body{visibility:hidden}`, plus the canvas rule `#mascot3d{position:fixed;inset:0;pointer-events:none;z-index:<just below nav>}`)

**Interfaces:**
- Consumes: `applyLilMaterials` (Task 2), `createLife` (Task 3).
- Produces:
  - `config.ts`: `export const MASCOT_OUTFIT = 'serene'` and `export const mascotBase = (o: string) => \`/mascot/${o}/\``.
  - `registry.ts`: `registerSlot(id: string, el: HTMLElement): () => void` and `slots(): ReadonlyMap<string, HTMLElement>`. A module-level map, no React context.
  - `stage.ts`: `export async function startStage(canvas: HTMLCanvasElement, opts: { reduced: boolean }): Promise<() => void>`. It resolves to a dispose function and rejects if WebGL or the load fails.
  - `MascotLayer.tsx`: a client component `({ ready }: { ready: boolean })` that renders `<canvas id="mascot3d">` only when `ready`, `matchMedia('(min-width:768px)')` matches and WebGL is available. It then waits for `requestIdleCallback` (with a `setTimeout(…, 1)` fallback) and `import('../mascot/stage')`. On rejection it removes the canvas silently.

- [ ] **Step 1:** `registry.ts`, and register in `MascotSlot` with a `useEffect` on the `.m` root.
- [ ] **Step 2:** `stage.ts`:
  - **Load:** `three`, `GLTFLoader` and `MeshoptDecoder` are dynamic imports inside `stage.ts`. Then `applyLilMaterials`, then `createLife`.
  - **Pick the slot:** keep an `IntersectionObserver` over `slots()`. The active slot is the one with the largest `intersectionRect` area. Recompute on observer callbacks and on `resize`.
  - **Per frame:**
    - read the active slot's `getBoundingClientRect()`;
    - intersect it with the rect of the nearest ancestor whose computed `overflow` isn't `visible` or whose `clip-path` isn't `none` (cache this per slot);
    - set the viewport to the full slot rect and the scissor to the intersection, both converted to canvas pixels with y flipped;
    - fit the camera so head-to-feet fills the slot height (fixed FOV 20°, distance from the model's bounding height);
    - render.
  - **Change of active slot:** fade `canvas.style.opacity` 1→0 over 100 ms, switch, then 0→1 over 100 ms. With `reduced`, switch instantly. Toggle `.has-3d` on the old and new `.m`.
  - **Pause** when no slot intersects, when `document.hidden`, or when `document.body.classList.contains('locked')`.
  - **Pointer:** a `pointermove` on `window` is mapped to −1..1 relative to the active slot's centre (scaled by 1.5× the viewport size) and passed to `life.update`.
  - **Dispose:** cancel rAF, disconnect observers, dispose the renderer, and remove `.has-3d` from every slot.
- [ ] **Step 3:** `MascotLayer.tsx` and the mount in `Portfolio.tsx`, plus the base.css rules. The `z-index` is one below the nav's: read the nav rule in `styles/sections/nav.css`.
- [ ] **Step 4: Verify the build.**
  - `npx tsc --noEmit`, `npm run build` and `npm run scope` are clean. Restore the sitemap and tsbuildinfo afterwards.
  - Start `npx next start -p 3000`. At 1440×900, scroll the whole page: Airi appears in each slot, in the capsule's place, with the capsule hidden, and switches between slots with the fade.
- [ ] **Step 5: Verify the phone case** (Review Focus 1). At 375×812 with Playwright, `page.on('request')` records no URL containing `/mascot/` and no chunk containing `three`, and there is no `#mascot3d` in the DOM.
- [ ] **Step 6: Verify pinned sections and popups** (Review Focus 2 and 3).
  - Use the nav links to jump to `#journey` and `#music`, and resize the window while in the middle of each. Take a screenshot right after each jump: Airi is on the slot, not where it used to be.
  - Open the raffle and commission popups: the dialog covers her.
- [ ] **Step 7: Verify failure** (Review Focus 4).
  - With Playwright, route `**/mascot/**` to a 404: the capsules stay and there is no uncaught error in the console.
  - Launch Chromium with `--disable-webgl`: same result.
- [ ] **Step 8: Verify the visual tool.** Run `node tools/visual-check.mjs --theme both` (see its header). The only differences against the mockup are inside the mascot slots. Record any others and fix them.
- [ ] **Step 9: Commit.** `feat(mascot): shared canvas renders Airi in the visible mascot slot`.

### Task 5: Performance, theme and docs

**Files:**
- Modify: `app/(site)/mascot/stage.ts` (tuning only)
- Modify: `docs/superpowers/2026-11-22-trabajo-pendiente.md` (§A status)
- Modify: `.claude/skills/reokiy-design/SKILL.md`: the mascot capsule row gets a note that the capsule is now the fallback.

- [ ] **Step 1: Performance.** Use Playwright on `next start`, 1440×900, scrolled to the hero. Count rAF frames over 10 s (the same method as `docs/avatar-spike/measure.mjs`): the average is ≥ 58 fps. If it is lower, reduce, in this order:
  1. the shadow map from 2048 to 1024;
  2. the PCSS samples;
  3. the pixel ratio to 1.5.

  Also check that LCP with the mascot is within ±100 ms of LCP with `NEXT_PUBLIC_MASCOT=0` (add that kill switch to `MascotLayer`). Use the Lighthouse desktop run, as before.
- [ ] **Step 2: Light theme** (Review Focus 5). Screenshot the hero and stats in both themes. In light, raise the ambient by about 20 % (read `document.documentElement.dataset.theme`; listen for changes with a `MutationObserver`) until she reads as she does on dark. Look at both.
- [ ] **Step 3: Docs.** In trabajo-pendiente §A, mark phase 1 done and list what is left: the slot actions and gags (block B), travel between slots, physics, family avatars, and the fidelity gaps from the report. Add the SKILL.md note.
- [ ] **Step 4: Verify.** `npx tsc --noEmit`, `npm run build` and `npm run scope` are clean.
- [ ] **Step 5: Commit.** `perf(mascot): tune for 60fps, light theme, docs`.
