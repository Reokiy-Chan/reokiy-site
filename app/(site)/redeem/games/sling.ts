// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/sling.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 9 · slingshot
   pull the band back, let go. the shot is real physics with a gentle homing pull near the heart,
   so even a wild shot curves in. BONK, the heart piñata splits and your capsule drops out. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 640, SX = 220, SY = 500, FORK = 46, ANCHOR = { x: 220, y: 0 }, ROPE = 150, HR = 50, MAXP = 120, GR = 900;
let host, ctx, cv, c, el = {}, stat, state, pull, shot, heart, halves, resolveEnd, onKey, idleT, dots, crumbs;

function mk(k) { const e = document.createElement('canvas'); e.width = Math.ceil(W * k); e.height = Math.ceil(H * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
function buildStatic(k) {
  const [e, x] = mk(k);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a0d2e'); g.addColorStop(1, '#1c0616'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(240,160,184,.05)'; for (let yy = 30; yy < 560; yy += 44) for (let xx = (yy / 44 % 2) * 22 + 10; xx < W; xx += 44) { x.beginPath(); RG.heartPath(x, xx, yy, 5); x.fill(); }
  x.fillStyle = '#3a0a1e'; x.fillRect(0, 580, W, 60); x.fillStyle = 'rgba(240,160,184,.12)'; x.fillRect(0, 580, W, 2);
  x.fillStyle = '#6b0010'; x.fillRect(0, 0, W, 10);
  // the slingshot fork (back arm drawn here, front arm live)
  x.lineCap = 'round'; x.strokeStyle = '#3a0a1e'; x.lineWidth = 18; x.beginPath(); x.moveTo(SX, 590); x.lineTo(SX, SY + 30); x.lineTo(SX - FORK, SY - 40); x.moveTo(SX, SY + 30); x.lineTo(SX + FORK, SY - 40); x.stroke();
  x.strokeStyle = '#5c1028'; x.lineWidth = 12; x.stroke();
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(SX, 592, 40, 7, 0, 0, 7); x.fill();
  return e;
}
function heartPos() { return { x: ANCHOR.x + Math.sin(heart.a) * ROPE, y: ANCHOR.y + Math.cos(heart.a) * ROPE + 60 }; }
function pouch() { return state === 'aim' && pull ? { x: SX + pull.x, y: SY - 40 + pull.y } : { x: SX, y: SY - 40 + 6 }; }
function predict(vx, vy) { // dotted arc preview (no homing in the preview, the homing is a secret)
  let x = SX, y = SY - 40, px = vx, py = vy; for (let i = 0; i < dots.length; i++) { for (let j = 0; j < 4; j++) { py += GR / 240; x += px / 240; y += py / 240; } dots[i].x = x; dots[i].y = y; } }
function frame(dt) {
  idleT += dt;
  if (state === 'aim' && !pull && idleT > 8) { idleT = -1e9; M.beat('fine, watch me', 'licks a finger, checks the wind'); setTimeout(() => G.auto(), 700); }
  heart.w += (-Math.sin(heart.a) * 7 - heart.w * .5) * dt; heart.a += heart.w * dt; heart.hit = Math.max(0, heart.hit - dt * 3);
  if (state === 'fly') {
    const hp = heartPos();
    for (let i = 0; i < 4; i++) { const sdt = dt / 4;
      shot.vy += GR * sdt;
      const dx = hp.x - shot.x, dy = hp.y - shot.y, d = Math.hypot(dx, dy);
      if (shot.t > .12) { const pullK = clamp(1 - d / 520, 0, 1) * 5200 + 300; shot.vx += dx / d * pullK * sdt; shot.vy += dy / d * pullK * sdt; } // homing, stronger when close
      shot.x += shot.vx * sdt; shot.y += shot.vy * sdt; shot.t += sdt;
      if (d < HR + 10 || shot.t > 2.4) { hit(); break; }
    }
    shot.r += dt * 14;
  }
  if (halves) for (const h of halves) { h.vy += 1300 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.r += h.vr * dt; if (h.y > 560) { h.y = 560; h.vy *= -.3; h.vx *= .7; h.vr *= .6; } }
  for (const k of crumbs) if (k.l > 0) { k.vy += 1000 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.l -= dt; }
  draw();
}
function drawHeart(x, y, s, rot, half) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  if (half) { c.beginPath(); c.rect(half < 0 ? -80 : 0, -80, 80, 160); c.clip(); }
  c.beginPath(); RG.heartPath(c, 0, 6, HR); c.fillStyle = '#6b0010'; c.fill();
  c.beginPath(); RG.heartPath(c, 0, 0, HR); c.fillStyle = '#c41428'; c.fill();
  c.save(); c.clip(); c.fillStyle = '#f0a0b8'; for (let i = -4; i < 5; i++) c.fillRect(-80, i * 22 - 4, 160, 7); c.restore();
  c.beginPath(); RG.heartPath(c, 0, 0, HR * .55); c.fillStyle = '#fde8ef'; c.fill(); c.beginPath(); RG.heartPath(c, 0, 0, HR * .3); c.fillStyle = '#c41428'; c.fill();
  if (half) { c.strokeStyle = '#fde8ef'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -40); for (let i = 0; i < 6; i++) c.lineTo((i % 2 ? 7 : -7), -30 + i * 14); c.stroke(); }
  c.restore();
}
function draw() {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  c.drawImage(stat, 0, 0, W, H);
  const hp = heartPos();
  if (!halves) { c.strokeStyle = '#e48aa0'; c.lineWidth = 2; c.beginPath(); c.moveTo(ANCHOR.x, 10); c.lineTo(hp.x, hp.y - HR * .6); c.stroke(); drawHeart(hp.x, hp.y, 1 + heart.hit * .15, -Math.sin(heart.a) * .5 + heart.hit * .2, 0); }
  else { c.strokeStyle = '#e48aa0'; c.lineWidth = 2; c.beginPath(); c.moveTo(ANCHOR.x, 10); c.lineTo(hp.x, hp.y - 50); c.stroke(); for (const h of halves) drawHeart(h.x, h.y, 1, h.r, h.side); }
  for (const k of crumbs) if (k.l > 0) { c.globalAlpha = Math.min(1, k.l); c.fillStyle = k.c; c.fillRect(k.x, k.y, 5, 5); } c.globalAlpha = 1;
  // preview dots
  if (state === 'aim' && pull && Math.hypot(pull.x, pull.y) > 30) { c.fillStyle = 'rgba(253,232,239,.6)'; for (let i = 0; i < dots.length; i++) { c.globalAlpha = 1 - i / dots.length; c.beginPath(); c.arc(dots[i].x, dots[i].y, 3, 0, 7); c.fill(); } c.globalAlpha = 1; }
  // band back strand, ammo, front strand, front fork arm
  const p = pouch();
  c.strokeStyle = '#c97a93'; c.lineWidth = 5; c.beginPath(); c.moveTo(SX - FORK, SY - 40); c.lineTo(p.x, p.y); c.stroke();
  if (state === 'aim' || state === 'ready') { c.fillStyle = '#fdf3f6'; c.beginPath(); RG.heartPath(c, p.x, p.y, 12); c.fill(); c.strokeStyle = '#6b0010'; c.lineWidth = 1.5; c.stroke(); }
  if (state === 'fly') { c.save(); c.translate(shot.x, shot.y); c.rotate(shot.r); c.fillStyle = '#fdf3f6'; c.beginPath(); RG.heartPath(c, 0, 0, 12); c.fill(); c.restore(); }
  c.strokeStyle = '#f0a0b8'; c.lineWidth = 5; c.beginPath(); c.moveTo(SX + FORK, SY - 40); c.lineTo(p.x, p.y); c.stroke();
  c.fillStyle = '#5c1028'; RG.rr(c, p.x - 14, p.y - 6, 28, 12, 5); c.fill();
  if (state === 'aim' && !pull) { c.font = '700 12px ' + RG.fb; c.fillStyle = `rgba(253,232,239,${.6 + Math.sin(performance.now() / 300) * .3})`; c.textAlign = 'center'; c.fillText('grab the band, pull back, let go', W / 2, 620); }
}
function down(e) { if (state !== 'aim') return; const p = RG.local(cv, e, W, H); if (Math.hypot(p.x - SX, p.y - (SY - 34)) > 110) return; e.preventDefault(); RG.capture(cv, e); A.init(); pull = { x: 0, y: 0, ox: p.x, oy: p.y }; M.beat('pull pull pull', 'squints down the band, tongue out', 'squint'); }
function move(e) { if (!pull || state !== 'aim') return; const p = RG.local(cv, e, W, H); let dx = p.x - pull.ox, dy = p.y - pull.oy; const d = Math.hypot(dx, dy); if (d > MAXP) { dx *= MAXP / d; dy *= MAXP / d; } dy = Math.max(dy, -20);
  const before = Math.hypot(pull.x, pull.y); pull.x = dx; pull.y = dy; const after = Math.hypot(dx, dy); if (Math.floor(after / 14) !== Math.floor(before / 14)) A.tone(160 + after * 3, .05, 'triangle', .05);
  predict(-dx * 8.5, -dy * 8.5 - 120); M.drive(`translateX(${dx * .05}px) rotate(${dx * .04}deg) scale(${1 + after / 1200},${1 - after / 900})`); }
function up() { if (!pull || state !== 'aim') return; const d = Math.hypot(pull.x, pull.y);
  if (d < 30) { pull = null; A.tick(.2); M.drive(''); M.beat('pull it way back!', 'mimes pulling a giant band', 'no'); return; }
  fire(-pull.x * 8.5, -pull.y * 8.5 - 120); }
function fire(vx, vy) {
  state = 'fly'; pull = null; M.drive(''); shot = { x: SX, y: SY - 40, vx, vy, t: 0, r: 0 }; A.whoosh(.4); A.tone(420, .12, 'square', .05, 120);
  M.beat('fire!!', 'flinches as the band snaps back', 'hop');
}
async function hit() {
  if (state !== 'fly') return; state = 'hit';
  try {
    const hp = heartPos(); heart.hit = 1; heart.w += shot.vx * .01;
    const p = RG.toClient(cv, hp.x, hp.y, W, H); A.bonk(); fx.word(p.x, p.y - 60, 'BONK', 38, -10); fx.stars(p.x, p.y, 8); fx.shake(el.wrap, 9, 420);
    M.beat('BULLSEYE ♡', 'does a little victory spin', 'cheer');
    await RG.sleep(450);
    // it cracks, then splits
    A.squeak(); await RG.sleep(250); A.pof();
    halves = [{ side: -1, x: hp.x, y: hp.y, vx: -160, vy: -260, r: 0, vr: -3 }, { side: 1, x: hp.x, y: hp.y, vx: 170, vy: -240, r: 0, vr: 3.2 }];
    for (const k of crumbs) { k.x = hp.x; k.y = hp.y; k.vx = (Math.random() - .5) * 500; k.vy = -Math.random() * 500; k.l = 1.4; }
    fx.confetti(p.x, p.y, 50, 3, .8);
    const origin = await RG.capsulePop(el.wrap, W / 2, 520, '#c41428', ctx.prize, { from: { x: hp.x, y: hp.y }, scale: 1.5 });
    M.beat('it was inside the heart ♡', 'claps, then hides the slingshot behind her back', 'clap'); A.clap();
    await RG.sleep(1400); state = 'done'; resolveEnd(origin);
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
const G = RG.games.sling = {
  title: 'slingshot', kick: 'one shot · one heart · yours', W, H,
  hint: 'drag the band back, aim, let go · or <kbd>space</kbd> and she shoots',
  hintTouch: 'drag the band back and let go',
  mount(h, cx) {
    host = h; ctx = cx; state = 'aim'; idleT = 0; pull = null; shot = null; halves = null; heart = { a: .35, w: 0, hit: 0 };
    dots = []; for (let i = 0; i < 14; i++) dots.push({ x: 0, y: 0 }); crumbs = []; for (let i = 0; i < 30; i++) crumbs.push({ l: 0, c: ['#c41428', '#f0a0b8', '#fde8ef'][i % 3] });
    h.innerHTML = '<div class="ss" style="position:relative;width:440px;height:640px;border-radius:28px;overflow:hidden"><canvas></canvas></div>';
    el = { wrap: h.querySelector('.ss') }; cv = h.querySelector('canvas'); cv.style.touchAction = 'none'; cv.style.cursor = 'grab';
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); G.auto(); } };
    document.addEventListener('keydown', onKey);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); stat = buildStatic(cv.width / W); draw(); },
  start() { M.beat('knock the heart down ♡', 'hands you the slingshot, steps WAY back', 'hop'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto() { if (state !== 'aim') return; A.init(); pull = { x: -12, y: 80, ox: 0, oy: 0 }; predict(102, -800); setTimeout(() => { if (state === 'aim') fire(12 * 8.5, -80 * 8.5 - 120); }, 600); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); M.drive(''); if (host) host.textContent = ''; state = 'off'; },
};
})();

}
