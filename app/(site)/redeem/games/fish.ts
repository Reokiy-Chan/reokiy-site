// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/fish.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 6 · gift fishing
   a night pond full of floating capsules. click the water to cast. one capsule drifts over (fate),
   nibbles twice, then the bobber goes under and she yells NOW. early clicks just get a "not yet",
   late ones get a free bite. the line never breaks. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 640, PY = 170, PB = 548, TIP = { x: 372, y: 150 }, BASE = { x: 448, y: 660 };
const COLS = ['#c41428', '#f0a0b8', '#e48aa0', '#fde8ef', '#5c1028', '#ead2e6'], CR = 22;
let host, ctx, cv, c, el = {}, stat, capSpr, caps, bob, state, rings, drops, line, fish, resolveEnd, onKey, idleT, tBite, rod;

function mk(k) { const e = document.createElement('canvas'); e.width = Math.ceil(W * k); e.height = Math.ceil(H * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
function buildStatic(k) {
  const [e, x] = mk(k);
  const sky = x.createLinearGradient(0, 0, 0, PY); sky.addColorStop(0, '#0c0010'); sky.addColorStop(1, '#2a0d2e'); x.fillStyle = sky; x.fillRect(0, 0, W, PY);
  x.fillStyle = 'rgba(253,232,239,.7)'; const r = RG.rng(9); for (let i = 0; i < 40; i++) { x.globalAlpha = .2 + r() * .6; x.fillRect(r() * W, r() * (PY - 40), 1.5, 1.5); } x.globalAlpha = 1;
  x.fillStyle = '#fde8ef'; x.beginPath(); x.arc(80, 60, 22, 0, 7); x.fill(); x.fillStyle = '#0c0010'; x.beginPath(); x.arc(90, 54, 20, 0, 7); x.fill();
  // far bank
  x.fillStyle = '#3a0a1e'; x.beginPath(); x.moveTo(0, PY); for (let i = 0; i <= 10; i++) x.lineTo(i * W / 10, PY - 18 - Math.sin(i * 1.7) * 10); x.lineTo(W, PY); x.fill();
  // water
  const wg = x.createLinearGradient(0, PY, 0, PB); wg.addColorStop(0, '#2a0d2e'); wg.addColorStop(1, '#1c0616'); x.fillStyle = wg; x.fillRect(0, PY, W, PB - PY);
  x.fillStyle = 'rgba(253,232,239,.08)'; for (let i = 0; i < 10; i++) { x.fillRect(70 + i * 3, PY + 10 + i * 8, 40 - i * 3, 2); }
  // reeds
  x.strokeStyle = '#3a0a1e'; x.lineWidth = 4; x.lineCap = 'round';
  for (const [rx, h] of [[18, 120], [32, 90], [46, 140], [404, 100], [420, 130]]) { x.beginPath(); x.moveTo(rx, PB + 6); x.quadraticCurveTo(rx + 6, PB - h / 2, rx - 4, PB - h); x.stroke(); x.fillStyle = '#6b0010'; RG.rr(x, rx - 9, PB - h - 4, 10, 26, 5); x.fill(); }
  // near bank (she'd stand here)
  x.fillStyle = '#5c1028'; x.beginPath(); x.moveTo(0, PB); for (let i = 0; i <= 8; i++) x.lineTo(i * W / 8, PB - 4 + Math.sin(i * 2.3) * 5); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, PB + 14, W, H - PB);
  return e;
}
function capSprite(col, k) { const n = CR * 2 + 6, e = document.createElement('canvas'); e.width = e.height = Math.ceil(n * k); const x = e.getContext('2d'); x.scale(k, k); x.translate(n / 2, n / 2);
  x.beginPath(); x.arc(0, 0, CR, Math.PI, 0); x.closePath(); x.fillStyle = col; x.fill(); x.beginPath(); x.arc(0, 0, CR, 0, Math.PI); x.closePath(); x.fillStyle = '#fdf3f6'; x.fill();
  x.beginPath(); x.arc(0, 0, CR, 0, 7); x.lineWidth = 2; x.strokeStyle = 'rgba(12,0,16,.4)'; x.stroke(); x.beginPath(); x.ellipse(-8, -10, 6, 3, -.6, 0, 7); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill(); return e; }
function ring(x, y, s) { for (const r of rings) if (r.l <= 0) { r.x = x; r.y = y; r.r = 4; r.l = 1; r.s = s; return; } }
function splash(x, y, n, up) { for (let i = 0, j = 0; i < drops.length && j < n; i++) { const d = drops[i]; if (d.l > 0) continue; j++; d.x = x; d.y = y; d.vx = (Math.random() - .5) * 220; d.vy = -(up || 200) * (.4 + Math.random() * .8); d.l = 1; } }

function frame(dt) {
  idleT += dt; const t = performance.now() / 1000;
  if (state === 'aim' && idleT > 8) { idleT = -1e9; M.beat('fine, i\'ll cast', 'snatches the rod, winds up dramatically'); setTimeout(() => G.auto(), 800); }
  for (const p of caps) { if (p.out) continue;
    if (p === fish && (state === 'wait' || state === 'bite')) { p.vx += (bob.x - 30 * Math.sign(p.x - bob.x || 1) - p.x) * .6 * dt; p.vy += (bob.y + 6 - p.y) * .6 * dt; p.vx *= .97; p.vy *= .97; }
    else { p.vx += Math.sin(t * .3 + p.ph) * 4 * dt; p.vy += Math.cos(t * .25 + p.ph) * 3 * dt; p.vx *= .995; p.vy *= .995; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 70) p.vx += 30 * dt; if (p.x > W - 70) p.vx -= 30 * dt; if (p.y < PY + 40) p.vy += 30 * dt; if (p.y > PB - 50) p.vy -= 30 * dt;
    for (const q of caps) if (q !== p && !q.out) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d < CR * 2 + 4 && d > .1) { const o = (CR * 2 + 4 - d) / 2; p.x -= dx / d * o; p.y -= dy / d * o; } }
    if (Math.random() < dt * .3) ring(p.x, p.y + 6, .5);
  }
  if (bob.on) { // bobber: sits, nibbles, goes under
    bob.dip = lerp(bob.dip, bob.dipT, 1 - Math.pow(.0001, dt));
    if (state === 'wait') { const s = t - tBite;
      if (s > 1.7 && bob.n === 0) nibble(0); if (s > 2.5 && bob.n === 1) nibble(1); if (s > 3.4 && bob.n === 2) bite(); }
    if (state === 'bite' && t - tBite > 3.4 + 2.6 && !bob.auto) { bob.auto = 1; M.beat('i\'ll do it!!', 'grabs the rod over your shoulder'); pull(); }
  }
  for (const r of rings) if (r.l > 0) { r.r += dt * 40 * (1 + r.s); r.l -= dt * (.7 + .5 / (r.s + .2)); }
  for (const d of drops) if (d.l > 0) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.l -= dt * 1.6; }
  draw(t);
}
function nibble(i) { bob.n++; bob.dipT = 5; A.tick(.2); ring(bob.x, bob.y, .4); setTimeout(() => { bob.dipT = 0; }, 160);
  M.beat(i ? 'not yet… not yet…' : 'ooh a nibble', i ? 'finger on her lips, eyes huge' : 'leans over the water', i ? 'bite' : 'lean'); }
function bite() { bob.n = 3; state = 'bite'; bob.dipT = 16; A.pof(); splash(bob.x, bob.y, 10, 260); ring(bob.x, bob.y, 1.2); ring(bob.x, bob.y, .8);
  const p = RG.toClient(cv, bob.x, bob.y - 30, W, H); fx.word(p.x, p.y, 'NOW!', 34, -8, '#f0a0b8'); fx.shake(el.wrap, 4, 200);
  M.beat('NOW! PULL!!', 'screams, jumps up and down pointing at the water', 'gasp'); }
function draw(t) {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  c.drawImage(stat, 0, 0, W, H);
  // moon shimmer
  c.fillStyle = 'rgba(253,232,239,.06)'; for (let i = 0; i < 6; i++) c.fillRect(70 + Math.sin(t * 2 + i) * 6, PY + 18 + i * 14, 48 - i * 5, 2);
  for (const r of rings) if (r.l > 0) { c.strokeStyle = `rgba(253,232,239,${r.l * .35})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * .32, 0, 0, 7); c.stroke(); }
  const n = CR * 2 + 6;
  for (const p of caps) { if (p.out) continue; const by = Math.sin(t * 2 + p.ph) * 2.5;
    c.save(); c.translate(p.x, p.y + by); c.rotate(Math.sin(t * 1.3 + p.ph) * .15); c.drawImage(capSpr[p.col], -n / 2, -n / 2, n, n); c.restore();
    c.fillStyle = 'rgba(28,6,22,.62)'; c.fillRect(p.x - CR - 3, p.y + by + 4, CR * 2 + 6, CR); // waterline
    c.strokeStyle = 'rgba(253,232,239,.25)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(p.x, p.y + by + 4, CR + 2, 4, 0, 0, 7); c.stroke(); }
  // rod (bends under load)
  const bend = rod.b, tx = TIP.x - bend * 30, ty = TIP.y + bend * 60;
  c.strokeStyle = '#3a0a1e'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(BASE.x, BASE.y); c.quadraticCurveTo(BASE.x - 10, (BASE.y + ty) / 2 + bend * 40, tx, ty); c.stroke();
  c.strokeStyle = '#e48aa0'; c.lineWidth = 4; c.stroke();
  c.fillStyle = '#c41428'; c.beginPath(); c.arc(BASE.x - 22, BASE.y - 70, 14, 0, 7); c.fill();
  // line + bobber
  if (bob.on || line.fly) {
    const bx = bob.x, byy = bob.y + bob.dip;
    c.strokeStyle = 'rgba(253,232,239,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, ty);
    c.quadraticCurveTo((tx + bx) / 2, Math.max(ty, byy) + (state === 'pull' ? 0 : 40), bx, byy); c.stroke();
    if (state !== 'pull') { c.fillStyle = '#fde8ef'; c.beginPath(); c.arc(bx, byy - 4, 6, Math.PI, 0); c.fill(); c.fillStyle = '#c41428'; c.beginPath(); c.arc(bx, byy - 4, 6, 0, Math.PI); c.fill(); }
  }
  c.fillStyle = 'rgba(253,232,239,.8)'; for (const d of drops) if (d.l > 0) { c.globalAlpha = d.l; c.beginPath(); c.arc(d.x, d.y, 2.2, 0, 7); c.fill(); } c.globalAlpha = 1;
  if (state === 'aim') { c.font = '700 12px ' + RG.fb; c.textAlign = 'center'; c.fillStyle = `rgba(253,232,239,${.55 + Math.sin(t * 3) * .25})`; c.fillText('click the water to cast ♡', W / 2, PB - 14); }
}
async function cast(x, y) {
  if (state !== 'aim') return; state = 'cast'; A.init(); idleT = 0;
  x = clamp(x, 90, W - 90); y = clamp(y, PY + 50, PB - 60);
  try {
    M.beat('wheee', 'winds up like a pro, nearly falls in', 'leanR'); A.whoosh(.5);
    line.fly = 1; bob.on = false;
    await RG.tw(650, e => { bob.x = lerp(TIP.x, x, e); bob.y = lerp(TIP.y, y, e) - Math.sin(e * Math.PI) * 120; }, RG.ease.out);
    line.fly = 0; bob.on = true; bob.x = x; bob.y = y; A.pof(); splash(x, y, 8, 160); ring(x, y, 1); ring(x, y, .6);
    // fate: the nearest capsule is hungry
    fish = caps.reduce((b, p) => Math.hypot(p.x - x, p.y - y) < Math.hypot(b.x - x, b.y - y) ? p : b);
    state = 'wait'; tBite = performance.now() / 1000; bob.n = 0;
    M.beat('shhh… they\'re shy', 'sits down, holds her breath', 'slump');
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
async function pull() {
  if (state === 'wait') { A.nope(); M.beat('not yet!! wait for it', 'swats your hand away', 'no'); return; }
  if (state !== 'bite') return; state = 'pull';
  try {
    A.squeak(); A.whoosh(.4); fish.out = 1;
    const sx = fish.x, sy = fish.y, ex = W / 2 - 20, ey = PB + 46;
    await RG.tw(260, e => { rod.b = e; bob.x = lerp(bob.x, fish.x, .3); }, RG.ease.out);
    splash(sx, sy, 16, 360); ring(sx, sy, 1.4); A.pof(); fx.shake(el.wrap, 5, 260);
    M.beat('GOT IT ♡', 'yanks so hard she falls on her bum', 'cheer');
    await RG.tw(120, e => { rod.b = 1 - e; }, RG.ease.out);
    bob.on = false;
    const origin = await RG.capsulePop(el.wrap, ex, ey - 30, COLS[fish.col], ctx.prize, { from: { x: sx, y: sy }, scale: 1.4 });
    M.beat('fresh catch ♡', 'holds it up like a trophy fish', 'clap'); A.clap();
    await RG.sleep(1400);
    state = 'done'; resolveEnd(origin);
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
const G = RG.games.fish = {
  title: 'gift fishing', kick: 'cast · wait for her · pull', W, H,
  hint: 'click the water to cast · click again when she says <b>now</b> (or <kbd>space</kbd>)',
  hintTouch: 'tap the water to cast · tap again when she says now',
  mount(h, cx) {
    host = h; ctx = cx; state = 'aim'; idleT = 0; fish = null; rod = { b: 0 }; line = { fly: 0 };
    bob = { x: 0, y: 0, on: false, dip: 0, dipT: 0, n: 0, auto: 0 };
    rings = []; for (let i = 0; i < 24; i++) rings.push({ l: 0 }); drops = []; for (let i = 0; i < 80; i++) drops.push({ l: 0 });
    const r = RG.rng(cx.prize.seed); caps = []; for (let i = 0; i < 8; i++) caps.push({ x: 90 + (i % 4) * 85 + r() * 20, y: PY + 70 + Math.floor(i / 4) * 140 + r() * 40, vx: 0, vy: 0, ph: r() * 6, col: i % COLS.length, out: 0 });
    h.innerHTML = '<div class="fi" style="position:relative;width:440px;height:640px;border-radius:28px;overflow:hidden"><canvas></canvas></div>';
    el = { wrap: h.querySelector('.fi') }; cv = h.querySelector('canvas'); cv.style.cursor = 'crosshair';
    cv.addEventListener('pointerdown', e => { const p = RG.local(cv, e, W, H); if (state === 'aim') { if (p.y > PY + 10 && p.y < PB) cast(p.x, p.y); } else pull(); });
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); if (state === 'aim') cast(W / 2 + (Math.random() - .5) * 120, 330); else pull(); } };
    document.addEventListener('keydown', onKey);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); const kk = cv.width / W; stat = buildStatic(kk); capSpr = COLS.map(col => capSprite(col, kk)); draw(performance.now() / 1000); },
  start() { M.beat('gone fishing ♡ pick a spot', 'hands you the rod, puts on a tiny hat', 'hop'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto() { if (state === 'aim') { cast(W / 2 + (Math.random() - .5) * 140, 320 + Math.random() * 80); const w = () => { if (RG.sess.dead) return; if (state === 'bite') setTimeout(pull, 350); else if (state === 'cast' || state === 'wait') setTimeout(w, 100); }; w(); } else pull(); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); if (host) host.textContent = ''; state = 'off'; },
};
})();

}
