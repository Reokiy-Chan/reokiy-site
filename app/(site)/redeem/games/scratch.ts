// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/scratch.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 3 · scratch card
   foil is a canvas you erase with a coin. coverage is counted on a coarse grid (no pixel reads).
   at ~40% she loses patience, inhales, and blows the rest of the foil off the card. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const SW = 460, SH = 660, CW = 340, CH = 480, CX0 = 60, CY0 = 44;
const WX = 22, WY = 96, WW = 296, WH = 300; // scratch window inside the card
const GS = 10, GX = Math.ceil(WW / GS), GY = Math.ceil(WH / GS);
const FLOORY = 648, REST = { x: 404, y: 590 };
const FCOLS = ['#e48aa0', '#f0a0b8', '#fde8ef', '#c97a93', '#ead2e6'];
let host, ctx, el = {}, cv, c, dcv, dc, base, foil, fc, comp, cc, sheen, kk = 1, grid, cleared, state, dirty, last, beat, coin, tilt, wind, P, onKey, resolveEnd, scrV, shineT;

function mk(w, h) { const e = document.createElement('canvas'); e.width = Math.ceil(w * kk); e.height = Math.ceil(h * kk); const x = e.getContext('2d'); x.scale(kk, kk); return [e, x]; }
function buildBase() {
  const [e, x] = mk(CW, CH);
  RG.rr(x, 0, 0, CW, CH, 22); x.fillStyle = '#fbf6f0'; x.fill();
  x.save(); RG.rr(x, 0, 0, CW, CH, 22); x.clip();
  x.fillStyle = '#c41428'; x.fillRect(0, 0, CW, 74);
  x.fillStyle = 'rgba(255,255,255,.08)'; for (let i = -CH; i < CW; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 10, 0); x.lineTo(i + 84, 74); x.lineTo(i + 74, 74); x.fill(); }
  x.fillStyle = '#fde8ef'; x.font = '900 34px ' + RG.fd; x.textAlign = 'left'; x.fillText('lucky card', 22, 48);
  x.font = '600 10px ' + RG.fb; x.globalAlpha = .75; x.fillText('ONE PRIZE · ALREADY YOURS', 22, 64); x.globalAlpha = 1;
  x.textAlign = 'right'; x.font = '700 11px "Courier New", monospace'; x.fillText('nº ' + String(ctx.prize.seed % 10000).padStart(4, '0'), CW - 20, 30);
  x.font = '900 26px ' + RG.fd; x.fillText('♡', CW - 20, 60);
  x.restore();
  // perforation
  x.fillStyle = 'rgba(43,6,19,.18)'; for (let i = 14; i < CW - 10; i += 10) { x.beginPath(); x.arc(i, 84, 2, 0, 7); x.fill(); }
  // window: prize under the foil
  x.save(); RG.rr(x, WX, WY, WW, WH, 16); x.clip(); RG.cover(x, ctx.img, WX, WY, WW, WH);
  x.fillStyle = 'rgba(251,246,240,.92)'; x.fillRect(WX, WY + WH - 40, WW, 40);
  x.fillStyle = '#c41428'; x.font = '900 22px ' + RG.fd; x.textAlign = 'center'; x.fillText(ctx.prize.name, WX + WW / 2, WY + WH - 13); x.restore();
  RG.rr(x, WX - 3, WY - 3, WW + 6, WH + 6, 18); x.strokeStyle = 'rgba(43,6,19,.18)'; x.lineWidth = 2; x.setLineDash([5, 5]); x.stroke(); x.setLineDash([]);
  // fine print + heart barcode
  x.fillStyle = '#2b0613'; x.textAlign = 'center'; x.font = '600 11px ' + RG.fb; x.globalAlpha = .7;
  x.fillText('scratch the foil with the coin ♡', CW / 2, WY + WH + 28);
  x.font = '500 9px ' + RG.fb; x.globalAlpha = .5; x.fillText('no cash value · 18+ · not a casino, just a cute ticket', CW / 2, WY + WH + 44); x.globalAlpha = 1;
  for (let i = 0; i < 22; i++) { x.fillStyle = i % 3 ? '#2b0613' : '#c41428'; x.globalAlpha = .25 + (i * 37 % 10) / 20; x.beginPath(); RG.heartPath(x, 40 + i * 12.4, CH - 28, 3 + (i * 13 % 3)); x.fill(); } x.globalAlpha = 1;
  return e;
}
function buildFoil() {
  const [e, x] = mk(WW, WH); const rnd = RG.rng(ctx.prize.seed);
  RG.rr(x, 0, 0, WW, WH, 16); x.clip();
  const g = x.createLinearGradient(0, 0, WW, WH); g.addColorStop(0, '#e48aa0'); g.addColorStop(.5, '#f0a0b8'); g.addColorStop(1, '#d97f98'); x.fillStyle = g; x.fillRect(0, 0, WW, WH);
  // grain
  for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.18)' : 'rgba(107,0,16,.12)'; x.fillRect(rnd() * WW, rnd() * WH, 1, 1); }
  // embossed hearts
  for (let yy = 18; yy < WH; yy += 34) for (let xx = (Math.round(yy / 34) % 2) * 17 + 10; xx < WW; xx += 34) {
    x.beginPath(); RG.heartPath(x, xx + .8, yy + 1, 6); x.fillStyle = 'rgba(107,0,16,.16)'; x.fill();
    x.beginPath(); RG.heartPath(x, xx - .5, yy - .5, 6); x.fillStyle = 'rgba(255,240,244,.28)'; x.fill(); }
  // centre badge
  x.beginPath(); RG.heartPath(x, WW / 2, WH / 2 + 4, 74); x.fillStyle = 'rgba(107,0,16,.14)'; x.fill();
  x.beginPath(); RG.heartPath(x, WW / 2, WH / 2, 72); x.fillStyle = '#f5b8c8'; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(107,0,16,.35)'; x.setLineDash([6, 5]); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#6b0010'; x.textAlign = 'center'; x.font = '900 40px ' + RG.fd; x.fillText('scratch', WW / 2, WH / 2 - 2); x.fillText('me', WW / 2, WH / 2 + 32);
  x.font = '600 11px ' + RG.fb; x.globalAlpha = .75; x.fillText('with the coin ♡', WW / 2, WH / 2 + 54); x.globalAlpha = 1;
  return [e, x];
}
function buildSheen() { // wide strip of soft pink/lilac/milk bands, slid across the foil (source-atop)
  const [e, x] = mk(WW * 3, WH);
  const g = x.createLinearGradient(0, 0, WW * 3, WH * .6);
  const st = [[0, 0], [.34, 0], [.40, .0], [.44, .32], [.47, .5], [.5, .22], [.53, .42], [.57, .0], [.66, 0], [.70, .18], [.73, 0], [1, 0]];
  const cols = ['253,232,239', '234,210,230', '255,255,255', '240,160,184'];
  st.forEach(([o, a], i) => g.addColorStop(o, `rgba(${cols[i % 4]},${a})`));
  x.fillStyle = g; x.fillRect(0, 0, WW * 3, WH); return e;
}

/* ---------- dust pool ---------- */
const DUST = []; for (let i = 0; i < 420; i++) DUST.push({ x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, s: 0, c: 0, on: 0, rest: 0, a: 1 });
let dIdx = 0;
function emit(x, y, vx, vy, n) { for (let i = 0; i < n; i++) { const d = DUST[dIdx++ % DUST.length]; d.x = x + (Math.random() - .5) * 10; d.y = y + (Math.random() - .5) * 10; d.vx = vx + (Math.random() - .5) * 120; d.vy = vy - Math.random() * 90; d.r = Math.random() * 6; d.vr = (Math.random() - .5) * 14; d.s = 1.5 + Math.random() * 2.8; d.c = (Math.random() * FCOLS.length) | 0; d.on = 1; d.rest = 0; d.a = 1; } }

/* ---------- scratching ---------- */
function scratchSeg(x0, y0, x1, y1) {
  // card coords → window coords
  const ax = x0 - WX, ay = y0 - WY, bx = x1 - WX, by = y1 - WY;
  fc.globalCompositeOperation = 'destination-out';
  fc.lineCap = 'round'; fc.lineJoin = 'round'; fc.lineWidth = 30;
  fc.beginPath(); fc.moveTo(ax, ay); fc.lineTo(bx, by); fc.stroke();
  const len = Math.hypot(bx - ax, by - ay);
  for (let i = 0; i < 3; i++) { const t = Math.random(), a = Math.random() * 6.28; fc.beginPath(); fc.arc(ax + (bx - ax) * t + Math.cos(a) * 15, ay + (by - ay) * t + Math.sin(a) * 15, 2 + Math.random() * 4, 0, 7); fc.fill(); }
  fc.globalCompositeOperation = 'source-over';
  // coverage grid
  const n = Math.max(1, Math.ceil(len / 5));
  for (let s = 0; s <= n; s++) { const px = ax + (bx - ax) * s / n, py = ay + (by - ay) * s / n;
    const gx0 = Math.max(0, Math.floor((px - 15) / GS)), gx1 = Math.min(GX - 1, Math.floor((px + 15) / GS)), gy0 = Math.max(0, Math.floor((py - 15) / GS)), gy1 = Math.min(GY - 1, Math.floor((py + 15) / GS));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) { const i = gx + gy * GX; if (grid[i]) continue; const cx = gx * GS + GS / 2 - px, cy = gy * GS + GS / 2 - py; if (cx * cx + cy * cy < 15 * 15) { grid[i] = 1; cleared++; } } }
  // flakes fall off the card
  if (len > .5 && (ax > -10 && ay > -10 && ax < WW + 10 && ay < WH + 10)) emit(CX0 + x1, CY0 + y1, (x1 - x0) * 4, -40, Math.min(6, 1 + (len / 6) | 0));
  scrV = Math.min(1, scrV + len / 40);
  dirty = true;
}
const frac = () => cleared / (GX * GY);
function onScratchProgress() {
  const f = frac();
  if (beat === 0 && f > .015) { beat = 1; M.beat('ooh it\'s starting', 'leans in, nose almost touching the card', 'lean'); }
  else if (beat === 1 && f > .12) { beat = 2; M.beat('i see something pink…', 'squints, tilts her head with the card', 'squint'); }
  else if (beat === 2 && f > .22) { beat = 3; M.beat('fingers crossed fingers crossed', 'crosses her fingers. then her toes. then her eyes.', 'bite'); }
  else if (beat === 3 && f > .32) { beat = 4; M.say('almost… almost…'); }
  if (f >= .4 && state === 'scratch') finish();
}

/* ---------- pointer + coin ---------- */
function cardPt(e) { return RG.local(el.card, e, CW, CH); }
function stagePt(e) { return RG.local(el.stage, e, SW, SH); }
function bind() {
  const card = el.card;
  card.addEventListener('pointerdown', e => {
    if (state !== 'scratch' && state !== 'ready') return; e.preventDefault(); A.init();
    RG.capture(card, e); state = 'scratch'; coin.active = true; coin.touch = e.pointerType !== 'mouse'; coin.down = true;
    last = cardPt(e); const s = stagePt(e); P.x = s.x; P.y = s.y; scratchSeg(last.x, last.y, last.x + .1, last.y + .1); A.clink();
  });
  card.addEventListener('pointermove', e => {
    const s = stagePt(e); P.x = s.x; P.y = s.y; const p = cardPt(e); tilt.tx = clamp((p.x / CW - .5) * 2, -1, 1); tilt.ty = clamp((p.y / CH - .5) * 2, -1, 1);
    if (state === 'ready' || state === 'scratch') { coin.active = true; coin.touch = e.pointerType !== 'mouse'; }
    if (!coin.down || state !== 'scratch') return;
    // coalesced events keep fast strokes smooth
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (evs && evs.length > 1) for (const ev of evs) { const q = cardPt(ev); scratchSeg(last.x, last.y, q.x, q.y); last = q; }
    else { scratchSeg(last.x, last.y, p.x, p.y); last = p; }
    onScratchProgress();
  });
  const up = () => { coin.down = false; last = null; };
  card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
  card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !coin.down) { coin.active = false; tilt.tx = tilt.ty = 0; } });
  onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input') && (state === 'ready' || state === 'scratch')) { e.preventDefault(); G.auto(); } };
  document.addEventListener('keydown', onKey);
}
function coinStep(dt) {
  const tx = coin.active ? P.x + (coin.touch ? 22 : 16) : REST.x, ty = coin.active ? P.y + (coin.touch ? -42 : 16) : REST.y;
  const k = coin.active ? 1 - Math.pow(.0005, dt) : 1 - Math.pow(.02, dt);
  const nx = lerp(coin.x, tx, k), ny = lerp(coin.y, ty, k), vx = (nx - coin.x) / Math.max(dt, .001), vy = (ny - coin.y) / Math.max(dt, .001);
  coin.vx = lerp(coin.vx, vx, .3); coin.vy = lerp(coin.vy, vy, .3); coin.x = nx; coin.y = ny;
  coin.spin = (coin.spin + dt * (coin.active ? 0 : 0)) % 360;
  const rz = clamp(coin.vx * .03, -35, 35) + coin.rz, ry = clamp(coin.vx * .05, -40, 40), rx = clamp(-coin.vy * .05, -40, 40);
  const press = coin.down ? .9 : coin.active ? 1.04 : 1;
  el.coin.style.transform = `translate(${coin.x}px,${coin.y}px) perspective(240px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${press})`;
  el.coinF.style.setProperty('--hx', (35 - ry * .6).toFixed(1) + '%'); el.coinF.style.setProperty('--hy', (30 + rx * .6).toFixed(1) + '%');
  el.coinF.style.setProperty('--sh', (coin.down ? 3 : coin.active ? 14 : 7) + 'px');
}

/* ---------- finish: she blows the dust ---------- */
async function finish() {
  state = 'blow'; coin.active = false; coin.down = false; tilt.tx = tilt.ty = 0;
  try {
    A.clink(); coin.rz = 0; el.coin.animate([{ rotate: '0deg' }, { rotate: '720deg' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)', composite: 'add' });
    M.beat('move. let me.', 'takes a deep breath. a really deep one.', 'inhale'); A.inhale();
    el.card.animate([{ translate: '0 0' }, { translate: '-1px 1px' }, { translate: '1px -1px' }, { translate: '0 0' }], { duration: 90, iterations: 8, composite: 'add' });
    await RG.sleep(820);
    M.beat('PFFFFFFF', 'blows. her cheeks are bigger than her head.', 'blow'); A.blow();
    const r = el.stage.getBoundingClientRect(); fx.word(r.right - 60, r.top + r.height * .35, 'pfff', 40, 8);
    wind = { t: 0, front: WW + 30 };
    for (const d of DUST) if (d.on && d.rest) { d.rest = 0; d.vx = -500 - Math.random() * 500; d.vy = -120 - Math.random() * 260; }
    await RG.until(() => wind && wind.done);
    fc.clearRect(0, 0, WW, WH); dirty = true;
    // the big reveal
    A.chime(); shineT = 0;
    el.card.animate([{ transform: el.card.style.transform || 'none' }, { transform: 'perspective(900px) scale(1.08,.94)' }, { transform: 'perspective(900px) scale(.97,1.04) rotate(-1deg)' }, { transform: 'perspective(900px)' }], { duration: 620, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    const cr = el.card.getBoundingClientRect(); fx.confetti(cr.left + cr.width / 2, cr.top + cr.height * .3, 70, 2.4); fx.stars(cr.left + cr.width / 2, cr.top + cr.height * .4, 8, '✦', 120);
    M.beat('THERE you are ♡', 'claps, then dusts the card off with her sleeve', 'clap'); A.clap();
    await RG.sleep(800);
    el.stamp.style.opacity = 1; A.thud(); A.clack();
    await el.stamp.animate([{ transform: 'scale(3) rotate(14deg)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' }).finished;
    RG.alive(); const sr = el.stamp.getBoundingClientRect(); fx.dust(sr.left + sr.width / 2, sr.bottom, 8, .9); fx.shake(el.card, 6, 300);
    await RG.sleep(1300);
    state = 'done'; const wr = RG.toClient(el.card, WX + WW / 2, WY + WH / 2, CW, CH); resolveEnd(wr);
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}

/* ---------- frame ---------- */
function frame(dt) {
  coinStep(dt);
  // card tilt + sheen follow the pointer (and wiggle a touch on their own)
  const tt = performance.now() / 1000;
  tilt.x = lerp(tilt.x, tilt.tx + Math.sin(tt * .9) * .08, 1 - Math.pow(.002, dt)); tilt.y = lerp(tilt.y, tilt.ty + Math.cos(tt * .7) * .06, 1 - Math.pow(.002, dt));
  el.card.style.transform = `perspective(900px) rotateY(${(tilt.x * 6).toFixed(2)}deg) rotateX(${(-tilt.y * 5).toFixed(2)}deg)`;
  dirty = true; // sheen moves every frame
  scrV = Math.max(0, scrV - dt * 4); if (sv) sv.set(scrV * .22, 1800 + scrV * 1500);
  if (wind && !wind.done) {
    wind.t += dt; const prev = wind.front; wind.front -= dt * 520;
    fc.globalCompositeOperation = 'destination-out';
    for (let y = -10; y < WH + 10; y += 12) { const j = Math.sin(y * .13 + wind.t * 9) * 14 + Math.random() * 10; fc.beginPath(); fc.arc(wind.front + j, y, 16, 0, 7); fc.fill(); fc.fillRect(wind.front + j, y - 8, prev - wind.front + 40, 16); }
    fc.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 6; i++) emit(CX0 + WX + wind.front, CY0 + WY + Math.random() * WH, -500 - Math.random() * 500, -80, 1);
    if (wind.front < -40) wind.done = true;
  }
  // dust
  dc.setTransform(dcv.width / SW, 0, 0, dcv.height / SH, 0, 0); dc.clearRect(0, 0, SW, SH);
  for (let i = 0; i < DUST.length; i++) { const d = DUST[i]; if (!d.on) continue;
    if (!d.rest) { d.vy += 900 * dt; d.vx *= 1 - dt * .8; d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.vr * dt;
      if (d.y > FLOORY - d.s && d.vx > -200 && !wind) { d.y = FLOORY - d.s - Math.random() * 3; d.rest = 1; }
      if (d.x < -20 || d.y > SH + 20 || d.x > SW + 20) d.on = 0; }
    dc.fillStyle = FCOLS[d.c]; const cs = Math.cos(d.r), sn = Math.sin(d.r), k = dcv.width / SW;
    dc.setTransform(cs * k, sn * k, -sn * k, cs * k, d.x * k, d.y * k); dc.fillRect(-d.s, -d.s * .6, d.s * 2, d.s * 1.2); }
  if (dirty) render();
}
function render() {
  const k = cv.width / CW; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, CW, CH);
  c.drawImage(base, 0, 0, CW, CH);
  // foil + sheen composite
  cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalCompositeOperation = 'copy'; cc.drawImage(foil, 0, 0);
  cc.globalCompositeOperation = 'source-atop'; const off = (tilt.x * .5 + .5) * WW * 1.2 + (tilt.y * .2) * WW;
  cc.drawImage(sheen, (-WW * 1.6 + off) * kk, 0); cc.globalCompositeOperation = 'source-over';
  c.drawImage(comp, WX, WY, WW, WH);
  if (shineT != null && shineT < 1) { shineT += 1 / 40; c.save(); RG.rr(c, WX, WY, WW, WH, 16); c.clip(); const x = WX - 120 + (WW + 240) * shineT; c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x, WY); c.lineTo(x + 60, WY); c.lineTo(x - 40, WY + WH); c.lineTo(x - 100, WY + WH); c.fill(); c.restore(); }
  dirty = false;
}

let sv = null;
const G = RG.games.scratch = {
  title: 'scratch card', kick: 'the foil hides what\'s yours', W: SW, H: SH,
  hint: 'scratch with the coin (drag) · or press <kbd>space</kbd> and she\'ll do it',
  hintTouch: 'rub the foil with your finger, the coin follows',
  mount(h, cx) {
    host = h; ctx = cx; state = 'ready'; beat = 0; cleared = 0; grid = new Uint8Array(GX * GY); dirty = true; last = null; wind = null; shineT = null; scrV = 0;
    P = { x: REST.x, y: REST.y }; coin = { x: REST.x, y: REST.y, vx: 0, vy: 0, active: false, down: false, touch: false, rz: -14, spin: 0 }; tilt = { x: 0, y: 0, tx: 0, ty: 0 };
    DUST.forEach(d => d.on = 0);
    h.innerHTML = `<div class="sx" style="position:relative"><div class="table"></div>
      <div class="card"><canvas></canvas><b class="stamp2">redeemed ♡</b></div>
      <canvas class="dustcv"></canvas>
      <div class="coin"><div class="face"></div></div></div>`;
    el = { stage: h.querySelector('.sx'), card: h.querySelector('.card'), coin: h.querySelector('.coin'), coinF: h.querySelector('.coin .face'), stamp: h.querySelector('.stamp2') };
    cv = h.querySelector('.card canvas'); dcv = h.querySelector('.dustcv');
    bind(); sv = A.voice('noise', 2200, .8);
  },
  resize(k) {
    c = RG.canvas(cv, CW, CH, k); dc = RG.canvas(dcv, SW, SH, k); kk = cv.width / CW;
    const keep = foil ? foil : null; base = buildBase(); const [fe, fx2] = buildFoil();
    if (keep && cleared > 0) { fx2.setTransform(1, 0, 0, 1, 0, 0); fx2.globalCompositeOperation = 'destination-in'; fx2.drawImage(keep, 0, 0, fe.width, fe.height); fx2.globalCompositeOperation = 'source-over'; fx2.setTransform(kk, 0, 0, kk, 0, 0); }
    foil = fe; fc = fx2; [comp, cc] = mk(WW, WH); sheen = buildSheen(); render();
  },
  start() {
    M.beat('scratch it! she believes in you', 'polishes the coin on her shirt, hands it over', 'hop');
    return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); });
  },
  auto() { // she scratches it for you: a few zigzags across the window
    if (state !== 'ready' && state !== 'scratch') return; state = 'scratch'; coin.active = true; coin.down = true; coin.touch = false;
    let i = 0; const pts = []; for (let r = 0; r < 7; r++) { const y = WY + 30 + r * 40; pts.push([WX + 20, y], [WX + WW - 20, y + 20]); }
    let p = { x: pts[0][0], y: pts[0][1] };
    const go = () => { if (state !== 'scratch' || RG.sess.dead) { coin.down = false; return; } const t = pts[Math.min(i + 1, pts.length - 1)]; const dx = t[0] - p.x, dy = t[1] - p.y, d = Math.hypot(dx, dy), s = Math.min(d, 26);
      const q = { x: p.x + dx / d * s, y: p.y + dy / d * s }; scratchSeg(p.x, p.y, q.x, q.y); p = q; P.x = CX0 + q.x; P.y = CY0 + q.y; onScratchProgress(); if (d < 27) i++; if (i < pts.length - 1) setTimeout(go, 16); else coin.down = false; };
    go();
  },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); if (sv) sv.stop(); sv = null; foil = null; if (host) host.textContent = ''; state = 'off'; },
};
})();

}
