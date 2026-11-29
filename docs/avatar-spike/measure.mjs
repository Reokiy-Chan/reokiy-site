// Usage: node docs/avatar-spike/measure.mjs <url> <label> [--cap 60] [--headed] [--min-draws 5]
// Measures a page that renders one WebGL canvas: time to first frame, FPS (avg + 1% low), transferred bytes.
// Profiles: desktop (1440x900, dpr 2) and mobile (Pixel 7 + CPU throttle 4x). Runs cold then warm (same browser context, so the
// HTTP cache and Unity's IndexedDB cache are warm on the second run). Writes <label>.json and <label>-<profile>.png (turntable at 0 deg).
// "First frame" = first animation frame, after the app says it is ready, in which >= min-draws draw calls were issued.
// "Ready" = Unity: the loader hid #unity-loading-bar (createUnityInstance resolved). Other pages: set window.__ready = true when the model is in the scene.
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const url = args[0], label = args[1];
if (!url || !label) { console.error("usage: node measure.mjs <url> <label> [--cap 60] [--headed] [--min-draws 5]"); process.exit(2); }
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const CAP_MS = Number(opt("--cap", 60)) * 1000;
const MIN_DRAWS = Number(opt("--min-draws", 5));
const headed = args.includes("--headed");
const FPS_MS = 10000;

const initScript = (minDraws) => {
  window.__draws = 0; window.__frames = []; window.__ready = window.__ready || false; window.__firstFrame = null;
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    for (const fn of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "drawRangeElements"]) {
      const orig = proto[fn]; if (!orig) continue;
      proto[fn] = function (...a) { window.__draws++; return orig.apply(this, a); };
    }
  }
  let last = performance.now(), prevDraws = 0;
  const loop = (t) => {
    const d = window.__draws - prevDraws; prevDraws = window.__draws;
    // Unity: its loader hides #unity-loading-bar once the createUnityInstance promise has resolved (the global is a function declaration,
    // so it cannot be wrapped reliably). Other pages set window.__ready themselves.
    const bar = document.querySelector("#unity-loading-bar");
    if (!window.__ready && bar && bar.style.display === "none") window.__ready = true;
    if (window.__ready && window.__firstFrame === null && d >= minDraws) window.__firstFrame = t;
    if (window.__firstFrame !== null) { window.__frames.push(t - last); }
    last = t;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};

async function runOnce(context, profile, tag) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (profile === "mobile") await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const reqs = new Map(); let bytes = 0, count = 0;
  cdp.on("Network.responseReceived", (e) => reqs.set(e.requestId, e.response.url));
  cdp.on("Network.loadingFinished", (e) => { if (reqs.has(e.requestId)) { bytes += e.encodedDataLength; count++; } });
  await page.addInitScript(initScript, MIN_DRAWS);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });

  const t0 = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  let first = null;
  while (Date.now() - t0 < CAP_MS) {
    first = await page.evaluate(() => window.__firstFrame).catch(() => null);
    if (first !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const res = { profile, run: tag, firstFrameMs: first === null ? null : Math.round(first), capped: first === null };
  if (first !== null) {
    await page.evaluate(() => { window.__frames.length = 0; });
    await new Promise((r) => setTimeout(r, FPS_MS));
    const frames = await page.evaluate(() => window.__frames.slice());
    const gpu = await page.evaluate(() => {
      const c = document.createElement("canvas"); const gl = c.getContext("webgl2") || c.getContext("webgl");
      const e = gl && gl.getExtension("WEBGL_debug_renderer_info");
      return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown";
    });
    frames.shift();
    const sorted = frames.slice().sort((a, b) => a - b);
    const avgDt = frames.reduce((a, b) => a + b, 0) / frames.length;
    const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
    res.fpsAvg = +(1000 / avgDt).toFixed(1);
    res.fps1pctLow = +(1000 / p99).toFixed(1);
    res.frames = frames.length;
    res.gpu = gpu;
  }
  res.transferredBytes = bytes; res.transferredMB = +(bytes / 2 ** 20).toFixed(2); res.requests = count;
  if (errors.length) res.errors = errors.slice(0, 5);
  await cdp.detach().catch(() => {});
  await page.close();
  return res;
}

async function still(context, profile) {
  const page = await context.newPage();
  await page.addInitScript(initScript, MIN_DRAWS);
  const sep = url.includes("?") ? "&" : "?";
  await page.goto(url + sep + "still", { waitUntil: "commit" });
  const t0 = Date.now();
  while (Date.now() - t0 < CAP_MS) {
    if (await page.evaluate(() => window.__firstFrame).catch(() => null) !== null) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await new Promise((r) => setTimeout(r, 2500));
  const file = path.join(here, `${label}-${profile}.png`);
  const el = await page.$("canvas");
  if (el) await el.screenshot({ path: file }); else await page.screenshot({ path: file });
  await page.close();
  return file;
}

const browser = await chromium.launch({
  headless: !headed,
  args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--enable-unsafe-swiftshader", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
});
const out = { label, url, when: new Date().toISOString(), capMs: CAP_MS, minDraws: MIN_DRAWS, profiles: {} };
for (const profile of ["desktop", "mobile"]) {
  const ctxOpts = profile === "desktop" ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } : { ...devices["Pixel 7"] };
  const context = await browser.newContext(ctxOpts);
  out.profiles[profile] = {};
  for (const tag of ["cold", "warm"]) {
    out.profiles[profile][tag] = await runOnce(context, profile, tag);
    console.log(profile, tag, JSON.stringify(out.profiles[profile][tag]));
  }
  out.profiles[profile].screenshot = path.relative(process.cwd(), await still(context, profile));
  await context.close();
}
await browser.close();
fs.writeFileSync(path.join(here, `${label}.json`), JSON.stringify(out, null, 2));
console.log("wrote", path.join(here, `${label}.json`));
