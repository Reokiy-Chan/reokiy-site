// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/claw.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 2 · claw machine
   capsules are real little bodies (240 Hz, pair collisions). the claw hangs on a pendulum, so it
   swings when you move it. fate: whatever you drop on becomes the prize, the claw drifts onto it,
   slips once on purpose (BONK), she smacks the machine, free retry, and the second grab never fails. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 444, H = 470, RAILY = 34, FLOOR = 440, CR = 25, DIVX = 104, CHL = 14, RIGHT = W - 12, TOPL = 30, REACH = 52;
const GRV = 1500, DT = 1 / 240;
const COLS = ['#f0a0b8', '#c41428', '#e48aa0', '#ead2e6', '#5c1028', '#fde8ef'];
let host, ctx, cv, c, sprites, el = {}, caps, claw, state, input, ptr, target, stepper, resolveEnd, idleT, onKey, onKeyUp, bonked, wobble, shakeAmt, motor, lastSwingTick;

function capSprite(col, k) {
  const s = document.createElement('canvas'), n = Math.ceil(CR * 2 + 6); s.width = s.height = Math.ceil(n * k);
  const x = s.getContext('2d'); x.scale(k, k); x.translate(n / 2, n / 2);
  x.beginPath(); x.arc(0, 0, CR, Math.PI, 0); x.closePath(); x.fillStyle = col; x.fill();
  x.beginPath(); x.arc(0, 0, CR, 0, Math.PI); x.closePath(); x.fillStyle = '#fdf3f6'; x.fill();
  x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(-CR, -1, CR * 2, 3);
  x.beginPath(); x.arc(0, 0, CR, 0, 7); x.lineWidth = 2; x.strokeStyle = 'rgba(12,0,16,.45)'; x.stroke();
  x.beginPath(); x.ellipse(-9, -12, 7, 3.5, -.6, 0, 7); x.fillStyle = 'rgba(255,255,255,.6)'; x.fill();
  x.beginPath(); x.arc(9, 10, 9, .2, 1.2); x.lineWidth = 2.5; x.strokeStyle = 'rgba(12,0,16,.1)'; x.stroke();
  return s;
}
function buildStatic(k) {
  const s = document.createElement('canvas'); s.width = Math.ceil(W * k); s.height = Math.ceil(H * k);
  const x = s.getContext('2d'); x.scale(k, k);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a0d2e'); g.addColorStop(.7, '#1c0616'); g.addColorStop(1, '#12030c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const l = x.createRadialGradient(W / 2, 0, 10, W / 2, 40, 300); l.addColorStop(0, 'rgba(240,160,184,.22)'); l.addColorStop(1, 'rgba(240,160,184,0)'); x.fillStyle = l; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(240,160,184,.045)'; for (let yy = 70; yy < FLOOR; yy += 38) for (let xx = (yy / 38 % 2) * 19 + 8; xx < W; xx += 38) { x.beginPath(); RG.heartPath(x, xx, yy, 5); x.fill(); }
  // floor
  x.fillStyle = '#0c0010'; x.fillRect(0, FLOOR, W, H - FLOOR);
  x.fillStyle = 'rgba(240,160,184,.08)'; x.fillRect(0, FLOOR, W, 2);
  // chute: plexi box with a hole
  x.fillStyle = 'rgba(12,0,16,.6)'; x.fillRect(CHL, 300, DIVX - CHL, FLOOR - 300);
  x.beginPath(); x.ellipse((CHL + DIVX) / 2, FLOOR - 6, 34, 9, 0, 0, 7); x.fillStyle = '#000'; x.fill();
  x.strokeStyle = 'rgba(253,232,239,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(DIVX, 300); x.lineTo(DIVX, FLOOR); x.stroke();
  x.fillStyle = 'rgba(240,160,184,.85)'; x.fillRect(DIVX - 2, 296, 6, 8);
  x.save(); x.translate((CHL + DIVX) / 2, 380); x.font = '900 15px ' + RG.fd; x.textAlign = 'center'; x.fillStyle = 'rgba(240,160,184,.7)'; x.fillText('prize', 0, 0); x.font = '900 20px ' + RG.fd; x.fillText('♡ ↓', 0, 22); x.restore();
  // rail
  x.fillStyle = '#6b0010'; x.fillRect(0, RAILY - 10, W, 16); x.fillStyle = '#e48aa0'; x.fillRect(0, RAILY - 10, W, 3); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, RAILY + 6, W, 3);
  return s;
}
function newCaps() {
  const out = [], rnd = RG.rng(ctx.prize.seed);
  for (let i = 0; i < 16; i++) { const row = Math.floor(i / 6); out.push({ x: DIVX + CR + 8 + (i % 6) * 53 + (row % 2 ? 24 : 0) + rnd() * 6, y: FLOOR - CR - row * 44 - rnd() * 20 - 60, vx: 0, vy: 0, a: rnd() * 6, w: 0, col: i % COLS.length, held: false, gone: false, chute: false, sticker: 0 }); }
  return out;
}
function physics() {
  for (const p of caps) {
    if (p.gone) continue;
    if (p.held) { p.x = claw.hx; p.y = claw.hy + REACH - 6; p.vx = claw.hvx; p.vy = claw.hvy; p.a += (claw.th * .6 - p.a % 6.283) * .02; continue; }
    p.vy += GRV * DT; p.x += p.vx * DT; p.y += p.vy * DT; p.a += p.w * DT; p.vx *= .999;
    const L = p.chute ? CHL + CR : DIVX + CR + 2, R = p.chute ? DIVX - CR : RIGHT - CR;
    if (p.x < L) { p.x = L; p.vx = Math.abs(p.vx) * .3; }
    if (p.x > R) { p.x = R; p.vx = -Math.abs(p.vx) * .3; }
    if (p.chute) { if (p.y > FLOOR + 10) { p.gone = true; chuteDone(); } continue; }
    // the divider top is round: capsules roll off it instead of sitting on it
    if (p.x < DIVX + CR + 2 && p.y < 300) { const dx = p.x - DIVX, dy = p.y - 300, d = Math.hypot(dx, dy); if (d < CR + 3) { p.x = DIVX + dx / d * (CR + 3); p.y = 300 + dy / d * (CR + 3); } }
    if (p.y > FLOOR - CR) { p.y = FLOOR - CR; if (p.vy > 0) { if (p.vy > 380) impact(p, p.vy); p.vy = -p.vy * .22; } p.vx *= .96; p.w = p.vx / CR; }
  }
  for (let it = 0; it < 2; it++) for (let i = 0; i < caps.length; i++) { const a = caps[i]; if (a.gone || a.chute) continue;
    for (let j = i + 1; j < caps.length; j++) { const b = caps[j]; if (b.gone || b.chute) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = CR * 2; if (d2 >= m * m || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (m - d);
      const wa = a.held ? 0 : b.held ? 1 : .5, wb = 1 - wa;
      a.x -= nx * o * wa; a.y -= ny * o * wa; b.x += nx * o * wb; b.y += ny * o * wb;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) {
        if ((a === target || b === target) && -rv > 220) impact(target, -rv); else if (-rv > 320) impact(b, -rv);
        const ia = a.held ? 0 : 1, ib = b.held ? 0 : 1, j = -(1.25) * rv / (ia + ib);
        a.vx -= nx * j * ia; a.vy -= ny * j * ia; b.vx += nx * j * ib; b.vy += ny * j * ib;
        const t = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx; a.w += t * .002; b.w -= t * .002;
      } } }
  // prongs push capsules aside while descending (target excluded: it is meant to be there)
  if (state === 'drop' || state === 'redrop') for (const sd of [-1, 1]) { const px = claw.hx + sd * (14 + claw.o * 20), py = claw.hy + REACH - 4;
    for (const p of caps) { if (p === target || p.gone || p.held) continue; const dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy), m = CR + 5; if (d < m && d > .01) { p.x = px + dx / d * m; p.y = py + dy / d * m; p.vx += dx / d * 40; p.vy += dy / d * 40; } } }
}
let lastImpact = 0;
function impact(p, v) {
  const now = performance.now(); if (now - lastImpact < 90) return; lastImpact = now;
  if (p === target && state === 'slip' && !bonked) {
    bonked = true; const q = RG.toClient(cv, p.x, p.y - CR, W, H);
    A.bonk(); fx.word(q.x, q.y - 20, 'BONK', 34, -10); fx.stars(q.x, q.y - 10, 7); fx.dust(q.x, q.y + CR, 6, .7); fx.shake(el.cab, 6, 340); shakeAmt = 5;
    return;
  }
  A.clack();
}
function chooseTarget(x) {
  let best = null, bs = 1e9;
  for (const p of caps) { if (p.gone) continue;
    let covered = 0; for (const q of caps) if (q !== p && !q.gone && q.y < p.y - CR * .8 && Math.abs(q.x - p.x) < CR * 1.5) covered = 1;
    const s = Math.abs(p.x - x) + covered * 160 - (FLOOR - p.y) * .25; if (s < bs) { bs = s; best = p; } }
  return best;
}

/* claw: trolley on a rail, head on a damped pendulum */
function clawStep() {
  const k = claw;
  let ax = 0;
  if (state === 'idle') {
    if (input) { const want = input * 260; ax = clamp((want - k.vx) * 7, -1100, 1100); }
    else if (ptr != null) { ax = clamp((ptr - k.x) * 26 - k.vx * 9, -1300, 1300); }
    else ax = -k.vx * 8;
  } else if (k.goto != null) { ax = clamp((k.goto - k.x) * 20 - k.vx * 8.5, -900, 900); }
  else ax = -k.vx * 10;
  k.vx += ax * DT; k.vx = clamp(k.vx, -340, 340); k.x += k.vx * DT;
  if (k.x < 56) { k.x = 56; k.vx = 0; } if (k.x > RIGHT - 30) { k.x = RIGHT - 30; k.vx = 0; }
  // cable length
  if (k.Lt != null) { const d = k.Lt - k.L, sp = k.Lv * DT; k.L += Math.abs(d) < sp ? d : Math.sign(d) * sp; }
  // pendulum θ'' = -(g/L) sinθ - (a/L) cosθ - cθ'
  const L = k.L + 30, al = -(GRV / L) * Math.sin(k.th) - (ax / L) * Math.cos(k.th) - 2.2 * k.w;
  k.w += al * DT; k.th += k.w * DT; k.th = clamp(k.th, -.6, .6);
  const nhx = k.x + Math.sin(k.th) * L, nhy = RAILY + Math.cos(k.th) * L - 30 + 30;
  k.hvx = (nhx - k.hx) / DT; k.hvy = (nhy - k.hy) / DT; k.hx = nhx; k.hy = nhy;
  if (k.ot != null) { const d = k.ot - k.o; k.o += Math.abs(d) < DT * 4 ? d : Math.sign(d) * DT * 4; }
}
function tickAll(dt) { clawStep(); physics(); }

function draw(now) {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  const sx = shakeAmt ? (Math.random() - .5) * shakeAmt : 0, sy = shakeAmt ? (Math.random() - .5) * shakeAmt : 0;
  c.setTransform(k, 0, 0, k, sx * k, sy * k);
  c.drawImage(sprites.stat, 0, 0, W, H);
  // claw shadow on the floor / pile
  const shx = claw.hx, shA = clamp(1 - (FLOOR - claw.hy - REACH) / 420, .15, .5);
  c.fillStyle = `rgba(0,0,0,${shA})`; c.beginPath(); c.ellipse(shx, FLOOR - 2, 26 + claw.o * 10, 6, 0, 0, 7); c.fill();
  // capsules (back to front by y)
  for (const p of caps) { if (p.gone || p.held) continue; drawCap(p); }
  // cable + claw
  c.strokeStyle = '#fde8ef'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(claw.x, RAILY); c.lineTo(claw.hx, claw.hy); c.stroke();
  c.fillStyle = '#c41428'; RG.rr(c, claw.x - 22, RAILY - 16, 44, 22, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(claw.x - 18, RAILY - 14, 36, 3);
  c.fillStyle = '#0c0010'; c.beginPath(); c.arc(claw.x - 12, RAILY + 6, 4, 0, 7); c.arc(claw.x + 12, RAILY + 6, 4, 0, 7); c.fill();
  drawClaw(true);
  for (const p of caps) if (p.held) drawCap(p);
  drawClaw(false);
}
function drawCap(p) {
  const s = sprites.cap[p.col], n = (CR * 2 + 6);
  c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.drawImage(s, -n / 2, -n / 2, n, n);
  if (p.sticker > 0) { c.rotate(-p.a); c.globalAlpha = Math.min(1, p.sticker); c.fillStyle = '#c41428'; c.beginPath(); RG.heartPath(c, 0, 6, 7 * Math.min(1, p.sticker * 1.4)); c.fill(); c.globalAlpha = 1; }
  c.restore();
}
function drawClaw(back) {
  const { hx, hy, th, o, sq } = claw, open = o, jit = state === 'slip' ? Math.sin(performance.now() / 18) * .12 : 0;
  c.save(); c.translate(hx, hy); c.rotate(-th);
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (back) { // rear prong + hub
    c.strokeStyle = '#a10f22'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, REACH - 14 + open * -8); c.lineTo(4, REACH - 2 - open * 10); c.stroke();
    c.restore(); return;
  }
  for (const sd of [-1, 1]) {
    const op = clamp(open + jit * sd - sq * .15, -.15, 1.2);
    const ex = sd * (12 + op * 22), ey = 26 - op * 4, tx = sd * (4 + op * 18), ty = REACH;
    c.strokeStyle = '#6b0010'; c.lineWidth = 9; c.beginPath(); c.moveTo(sd * 6, 10); c.lineTo(ex, ey); c.lineTo(tx, ty); c.stroke();
    c.strokeStyle = '#f0a0b8'; c.lineWidth = 5.5; c.stroke();
    c.fillStyle = '#fde8ef'; c.beginPath(); c.arc(tx, ty, 3.5, 0, 7); c.fill();
  }
  c.fillStyle = '#0c0010'; RG.rr(c, -15, -6, 30, 18, 7); c.fill();
  c.fillStyle = '#f0a0b8'; c.beginPath(); c.arc(0, 4, 9, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-3, 1, 2.5, 0, 7); c.fill();
  c.restore();
}

/* ---------- the show ---------- */
const until = fn => RG.until(fn);
async function run() {
  try {
    state = 'drop'; el.drop.disabled = true; idleT = -1e9;
    A.clack();
    target = chooseTarget(claw.x);
    M.beat('careful careful…', 'holds her breath, cheeks puffed like a hamster', 'lean');
    claw.goto = lerp(claw.x, target.x, .35); claw.ot = 1; claw.Lv = 230;
    await RG.sleep(260); claw.goto = target.x; // the drift: looks like your aim was just that good
    claw.Lt = grabL(); await until(() => Math.abs(claw.L - claw.Lt) < 1.5);
    await RG.sleep(160);
    claw.ot = .05; A.squeak(); await RG.sleep(300);
    target.held = true; target.sticker = .01; A.clack();
    M.beat('got it!!', 'pumps a fist, way too early', 'hop');
    // lift… and the fake-out
    const slipAt = claw.L - 80; claw.Lt = 70; claw.Lv = 150; state = 'lift';
    await until(() => claw.L < slipAt);
    state = 'slip'; claw.ot = .5; A.squeak(); await RG.sleep(160);
    target.held = false; target.vx = claw.hvx + (Math.random() - .5) * 60; target.vy = 40; target.w = (Math.random() - .5) * 6;
    M.beat('NO NO NO', 'bites her lip, both hands on the glass', 'bite');
    claw.ot = 1; await until(() => claw.L <= 71);
    await RG.sleep(500);
    state = 'oops';
    M.beat('hold on.', 'gives the machine a little smack. it rattles.', 'leanR');
    await RG.sleep(450); A.thud(); fx.shake(el.cab, 9, 420); shakeAmt = 4; for (const p of caps) if (!p.gone) { p.vy -= 120 + Math.random() * 120; p.vx += (Math.random() - .5) * 90; }
    await RG.sleep(700);
    M.beat('free retry ♡ don\'t tell anyone', 'whistles, looking at the ceiling', 'whistle');
    await until(() => Math.hypot(target.vx, target.vy) < 25);
    // second grab: tight, slow, never slips
    state = 'redrop'; claw.goto = target.x; claw.Lv = 210;
    await until(() => Math.abs(claw.x - target.x) < 3);
    claw.Lt = grabL(); await until(() => Math.abs(claw.L - claw.Lt) < 1.5);
    M.beat('this time for real', 'squints, tongue out, steering with her mind', 'squint');
    claw.ot = -.05; claw.sq = 1; A.squeak(); await RG.sleep(320); target.held = true; target.sticker = .01;
    const q = RG.toClient(cv, target.x, target.y, W, H); fx.stars(q.x, q.y, 6, '✦', 40); A.clack();
    state = 'carry'; claw.Lt = 60; claw.Lv = 130; await until(() => claw.L < 62);
    M.beat('steady… steady…', 'tiptoes along beside the claw');
    claw.goto = (CHL + DIVX) / 2 + 2; claw.Lv = 120;
    await until(() => Math.abs(claw.x - claw.goto) < 2 && Math.abs(claw.vx) < 8);
    await until(() => Math.abs(claw.w) < .25 && Math.abs(claw.th) < .06);
    await RG.sleep(200);
    claw.sq = 0; claw.ot = 1; A.squeak(); target.held = false; target.chute = true; target.vy = 60; target.vx = claw.hvx * .3;
    M.beat('drop it drop it', 'leans so far she nearly tips over', 'gasp');
    await until(() => target.gone);
    claw.goto = W / 2; claw.Lt = 30;
    await out();
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
function grabL() { return target.y + 4 - REACH - RAILY - 30; }
function chuteDone() { A.thud(); A.clack(); }
async function out() {
  // the capsule rattles down the chute and pops out of the prize door
  await RG.sleep(380);
  A.clack(); el.flap.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-80deg)', offset: .3 }, { transform: 'rotateX(-80deg)', offset: .7 }, { transform: 'rotateX(0)' }], { duration: 900, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  const cap = document.createElement('div'); cap.className = 'cap'; cap.style.setProperty('--cc', COLS[target.col]); cap.innerHTML = '<i></i><i></i>'; el.cab.appendChild(cap);
  const d0 = { x: 115 - 27, y: 640 - 27 }, d1 = { x: 236 - 27, y: 640 }, mid = { x: 180 - 27, y: 520 };
  M.beat('it\'s out!!', 'scrambles to the door, nearly trips', 'cheer');
  await cap.animate([{ transform: `translate(${d0.x}px,${d0.y}px) scale(.5)`, opacity: 0 }, { transform: `translate(${d0.x}px,${d0.y}px) scale(.7)`, opacity: 1, offset: .12 },
    { transform: `translate(${mid.x}px,${mid.y}px) rotate(200deg) scale(1)`, offset: .5 }, { transform: `translate(${d1.x}px,${d1.y}px) rotate(380deg) scale(1.15,.85)`, offset: .82 },
    { transform: `translate(${d1.x}px,${d1.y - 18}px) rotate(370deg) scale(.95,1.05)`, offset: .92 }, { transform: `translate(${d1.x}px,${d1.y}px) rotate(360deg)` }],
    { duration: 950, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).finished;
  RG.alive(); A.thud(); const cr = cap.getBoundingClientRect(); fx.dust(cr.left + cr.width / 2, cr.bottom, 6, .7);
  // wobble, wobble… pof
  await cap.animate([{ transform: `translate(${d1.x}px,${d1.y}px) rotate(0)` }, { transform: `translate(${d1.x}px,${d1.y}px) rotate(-12deg)` }, { transform: `translate(${d1.x}px,${d1.y}px) rotate(10deg)` }, { transform: `translate(${d1.x}px,${d1.y}px) rotate(-14deg) scale(1.08)` }, { transform: `translate(${d1.x}px,${d1.y}px) scale(1.25,.8)` }], { duration: 700, fill: 'forwards' }).finished;
  RG.alive();
  const [top, bot] = cap.children;
  top.animate([{ transform: 'none' }, { transform: 'translate(-60px,-90px) rotate(-200deg)', opacity: 1, offset: .6 }, { transform: 'translate(-80px,40px) rotate(-280deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  bot.animate([{ transform: 'none' }, { transform: 'translate(70px,-50px) rotate(160deg)', opacity: 1, offset: .6 }, { transform: 'translate(90px,60px) rotate(260deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  A.pof(); fx.word(cr.left + cr.width / 2, cr.top - 10, 'pof', 32, -8); fx.dust(cr.left + cr.width / 2, cr.top + cr.height / 2, 10, 1.1, true);
  // tiny paper slip unfurls
  const slip = document.createElement('div'); slip.className = 'slip';
  slip.innerHTML = `<img alt=""><b></b><span>redeemed ♡</span>`; slip.querySelector('img').src = ctx.prize.img; slip.querySelector('b').textContent = ctx.prize.name;
  el.cab.appendChild(slip);
  const sx = 236 - 75, sy = 640 + 27 - 236;
  slip.style.transform = `translate(${sx}px,${sy}px)`;
  await slip.animate([{ transform: `translate(${sx}px,${sy}px) scale(.2,0) rotate(-6deg)`, clipPath: 'inset(100% 0 0 0)' },
    { transform: `translate(${sx}px,${sy - 20}px) scale(1.05,1.08) rotate(3deg)`, clipPath: 'inset(0 0 0 0)', offset: .55 },
    { transform: `translate(${sx}px,${sy}px) scale(.98,.96) rotate(-2deg)`, offset: .78 }, { transform: `translate(${sx}px,${sy - 6}px) rotate(-3deg)`, clipPath: 'inset(0 0 0 0)' }],
    { duration: 900, easing: 'cubic-bezier(.34,1.3,.64,1)', fill: 'forwards' }).finished;
  RG.alive(); A.chime(); M.beat('pof ♡ look look look', 'claps, then pretends she was never worried', 'clap'); A.clap();
  const r = slip.getBoundingClientRect(); fx.confetti(r.left + r.width / 2, r.top + 20, 50, 2.2);
  await RG.sleep(1500);
  state = 'done'; resolveEnd({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
}

const G = RG.games.claw = {
  title: 'claw machine', kick: 'any capsule · they\'re all yours', W: 480, H: 760,
  hint: 'move with <kbd>←</kbd> <kbd>→</kbd>, the stick or your mouse · <kbd>space</kbd>, click or tap to drop',
  hintTouch: 'drag on the glass or the stick to aim · tap drop',
  mount(h, cx) {
    host = h; ctx = cx; state = 'idle'; input = 0; ptr = null; target = null; idleT = 0; bonked = false; shakeAmt = 0;
    caps = newCaps(); claw = { x: W / 2 + 40, vx: 0, L: 30, Lt: null, Lv: 200, th: 0, w: 0, hx: W / 2 + 40, hy: RAILY + 30, hvx: 0, hvy: 0, o: .7, ot: null, sq: 0, goto: null };
    h.innerHTML = `<div class="cab cw"><span class="screw" style="left:14px;top:14px"></span><span class="screw" style="right:14px;top:14px"></span>
      <div class="marq" style="width:320px"><b>claw ♡ machine<small>one try</small></b></div>
      <div class="win shk"><canvas class="cv"></canvas><div class="glassf"></div></div>
      <div class="ctl"><div class="door"><div class="flap"></div></div>
        <div class="joy" role="slider" aria-label="move the claw" aria-valuemin="-1" aria-valuemax="1" aria-valuenow="0" tabindex="0"><div class="stick"></div><small>drag me</small></div>
        <button class="drop" aria-label="drop the claw">drop</button></div></div>`;
    el = { cab: h.querySelector('.cw'), win: h.querySelector('.win'), joy: h.querySelector('.joy'), stick: h.querySelector('.stick'), drop: h.querySelector('.drop'), flap: h.querySelector('.flap') };
    cv = h.querySelector('canvas');
    // canvas: hover/drag aims, click/tap drops
    let downAt = null;
    cv.addEventListener('pointermove', e => { if (state !== 'idle') return; if (e.pointerType === 'mouse' || downAt) { ptr = clamp(RG.local(cv, e, W, H).x, 56, RIGHT - 30); idleT = 0; } });
    cv.addEventListener('pointerdown', e => { if (state !== 'idle') return; downAt = { x: e.clientX, y: e.clientY }; ptr = clamp(RG.local(cv, e, W, H).x, 56, RIGHT - 30); RG.capture(cv, e); });
    cv.addEventListener('pointerup', e => { if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 8 && state === 'idle') drop(); downAt = null; });
    cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && state === 'idle') ptr = null; });
    // joystick
    let jr = null;
    const jmove = e => { if (!jr) return; const v = clamp((e.clientX - (jr.left + jr.width / 2)) / (jr.width / 2), -1, 1); input = Math.abs(v) < .15 ? 0 : v; ptr = null; idleT = 0; };
    el.joy.addEventListener('pointerdown', e => { jr = el.joy.getBoundingClientRect(); RG.capture(el.joy, e); jmove(e); });
    el.joy.addEventListener('pointermove', jmove);
    const jup = () => { jr = null; input = 0; }; el.joy.addEventListener('pointerup', jup); el.joy.addEventListener('pointercancel', jup);
    el.drop.addEventListener('click', () => drop());
    const keys = new Set();
    onKey = e => { if (!D().open) return; const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.add('l'); e.preventDefault(); } else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.add('r'); e.preventDefault(); } else if ((k === ' ' || k === 'Enter' || k === 'ArrowDown') && !e.target.closest('button,input')) { e.preventDefault(); drop(); } else return; input = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); ptr = null; idleT = 0; };
    onKeyUp = e => { const k = e.key; if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.delete('l'); else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.delete('r'); else return; input = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); };
    document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);
    stepper = RG.stepper(240, tickAll);
    motor = A.voice('sawtooth', 70);
    // let the pile settle before anyone sees it
    for (let i = 0; i < 600; i++) physics();
    for (const p of caps) { p.vx = p.vy = p.w = 0; }
  },
  resize(k) { c = RG.canvas(cv, W, H, k); const kk = cv.width / W; sprites = { stat: buildStatic(kk), cap: COLS.map(col => capSprite(col, kk)) }; draw(); },
  start() {
    M.beat('your turn! pick a cute one', 'presses her face to the glass, fogs it up', 'lean');
    return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); });
  },
  auto() { if (state !== 'idle') return; ptr = 150 + Math.random() * 200; setTimeout(() => drop(), 900); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); if (motor) motor.stop(); motor = null; if (host) host.textContent = ''; state = 'off'; },
};
const D = () => document.getElementById('pRedeem');
function drop() { if (state !== 'idle') return; A.init(); el.drop.classList.add('press'); setTimeout(() => el.drop.classList.remove('press'), 140); ptr = null; input = 0; run(); }
function frame(dt) {
  idleT += dt;
  if (state === 'idle' && idleT > 9) { idleT = -1e9; M.beat('psst. the pink one looks lonely', 'taps the glass, points very unsubtly'); }
  stepper.run(dt);
  if (target && target.sticker > 0 && target.sticker < 1) target.sticker = Math.min(1, target.sticker + dt * 3);
  shakeAmt = Math.max(0, shakeAmt - dt * 12);
  el.stick.style.setProperty('--t', (clamp(claw.vx / 340, -1, 1) * 24).toFixed(1) + 'deg');
  const cab = claw.Lt != null && Math.abs(claw.Lt - claw.L) > 1;
  if (motor) motor.set(Math.abs(claw.vx) > 10 || cab ? .05 : 0, 62 + Math.abs(claw.vx) * .12 + (cab ? 18 : 0));
  draw();
}
})();

}
