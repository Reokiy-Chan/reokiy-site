// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/safe.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 5 · safe dial
   your code becomes a 4-digit combo on her sticky note. each click spins the dial to the next digit
   (right, left, right, left), the tumbler clunks, a lamp lights. four clunks, the bolts slide, the
   door swings and light spills through the gap. the dial can't miss: it only knows the combo. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 640, DX = 214, DY = 300, DR = 80, HX = 214, HY = 452;
const DOOR = { x: 84, y: 110, w: 264, h: 400 };
let host, ctx, cv, c, el = {}, stat, state, digits, idx, dial, door, handle, bolts, lamps, light, motes, resolveEnd, onKey, idleT, busy;

function mk(k) { const e = document.createElement('canvas'); e.width = Math.ceil(W * k); e.height = Math.ceil(H * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
function buildStatic(k) {
  const [e, x] = mk(k);
  x.fillStyle = '#1c0616'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(240,160,184,.05)'; for (let yy = 20; yy < 560; yy += 40) for (let xx = (yy / 40 % 2) * 20 + 10; xx < W; xx += 40) { x.beginPath(); RG.heartPath(x, xx, yy, 5); x.fill(); }
  x.fillStyle = '#12030c'; x.fillRect(0, 560, W, 80); x.fillStyle = 'rgba(240,160,184,.1)'; x.fillRect(0, 560, W, 2);
  x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(W / 2, 572, 190, 12, 0, 0, 7); x.fill();
  // body with hard-shadow relief
  x.fillStyle = '#3a0a1e'; RG.rr(x, 54, 86, 332, 486, 26); x.fill();
  x.fillStyle = '#6b0010'; RG.rr(x, 54, 78, 332, 482, 26); x.fill();
  x.fillStyle = 'rgba(255,255,255,.1)'; RG.rr(x, 66, 84, 308, 6, 3); x.fill();
  // interior (seen once the door opens): velvet, a little shelf
  x.fillStyle = '#2a0d2e'; RG.rr(x, DOOR.x, DOOR.y, DOOR.w, DOOR.h, 14); x.fill();
  x.fillStyle = '#5c1028'; x.fillRect(DOOR.x, DOOR.y + DOOR.h - 90, DOOR.w, 90);
  x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(DOOR.x, DOOR.y + DOOR.h - 90, DOOR.w, 6);
  // feet
  x.fillStyle = '#3a0a1e'; RG.rr(x, 80, 560, 50, 14, 6); x.fill(); RG.rr(x, 310, 560, 50, 14, 6); x.fill();
  // sticky note with the combo, in her handwriting
  x.save(); x.translate(360, 120); x.rotate(.12); x.fillStyle = '#f5b8c8'; x.fillRect(-4, -4, 82, 74); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(-4, 66, 82, 6);
  x.fillStyle = '#2b0613'; x.font = '700 10px "Courier New", monospace'; x.fillText('combo ♡', 4, 12); x.font = '900 22px ' + RG.fd; x.fillText(digits.join(' '), 4, 42);
  x.font = '600 9px ' + RG.fb; x.fillText("don't tell", 4, 60); x.restore();
  return e;
}
function drawDoor() {
  const a = door.a, cw = Math.cos(a), w = DOOR.w * cw, th = 22 * Math.sin(a);
  if (a > .01 && light.v > 0) { // light spill from the gap (additive), behind the door
    c.save(); c.globalCompositeOperation = 'lighter';
    const gx = DOOR.x + Math.max(0, w), g = c.createLinearGradient(gx, 0, gx + 260, 0);
    g.addColorStop(0, `rgba(253,232,239,${.55 * light.v})`); g.addColorStop(1, 'rgba(240,160,184,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(gx, DOOR.y); c.lineTo(W + 40, DOOR.y - 120 * light.v); c.lineTo(W + 40, DOOR.y + DOOR.h + 160 * light.v); c.lineTo(gx, DOOR.y + DOOR.h); c.fill();
    c.restore();
  }
  // inside glow + prize on its cushion
  if (a > .01) {
    c.save(); RG.rr(c, DOOR.x, DOOR.y, DOOR.w, DOOR.h, 14); c.clip();
    const gl = c.createRadialGradient(W / 2, 330, 10, W / 2, 330, 220); gl.addColorStop(0, `rgba(253,232,239,${.5 * light.v})`); gl.addColorStop(1, 'rgba(240,160,184,0)'); c.fillStyle = gl; c.fillRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
    const pw = 150, ph = 188, px = W / 2 - pw / 2 - 6, py = 196 + Math.sin(performance.now() / 600) * 3 * light.v;
    c.fillStyle = '#c41428'; RG.rr(c, W / 2 - 100, DOOR.y + DOOR.h - 100, 188, 34, 16); c.fill();
    c.fillStyle = '#fbf6f0'; RG.rr(c, px - 8, py - 8, pw + 16, ph + 16, 10); c.fill();
    RG.cover(c, ctx.img, px, py, pw, ph);
    c.fillStyle = 'rgba(240,160,184,.9)'; for (const m of motes) { c.globalAlpha = m.a * light.v; c.beginPath(); c.arc(m.x, m.y, m.r, 0, 7); c.fill(); } c.globalAlpha = 1;
    c.restore();
  }
  if (w <= 2) return;
  // the door: squashes towards its hinge as it swings, thickness shows on the free edge
  c.save();
  c.fillStyle = '#3a0a1e'; c.fillRect(DOOR.x + w, DOOR.y + 4, th, DOOR.h - 8);
  c.beginPath(); c.roundRect ? c.roundRect(DOOR.x, DOOR.y, w, DOOR.h, 14) : c.rect(DOOR.x, DOOR.y, w, DOOR.h); c.fillStyle = '#a10f22'; c.fill();
  c.clip(); c.translate(DOOR.x, 0); c.scale(cw, 1); c.translate(-DOOR.x, 0);
  c.strokeStyle = 'rgba(253,232,239,.12)'; c.lineWidth = 3; RG.rr(c, DOOR.x + 16, DOOR.y + 16, DOOR.w - 32, DOOR.h - 32, 10); c.stroke();
  // rivets
  c.fillStyle = '#e48aa0'; for (const [rx, ry] of [[24, 24], [DOOR.w - 24, 24], [24, DOOR.h - 24], [DOOR.w - 24, DOOR.h - 24]]) { c.beginPath(); c.arc(DOOR.x + rx, DOOR.y + ry, 5, 0, 7); c.fill(); }
  // bolts on the free edge
  for (let i = 0; i < 3; i++) { c.fillStyle = '#e48aa0'; RG.rr(c, DOOR.x + DOOR.w - 6 + bolts * 0, DOOR.y + 80 + i * 120, 16 * (1 - bolts), 18, 5); c.fill(); }
  // lamps
  for (let i = 0; i < 4; i++) { const on = lamps[i]; c.beginPath(); c.arc(DX - 54 + i * 36, DOOR.y + 40, 8, 0, 7); c.fillStyle = on > 0 ? `rgba(253,232,239,${.35 + .65 * on})` : '#5c1028'; c.fill(); if (on > 0) { c.beginPath(); c.arc(DX - 54 + i * 36, DOOR.y + 40, 8 + 6 * on, 0, 7); c.strokeStyle = `rgba(240,160,184,${.4 * on})`; c.lineWidth = 3; c.stroke(); } }
  // dial
  c.fillStyle = '#6b0010'; c.beginPath(); c.arc(DX, DY + 6, DR + 14, 0, 7); c.fill();
  c.fillStyle = '#f0a0b8'; c.beginPath(); c.arc(DX, DY, DR + 12, 0, 7); c.fill();
  c.save(); c.translate(DX, DY); c.rotate(dial.a);
  c.fillStyle = '#fde8ef'; c.beginPath(); c.arc(0, 0, DR, 0, 7); c.fill();
  c.fillStyle = '#2b0613'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < 50; i++) { const t = i / 50 * Math.PI * 2; c.save(); c.rotate(t); c.fillRect(-1, -DR + 3, 2, i % 5 ? 6 : 12); c.restore(); }
  c.font = '900 17px ' + RG.fd;
  for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; c.fillText(String(i), Math.sin(t) * (DR - 26), -Math.cos(t) * (DR - 26)); }
  c.fillStyle = '#c41428'; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill(); c.fillStyle = '#e48aa0'; RG.rr(c, -6, -24, 12, 48, 6); c.fill();
  c.restore(); c.textBaseline = 'alphabetic';
  // pointer
  c.fillStyle = '#c41428'; c.beginPath(); c.moveTo(DX, DY - DR - 2); c.lineTo(DX - 9, DY - DR - 20); c.lineTo(DX + 9, DY - DR - 20); c.fill();
  // handle wheel
  c.save(); c.translate(HX, HY); c.rotate(handle.a); c.strokeStyle = '#e48aa0'; c.lineWidth = 9; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const t = i / 3 * Math.PI * 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(t) * 34, Math.sin(t) * 34); c.stroke(); c.fillStyle = '#f0a0b8'; c.beginPath(); c.arc(Math.cos(t) * 36, Math.sin(t) * 36, 8, 0, 7); c.fill(); }
  c.fillStyle = '#c41428'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); c.restore();
  if (state === 'dial' && idx < 4) { c.font = '700 11px ' + RG.fb; c.fillStyle = 'rgba(253,232,239,.8)'; c.textAlign = 'center'; c.fillText(idleT > 1.2 ? 'click the dial ↻' : '', DX, DY + DR + 34); }
  // the gap: a hot line of light on the free edge while it cracks open
  if (a > .005 && light.v > 0) { c.fillStyle = `rgba(253,232,239,${light.v})`; c.fillRect(DOOR.x + DOOR.w - 3, DOOR.y + 6, 3, DOOR.h - 12); }
  c.restore();
}
function draw() {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  c.drawImage(stat, 0, 0, W, H);
  drawDoor();
}
function frame(dt) {
  idleT += dt;
  if (state === 'dial' && idleT > 8 && idx === 0) { idleT = -1e9; M.beat('fine, i\'ll crack it', 'cracks her knuckles, ear to the steel'); setTimeout(() => G.auto(), 800); }
  for (let i = 0; i < 4; i++) if (lamps[i] > 0 && lamps[i] < 1) lamps[i] = Math.min(1, lamps[i] + dt * 3);
  for (const m of motes) { m.y -= m.v * dt; m.x += Math.sin(performance.now() / 900 + m.p) * .2; if (m.y < DOOR.y) m.y = DOOR.y + DOOR.h; }
  draw();
}
async function next() {
  if (state !== 'dial' || busy || idx >= 4) return; busy = true; idleT = 0; A.init();
  try {
    const d = digits[idx], dir = idx % 2 ? -1 : 1, from = dial.a;
    // land the digit under the pointer: angle = -d·36°, plus a full extra turn in this step's direction
    let to = -d / 10 * Math.PI * 2; while (dir > 0 ? to <= from + .3 : to >= from - .3) to += dir * Math.PI * 2; to += dir * Math.PI * 2 * (idx === 3 ? 1 : 0);
    let lastTick = Math.floor(from / (Math.PI / 25));
    M.beat(['click…', 'click… click…', 'one more after this', 'shhh. last one.'][idx], ['ear pressed to the steel, eyes closed', 'holds up one finger: quiet', 'bites her lip, listening hard', 'not breathing'][idx], idx === 3 ? 'bite' : 'lean');
    await RG.tw(900 + Math.abs(to - from) * 60, (e) => { dial.a = from + (to - from) * e; const tk = Math.floor(dial.a / (Math.PI / 25)); if (tk !== lastTick) { lastTick = tk; A.ratchet(1.3); } }, RG.ease.back);
    A.clack(); A.thud(); lamps[idx] = .01; fx.shake(el.wrap, 3, 180);
    const p = RG.toClient(cv, DX - 54 + idx * 36, DOOR.y + 40, W, H); fx.stars(p.x, p.y, 4, '✦', 26);
    idx++;
    if (idx === 4) await open();
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
  busy = false;
}
async function open() {
  state = 'open';
  M.beat('KA-CHUNK ♡', 'jumps back, both fists up', 'hop');
  await RG.sleep(350);
  await RG.tw(700, e => { handle.a = e * Math.PI * 1.25; bolts = e; }, RG.ease.back); A.clack(); A.clack();
  await RG.sleep(200);
  // crack: light first
  A.noise(1.2, .12, 300, 120, 2, 'lowpass');
  await RG.tw(500, e => { door.a = e * .08; light.v = e; }, RG.ease.out);
  M.beat('ooooh', 'shields her eyes from the glow', 'gasp');
  await RG.sleep(450);
  A.whoosh(.7);
  await RG.tw(1100, e => { door.a = .08 + e * (Math.PI / 2 - .1); }, RG.ease.back);
  A.thud(); fx.shake(el.wrap, 6, 300); A.chime();
  const p = RG.toClient(cv, W / 2 - 6, 290, W, H); fx.confetti(p.x, p.y - 60, 60, 2.2); fx.stars(p.x, p.y, 8, '✦', 120);
  M.beat('it was in there the whole time', 'claps, then polishes the safe proudly', 'clap'); A.clap();
  await RG.sleep(1500);
  state = 'done'; resolveEnd(p);
}
const G = RG.games.safe = {
  title: 'safe dial', kick: 'four clicks · one combo · yours', W, H,
  hint: 'click the dial (or <kbd>space</kbd>) once per digit of the combo',
  hintTouch: 'tap the dial once per digit of the combo',
  mount(h, cx) {
    host = h; ctx = cx; state = 'dial'; idx = 0; busy = false; idleT = 0;
    const al = [...cx.prize.code].filter(ch => /[A-Z0-9]/.test(ch)); digits = [0, 1, 2, 3].map(i => (al[i % Math.max(1, al.length)] || 'A').charCodeAt(0) % 10);
    dial = { a: 0 }; door = { a: 0 }; handle = { a: 0 }; bolts = 0; lamps = [0, 0, 0, 0]; light = { v: 0 };
    motes = []; for (let i = 0; i < 26; i++) motes.push({ x: DOOR.x + 20 + Math.random() * (DOOR.w - 40), y: DOOR.y + Math.random() * DOOR.h, r: .8 + Math.random() * 1.8, v: 6 + Math.random() * 14, a: .3 + Math.random() * .6, p: Math.random() * 6 });
    h.innerHTML = '<div class="sf" style="position:relative;width:440px;height:640px;border-radius:28px;overflow:hidden"><canvas></canvas></div>';
    el = { wrap: h.querySelector('.sf') }; cv = h.querySelector('canvas'); cv.style.cursor = 'pointer';
    cv.addEventListener('pointerdown', e => { const p = RG.local(cv, e, W, H); if (Math.hypot(p.x - DX, p.y - DY) < DR + 40) next(); });
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); next(); } };
    document.addEventListener('keydown', onKey);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); stat = buildStatic(cv.width / W); draw(); },
  start() { M.beat('crack it! the combo\'s on my note', 'presses her ear to the safe like a movie thief', 'lean'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto() { const go = () => { if (state !== 'dial' || RG.sess.dead) return; if (!busy) next(); setTimeout(go, 300); }; go(); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); if (host) host.textContent = ''; state = 'off'; },
};
})();

}
