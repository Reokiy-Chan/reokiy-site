# Avatar web spike (block A): Unity WebGL vs three.js port

> **For agentic workers:** this is a throwaway spike, not product code. Execute the tasks in order, yourself, in this session. **No subagents.** Steps use checkbox (`- [ ]`) syntax. When a step says STOP, write what you found to the report and end your turn with status BLOCKED.

**Goal:** find out, with numbers and screenshots, whether Airi can be shown on the web with her VRChat look (lilToon and PCSS4lilToon lighting). Compare two ways: (1) a Unity WebGL build of the real shaders, (2) a three.js scene with a hand-written lilToon-like shader. The result is a report with a recommendation, not something we ship.

**Why:** the user wants the avatars on the site to look as close as possible to VRChat; they rely on lilToon, PCSS and custom lighting. A plain VRM/MToon export loses that. Unity WebGL keeps the shaders but may be heavy; the three.js port is light but only as faithful as the port. We measure both before choosing.

**Tools:** `tools/avatar.py` (inventory, copy, build-webgl, serve), `tools/unity/WebSpikeBuild.cs` (batchmode WebGL build), Playwright (already a devDependency), Python 3.12.

**Spec:** this document plus `docs/superpowers/2026-11-22-trabajo-pendiente.md` §A. Project memory: fidelity comes first.

## Global Constraints

- **The original project `D:/Reo1/Airi Crimson` is read-only.** Its working copy is `D:/Reo1-spike`. Never write to `D:/Reo1`.
- **The avatar is paid and licensed.** Never commit meshes, textures, materials, `.glb` files, Unity builds or screenshots of the avatar. Everything under `docs/avatar-spike/` is gitignored except `report.md`.
- Unity version: **2022.3.22f1**, the VRChat version. Color space: **Linear**.
- Downloads are not allowed. If a package or Unity itself is missing, STOP and ask (Task 0 says what to ask for).
- No changes to the site (`app/`, `styles/`, `package.json`). The three.js prototype is one static HTML file that loads three from a pinned CDN URL.
- Time-box: if a task takes more than ~2 h of effort without progress, write down what blocked it and move on to the next task.
- Ports: the WebGL build is served on **3482** and the three.js prototype on **3483**. Port 3000 is the site; do not use it.
- Python that reads files from the Unity project runs with `python -I`.

## Review Focus

1. **lilToon fails to compile for WebGL** (shader errors in the build log, pink materials). Record which shader variants fail; tessellation (`lts_tess`) will not work on WebGL2, so swap those materials to the plain `lts` variant and say so in the report.
2. **VRChat, Modular Avatar or VRCFury scripts in the scene** break the WebGL build. Strip them from a baked copy; never edit the original prefab.
3. **PCSS looks different because the light setup is missing.** The look depends on `PCSS_Setup_for_MA` lights (`SelfLight`, `OptionalLight`, cookie `MaskCookie.png`), not just the material. Keep those lights in the spike scene.
4. **Reference screenshot does not match the web camera.** Use the same camera position, FOV and resolution in Unity, WebGL and three.js, or the comparison is worthless.
5. **Mobile.** Measure on a throttled mobile profile too; a build that is only fine on desktop fails the site (the mascot is hidden below 768 px anyway, but tablets count).

---

### Task 0: Prerequisites (may need the user)

- [ ] **Step 1:** Run `python tools/avatar.py inventory "D:/Reo1/Airi Crimson" --out docs/avatar-spike/inventory.md` and read it.
- [ ] **Step 2:** Check that `D:/Reo1/Airi Crimson/Packages/` and `ProjectSettings/` exist. **Restored 2026-11-22** (lilToon, VRChat SDK, Modular Avatar/NDMF, VRCFury, Av3Manager, avatar-compressor, Gesture Manager, SPS configurator; Unity 2022.3.22f1; all lilToon shader GUIDs resolve). If they are missing again, STOP and ask the user for one of these:
  - (a) the two folders from their original VCC project, copied into `D:/Reo1/Airi Crimson/`, or
  - (b) permission to rebuild them: create a new VCC avatar project (Unity 2022.3.22f1) with **lilToon, VRChat SDK Avatars, Modular Avatar, VRCFury and GogoLoco**, then copy `Assets/` from the original into it. The user does this in VCC; you do not download anything.
- [ ] **Step 3:** Find `Unity.exe` 2022.3.22f1. Ask the user for its path; do not scan the disks. On this machine it is `D:/2022.3.22f1/Editor/Unity.exe` (on 2026-11-22 it had only Android and Windows modules, no WebGL). The **WebGL Build Support** module must be installed. Check `<Editor>/Data/PlaybackEngines/WebGLSupport`. If it is missing, STOP and ask the user to add it in Unity Hub.

Done when: inventory says Packages/ and ProjectSettings/ are present, and you have a Unity path with WebGLSupport.

### Task 1: Working copy that opens

- [ ] **Step 1:** `python tools/avatar.py copy "D:/Reo1/Airi Crimson" "D:/Reo1-spike"`.
- [ ] **Step 2:** Import once in batchmode. In the background, run `"<Unity.exe>" -batchmode -quit -projectPath "D:/Reo1-spike" -logFile docs/avatar-spike/import.log`. The first import of 5 GB takes a long time.
- [ ] **Step 3:** Check the log: `Select-String docs/avatar-spike/import.log -Pattern "error CS|Shader error|Compilation failed"`. Expect none. Compile errors from a missing package mean going back to Task 0.

Done when: the import exits 0 with no compile errors.

### Task 2: Spike scene with a baked, stripped avatar

Add a second editor script, `tools/unity/WebSpikePrepare.cs`. `build-webgl` copies only `WebSpikeBuild.cs`, so copy this one into `D:/Reo1-spike/Assets/Editor/WebSpike/` yourself. It has one batchmode entry point, `WebSpikePrepare.Run`, which does the following:

1. Opens `Assets/scene.unity` and finds the active avatar root, the GameObject with a `VRCAvatarDescriptor` whose name contains `Airi`. Log every candidate. If there is more than one, take the active one.
2. Bakes Modular Avatar onto a clone with `nadena.dev.modular_avatar.core.editor.AvatarProcessor.ProcessAvatar(clone)`. If that API is not there, use the manual bake menu item via `EditorApplication.ExecuteMenuItem("Tools/NDM Framework/Manual bake avatar")`. Note in the report which one worked. VRCFury may not bake in batchmode; if it doesn't, skip it, because SPS and toggles are not part of the look.
3. On the baked clone, removes every component whose type is not in UnityEngine or UnityEditor (`type.Namespace` does not start with `UnityEngine`). Also removes `Animator` controllers, so she stays in rest pose. Keep renderers, meshes, materials and lights.
4. Builds a new scene, `Assets/WebSpike/Spike.unity`, containing:
   - the stripped avatar at the origin;
   - the `PCSS_Setup_for_MA` lights, unpacked from the prefab with only Light and Transform kept and placed as they were on the avatar;
   - one Camera at a fixed spot, framing her from head to knees (the hero mascot slot is 360×520). Clear color `#16131a` (`--ink` in the site's dark theme). The camera's position, rotation and FOV go to `docs/avatar-spike/camera.json`;
   - a tiny `Turntable : MonoBehaviour` in `Assets/WebSpike/`, rotating the avatar 20°/s around Y. `WebSpikeBuild` disables it for the reference capture.
5. Swaps any material whose shader is `lts_tess*` to the matching non-tess `lts*` shader and logs each swap.
6. Dumps every material on the avatar to `docs/avatar-spike/materials.json`: for each material, the shader name, render queue, and every float, color, vector and texture property (texture as the asset path). Task 4 ports from this file.
7. Saves the scene.

Also add `WebSpikeBuild.Capture`: open Spike.unity, disable Turntable, render the camera to a 720×1040 RenderTexture and save `docs/avatar-spike/ref-unity.png`.

- [ ] **Step 1:** Write `WebSpikePrepare.cs`, add `Capture` to `tools/unity/WebSpikeBuild.cs`, and copy both into the spike project.
- [ ] **Step 2:** Run `"<Unity.exe>" -batchmode -quit -projectPath D:/Reo1-spike -executeMethod WebSpikePrepare.Run -logFile docs/avatar-spike/prepare.log`. Expect exit 0, plus `Spike.unity`, `materials.json` and `camera.json`.
- [ ] **Step 3:** Run Capture the same way, without `-nographics`. Open `ref-unity.png` and check that she is lit, not pink, not black, and framed.

Done when: `ref-unity.png` looks like Airi in VRChat.

### Task 3: Unity WebGL build and measurements

- [ ] **Step 1:** Build: `python tools/avatar.py build-webgl D:/Reo1-spike --unity "<Unity.exe>" --scene Assets/WebSpike/Spike.unity --out docs/avatar-spike/webgl`. Write down the total size and the size of each file it prints.
- [ ] **Step 2:** If shaders fail, grep the log for `Shader error` and record each failing variant. Fix what is cheap, such as a keyword or variant swap. Do not rewrite lilToon.
- [ ] **Step 3:** Serve it: `python tools/avatar.py serve docs/avatar-spike/webgl --port 3482`, in the background.
- [ ] **Step 4:** Write `docs/avatar-spike/measure.mjs`, a Playwright script that takes a URL and a label and does the following:
  - opens Chromium at 1440×900 (desktop) and again with a Pixel 7 profile plus `Emulation.setCPUThrottlingRate` 4 over CDP (mobile);
  - records **time to first frame**: from navigation start until the canvas is not blank (sample `getImageData` every 100 ms), with a 60 s cap;
  - records **FPS**: counts `requestAnimationFrame` callbacks for 10 s after the first frame, and reports the average and the 1% low;
  - records **transferred bytes**: the sum of the response sizes;
  - writes `docs/avatar-spike/<label>-<profile>.png` with the turntable at 0°, plus `docs/avatar-spike/<label>.json` with the numbers.
  For the WebGL page, wait for the Unity loader's `createUnityInstance` promise rather than pixels when you can; fall back to pixels.
- [ ] **Step 5:** Run it twice for `webgl` (the second run is a warm cache) and keep both.

Done when: `webgl.json` has size, first frame (cold and warm), and FPS (desktop and mobile).

### Task 4: three.js port prototype

- [ ] **Step 1: Export the mesh.** From the baked, stripped avatar, export GLB. If UniGLTF (`com.vrmc.gltf`) is installed in the spike project, use `UniGLTF` export from a batchmode method `WebSpikePrepare.ExportGlb` to `docs/avatar-spike/three/airi.glb`. Otherwise use FBX Exporter (`com.unity.formats.fbx`) **only if it is already in the project**, then convert. If neither is there, STOP this task, record it, and go to Task 5 with the WebGL result alone. Downloading is not allowed.
- [ ] **Step 2: Write `docs/avatar-spike/three/index.html`.** Load three via an importmap from `https://cdn.jsdelivr.net/npm/three@0.170.0/` (module build, plus `examples/jsm` GLTFLoader). Use the camera from `camera.json`, the same clear color, and the same turntable at 20°/s.
- [ ] **Step 3: lilToon-like material.** Write one `ShaderMaterial` (or `onBeforeCompile` on `MeshStandardMaterial`) driven by `materials.json`. Port, in this order, and stop when time runs out:
  1. `_MainTex`/`_Color`;
  2. lilToon shadow: `_ShadowColor`, `_ShadowBorder`, `_ShadowBlur`, then `_Shadow2nd*`;
  3. `_RimColor`/`_RimBorder`/`_RimBlur`;
  4. `_MatCapTex`/`_MatCapBlend`;
  5. outline (inverted hull, `_OutlineWidth`/`_OutlineColor`);
  6. cutout and transparent queues.
  Note each one you skip.
- [ ] **Step 4: PCSS.** Use three's soft shadows (`renderer.shadowMap.type = THREE.PCFSoftShadowMap`) with lights placed like `PCSS_Setup_for_MA`. If there is time, patch `shadowmap_pars_fragment` with a PCSS blocker search (the three.js `webgl_shadowmap_pcss` example), and write down which approach is in the screenshot.
- [ ] **Step 5:** Serve with `python tools/avatar.py serve docs/avatar-spike/three --port 3483` and run `measure.mjs` with label `three`, both profiles, cold and warm.

Done when: `three.json` and its screenshots exist, or the reason this task stopped is written down.

### Task 5: Report

- [ ] **Step 1:** Write `docs/avatar-spike/report.md`, in Spanish, the user's language, with these parts:
  - **Results table:** build size, transferred bytes, first frame (cold and warm), FPS (average and 1% low) on desktop and on mobile at 4× throttle, for WebGL and three.js.
  - **Fidelity:** `ref-unity.png` beside the WebGL and three.js desktop screenshots. Add three to five lines on what differs (shadow edges, rim, outline, colors) and on which lilToon features were ported or skipped. The screenshots are not committed, so describe them in words; the user opens the PNGs locally.
  - **Problems:** shader variants that failed, components that had to be stripped, and the bake method used.
  - **Recommendation:** one of the following, with a one-paragraph reason:
    - (a) Unity WebGL for the site;
    - (b) three.js port;
    - (c) hybrid: three.js on page load and WebGL in a "closer look" view;
    - (d) pre-rendered video.
  - **Next steps** for the other avatars: what each one needs, using the inventory.
- [ ] **Step 2:** Add these lines to `.gitignore` if they are not there yet:
  ```
  docs/avatar-spike/*
  !docs/avatar-spike/report.md
  ```
- [ ] **Step 3:** Commit `tools/avatar.py`, `tools/unity/*.cs`, `docs/avatar-spike/measure.mjs` (force-add it with `git add -f`, since it is a tool and not an asset), `.gitignore` and `report.md` in a single commit: `spike(avatar): webgl vs three.js comparison`.
- [ ] **Step 4:** Stop every server you started.

## Doing it by hand (user)

The same steps, without an agent:

```powershell
python tools/avatar.py inventory "D:/Reo1/Airi Crimson"
```
```powershell
python tools/avatar.py copy "D:/Reo1/Airi Crimson" "D:/Reo1-spike"
```
Open `D:/Reo1-spike` in Unity 2022.3.22f1. Create a scene with Airi, the PCSS lights and a camera, then save it as `Assets/WebSpike/Spike.unity`.
```powershell
python tools/avatar.py build-webgl "D:/Reo1-spike" --unity "D:/2022.3.22f1/Editor/Unity.exe" --scene Assets/WebSpike/Spike.unity --out docs/avatar-spike/webgl
```
```powershell
python tools/avatar.py serve docs/avatar-spike/webgl --port 3482
```
Open http://localhost:3482 and compare it with the Game view in Unity.
