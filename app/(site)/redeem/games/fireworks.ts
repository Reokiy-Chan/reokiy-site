// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/fireworks.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 8 · fireworks
   she lights the fuse, the rocket climbs, BOOM. every spark of the burst then flies to its own spot
   and paints a dab of the prize photo there, until the whole picture hangs in the sky.
   (no pixel reads: each dab is the photo drawn through a tiny round clip, so file:// is fine) */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 640, GY = 584, LX = 220, IW = 230, IH = 288, IX = (W - IW) / 2, IY = 70, GX = 18, GYc = 23;
const SCOL = ['#fde8ef', '#f0a0b8', '#e48aa0', '#ead2e6', '#c41428'];
let host, ctx, cv, c, el = {}, stat, paint, pc, state, rocket, sparks, trail, flash, fuse, painted, resolveEnd, onKey, idleT, frameV;

function mk(k) { const e = document.createElement('canvas'); e.width = Math.ceil(W * k); e.height = Math.ceil(H * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
function buildStatic(k) {
  const [e, x] = mk(k);
  const g = x.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, '#0c0010'); g.addColorStop(.7, '#1c0616'); g.addColorStop(1, '#3a0a1e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const r = RG.rng(3); for (let i = 0; i < 70; i++) { x.globalAlpha = .15 + r() * .6; x.fillStyle = '#fde8ef'; x.fillRect(r() * W, r() * 440, r() < .1 ? 2 : 1.2, r() < .1 ? 2 : 1.2); } x.globalAlpha = 1;
  // hills + town silhouettes
  x.fillStyle = '#2a0d2e'; x.beginPath(); x.moveTo(0, GY - 40); x.quadraticCurveTo(110, GY - 110, 230, GY - 50); x.quadraticCurveTo(340, GY - 10, W, GY - 70); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.fillStyle = '#12030c'; for (let i = 0; i < 9; i++) { const bx = i * 52 - 8, bh = 26 + (i * 37 % 40); x.fillRect(bx, GY - bh, 40, bh); x.fillStyle = 'rgba(240,160,184,.5)'; if (i % 2) x.fillRect(bx + 10, GY - bh + 8, 5, 6); x.fillStyle = '#12030c'; }
  x.fillStyle = '#12030c'; x.fillRect(0, GY, W, H - GY);
  // launch tube
  x.fillStyle = '#6b0010'; RG.rr(x, LX - 18, GY - 56, 36, 60, 6); x.fill(); x.fillStyle = '#c41428'; RG.rr(x, LX - 22, GY - 60, 44, 10, 4); x.fill();
  x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(LX - 14, GY - 50, 4, 46);
  return e;
}
function spark(n) { for (let i = 0; i < n; i++) sparks.push({ x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, l: 0, tx: 0, ty: 0, home: 0, col: 0, done: 0, wait: 0 }); }
function boom(x, y) {
  A.noise(.9, .5, 900, 60, .6, 'lowpass'); A.thud(); A.tone(60, .5, 'sine', .35, 30);
  flash = 1; fx.shake(el.wrap, 10, 500);
  // jittered grid targets over the photo, shuffled so the painting fills in all over at once
  const tg = []; for (let gy = 0; gy < GYc; gy++) for (let gx = 0; gx < GX; gx++) tg.push([IX + (gx + .5) * IW / GX + (Math.random() - .5) * 6, IY + (gy + .5) * IH / GYc + (Math.random() - .5) * 6]);
  for (let i = tg.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [tg[i], tg[j]] = [tg[j], tg[i]]; }
  for (let i = 0; i < sparks.length; i++) { const s = sparks[i], a = Math.random() * Math.PI * 2, v = 80 + Math.pow(Math.random(), .6) * 380;
    s.x = s.px = x; s.y = s.py = y; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.l = 1; s.col = i % SCOL.length; s.done = 0;
    if (i < tg.length) { s.home = 1; s.tx = tg[i][0]; s.ty = tg[i][1]; s.wait = .55 + Math.random() * .7; } else { s.home = 0; } }
}
function stamp(x, y) {
  const r = 12; pc.save(); pc.beginPath(); pc.arc(x, y, r, 0, 7); pc.clip(); RG.cover(pc, ctx.img, IX, IY, IW, IH); pc.restore(); painted++;
}
function frame(dt) {
  idleT += dt;
  if (state === 'ready' && idleT > 7) { idleT = -1e9; M.beat('fine, i\'ll light it', 'strikes a match on her shoe'); setTimeout(() => G.auto(), 700); }
  if (state === 'fuse') { fuse.t += dt; if (Math.random() < dt * 30) A.noise(.04, .05, 4000, 0, 2); if (fuse.t > 1.3) launch(); }
  if (state === 'rise') {
    rocket.vy += 120 * dt; rocket.y += rocket.vy * dt; rocket.x = LX + Math.sin(rocket.y / 30) * 4;
    for (let i = 0; i < 3; i++) trail.push({ x: rocket.x + (Math.random() - .5) * 4, y: rocket.y + 12, vx: (Math.random() - .5) * 40, vy: 60 + Math.random() * 60, l: 1 });
    if (rocket.vy > -60 || rocket.y < 200) { state = 'burst'; boom(rocket.x, rocket.y); M.beat('BOOM ♡', 'covers her ears way too late', 'gasp'); }
  }
  for (let i = trail.length - 1; i >= 0; i--) { const t = trail[i]; t.x += t.vx * dt; t.y += t.vy * dt; t.l -= dt * 2; if (t.l <= 0) trail.splice(i, 1); }
  if (state === 'burst' || state === 'paint') {
    let left = 0;
    for (const s of sparks) { if (s.l <= 0 || s.done) continue; left++;
      s.px = s.x; s.py = s.y;
      if (s.home && s.wait <= 0) { // homing: a spring towards its dab, a little overshoot
        const dx = s.tx - s.x, dy = s.ty - s.y; s.vx += dx * 26 * dt - s.vx * 5 * dt; s.vy += dy * 26 * dt - s.vy * 5 * dt;
        s.wait -= dt;
        if (dx * dx + dy * dy < 9 || s.wait < -2.4) { s.done = 1; stamp(s.tx, s.ty); if (painted % 9 === 0) A.tick(.06); }
      } else { s.wait -= dt; s.vx *= 1 - 1.6 * dt; s.vy *= 1 - 1.6 * dt; s.vy += 60 * dt; if (!s.home) s.l -= dt * .7; }
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    if (state === 'burst' && painted > 20) { state = 'paint'; M.beat('wait… is that…', 'tilts her head at the sky', 'squint'); }
    if (state === 'paint' && left === 0) finish();
  }
  flash = Math.max(0, flash - dt * 3);
  if (frameV < 1 && state === 'final') frameV = Math.min(1, frameV + dt * 2);
  draw();
}
function draw() {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  c.drawImage(stat, 0, 0, W, H);
  if (frameV > 0) { c.globalAlpha = frameV; c.fillStyle = '#fdf3f6'; RG.rr(c, IX - 8, IY - 8, IW + 16, IH + 16, 10); c.fill(); RG.cover(c, ctx.img, IX, IY, IW, IH); c.globalAlpha = 1; }
  c.drawImage(paint, 0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  for (const t of trail) { c.globalAlpha = t.l * .8; c.fillStyle = '#f0a0b8'; c.fillRect(t.x - 1.5, t.y - 1.5, 3, 3); }
  for (const s of sparks) { if (s.l <= 0 || s.done) continue; c.globalAlpha = Math.min(1, s.l); c.strokeStyle = SCOL[s.col]; c.lineWidth = 2.4; c.beginPath(); c.moveTo(s.px - (s.x - s.px) * 2, s.py - (s.y - s.py) * 2); c.lineTo(s.x, s.y); c.stroke(); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (state === 'rise' || state === 'fuse' || state === 'ready') { // rocket
    const rx = state === 'rise' ? rocket.x : LX, ry = state === 'rise' ? rocket.y : GY - 70;
    c.fillStyle = '#c41428'; RG.rr(c, rx - 7, ry - 14, 14, 30, 5); c.fill(); c.fillStyle = '#f0a0b8'; c.beginPath(); c.moveTo(rx - 8, ry - 12); c.lineTo(rx, ry - 28); c.lineTo(rx + 8, ry - 12); c.fill();
    c.strokeStyle = '#e48aa0'; c.lineWidth = 2; c.beginPath(); c.moveTo(rx, ry + 16); c.lineTo(rx, ry + 38); c.stroke();
  }
  if (state === 'fuse' || state === 'ready') { // fuse along the ground, burning towards the tube
    const fx0 = LX + 120, p = state === 'fuse' ? clamp(fuse.t / 1.3, 0, 1) : 0, ex = lerp(fx0, LX + 18, p);
    c.strokeStyle = '#e48aa0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ex, GY - 2); c.quadraticCurveTo((ex + LX) / 2, GY + 6, LX + 18, GY - 20); c.stroke();
    if (state === 'fuse') { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { c.fillStyle = SCOL[i % 3]; c.fillRect(ex + (Math.random() - .5) * 14, GY - 4 + (Math.random() - .5) * 14, 2.5, 2.5); } c.globalCompositeOperation = 'source-over'; }
    if (state === 'ready') { c.font = '700 12px ' + RG.fb; c.fillStyle = `rgba(253,232,239,${.6 + Math.sin(performance.now() / 300) * .3})`; c.textAlign = 'center'; c.fillText('click to light the fuse ♡', W / 2, GY + 34); }
  }
  if (flash > 0) { c.fillStyle = `rgba(253,232,239,${flash * .35})`; c.fillRect(0, 0, W, H); }
}
function light() { if (state !== 'ready') return; state = 'fuse'; fuse.t = 0; A.init(); A.noise(.3, .2, 2000, 600, 1); M.beat('stand back stand back', 'lights it at arm\'s length, eyes squeezed shut', 'lean'); }
function launch() { state = 'rise'; rocket = { x: LX, y: GY - 70, vy: -620 }; A.whoosh(1.1); A.tone(300, 1.1, 'triangle', .05, 1400); M.beat('wheeeee', 'follows it with her whole body', 'cheer'); }
async function finish() {
  state = 'final'; frameV = 0;
  try {
    A.chime(); const p = RG.toClient(cv, W / 2, IY + IH / 2, W, H); fx.confetti(p.x, p.y, 60, 3); fx.stars(p.x, p.y, 10, '✦', 160);
    M.beat('it\'s YOU ♡ in the sky', 'happy-cries a little, blames the smoke', 'clap'); A.clap();
    await RG.sleep(1900); state = 'done'; resolveEnd(p);
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
const G = RG.games.fireworks = {
  title: 'fireworks', kick: 'one rocket · one painting · yours', W, H,
  hint: 'click (or <kbd>space</kbd>) to light the fuse · then just look up',
  hintTouch: 'tap to light the fuse · then just look up',
  mount(h, cx) {
    host = h; ctx = cx; state = 'ready'; idleT = 0; flash = 0; painted = 0; frameV = 0; fuse = { t: 0 }; trail = []; sparks = []; spark(GX * GYc + 60);
    h.innerHTML = '<div class="fw" style="position:relative;width:440px;height:640px;border-radius:28px;overflow:hidden"><canvas></canvas></div>';
    el = { wrap: h.querySelector('.fw') }; cv = h.querySelector('canvas'); cv.style.cursor = 'pointer';
    cv.addEventListener('pointerdown', light);
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); light(); } };
    document.addEventListener('keydown', onKey);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); const kk = cv.width / W; stat = buildStatic(kk); const old = paint; [paint, pc] = mk(kk); if (old) pc.drawImage(old, 0, 0, W, H); draw(); },
  start() { M.beat('wanna see something pretty? ♡', 'holds the match like a tiny torch', 'hop'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto() { light(); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); paint = null; if (host) host.textContent = ''; state = 'off'; },
};
})();

}
