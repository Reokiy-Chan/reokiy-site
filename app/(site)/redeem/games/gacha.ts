// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/gacha.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 4 · gashapon (new)
   the same cherry capsule machine as #raffles. you turn the crank for real: drag it in circles
   (or hold space). crank speed stirs the dome, a ratchet clicks every 30°, too fast and the old
   machine wobbles and she hugs it. after two turns whichever capsule falls is yours, by fate. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 700, DX = 220, DY = 196, DR = 158, CR = 25, KX = 292, KY = 468, KR = 58, TURNS = 2;
const COLS = ['#c41428', '#f0a0b8', '#e48aa0', '#fde8ef', '#5c1028', '#ead2e6'];
const CHUTE = { x: 92, y: 560, w: 104, h: 76 };
let host, ctx, cv, c, el = {}, back, front, capSpr, caps, crank, state, stepper, resolveEnd, onKey, onKeyUp, keyHeld, drag, wob, fast, beat, idleT, pick, hum;

function mk(w, h, k) { const e = document.createElement('canvas'); e.width = Math.ceil(w * k); e.height = Math.ceil(h * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
function capSprite(col, k) {
  const n = CR * 2 + 6, [s, x] = mk(n, n, k); x.translate(n / 2, n / 2);
  x.beginPath(); x.arc(0, 0, CR, Math.PI, 0); x.closePath(); x.fillStyle = col; x.fill();
  x.beginPath(); x.arc(0, 0, CR, 0, Math.PI); x.closePath(); x.fillStyle = '#fdf3f6'; x.fill();
  x.beginPath(); x.arc(0, 0, CR, 0, 7); x.lineWidth = 2; x.strokeStyle = 'rgba(12,0,16,.4)'; x.stroke();
  x.beginPath(); x.ellipse(-9, -11, 7, 3.5, -.6, 0, 7); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill();
  return s;
}
function buildBack(k) {
  const [e, x] = mk(W, H, k);
  // floor shadow
  x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(DX, 690, 200, 12, 0, 0, 7); x.fill();
  // plinth + body (hard-shadow toy relief)
  x.fillStyle = '#6b0010'; RG.rr(x, 44, 664, 352, 26, 12); x.fill();
  x.fillStyle = '#6b0010'; RG.rr(x, 58, 348, 324, 330, 24); x.fill();
  x.fillStyle = '#c41428'; RG.rr(x, 58, 338, 324, 326, 24); x.fill();
  x.fillStyle = 'rgba(255,255,255,.16)'; RG.rr(x, 70, 344, 300, 6, 3); x.fill();
  x.fillStyle = 'rgba(0,0,0,.14)'; RG.rr(x, 58, 640, 324, 24, 12); x.fill();
  // collar under the dome
  x.fillStyle = '#a10f22'; RG.rr(x, 90, 326, 260, 30, 14); x.fill();
  // label plate + coin slot
  x.fillStyle = '#0c0010'; RG.rr(x, 84, 380, 132, 44, 12); x.fill();
  x.fillStyle = '#f0a0b8'; x.font = '900 24px ' + RG.fd; x.textAlign = 'center'; x.fillText('gacha ♡', 150, 410);
  x.fillStyle = '#0c0010'; RG.rr(x, 108, 446, 16, 48, 8); x.fill(); x.fillStyle = 'rgba(240,160,184,.6)'; x.font = '600 9px ' + RG.fb; x.fillText('free today', 150, 512);
  // chute
  x.fillStyle = '#0c0010'; RG.rr(x, CHUTE.x, CHUTE.y, CHUTE.w, CHUTE.h, 16); x.fill();
  x.fillStyle = 'rgba(0,0,0,.5)'; RG.rr(x, CHUTE.x + 6, CHUTE.y + 6, CHUTE.w - 12, 10, 5); x.fill();
  // crank socket + notches (progress ring is drawn live)
  x.fillStyle = '#6b0010'; x.beginPath(); x.arc(KX, KY + 6, KR + 14, 0, 7); x.fill();
  x.fillStyle = '#a10f22'; x.beginPath(); x.arc(KX, KY, KR + 14, 0, 7); x.fill();
  // dome glass back
  x.beginPath(); x.arc(DX, DY, DR, 0, 7); x.fillStyle = 'rgba(240,160,184,.1)'; x.fill();
  x.beginPath(); x.ellipse(DX, DY + DR - 14, 26, 9, 0, 0, 7); x.fillStyle = '#0c0010'; x.fill();
  return e;
}
function buildFront(k) {
  const [e, x] = mk(W, H, k);
  x.beginPath(); x.arc(DX, DY, DR, 0, 7); x.lineWidth = 6; x.strokeStyle = '#f0a0b8'; x.stroke();
  x.beginPath(); x.arc(DX, DY, DR - 10, Math.PI * 1.08, Math.PI * 1.42); x.lineWidth = 10; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.28)'; x.stroke();
  x.beginPath(); x.arc(DX, DY, DR - 10, Math.PI * 1.5, Math.PI * 1.56); x.strokeStyle = 'rgba(255,255,255,.22)'; x.stroke();
  x.beginPath(); x.ellipse(DX - 60, DY - 70, 22, 10, -.7, 0, 7); x.fillStyle = 'rgba(255,255,255,.14)'; x.fill();
  // cap on top
  x.fillStyle = '#c41428'; RG.rr(x, DX - 34, DY - DR - 16, 68, 22, 10); x.fill(); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(DX - 28, DY - DR - 13, 56, 3);
  return e;
}
function newCaps() { const out = [], rnd = RG.rng(ctx.prize.seed + 7);
  for (let i = 0; i < 18; i++) { const a = rnd() * 6.28, d = rnd() * (DR - CR - 20); out.push({ x: DX + Math.cos(a) * d, y: DY + Math.sin(a) * d, vx: 0, vy: 0, a: rnd() * 6, w: 0, col: i % COLS.length, out: 0 }); }
  return out; }

/* dome physics, stirred by the crank */
function step(dt) {
  const om = crank.w;
  for (const p of caps) {
    if (p.out) { // being swallowed by the exit hole
      p.out = Math.min(1, p.out + dt * 2.2); p.x = lerp(p.x, DX, .12); p.y = lerp(p.y, DY + DR - 14, .12); continue; }
    p.vy += 1300 * dt;
    const rx = p.x - DX, ry = p.y - DY, rd = Math.hypot(rx, ry) || 1;
    if (ry > DR * .1 && om > .2) { const s = Math.min(om, 9) * (ry - DR * .1) / DR; p.vx += (-ry / rd) * s * 320 * dt + (Math.random() - .5) * s * 26; p.vy -= Math.random() * s * 900 * dt; }
    if (wob.kick > 0) { p.vx += (Math.random() - .5) * wob.kick * 2400 * dt; p.vy -= Math.random() * wob.kick * 1900 * dt; }
    p.vx *= .998; p.vy *= .998; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; p.w *= .99;
    const dx = p.x - DX, dy = p.y - DY, d = Math.hypot(dx, dy), m = DR - CR - 4;
    if (d > m) { const nx = dx / d, ny = dy / d; p.x = DX + nx * m; p.y = DY + ny * m; const vn = p.vx * nx + p.vy * ny; if (vn > 0) { if (vn > 420) A.clack(); p.vx -= 1.45 * vn * nx; p.vy -= 1.45 * vn * ny; p.w += (p.vx * -ny + p.vy * nx) * .01; } }
  }
  for (let it = 0; it < 2; it++) for (let i = 0; i < caps.length; i++) { const a = caps[i]; if (a.out) continue; for (let j = i + 1; j < caps.length; j++) { const b = caps[j]; if (b.out) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, mm = CR * 2; if (d2 >= mm * mm || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (mm - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const j2 = -.78 * rv; a.vx -= nx * j2; a.vy -= ny * j2; b.vx += nx * j2; b.vy += ny * j2; if (-rv > 380) A.tick(.08); } } }
}

/* crank: ratchet (clockwise only), inertia, clicks every 30° */
function crankStep(dt) {
  if (state !== 'crank') { crank.w *= Math.exp(-6 * dt); return; }
  if (keyHeld) crank.w = lerp(crank.w, 5.2, 1 - Math.exp(-6 * dt));
  else if (!drag) crank.w *= Math.exp(-5 * dt);
  if (!drag || keyHeld) crank.a += crank.w * dt;
  if (crank.a - crank.click >= Math.PI / 6) { crank.click += Math.PI / 6; A.ratchet(.8 + Math.min(crank.w, 12) * .06); crank.kn = 1; }
  crank.kn = Math.max(0, crank.kn - dt * 8);
  // faster cranking fills the meter faster: the capsule drops sooner
  const da = crank.a - crank.la; crank.la = crank.a; if (da > 0) crank.p += da * (1 + Math.min(crank.w, 10) / 5);
  const turns = crank.p / (Math.PI * 2);
  if (beat === 0 && turns > .08) { beat = 1; M.beat('click click click ♡', 'counts the clicks under her breath'); }
  if (beat === 1 && turns > 1) { beat = 2; M.beat('one more turn!', 'bounces on her heels', 'hop'); }
  // too fast: the old machine complains
  if (crank.w > 10) { fast += dt; if (fast > .35 && !wob.warned) { wob.warned = 1; wob.v += 6; wob.kick = 1; A.thud(); M.beat('gently!! she\'s old', 'hugs the machine protectively, glares at you', 'lean'); setTimeout(() => { wob.warned = 0; }, 2500); } }
  else fast = Math.max(0, fast - dt);
  if (turns >= TURNS) dispense();
}
function angleAt(e) { const p = RG.local(cv, e, W, H); return { a: Math.atan2(p.y - KY, p.x - KX), d: Math.hypot(p.x - KX, p.y - KY) }; }
function bind() {
  cv.addEventListener('pointerdown', e => { if (state !== 'crank') return; const q = angleAt(e); if (q.d > KR + 46) return; e.preventDefault(); A.init(); RG.capture(cv, e); drag = { a: q.a, t: performance.now() }; idleT = 0; });
  cv.addEventListener('pointermove', e => {
    const q = angleAt(e); cv.style.cursor = state === 'crank' && q.d < KR + 46 ? (drag ? 'grabbing' : 'grab') : '';
    if (!drag || state !== 'crank') return;
    let da = q.a - drag.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const now = performance.now(), dt = Math.max(.008, (now - drag.t) / 1000); drag.a = q.a; drag.t = now;
    if (da > 0) { crank.a += da; crank.w = lerp(crank.w, da / dt, .35); }
    else if (da < -.05) { if (A.ok('back', 160)) { A.tick(.18); crank.back = 1; } crank.w *= .5; }
    idleT = 0;
  });
  const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  onKey = e => { if (!(e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') || e.target.closest('button,input')) return;
    if (state === 'crank') { e.preventDefault(); keyHeld = true; idleT = 0; } else if (state === 'tap') { e.preventDefault(); openIt(); } };
  onKeyUp = e => { if (e.code === 'Space' || e.code === 'ArrowRight' || e.code === 'Enter') keyHeld = false; };
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);
}

/* ---------- the drop ---------- */
async function dispense() {
  if (state !== 'crank') return; state = 'drop'; keyHeld = false; drag = null;
  try {
    // fate: whichever capsule sits closest to the exit is the one. it was always going to be.
    pick = caps.reduce((b, p) => (Math.hypot(p.x - DX, p.y - (DY + DR)) < Math.hypot(b.x - DX, b.y - (DY + DR)) ? p : b));
    pick.out = .01; A.clack();
    M.beat('ka-chunk!', 'presses her ear to the machine, listening', 'squint');
    await RG.sleep(520); A.thud(); wob.v += 3;
    await RG.sleep(320); A.clack(); A.tick(.2); await RG.sleep(160); A.tick(.2);
    // out of the chute, towards you
    const cap = document.createElement('div'); cap.className = 'cap'; cap.style.setProperty('--cc', COLS[pick.col]); cap.innerHTML = '<i></i><i></i>'; el.stage.appendChild(cap); el.cap = cap;
    const x0 = CHUTE.x + CHUTE.w / 2 - 27, y0 = CHUTE.y + 30 - 27, x1 = DX - 27, y1 = 560 - 27;
    M.beat('catch it catch it', 'lunges, misses, it bounces anyway', 'gasp');
    await cap.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)`, opacity: 0 }, { transform: `translate(${x0}px,${y0 + 10}px) scale(.75)`, opacity: 1, offset: .1 },
      { transform: `translate(${(x0 + x1) / 2}px,${y0 - 150}px) scale(1.3) rotate(220deg)`, offset: .5 }, { transform: `translate(${x1}px,${y1}px) scale(1.95,1.4) rotate(400deg)`, offset: .82 },
      { transform: `translate(${x1}px,${y1 - 24}px) scale(1.55,1.75) rotate(380deg)`, offset: .92 }, { transform: `translate(${x1}px,${y1}px) scale(1.7) rotate(360deg)` }],
      { duration: 1000, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).finished;
    RG.alive(); A.thud(); const r = cap.getBoundingClientRect(); fx.dust(r.left + r.width / 2, r.bottom, 7, .9);
    state = 'tap'; idleT = 0;
    cap.style.pointerEvents = 'auto'; cap.style.cursor = 'pointer'; cap.setAttribute('role', 'button'); cap.setAttribute('aria-label', 'twist the capsule open'); cap.tabIndex = 0;
    cap.addEventListener('click', openIt);
    el.wig = cap.animate([{ transform: `translate(${x1}px,${y1}px) scale(1.7) rotate(0)` }, { transform: `translate(${x1}px,${y1}px) scale(1.7) rotate(-9deg)`, offset: .1 }, { transform: `translate(${x1}px,${y1}px) scale(1.7) rotate(8deg)`, offset: .2 }, { transform: `translate(${x1}px,${y1}px) scale(1.7) rotate(0)`, offset: .3 }, { transform: `translate(${x1}px,${y1}px) scale(1.7) rotate(0)` }], { duration: 1400, iterations: Infinity });
    M.beat('twist it! go on', 'bounces on her heels, hands over her mouth', 'clap');
    el.hint.textContent = 'tap the capsule to twist it open';
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
async function openIt() {
  if (state !== 'tap') return; state = 'open'; el.hint.textContent = '';
  try {
    const cap = el.cap, [top, bot] = cap.children, x1 = DX - 27, y1 = 560 - 27; if (el.wig) el.wig.cancel();
    cap.style.transform = `translate(${x1}px,${y1}px) scale(1.7)`; cap.style.pointerEvents = 'none';
    // twist: the halves rotate against each other, clicking
    A.ratchet(1); setTimeout(() => A.ratchet(1.2), 120); setTimeout(() => A.ratchet(1.4), 240);
    top.animate([{ transform: 'none' }, { transform: 'rotate(-28deg)' }], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' });
    await bot.animate([{ transform: 'none' }, { transform: 'rotate(22deg)' }], { duration: 380, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' }).finished;
    RG.alive(); await RG.sleep(160);
    await cap.animate([{ transform: `translate(${x1}px,${y1}px) scale(1.7)` }, { transform: `translate(${x1}px,${y1 + 6}px) scale(1.95,1.4)` }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished;
    RG.alive();
    top.animate([{ transform: 'rotate(-28deg)' }, { transform: 'translate(-70px,-110px) rotate(-230deg)', opacity: 1, offset: .55 }, { transform: 'translate(-110px,60px) rotate(-320deg)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    bot.animate([{ transform: 'rotate(22deg)' }, { transform: 'translate(80px,-60px) rotate(200deg)', opacity: 1, offset: .55 }, { transform: 'translate(120px,90px) rotate(300deg)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    const r = cap.getBoundingClientRect(); A.pof(); fx.word(r.left + r.width / 2, r.top - 6, 'pof', 36, -8); fx.dust(r.left + r.width / 2, r.top + r.height / 2, 12, 1.2, true);
    // folded slip springs up and unfolds
    const slip = document.createElement('div'); slip.className = 'slip'; slip.style.width = '170px';
    slip.innerHTML = '<img alt=""><b></b><span>redeemed ♡</span>'; slip.querySelector('img').src = ctx.prize.img; slip.querySelector('b').textContent = ctx.prize.name;
    el.stage.appendChild(slip);
    const sx = DX - 85, sy = 560 - 250;
    await slip.animate([{ transform: `translate(${sx}px,${sy + 160}px) scale(.15,.05) rotate(10deg)` }, { transform: `translate(${sx}px,${sy - 30}px) scale(.9,.35) rotate(-6deg)`, offset: .35 },
      { transform: `translate(${sx}px,${sy - 10}px) scale(1.06,1.08) rotate(4deg)`, offset: .7 }, { transform: `translate(${sx}px,${sy}px) rotate(-2deg)` }],
      { duration: 900, easing: 'cubic-bezier(.34,1.3,.64,1)', fill: 'forwards' }).finished;
    RG.alive(); A.chime(); const sr = slip.getBoundingClientRect(); fx.confetti(sr.left + sr.width / 2, sr.top + 30, 60, 2.4);
    M.beat('pof ♡ it\'s you!!', 'claps, confetti stuck in her hair', 'cheer'); A.clap();
    await RG.sleep(1500);
    state = 'done'; resolveEnd({ x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 });
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}

function frame(dt) {
  idleT += dt;
  if (state === 'crank' && idleT > 8 && crank.a < .2) { idleT = -1e9; M.beat('fine, i\'ll turn it', 'grabs the crank with both hands, grunts'); setTimeout(() => G.auto(), 900); }
  if (state === 'tap' && idleT > 4) { idleT = -1e9; M.beat('okay okay i\'ll open it', 'snatches it, twists it with her teeth'); setTimeout(() => openIt(), 700); }
  crankStep(dt);
  wob.v += (-wob.a * 160 - wob.v * 7) * dt; wob.a += wob.v * dt; wob.kick = Math.max(0, wob.kick - dt * 2);
  if (fast > .2) { wob.v += (Math.random() - .5) * 30 * dt * 60 * .05; }
  if (hum) hum.set(Math.min(crank.w, 12) * .006, 90 + crank.w * 10);
  stepper.run(dt);
  draw();
}
function draw() {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
  // whole machine wobbles around its base
  const ang = wob.a * .035; c.translate(DX, 690); c.rotate(ang); c.translate(-DX, -690);
  c.drawImage(back, 0, 0, W, H);
  // capsules
  c.save(); c.beginPath(); c.arc(DX, DY, DR - 3, 0, 7); c.clip();
  const n = CR * 2 + 6;
  for (const p of caps) { if (p.out >= 1) continue; const s = 1 - p.out * .7; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(s, s); c.globalAlpha = 1 - p.out * .6; c.drawImage(capSpr[p.col], -n / 2, -n / 2, n, n); c.restore(); }
  c.restore(); c.globalAlpha = 1;
  c.drawImage(front, 0, 0, W, H);
  // progress ring: 2 turns, 12 notches each
  const prog = clamp(crank.p / (Math.PI * 2 * TURNS), 0, 1);
  for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI * 2, on = i / 24 < prog - .001;
    c.beginPath(); c.arc(KX + Math.cos(a) * (KR + 7), KY + Math.sin(a) * (KR + 7), on ? 3.2 : 2.2, 0, 7); c.fillStyle = on ? '#fde8ef' : 'rgba(253,232,239,.25)'; c.fill(); }
  // crank (rotates with a little knock on each click)
  c.save(); c.translate(KX, KY); c.rotate(crank.a + crank.kn * .04 - crank.back * .06); crank.back = Math.max(0, crank.back - .1);
  c.fillStyle = '#b88b9a'; c.beginPath(); c.arc(0, 5, KR, 0, 7); c.fill();
  c.fillStyle = '#fde8ef'; c.beginPath(); c.arc(0, 0, KR, 0, 7); c.fill();
  c.fillStyle = '#5c1028'; RG.rr(c, -KR + 8, -9, (KR - 8) * 2, 18, 9); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)'; RG.rr(c, -KR + 12, -7, (KR - 12) * 2, 4, 2); c.fill();
  c.fillStyle = '#c41428'; c.beginPath(); c.arc(KR - 18, 0, 13, 0, 7); c.fill(); c.fillStyle = '#f0a0b8'; c.beginPath(); c.arc(KR - 18, 0, 8, 0, 7); c.fill();
  c.restore();
  if (state === 'crank' && crank.a < .3) { c.font = '700 11px ' + RG.fb; c.fillStyle = 'rgba(253,232,239,.85)'; c.textAlign = 'center'; c.fillText('turn me ↻', KX, KY + KR + 34); }
}

const G = RG.games.gacha = {
  title: 'gashapon', kick: 'two turns · one capsule · yours', W, H,
  hint: 'drag the crank in circles (or hold <kbd>space</kbd>) · faster spins fill the ring faster',
  hintTouch: 'drag the crank round in circles · two full turns',
  mount(h, cx) {
    host = h; ctx = cx; state = 'crank'; keyHeld = false; drag = null; fast = 0; beat = 0; idleT = 0; pick = null;
    crank = { a: 0, la: 0, p: 0, w: 0, click: 0, kn: 0, back: 0 }; wob = { a: 0, v: 0, kick: 0, warned: 0 };
    caps = newCaps();
    h.innerHTML = '<div class="ga" style="position:relative"><canvas></canvas></div>';
    el = { stage: h.querySelector('.ga'), hint: document.getElementById('gHint') };
    cv = h.querySelector('canvas'); bind();
    stepper = RG.stepper(240, step);
    for (let i = 0; i < 500; i++) step(1 / 240);
    hum = A.voice('triangle', 90);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); const kk = cv.width / W; back = buildBack(kk); front = buildFront(kk); capSpr = COLS.map(col => capSprite(col, kk)); draw(); },
  start() { M.beat('give it a spin ♡ two full turns', 'pats the machine like a good horse', 'nod'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto() { if (state === 'crank') { keyHeld = true; A.init(); } else if (state === 'tap') openIt(); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); if (hum) hum.stop(); hum = null; if (host) host.textContent = ''; state = 'off'; },
};
})();

}
