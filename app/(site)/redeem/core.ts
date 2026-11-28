// @ts-nocheck
// Ported from docs/mockups/redeem-games/core.js: helpers, session, Loop, synthesized audio, fx, mascot adapter.
// Changes: factory instead of window.RG, listeners attach()/detach()ed with the popup, mute key rk-mute, fx/mascot hooked to #pRedeem and the real 3D twin, no mockup prizeFor.
import { setTwinPose } from "../mascot/director"

const createRG = () => {
const RG = { games: {} };
const $ = (s, r = document) => r.querySelector(s);
RG.$ = $; RG.$$ = (s, r = document) => [...r.querySelectorAll(s)];
RG.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
RG.lerp = (a, b, t) => a + (b - a) * t;
RG.ease = {
  out: t => 1 - Math.pow(1 - t, 3),
  inout: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => { const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  expo: t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t),
};
/* seeded rng (mulberry32) so a fate search is reproducible */
RG.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const fam = v => { try { const e = document.createElement("span"); e.style.cssText = "position:absolute;visibility:hidden;font-family:var(" + v + ")"; (document.getElementById("pRedeem") || document.body).appendChild(e); const f = getComputedStyle(e).fontFamily; e.remove(); return f || "sans-serif"; } catch (er) { return "sans-serif"; } };
RG.fd = fam("--fd"); RG.fb = fam("--fb");

const mqRm = matchMedia('(prefers-reduced-motion: reduce)');
RG.reduced = () => mqRm.matches || false;
RG.mobile = () => matchMedia('(max-width: 767px)').matches;

/* ---------- images ---------- */
const imgCache = new Map();
RG.loadImg = src => {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => { im.failed = true; res(im); }; im.src = src; });
  imgCache.set(src, p); return p;
};
/* cover-fit an image into a rect (canvas) */
RG.cover = (c, im, x, y, w, h) => {
  if (!im || im.failed || !im.naturalWidth) { c.fillStyle = '#5c1028'; c.fillRect(x, y, w, h); return; }
  const r = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * r, ih = im.naturalHeight * r;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); c.restore();
};
RG.heartPath = (c, x, y, s) => { // heart centered on x,y, ~2s wide
  c.moveTo(x, y + s * .9);
  c.bezierCurveTo(x - s * 1.25, y + s * .05, x - s * .95, y - s * 1.05, x, y - s * .42);
  c.bezierCurveTo(x + s * .95, y - s * 1.05, x + s * 1.25, y + s * .05, x, y + s * .9);
};
RG.rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };

/* ---------- canvas: crisp at devicePixelRatio and at the stage scale k ---------- */
RG.canvas = (cv, W, H, k = 1) => {
  const s = RG.clamp(k, .3, 1.5) * Math.min(2.5, window.devicePixelRatio || 1);
  cv.width = Math.round(W * s); cv.height = Math.round(H * s);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const c = cv.getContext('2d');
  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  c.imageSmoothingQuality = 'high';
  return c;
};
/* pointer → design coords of an element, whatever transforms sit above it */
RG.local = (el, e, W, H) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
RG.capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch (err) {} };
RG.toClient = (el, x, y, W, H) => { const r = el.getBoundingClientRect(); return { x: r.left + x * r.width / W, y: r.top + y * r.height / H }; };

/* ---------- session: everything async checks it, closing the popup aborts cleanly ---------- */
const ABORT = RG.ABORT = { abort: true };
RG.sess = { dead: true };
RG.newSession = () => { RG.sess.dead = true; RG.sess = { dead: false }; return RG.sess; };
RG.sleep = ms => { const s = RG.sess; return new Promise((res, rej) => setTimeout(() => s.dead ? rej(ABORT) : res(), ms)); };
RG.alive = () => { if (RG.sess.dead) throw ABORT; };
RG.until = (fn, s = RG.sess) => new Promise((res, rej) => { (function chk() { if (s.dead) return rej(ABORT); if (fn()) return res(); setTimeout(chk, 30); })(); });

/* tween on rAF, aborts with the session: await RG.tw(600, t => ..., RG.ease.back) */
RG.tw = (ms, fn, ease = RG.ease.inout) => { const s = RG.sess, t0 = performance.now();
  return new Promise((res, rej) => { (function f(now) { if (s.dead) return rej(ABORT); const t = Math.min(1, (now - t0) / ms); fn(ease(t), t); if (t < 1) requestAnimationFrame(f); else res(); })(t0); }); };
/* a DOM capsule (same look as #raffles .out) that lands, wobbles, pops "pof" and unfurls the paper slip.
   x,y = capsule centre in stage px. resolves with the slip's client centre for the reveal card */
RG.capsulePop = async (stage, x, y, col, prize, opt = {}) => {
  const { A: AU, fx: F } = RG, sc = opt.scale || 1.5;
  const cap = document.createElement('div'); cap.className = 'cap'; cap.style.setProperty('--cc', col); cap.innerHTML = '<i></i><i></i>'; stage.appendChild(cap);
  const tx = `translate(${x - 27}px,${y - 27}px)`;
  if (opt.from) await cap.animate([{ transform: `translate(${opt.from.x - 27}px,${opt.from.y - 27}px) scale(${sc * .6}) rotate(-90deg)` },
    { transform: `translate(${(opt.from.x + x) / 2 - 27}px,${Math.min(opt.from.y, y) - 130}px) scale(${sc * .9}) rotate(120deg)`, offset: .5 },
    { transform: `${tx} scale(${sc * 1.15},${sc * .8}) rotate(360deg)`, offset: .85 }, { transform: `${tx} scale(${sc}) rotate(360deg)` }], { duration: 900, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).finished;
  else cap.style.transform = `${tx} scale(${sc})`;
  RG.alive(); AU.thud(); let r = cap.getBoundingClientRect(); F.dust(r.left + r.width / 2, r.bottom, 6, .8);
  await cap.animate([{ transform: `${tx} scale(${sc}) rotate(0)` }, { transform: `${tx} scale(${sc}) rotate(-12deg)` }, { transform: `${tx} scale(${sc}) rotate(10deg)` }, { transform: `${tx} scale(${sc * 1.08}) rotate(-14deg)` }, { transform: `${tx} scale(${sc * 1.25},${sc * .8})` }], { duration: 700, fill: 'forwards' }).finished;
  RG.alive();
  const [top, bot] = cap.children;
  top.animate([{ transform: 'none' }, { transform: 'translate(-60px,-90px) rotate(-200deg)', opacity: 1, offset: .6 }, { transform: 'translate(-80px,40px) rotate(-280deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  bot.animate([{ transform: 'none' }, { transform: 'translate(70px,-50px) rotate(160deg)', opacity: 1, offset: .6 }, { transform: 'translate(90px,60px) rotate(260deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  r = cap.getBoundingClientRect(); AU.pof(); F.word(r.left + r.width / 2, r.top - 10, 'pof', 32, -8); F.dust(r.left + r.width / 2, r.top + r.height / 2, 10, 1.1, true);
  const slip = document.createElement('div'); slip.className = 'slip'; slip.style.width = '160px';
  slip.innerHTML = '<img alt=""><b></b><span>redeemed ♡</span>'; slip.querySelector('img').src = prize.img; slip.querySelector('b').textContent = prize.name; stage.appendChild(slip);
  const sx = x - 80, sy = y + 20 - 260;
  await slip.animate([{ transform: `translate(${sx}px,${sy + 140}px) scale(.2,0) rotate(-6deg)`, clipPath: 'inset(100% 0 0 0)' },
    { transform: `translate(${sx}px,${sy - 20}px) scale(1.05,1.08) rotate(3deg)`, clipPath: 'inset(0 0 0 0)', offset: .55 },
    { transform: `translate(${sx}px,${sy}px) scale(.98,.96) rotate(-2deg)`, offset: .78 }, { transform: `translate(${sx}px,${sy - 6}px) rotate(-3deg)`, clipPath: 'inset(0 0 0 0)' }],
    { duration: 900, easing: 'cubic-bezier(.34,1.3,.64,1)', fill: 'forwards' }).finished;
  RG.alive(); AU.chime(); const sr = slip.getBoundingClientRect(); F.confetti(sr.left + sr.width / 2, sr.top + 20, 55, 2.2);
  return { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 };
};

/* ---------- one rAF loop, paused while the tab is hidden ---------- */
const Loop = RG.Loop = { fn: null, id: 0, t: 0, on: false,
  start(fn) { this.fn = fn; this.on = true; this.t = performance.now(); cancelAnimationFrame(this.id); this.id = requestAnimationFrame(tick); },
  stop() { this.on = false; this.fn = null; cancelAnimationFrame(this.id); } };
function tick(now) {
  if (!Loop.on) return;
  let dt = (now - Loop.t) / 1000; Loop.t = now; if (dt > .1) dt = .1;
  if (Loop.fn) Loop.fn(dt, now);
  Loop.id = requestAnimationFrame(tick);
}
const onVis = () => {
  if (document.hidden) cancelAnimationFrame(Loop.id);
  else if (Loop.on) { Loop.t = performance.now(); Loop.id = requestAnimationFrame(tick); }
};
/* fixed timestep stepper with time scale (slow-mo) */
RG.stepper = (hz, step) => { const dt = 1 / hz; let acc = 0; const o = { scale: 1, dt,
  run(frameDt) { acc += frameDt * o.scale; let n = 0; while (acc >= dt && n < 16) { step(dt); acc -= dt; n++; } if (n === 16) acc = 0; } }; return o; };

/* ---------- audio: tiny synthesized blips, no assets ---------- */
let muted = false; try { muted = localStorage.getItem('rk-mute') === '1'; } catch (e) {}
const A = RG.A = { ctx: null, out: null, nb: null, gate: {},
  get muted() { return muted; },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC();
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
      this.out = c.createGain(); this.out.gain.value = muted ? 0 : .5; this.out.connect(comp); comp.connect(c.destination);
      const len = c.sampleRate; this.nb = c.createBuffer(1, len, c.sampleRate);
      const d = this.nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },
  setMuted(m) { muted = m; try { localStorage.setItem('rk-mute', m ? '1' : '0'); } catch (e) {}
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : .5, this.ctx.currentTime, .02); },
  ok(key, gap) { if (!this.ctx || muted) return false; const t = performance.now(); if (this.gate[key] && t - this.gate[key] < gap) return false; this.gate[key] = t; return true; },
  tone(f, d = .08, type = 'triangle', v = .15, f2 = 0, delay = 0, at = .004) {
    const c = this.ctx; if (!c || muted) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .03);
  },
  noise(d = .1, v = .2, f = 1000, f2 = 0, q = 1, type = 'bandpass', delay = 0) {
    const c = this.ctx; if (!c || muted) return;
    const t = c.currentTime + delay, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t, Math.random() * .8); s.stop(t + d + .03);
  },
  /* continuous voice (motor hum, scratch hiss): set(level, freq) each frame, cheap */
  voice(kind, f = 200, q = 1) {
    const c = this.ctx; if (!c) return { set() {}, stop() {} };
    let src;
    if (kind === 'noise') { src = c.createBufferSource(); src.buffer = this.nb; src.loop = true; }
    else { src = c.createOscillator(); src.type = kind; src.frequency.value = f; }
    const fl = c.createBiquadFilter(), g = c.createGain();
    fl.type = kind === 'noise' ? 'bandpass' : 'lowpass'; fl.frequency.value = kind === 'noise' ? f : f * 5; fl.Q.value = q;
    g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(this.out); src.start();
    return {
      set(level, freq) { const t = c.currentTime; g.gain.setTargetAtTime(muted ? 0 : level, t, .03); if (freq) { if (kind === 'noise') fl.frequency.setTargetAtTime(freq, t, .05); else src.frequency.setTargetAtTime(freq, t, .05); } },
      stop() { try { g.gain.setTargetAtTime(0, c.currentTime, .03); src.stop(c.currentTime + .2); } catch (e) {} },
    };
  },
};
const PENT = [1047, 1175, 1319, 1568, 1760, 2093, 2349];
Object.assign(A, {
  peg(i = 0) { if (!this.ok('peg', 28)) return; this.tone(PENT[i % PENT.length], .09, 'sine', .11); this.noise(.018, .05, 5000, 0, 2); },
  boing() { if (!this.ok('boing', 60)) return; this.tone(170, .3, 'sine', .28, 560); this.tone(340, .16, 'triangle', .06, 900); },
  tick(v = .12) { if (!this.ok('tick', 22)) return; this.noise(.02, v, 3200, 0, 5); },
  clack() { if (!this.ok('clack', 40)) return; this.noise(.05, .22, 1300, 600, 2); this.tone(110, .07, 'triangle', .14, 70); },
  pof() { this.noise(.32, .32, 1100, 220, .8, 'lowpass'); this.tone(240, .12, 'sine', .08, 120); },
  whoosh(d = .4) { this.noise(d, .22, 300, 2600, 1.4); },
  bonk() { this.tone(620, .2, 'square', .09, 150); this.tone(310, .22, 'sine', .25, 90); this.noise(.04, .2, 2000, 0, 1); },
  flip() { this.noise(.03, .18, 2600, 0, 3); this.tone(660, .06, 'triangle', .08, 990, .03); },
  nope() { this.tone(392, .14, 'triangle', .12, 0); this.tone(294, .26, 'triangle', .12, 0, .13); },
  chime() { [784, 988, 1175, 1568, 2093].forEach((f, i) => { this.tone(f, .55, 'sine', .13, 0, i * .075); this.tone(f * 2, .25, 'triangle', .025, 0, i * .075); }); },
  squeak() { this.tone(1300, .1, 'sine', .12, 2300); },
  clink() { this.tone(2650, .16, 'sine', .1); this.tone(3970, .1, 'sine', .05, 0, .01); },
  ratchet(p = 1) { if (!this.ok('ratchet', 18)) return; this.noise(.025, .2, 2400 * p, 0, 7); this.tone(150 * p, .03, 'square', .035); },
  thud() { this.tone(120, .14, 'sine', .3, 55); this.noise(.06, .14, 500, 0, 1, 'lowpass'); },
  charge(p) { if (!this.ok('charge', 70)) return; this.tone(300 + p * 700, .05, 'triangle', .05); },
  inhale() { this.noise(.7, .12, 600, 1800, 1); },
  blow() { this.noise(.8, .3, 1800, 400, .7); },
  clap() { this.noise(.05, .3, 1500, 0, 1.2); this.noise(.05, .25, 1700, 0, 1.2, 'bandpass', .14); this.noise(.05, .28, 1600, 0, 1.2, 'bandpass', .3); },
});
/* first gesture unlocks audio */
const unlock = () => A.init();
/* the popup attaches the page-level listeners while it is open and detaches them (and quiets the audio) when it closes */
RG.attach = () => { document.addEventListener('visibilitychange', onVis); ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true })); };
RG.detach = () => { document.removeEventListener('visibilitychange', onVis); ['pointerdown', 'keydown'].forEach(ev => removeEventListener(ev, unlock, { capture: true })); RG.Loop.stop(); try { if (A.ctx && A.ctx.state === 'running') A.ctx.suspend(); } catch (e) {} };

/* ---------- fx: confetti, dust, impact words, stars (DOM + WAAPI) ---------- */
const COLS = ['#c41428', '#f0a0b8', '#fde8ef', '#6b0010', '#e48aa0', '#ead2e6'];
const host = () => $('#pRedeem .fxl');
const el = (cls, x, y) => { const e = document.createElement('i'); e.className = cls; e.style.transform = `translate(${x}px,${y}px)`; host().appendChild(e); return e; };
RG.fx = {
  confetti(x, y, n = 60, spread = 2.4, power = 1) {
    if (RG.reduced()) return;
    for (let k = 0; k < n; k++) {
      const c = el('cf', x, y); c.style.background = COLS[k % COLS.length];
      const a = -Math.PI / 2 + (Math.random() - .5) * spread, v = (220 + Math.random() * 320) * power, r = Math.random() * 720;
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
      c.animate([{ transform: `translate(${x}px,${y}px) rotate(0)`, opacity: 1 },
        { transform: `translate(${x + dx}px,${y + dy}px) rotate(${r}deg)`, opacity: 1, offset: .42 },
        { transform: `translate(${x + dx * 1.25}px,${y + dy + 520}px) rotate(${r + 900}deg) rotateY(540deg)`, opacity: 0 }],
        { duration: 1700 + Math.random() * 900, easing: 'cubic-bezier(.2,.7,.4,1)' }).finished.then(() => c.remove());
    }
  },
  dust(x, y, n = 9, w = 1, up = false) {
    if (RG.reduced()) return;
    for (let k = 0; k < n; k++) {
      const d = el('ds', x, y), a = up ? Math.random() * Math.PI * 2 : Math.PI + (k / Math.max(1, n - 1)) * Math.PI;
      const dx = Math.cos(a) * (40 + Math.random() * 40) * w, dy = Math.sin(a) * (up ? 40 : 18) * w - (up ? 0 : 10);
      d.animate([{ transform: `translate(${x}px,${y}px) scale(.3)`, opacity: .95 }, { transform: `translate(${x + dx}px,${y + dy}px) scale(${1.4 + Math.random() * .6})`, opacity: 0 }],
        { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' }).finished.then(() => d.remove());
    }
  },
  word(x, y, text, size = 30, rot = -8, col) {
    const w = el('wd', x, y); w.textContent = text; w.style.fontSize = size + 'px'; if (col) w.style.color = col;
    w.style.marginLeft = -(text.length * size * .25) + 'px'; w.style.marginTop = -(size / 2) + 'px';
    if (RG.reduced()) { w.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: 700 }).finished.then(() => w.remove()); return; }
    w.animate([{ transform: `translate(${x}px,${y}px) scale(.2) rotate(${rot * 2}deg)`, opacity: 0 },
      { transform: `translate(${x}px,${y - 10}px) scale(1.18) rotate(${rot}deg)`, opacity: 1, offset: .18 },
      { transform: `translate(${x}px,${y - 14}px) scale(1) rotate(${rot}deg)`, opacity: 1, offset: .6 },
      { transform: `translate(${x}px,${y - 44}px) scale(.9) rotate(${rot * .5}deg)`, opacity: 0 }],
      { duration: 950, easing: 'cubic-bezier(.16,1,.3,1)' }).finished.then(() => w.remove());
  },
  stars(x, y, n = 6, glyph = '✦', r = 50) {
    if (RG.reduced()) return;
    for (let k = 0; k < n; k++) {
      const s = el('st', x, y); s.textContent = k % 2 ? '♡' : glyph; s.style.color = COLS[(k + 1) % 3];
      const a = k / n * Math.PI * 2 + Math.random() * .4, d = r * (.7 + Math.random() * .6);
      s.animate([{ transform: `translate(${x}px,${y}px) scale(.2)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d}px) scale(1.1) rotate(${(Math.random() - .5) * 180}deg)`, opacity: 1, offset: .55 }, { transform: `translate(${x + Math.cos(a) * d * 1.2}px,${y + Math.sin(a) * d * 1.2 + 12}px) scale(.5)`, opacity: 0 }],
        { duration: 750, easing: 'cubic-bezier(.16,1,.3,1)' }).finished.then(() => s.remove());
    }
  },
  shake(elm, amp = 8, dur = 420) {
    if (RG.reduced() || !elm) return;
    const f = []; for (let i = 0; i < 9; i++) { const d = amp * (1 - i / 9); f.push({ transform: `translate(${(Math.random() - .5) * 2 * d}px,${(Math.random() - .5) * 2 * d}px) rotate(${(Math.random() - .5) * d * .15}deg)` }); }
    f.push({ transform: 'none' }); return elm.animate(f, { duration: dur, easing: 'linear', composite: 'add' });
  },
  clear() { const h = host(); if (h) h.textContent = ''; },
};

/* ---------- mascot placeholder: poses, speech, action caption ---------- */
const POSES = {
  hop: { d: 560, f: [{ transform: 'none' }, { transform: 'translateY(6px) scale(1.1,.86)', offset: .22 }, { transform: 'translateY(-30px) scale(.9,1.12)', offset: .55 }, { transform: 'translateY(2px) scale(1.08,.92)', offset: .84 }, { transform: 'none' }] },
  no: { d: 560, f: [{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }] },
  lean: { d: 520, hold: 1, e: 'cubic-bezier(.34,1.56,.64,1)', f: [{ transform: 'none' }, { transform: 'translateX(-14px) rotate(-9deg) scale(1.02,.97)' }] },
  leanR: { d: 520, hold: 1, e: 'cubic-bezier(.34,1.56,.64,1)', f: [{ transform: 'none' }, { transform: 'translateX(10px) rotate(8deg) scale(1.02,.97)' }] },
  squint: { d: 700, hold: 1, e: 'cubic-bezier(.34,1.56,.64,1)', f: [{ transform: 'none' }, { transform: 'translateY(-6px) rotate(4deg) scale(.96,1.05)' }] },
  inhale: { d: 750, hold: 1, e: 'cubic-bezier(.45,0,.55,1)', f: [{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.16,1.06) rotate(3deg)' }] },
  blow: { d: 900, e: 'cubic-bezier(.16,1,.3,1)', f: [{ transform: 'translateY(-4px) scale(1.16,1.06) rotate(3deg)' }, { transform: 'translateX(-18px) scale(.86,1.04) rotate(-8deg)', offset: .15 }, { transform: 'translateX(-12px) scale(.9,1.02) rotate(-6deg)', offset: .7 }, { transform: 'none' }] },
  clap: { d: 900, f: [{ transform: 'none' }, { transform: 'translateY(-10px) scale(.95,1.06)' }, { transform: 'scale(1.06,.94)' }, { transform: 'translateY(-10px) scale(.95,1.06)' }, { transform: 'scale(1.06,.94)' }, { transform: 'translateY(-10px) scale(.95,1.06)' }, { transform: 'none' }] },
  bite: { d: 700, e: 'linear', f: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => ({ transform: i === 10 ? 'scale(.97,1.02)' : `translateX(${i % 2 ? 1.8 : -1.8}px) scale(.97,1.02)` })), hold: 1 },
  whistle: { d: 1600, it: Infinity, e: 'ease-in-out', f: [{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg) translateY(-3px)' }, { transform: 'rotate(-4deg)' }] },
  gasp: { d: 480, hold: 1, e: 'cubic-bezier(.34,1.56,.64,1)', f: [{ transform: 'none' }, { transform: 'translateY(-14px) scale(.9,1.14)', offset: .4 }, { transform: 'translateY(-6px) scale(.96,1.06)' }] },
  slump: { d: 600, hold: 1, e: 'cubic-bezier(.34,1.56,.64,1)', f: [{ transform: 'none' }, { transform: 'translateY(6px) scale(1.06,.9) rotate(-3deg)' }] },
  cheer: { d: 900, f: [{ transform: 'none' }, { transform: 'translateY(8px) scale(1.14,.84)', offset: .18 }, { transform: 'translateY(-54px) scale(.86,1.16) rotate(-8deg)', offset: .48 }, { transform: 'translateY(-50px) rotate(8deg)', offset: .6 }, { transform: 'translateY(4px) scale(1.12,.88)', offset: .85 }, { transform: 'none' }] },
  nod: { d: 500, f: [{ transform: 'none' }, { transform: 'translateY(5px) scale(1.03,.95)' }, { transform: 'none' }, { transform: 'translateY(5px) scale(1.03,.95)' }, { transform: 'none' }] },
  rest: { d: 380, e: 'cubic-bezier(.34,1.56,.64,1)', f: [{ transform: 'none' }] },
};
/* The real 3D twin beside the popup (>= 1100px) acts out the poses it has; the placeholder peeking over the popup edge
   (the .pin3 slot of Popup) plays the mockup keyframes. Bubbles (and, with ?mockup, the action captions) are DOM. */
const TWIN = { squint: 'magnifier', lean: 'leanIn', leanR: 'leanIn', gasp: 'boopBack', cheer: 'waveHero', clap: 'waveHero', rest: 'idle' };
const M = RG.M = {
  side: false, onMode: null, tok: 0, res: null,
  get el() { return $('#pRedeem .rgm'); },
  get body() { return $('#pRedeem #rdm'); },
  anim: null,
  visible() { const e = this.body; return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; },
  say(t) { const s = $('#pRedeem .rgm .say'); if (!s || s.textContent === t) return; s.textContent = t; s.hidden = false;
    if (!RG.reduced()) s.animate([{ transform: 'scale(.55) translateY(10px)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' }); },
  act(t) { const a = $('#pRedeem .rgm .act'); if (a) a.textContent = t; },
  beat(say, act, pose) { if (say) this.say(say); if (act) this.act(act); if (pose) return this.pose(pose); return Promise.resolve(); },
  pose(name) {
    const p = POSES[name]; if (!p) return Promise.resolve();
    const tok = ++this.tok; if (this.res) { this.res(); this.res = null; }
    if (RG.reduced()) return Promise.resolve();
    if (true) { // the real twin (peeking over the top edge, or beside the popup): only the poses she has
      setTwinPose(TWIN[name] || 'idle');
      if (!TWIN[name] || name === 'rest') return Promise.resolve();
      return new Promise(res => { this.res = res; setTimeout(() => { if (this.tok !== tok) return; if (!p.hold) setTwinPose('idle'); this.res = null; res(); }, p.d); });
    }
    const b = this.body; if (!b) return Promise.resolve();
    const from = getComputedStyle(b).transform;
    if (this.anim) this.anim.cancel(); b.style.transform = '';
    const f = p.f.slice(); if (from && from !== 'none' && name !== 'blow') f[0] = { transform: from };
    if (f.length === 1) f.unshift({ transform: from || 'none' });
    this.anim = b.animate(f, { duration: p.d, iterations: p.it || 1, easing: p.e || 'ease-in-out', fill: p.hold ? 'forwards' : 'none' });
    return this.anim.finished.catch(() => {});
  },
  drive(tf) { return; const b = this.body; if (!b) return; if (this.anim) { this.anim.cancel(); this.anim = null; } b.style.transform = tf; },
  /* peek (over the popup edge) or side (the 3D twin beside it); the popup flips the twin in and out */
  async mode(m) {
    const want = m === 'side'; if (this.side === want) return;
    if (this.anim) { this.anim.cancel(); this.anim = null; } const pe = $('#pRedeem .pin3'); if (pe) pe.style.transform = '';
    this.side = want; if (this.onMode) this.onMode(want); if (!want) { setTwinPose('idle'); return; }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const b = this.body; if (RG.reduced() || !this.visible()) return;
    A.whoosh(.3);
    await b.animate([{ transform: 'translateY(-150px) scale(.8,1.1) rotate(-12deg)', opacity: 0 }, { transform: 'translateY(0) scale(1.18,.8)', opacity: 1, offset: .55 }, { transform: 'translateY(-6px) scale(.96,1.04)', offset: .8 }, { transform: 'none' }],
      { duration: 820, easing: 'cubic-bezier(.45,0,.55,1)' }).finished.catch(() => {});
  },
  landDust() { if (!this.visible()) return; const r = this.body.getBoundingClientRect(); RG.fx.dust(r.left + r.width / 2, r.bottom, 7, 1); A.thud(); },
};
return RG;
}
export default createRG
