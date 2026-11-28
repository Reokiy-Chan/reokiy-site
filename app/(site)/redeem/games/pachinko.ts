// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/pachinko.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 1 · pachinko
   physics is real (fixed 240 Hz step). fate is a search: when you let go of the lever we simulate
   a few hundred launches that differ from yours by a hair, and play back the one where the third
   ball lands on the prize after a near miss. no steering is visible, only luck that was decided. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 424, H = 560, CX = 212, CY = 212, R = 206, RAIL = 188, RX = 400, RW = 418, LW = 6, BR = 6;
const FLOOR = 552, CAPY = 520, DIVY = 486, AEND = -Math.PI * .70, DT = 1 / 240, GR = 1100;
let GX = 150; // the board leans a hair to the right, like a real cabinet that was never levelled
const NP = 5, PW = (RX - LW) / NP;
const ENDX = CX + Math.cos(AEND) * RAIL, ENDY = CY + Math.sin(AEND) * RAIL;
const ORN = { x: 203, y: 214, r: 50 };
const BUMP = [{ x: 96, y: 336, r: 14 }, { x: 310, y: 336, r: 14 }];
const SPIN = [{ x: 120, y: 428, w: 3.2, o: 0, L: 21 }, { x: 286, y: 428, w: -3.2, o: .4, L: 21 }];
const V_MIN = 1290, V_MAX = 1500, STAGGER = 100;

/* ---------- board geometry: heart pegs on a staggered grid, clear of the toys ---------- */
/* wall ramps: a ball hugging the outer wall gets kicked into the field instead of sliding home */
const RAMPS = [];
for (let a = AEND - .14; a > -Math.PI + .1; a -= .36) RAMPS.push([CX + Math.cos(a) * (R + 1), CY + Math.sin(a) * (R + 1), CX + Math.cos(a - .1) * (R - 17), CY + Math.sin(a - .1) * (R - 17)]);
for (let y = CY + 24; y < 450; y += 58) RAMPS.push([LW - 1, y, LW + 15, y + 13]);
for (let y = CY + 50; y < 450; y += 58) RAMPS.push([RX + 1, y, RX - 15, y + 13]);
function segDist(x, y, r) { const ex = r[2] - r[0], ey = r[3] - r[1]; let t = ((x - r[0]) * ex + (y - r[1]) * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - r[0] - ex * t, y - r[1] - ey * t); }
const PEGS = []; // [x,y]
(() => {
  const cand = [];
  for (let r = 0; r < 14; r++) {
    const y = 64 + r * 30, off = r % 2 ? 17 : 0;
    for (let x = 26 + off; x < RX - 12; x += 34) cand.push([x, y]);
  }
  cand.push([PW * 1 + LW, 470], [PW * 2 + LW, 470], [PW * 3 + LW, 470], [PW * 4 + LW, 470]);
  for (const [x, y] of cand) {
    if (y < CY) { const d = Math.hypot(x - CX, y - CY); if (d > RAIL - 16) continue; }
    if (Math.hypot(x - ORN.x, y - ORN.y) < ORN.r + 17) continue;
    if (BUMP.some(b => Math.hypot(x - b.x, y - b.y) < b.r + 18)) continue;
    if (SPIN.some(s => Math.hypot(x - s.x, y - s.y) < s.L + 15)) continue;
    if (y > 470) continue;
    if (x < LW + 12) continue;
    if (RAMPS.some(r => segDist(x, y, r) < 15)) continue;
    PEGS.push(x, y);
  }
})();
const NPEG = PEGS.length / 2, PR = 4.5;
const CELL = 32, GC = Math.ceil(W / CELL), GRW = Math.ceil(H / CELL), GRID = [];
for (let i = 0; i < GC * GRW; i++) GRID.push([]);
for (let i = 0; i < NPEG; i++) { const cx = (PEGS[i * 2] / CELL) | 0, cy = (PEGS[i * 2 + 1] / CELL) | 0; GRID[cx + cy * GC].push(i); }
const DIV = []; for (let i = 1; i < NP; i++) DIV.push(LW + i * PW);
const pocketOf = x => clamp(Math.floor((x - LW) / PW), 0, NP - 1);

/* ---------- simulation (shared by the fate search and the playback) ---------- */
let EV = null; // playback event sink; null while searching
function circ(b, px, py, pr, e, f) {
  const dx = b.x - px, dy = b.y - py, R2 = BR + pr, d2 = dx * dx + dy * dy;
  if (d2 >= R2 * R2 || d2 < 1e-6) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; b.x = px + nx * R2; b.y = py + ny * R2;
  const vn = b.vx * nx + b.vy * ny; if (vn >= 0) return 0;
  b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
  const vt = -b.vx * ny + b.vy * nx; b.vx -= -ny * vt * f; b.vy -= nx * vt * f;
  return -vn;
}
function seg(b, ax, ay, bx, by, rad, e, vbx, vby) {
  const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
  let t = ((b.x - ax) * ex + (b.y - ay) * ey) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + ex * t, qy = ay + ey * t, dx = b.x - qx, dy = b.y - qy, R2 = BR + rad, d2 = dx * dx + dy * dy;
  if (d2 >= R2 * R2 || d2 < 1e-6) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; b.x = qx + nx * R2; b.y = qy + ny * R2;
  const rvx = b.vx - vbx, rvy = b.vy - vby, vn = rvx * nx + rvy * ny; if (vn >= 0) return 0;
  b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
  return -vn;
}
function wallIn(b, dx, dy, d, L, e) {
  const nx = dx / d, ny = dy / d; b.x = CX + nx * L; b.y = CY + ny * L;
  const vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
  b.vx *= .9994; b.vy *= .9994;
}
function wallOut(b, dx, dy, d, L, e) {
  const nx = dx / d, ny = dy / d; b.x = CX + nx * L; b.y = CY + ny * L;
  const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
}
function step(b, tick) {
  b.vy += GR * DT; if (!b.ch) b.vx += GX * DT;
  if (b.steer >= 0 && !b.ch && b.y > 120) { // fallback only (search failed): soft pull, invisible at this strength
    const tx = LW + (b.steer + .5) * PW, p = clamp((b.y - 120) / 380, 0, 1); b.vx += (tx - b.x) * 2.4 * p * p * DT * 60 * DT;
  }
  b.x += b.vx * DT; b.y += b.vy * DT;
  if (b.ch) { // launch channel between the outer wall and the guide rail
    if (b.y >= CY) {
      if (b.x < RX + BR) { b.x = RX + BR; if (b.vx < 0) b.vx = -b.vx * .3; }
      if (b.x > RW - BR) { b.x = RW - BR; if (b.vx > 0) b.vx = -b.vx * .3; }
      if (b.y > FLOOR - BR) { b.y = FLOOR - BR; if (b.vy > 0) b.vy = -b.vy * .25; }
    } else {
      const dx = b.x - CX, dy = b.y - CY, d = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
      if (a <= AEND) { b.ch = false; }
      else { if (d > R - BR) wallIn(b, dx, dy, d, R - BR, .15); else if (d < RAIL + BR) wallOut(b, dx, dy, d, RAIL + BR, .2); }
    }
    return;
  }
  // field walls
  if (b.y < CY) {
    const dx = b.x - CX, dy = b.y - CY, d = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
    if (a > AEND) { if (d > RAIL) { b.ch = true; b.back = 1; return; } if (d > RAIL - BR) wallIn(b, dx, dy, d, RAIL - BR, .35); }
    else if (d > R - BR) wallIn(b, dx, dy, d, R - BR, .3);
  } else {
    if (b.x < LW + BR) { b.x = LW + BR; if (b.vx < 0) b.vx = -b.vx * .4; }
    if (b.x > RX - BR) { b.x = RX - BR; if (b.vx > 0) b.vx = -b.vx * .4; }
  }
  circ(b, ENDX, ENDY, 3, .4, 0);
  if (b.x < 70 || b.x > RX - 30) for (let i = 0; i < RAMPS.length; i++) { const r = RAMPS[i]; if (Math.abs(b.y - (r[1] + r[3]) / 2) < 26 && Math.abs(b.x - (r[0] + r[2]) / 2) < 26) { const s = seg(b, r[0], r[1], r[2], r[3], 2, .3, 0, 0); if (s && EV) EV.ramp(s); } }
  // pegs
  const gx = (b.x / CELL) | 0, gy = (b.y / CELL) | 0;
  for (let oy = -1; oy <= 1; oy++) { const yy = gy + oy; if (yy < 0 || yy >= GRW) continue;
    for (let ox = -1; ox <= 1; ox++) { const xx = gx + ox; if (xx < 0 || xx >= GC) continue;
      const cell = GRID[xx + yy * GC];
      for (let j = 0; j < cell.length; j++) { const i = cell[j], s = circ(b, PEGS[i * 2], PEGS[i * 2 + 1], PR, .5, .04); if (s && EV) EV.peg(i, s, b); }
    } }
  // ornament
  { const s = circ(b, ORN.x, ORN.y, ORN.r, .45, .02); if (s && EV) EV.orn(s, b); }
  // bumpers kick
  for (let i = 0; i < BUMP.length; i++) { const p = BUMP[i], dx = b.x - p.x, dy = b.y - p.y, R2 = BR + p.r;
    if (dx * dx + dy * dy < R2 * R2) { const d = Math.sqrt(dx * dx + dy * dy) || 1, nx = dx / d, ny = dy / d; b.x = p.x + nx * R2; b.y = p.y + ny * R2;
      const vn = b.vx * nx + b.vy * ny; if (vn < 0) { const out = Math.max(-vn * 1.05, 330); b.vx += (out - vn) * nx; b.vy += (out - vn) * ny; if (EV) EV.bump(i, b); } } }
  // spinners (motorised windmills, angle is a pure function of time)
  const t = tick * DT;
  for (let i = 0; i < SPIN.length; i++) { const s = SPIN[i], dx = b.x - s.x, dy = b.y - s.y;
    if (dx * dx + dy * dy > (s.L + BR + 4) * (s.L + BR + 4)) continue;
    const base = s.w * t + s.o;
    for (let k = 0; k < 4; k++) { const a = base + k * Math.PI / 2, ex = s.x + Math.cos(a) * s.L, ey = s.y + Math.sin(a) * s.L;
      const qx = (b.x + ex) * .5, qy = (b.y + ey) * .5; // approx contact for blade velocity
      const st = seg(b, s.x, s.y, ex, ey, 2.5, .45, -s.w * (qy - s.y), s.w * (qx - s.x)); if (st && EV) EV.spin(i, st, b); }
  }
  // pocket dividers (rounded tops)
  for (let i = 0; i < DIV.length; i++) { const x = DIV[i]; if (Math.abs(b.x - x) > BR + 4 || b.y < DIVY - BR - 4) continue;
    const s = seg(b, x, DIVY, x, FLOOR + 10, 2.5, .3, 0, 0); if (s) { b.rimT = tick; b.rimI = i; if (EV) EV.rim(i, s, b); } }
  if (b.y > 455 && b.target >= 0 && pocketOf(b.x) !== b.target) b.nearT = tick;
  if (b.y > CAPY) { b.done = pocketOf(b.x); b.capT = tick; }
}
function ball(v0) { return { x: (RX + RW) / 2, y: FLOOR - BR - 1, vx: 0, vy: -v0, ch: true, done: -1, capT: 0, rimT: -9999, rimI: -1, nearT: -9999, back: 0, steer: -1, target: -1, v0 }; }
function simulate(v0, t0, target) {
  const b = ball(v0); b.target = target; let t = t0;
  for (let i = 0; i < 3600; i++) { step(b, t); t++; if (b.done >= 0) return b; if (b.back) return null; if (b.ch && i > 80 && b.y >= FLOOR - BR - 1 && Math.abs(b.vy) < 5) return null; }
  return null;
}
/* fate: pick three launches. two decoys miss (one of them right next door), the third lands on the prize */
function fate(charge, T0, pref, seed) {
  const rnd = RG.rng(seed ^ Math.round(charge * 1e4)), base = lerp(V_MIN, V_MAX, charge);
  const pool = (k, n) => { const out = []; for (let i = 0; i < n; i++) { const b = simulate(base * (1 + (rnd() - .5) * .05), T0 + k * STAGGER, -1); if (b) out.push(b); } return out; };
  const z = pool(2, 150), a = pool(0, 60), b = pool(1, 60);
  // the pocket is only staging: prefer the one the code points at, otherwise the nearest one fate can reach
  const order = [0, 1, 2, 3, 4].sort((p, q) => Math.abs(p - pref) - Math.abs(q - pref));
  for (const P of order) {
    let best = null, bs = -1e9;
    for (const d0 of a) { if (d0.done === P) continue;
      for (const d1 of b) { if (d1.done === P || d1.capT < d0.capT + 30) continue;
        const last = Math.max(d0.capT, d1.capT);
        for (const p of z) { if (p.done !== P || p.capT < last + 70) continue;
          // drama: a rim kiss or a detour over the next pocket just before it drops, decoy two lands next door
          const near = p.capT - p.rimT < 140 && (p.rimI === P - 1 || p.rimI === P), detour = p.capT - p.nearT < 160;
          const s = (near ? 8 : 0) + (detour ? 5 : 0) + (Math.abs(d1.done - P) === 1 ? 4 : 0) + (d0.done !== d1.done ? 1 : 0) - Math.max(0, p.capT - last - 500) / 200;
          if (s > bs) { bs = s; best = { P, decoys: [d0, d1], prize: p, score: s }; }
        } } }
    if (best) return best;
  }
  return { P: pref, decoys: [null, null], prize: null, score: -1 };
}

/* ---------- sprites ---------- */
function sprite(w, h, k, draw) { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const x = c.getContext('2d'); x.scale(k, k); draw(x); return c; }
let S = 1, cv, c, stat, sprPeg, sprPegHot, sprBall, host, ctx;
function buildSprites(k) {
  sprPeg = sprite(16, 16, k, x => { x.beginPath(); RG.heartPath(x, 8, 8.6, 6.2); x.fillStyle = '#6b0010'; x.fill(); x.beginPath(); RG.heartPath(x, 8, 7.6, 5.6); x.fillStyle = '#f0a0b8'; x.fill(); x.beginPath(); x.ellipse(5.4, 5.2, 1.6, 1, -.6, 0, 7); x.fillStyle = 'rgba(255,255,255,.75)'; x.fill(); });
  sprPegHot = sprite(16, 16, k, x => { x.beginPath(); RG.heartPath(x, 8, 7.6, 6.6); x.fillStyle = '#fde8ef'; x.shadowColor = '#f0a0b8'; x.shadowBlur = 6; x.fill(); });
  sprBall = sprite(16, 16, k, x => { const g = x.createRadialGradient(6, 5.5, .5, 8, 8, 7); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#fde8ef'); g.addColorStop(1, '#b98a99'); x.beginPath(); x.arc(8, 8, 6, 0, 7); x.fillStyle = g; x.fill(); x.lineWidth = .8; x.strokeStyle = 'rgba(43,6,19,.5)'; x.stroke(); });
}
function buildStatic(k) {
  stat = sprite(W, H, k, x => {
    // backboard: deep wine with a soft centre light and a faint heart weave
    const g = x.createRadialGradient(CX, 230, 20, CX, 260, 330); g.addColorStop(0, '#3a0a1e'); g.addColorStop(1, '#12030c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(240,160,184,.05)';
    for (let yy = 30; yy < H; yy += 44) for (let xx = (yy / 44 % 2) * 22 + 10; xx < W; xx += 44) { x.beginPath(); RG.heartPath(x, xx, yy, 5); x.fill(); }
    // rings: outer chrome, guide rail
    x.lineCap = 'round';
    x.beginPath(); x.arc(CX, CY, R + 2, Math.PI, 0); x.lineTo(RW + 2, FLOOR + 10); x.moveTo(LW - 2, FLOOR + 10); x.lineTo(LW - 2, CY); x.strokeStyle = '#a10f22'; x.lineWidth = 4; x.stroke();
    for (const [col, w] of [['#6b0010', 7], ['#e48aa0', 3], ['rgba(255,255,255,.55)', 1]]) {
      x.beginPath(); x.arc(CX, CY, RAIL + 1, AEND, 0); x.lineTo(RX + 1, FLOOR + 4); x.strokeStyle = col; x.lineWidth = w; x.stroke();
    }
    x.beginPath(); x.arc(ENDX, ENDY, 4, 0, 7); x.fillStyle = '#fde8ef'; x.fill();
    for (const r of RAMPS) { x.beginPath(); x.moveTo(r[0], r[1]); x.lineTo(r[2], r[3]); x.strokeStyle = '#6b0010'; x.lineWidth = 7; x.stroke(); x.strokeStyle = '#e48aa0'; x.lineWidth = 3.5; x.stroke(); }
    // launch channel floor + label
    x.fillStyle = '#0c0010'; x.fillRect(RX + 3, FLOOR - 2, RW - RX - 3, 12);
    x.save(); x.translate(RW - 8, 420); x.rotate(-Math.PI / 2); x.font = '700 8px ' + RG.fb; x.fillStyle = 'rgba(240,160,184,.5)'; x.textAlign = 'center'; x.fillText('LAUNCH ↑', 0, 0); x.restore();
    // ornament base (heart window frame)
    x.save(); x.beginPath(); RG.heartPath(x, ORN.x, ORN.y + 6, 62); x.fillStyle = '#6b0010'; x.fill();
    x.beginPath(); RG.heartPath(x, ORN.x, ORN.y + 3, 60); x.fillStyle = '#c41428'; x.fill();
    x.beginPath(); RG.heartPath(x, ORN.x, ORN.y + 5, 46); x.fillStyle = '#0c0010'; x.fill(); x.restore();
    // bumper bases
    for (const p of BUMP) { x.beginPath(); x.arc(p.x, p.y + 3, p.r + 2, 0, 7); x.fillStyle = '#6b0010'; x.fill(); }
    // pockets
    for (let i = 0; i < NP; i++) { const px = LW + i * PW; x.fillStyle = 'rgba(12,0,16,.75)'; RG.rr(x, px + 3, 496, PW - 6, FLOOR + 6 - 496, 8); x.fill(); }
    x.fillStyle = '#0c0010'; x.fillRect(LW, FLOOR, RX - LW, H - FLOOR);
    for (const d of DIV) { x.beginPath(); x.moveTo(d, DIVY); x.lineTo(d, FLOOR + 8); x.strokeStyle = '#6b0010'; x.lineWidth = 7; x.stroke(); x.strokeStyle = '#e48aa0'; x.lineWidth = 3.5; x.stroke(); }
    x.font = '700 8px ' + RG.fb; x.textAlign = 'center'; x.fillStyle = 'rgba(253,232,239,.32)';
    for (let i = 0; i < NP; i++) x.fillText(String(i + 1), LW + (i + .5) * PW, FLOOR + 6);
  });
}

/* ---------- live state ---------- */
const flash = new Float32Array(400), squash = new Float32Array(400);
const bumpF = [0, 0], spinF = [0, 0];
const SPK = []; for (let i = 0; i < 90; i++) SPK.push({ x: 0, y: 0, vx: 0, vy: 0, l: 0 });
let tick = 0, balls = [], tiles, cam, shakeT = 0, state, charge, charging, prizeIdx, P, stepper, slow, lastBallT = 0, screenTxt = '', screenSub = '', hb = 0, idleT = 0, resolveEnd, el = {}, onKey, onKeyUp, plan, vign = 0;
function spark(x, y, n, sp) { for (let k = 0, j = 0; k < SPK.length && j < n; k++) { const s = SPK[k]; if (s.l > 0) continue; j++; const a = Math.random() * 6.283, v = sp * (.4 + Math.random() * .8); s.x = x; s.y = y; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v - sp * .3; s.l = 1; } }
const EVS = {
  peg(i, s, b) { flash[i] = 1; squash[i] = Math.min(1, s / 260); A.peg((i * 7 + (b.x | 0)) % 7); if (s > 160) spark(PEGS[i * 2], PEGS[i * 2 + 1], 3, 60); },
  orn(s) { if (s > 120) A.tick(.1); },
  ramp(s) { if (s > 80) A.tick(.12); },
  bump(i, b) { bumpF[i] = 1; A.boing(); spark(BUMP[i].x, BUMP[i].y, 8, 120); cam.kick = Math.max(cam.kick, 2.5); },
  spin(i, s) { spinF[i] = 1; if (s > 60) A.tick(.14); },
  rim(i, s, b) { if (s > 40) A.clack(); if (b === balls[prizeIdx] && slow) { RG.fx.word(...wordAt(DIV[i], DIVY - 20), 'eek', 24, -10); M.pose('gasp'); A.squeak(); } },
};
function wordAt(x, y) { const p = RG.toClient(cv, x, y, W, H); return [p.x, p.y]; }

const G = RG.games.pachinko = {
  title: 'pachinko', kick: 'three balls · one is yours', W: 460, H: 760,
  hint: 'hold the lever (or <kbd>space</kbd>) to charge, let go to launch',
  hintTouch: 'press and hold the lever, let go to launch',
  mount(h, cx) {
    host = h; ctx = cx; tick = 0; balls = []; slow = false; vign = 0; state = 'aim'; charge = 0; charging = false; idleT = 0; plan = null;
    P = cx.prize.seed % NP; prizeIdx = 2; screenTxt = 'pull ♡'; screenSub = '3 balls';
    tiles = []; for (let i = 0; i < NP; i++) tiles.push({ s: 'q', f: 0, ft: 0, pop: 0 });
    cam = { z: 1, tz: 1, fx: W / 2, fy: H / 2, kick: 0, sx: 0, sy: 0 };
    flash.fill(0); squash.fill(0); SPK.forEach(s => s.l = 0);
    h.innerHTML = `<div class="cab pk"><span class="screw" style="left:14px;top:14px"></span><span class="screw" style="right:14px;top:14px"></span>
      <div class="marq" style="width:300px"><b>pachinko<small>♡ reokiy</small></b></div>
      <div class="board shk"><canvas class="cv"></canvas><div class="glassf"></div></div>
      <div class="tray"><div class="cup"><i></i><i></i><i></i><span>balls</span></div>
      <div class="lev" role="button" tabindex="0" aria-label="lever: hold to charge, release to launch"><div class="gauge"></div><div class="base"></div><div class="arm"></div><div class="hub"></div><span class="tip">hold me ♡</span></div></div></div>`;
    el = { cab: h.querySelector('.pk'), board: h.querySelector('.board'), lev: h.querySelector('.lev'), arm: h.querySelector('.lev .arm'), gauge: h.querySelector('.lev .gauge'), cup: [...h.querySelectorAll('.cup i')], marq: h.querySelector('.marq'), tip: h.querySelector('.lev .tip') };
    cv = h.querySelector('canvas');
    const down = e => { if (state !== 'aim') return; e.preventDefault(); RG.capture(el.lev, e); startCharge(); };
    const up = () => { if (charging) release(); };
    el.lev.addEventListener('pointerdown', down); el.lev.addEventListener('pointerup', up); el.lev.addEventListener('pointercancel', up);
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && state === 'aim' && !e.target.closest('button:not(.lev),input')) { e.preventDefault(); startCharge(); } };
    onKeyUp = e => { if ((e.code === 'Space' || e.code === 'Enter') && charging) { e.preventDefault(); release(); } };
    document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);
    stepper = RG.stepper(240, simTick);
  },
  resize(k) { S = k; c = RG.canvas(cv, W, H, k); const kk = cv.width / W; buildSprites(kk); buildStatic(kk); draw(); },
  start() {
    M.beat('pull it pull it ♡', 'stretches her arms, cracks her knuckles at the lever', 'leanR');
    return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); });
  },
  auto() { if (state !== 'aim') return; startCharge(); setTimeout(() => { if (charging) release(); }, 760); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); if (host) host.textContent = ''; state = 'off'; },
  _gx: v => { GX = v; },
  _sim: (v, t0) => { const b = ball(v); let t = t0 || 0, i = 0; for (; i < 3600; i++) { step(b, t); t++; if (b.done >= 0 || b.back) break; } return { done: b.done, back: b.back, i, x: b.x | 0, y: b.y | 0, ch: b.ch }; },
};

function startCharge() { if (state !== 'aim') return; A.init(); charging = true; state = 'charge'; screenTxt = '0%'; el.tip.style.opacity = 0;
  M.beat('hnnngh', 'grabs the lever with both hands, leans back, feet planted'); }
function release() {
  charging = false; state = 'run'; const ch = clamp(charge, .12, 1);
  el.arm.animate([{ transform: `rotate(${armA(charge)}deg)` }, { transform: 'rotate(46deg)', offset: .5 }, { transform: 'rotate(30deg)' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  el.arm.style.setProperty('--a', '30deg'); el.gauge.style.setProperty('--c', 0);
  RG.fx.shake(el.cab, 4, 240); A.clack(); A.whoosh(.35);
  M.drive(''); M.beat('wheee ♡', 'lets go, the lever smacks back, she falls on her bum', 'hop');
  // fate search (sync, ~tens of ms)
  const t0 = performance.now();
  plan = fate(ch, tick + 12, P, ctx.prize.seed);
  plan.ms = Math.round(performance.now() - t0); P = plan.P;
  const v = lerp(V_MIN, V_MAX, ch);
  for (let k = 0; k < 3; k++) {
    const src = k < 2 ? plan.decoys[k] : plan.prize, b = ball(src ? src.v0 : v * (1 + k * .01));
    b.launch = tick + 12 + k * STAGGER; b.live = false; b.k = k; b.trail = new Float32Array(16); b.tn = 0; b.sink = 0; b.landed = false;
    if (!src) { b.steer = k === 2 ? P : (P + 2) % NP; } // never lose: steer only if the search came back empty
    balls.push(b);
  }
  screenTxt = '♡ ♡ ♡'; screenSub = 'go go go';
}
function armA(c) { return 30 - 125 * c; }

function simTick() {
  tick++;
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (!b.live) { if (tick >= b.launch) { b.live = true; el.cup[2 - b.k] && el.cup[2 - b.k].classList.add('gone'); A.whoosh(.25); A.clack(); } else continue; }
    if (b.done >= 0) { if (!b.landed) land(b); b.sink = Math.min(1, b.sink + DT * 3); continue; }
    EV = EVS; step(b, tick); EV = null;
    if (b.back && b.steer < 0) { b.steer = b.k === 2 ? P : (P + 2) % NP; } // never happens with a plan, belt and braces
    if ((tick & 3) === 0) { const j = (b.tn++ % 8) * 2; b.trail[j] = b.x; b.trail[j + 1] = b.y; }
  }
}
function land(b) {
  b.landed = true;
  let p = b.done; if (b.k === 2 && p !== P) p = b.done = P; // the code decided. always.
  if (b.k < 2 && p === P) p = b.done = (P + 1) % NP;
  const t = tiles[p], px = LW + (p + .5) * PW, cl = RG.toClient(cv, px, 520, W, H);
  if (b.k < 2) {
    if (t.s === 'q') { t.s = 'empty'; t.ft = 1; }
    A.thud(); setTimeout(() => A.nope(), 120); RG.fx.word(cl.x, cl.y - 20, 'pof', 26, -6); RG.fx.dust(cl.x, cl.y, 5, .6, true);
    const near = Math.abs(p - P) === 1;
    if (b.k === 0) M.beat('nooo, empty', 'covers her eyes, peeks through her fingers', 'slump');
    else M.beat(near ? 'SO close!! one more' : 'empty again…', near ? 'grabs the cabinet, rattles it a tiny bit' : 'slumps against the glass', near ? 'bite' : 'slump');
    if (near) RG.fx.shake(el.cab, 3, 200);
    screenTxt = b.k === 0 ? '♡ ♡' : '♡'; screenSub = b.k === 0 ? '2 left' : 'last one';
  } else {
    t.s = 'prize'; t.ft = 1; slow = false; stepper.scale = 1; A.thud(); A.flip();
    cam.kick = 9; RG.fx.shake(el.cab, 10, 520);
    screenTxt = 'yours'; screenSub = '♡ ♡ ♡';
    setTimeout(() => { if (RG.sess.dead) return; A.chime(); RG.fx.confetti(cl.x, cl.y - 30, 70, 2); RG.fx.stars(cl.x, cl.y - 10, 8); RG.fx.word(cl.x, cl.y - 70, 'it\'s in!!', 36, -8, '#f0a0b8'); el.marq.classList.add('lit'); }, 380);
    M.beat('IT\'S IN ♡♡', 'jumps so high she bonks the top of the popup', 'cheer');
    setTimeout(() => { if (RG.sess.dead || state === 'off') return; state = 'done'; resolveEnd(RG.toClient(cv, px, 520, W, H)); }, 2300);
  }
}

function frame(dt) {
  idleT += dt;
  if (state === 'aim' && idleT > 7) { idleT = -99; M.beat('fine, i\'ll do it', 'rolls up her sleeves, marches to the lever'); setTimeout(() => G.auto(), 900); }
  if (state === 'charge') {
    charge = Math.min(1, charge + dt / 1.05);
    const c2 = charge; el.arm.style.setProperty('--a', armA(c2) + 'deg'); el.gauge.style.setProperty('--c', c2.toFixed(3));
    screenTxt = Math.round(c2 * 100) + '%'; A.charge(c2); if (Math.random() < dt * 14) A.ratchet(.8 + c2 * .6);
    M.drive(`translateX(${-10 + 22 * c2}px) rotate(${-8 + 20 * c2}deg) scale(${1 + .1 * c2},${1 - .14 * c2})`);
  }
  // slow-mo: the prize ball is the last one in play, near the pockets
  const pb = balls[prizeIdx];
  if (pb && pb.live && pb.done < 0 && !pb.ch && pb.y > 392 && !slow) {
    slow = true; A.whoosh(.6); M.beat('come on come on come on', 'bites her lip, nose squished on the glass', 'bite'); screenTxt = '…'; screenSub = '!!';
    cam.fx = LW + (P + .5) * PW; cam.fy = 470; cam.tz = 1.32;
  }
  if (slow) { stepper.scale += (.22 - stepper.scale) * Math.min(1, dt * 6); vign = Math.min(1, vign + dt * 3); hb += dt; if (hb > .55) { hb = 0; A.thud(); } }
  else { cam.tz = 1; vign = Math.max(0, vign - dt * 2); }
  if (state === 'run' || state === 'done' || state === 'charge') stepper.run(dt);
  cam.z += (cam.tz - cam.z) * Math.min(1, dt * (slow ? 3 : 6));
  // decay visuals
  for (let i = 0; i < NPEG; i++) { if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - dt * 3.5); if (squash[i] > 0) squash[i] = Math.max(0, squash[i] - dt * 6); }
  for (let i = 0; i < 2; i++) { bumpF[i] = Math.max(0, bumpF[i] - dt * 3); spinF[i] = Math.max(0, spinF[i] - dt * 2); }
  for (const t of tiles) if (t.ft > 0) { t.f = Math.min(1, t.f + dt * 2.4); if (t.f >= 1) t.ft = 0; }
  for (const s of SPK) if (s.l > 0) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; s.l -= dt * 2.2; }
  cam.kick = Math.max(0, cam.kick - dt * 30); cam.sx = (Math.random() - .5) * cam.kick; cam.sy = (Math.random() - .5) * cam.kick;
  draw();
}

function draw() {
  if (!c) return;
  const k = cv.width / W, z = cam.z;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
  c.setTransform(k * z, 0, 0, k * z, k * (cam.fx * (1 - z) + cam.sx), k * (cam.fy * (1 - z) + cam.sy));
  c.drawImage(stat, 0, 0, W, H);
  const t = tick * DT;
  // ornament screen
  c.save(); c.beginPath(); RG.heartPath(c, ORN.x, ORN.y + 5, 46); c.clip();
  c.fillStyle = '#1c0616'; c.fillRect(ORN.x - 60, ORN.y - 60, 120, 120);
  c.fillStyle = 'rgba(240,160,184,.06)'; for (let y = ORN.y - 50; y < ORN.y + 60; y += 4) c.fillRect(ORN.x - 60, y, 120, 1.5);
  c.textAlign = 'center'; c.fillStyle = '#f0a0b8'; c.font = '900 26px ' + RG.fd; c.fillText(screenTxt, ORN.x, ORN.y + 4);
  c.font = '600 9px ' + RG.fb; c.fillStyle = 'rgba(253,232,239,.6)'; c.fillText(screenSub, ORN.x, ORN.y + 22);
  if (state === 'charge') { c.fillStyle = '#c41428'; c.fillRect(ORN.x - 26, ORN.y + 30, 52, 5); c.fillStyle = '#fde8ef'; c.fillRect(ORN.x - 26, ORN.y + 30, 52 * charge, 5); }
  c.restore();
  // pegs
  for (let i = 0; i < NPEG; i++) {
    const x = PEGS[i * 2], y = PEGS[i * 2 + 1], q = squash[i], sx = 1 + .35 * q, sy = 1 - .3 * q;
    c.drawImage(sprPeg, x - 8 * sx, y - 8 * sy + 2 * q, 16 * sx, 16 * sy);
    if (flash[i] > 0) { c.globalAlpha = flash[i]; c.drawImage(sprPegHot, x - 8 * sx, y - 8 * sy + 2 * q, 16 * sx, 16 * sy); c.globalAlpha = 1; }
  }
  // bumpers
  for (let i = 0; i < 2; i++) { const p = BUMP[i], f = bumpF[i], r = p.r * (1 + .18 * f);
    c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fillStyle = f > .5 ? '#fde8ef' : '#c41428'; c.fill();
    c.beginPath(); c.arc(p.x, p.y, r * .62, 0, 7); c.fillStyle = '#f0a0b8'; c.fill();
    c.beginPath(); c.arc(p.x - r * .3, p.y - r * .35, r * .2, 0, 7); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
    if (f > 0) { c.beginPath(); c.arc(p.x, p.y, p.r + 4 + (1 - f) * 16, 0, 7); c.strokeStyle = `rgba(253,232,239,${f * .8})`; c.lineWidth = 2; c.stroke(); } }
  // spinners
  for (let i = 0; i < 2; i++) { const s = SPIN[i], base = s.w * t + s.o;
    c.lineCap = 'round';
    for (let kk = 0; kk < 4; kk++) { const a = base + kk * Math.PI / 2, ex = s.x + Math.cos(a) * s.L, ey = s.y + Math.sin(a) * s.L;
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(ex, ey); c.strokeStyle = '#6b0010'; c.lineWidth = 7; c.stroke(); c.strokeStyle = spinF[i] > .3 ? '#fde8ef' : '#f0a0b8'; c.lineWidth = 4; c.stroke(); }
    c.beginPath(); c.arc(s.x, s.y, 5, 0, 7); c.fillStyle = '#c41428'; c.fill(); }
  // tiles (flip cards) in the pockets
  for (let i = 0; i < NP; i++) {
    const tl = tiles[i], px = LW + i * PW + 6, pw = PW - 12, py = 522, ph = 28;
    const flipping = tl.s !== 'q', f = flipping ? tl.f : 0, sx = Math.abs(Math.cos(f * Math.PI)) || .02, front = f >= .5;
    c.save(); c.translate(px + pw / 2, py + ph / 2); c.scale(sx * (front && tl.s === 'prize' ? 1 + .12 * Math.sin(Math.min(1, (f - .5) * 2) * Math.PI) : 1), 1);
    RG.rr(c, -pw / 2, -ph / 2, pw, ph, 6);
    if (!front) { c.fillStyle = '#5c1028'; c.fill(); c.fillStyle = '#f0a0b8'; c.font = '900 17px ' + RG.fd; c.textAlign = 'center'; c.fillText('?', 0, 6); }
    else if (tl.s === 'empty') { c.fillStyle = '#2a0d2e'; c.fill(); c.fillStyle = 'rgba(253,232,239,.55)'; c.font = '600 9px ' + RG.fb; c.textAlign = 'center'; c.fillText('empty ♡', 0, 3); }
    else { c.fillStyle = '#fde8ef'; c.fill(); c.save(); RG.rr(c, -pw / 2 + 3, -ph / 2 + 3, pw - 6, ph - 6, 4); c.clip(); RG.cover(c, ctx.img, -pw / 2 + 3, -ph / 2 + 3, pw - 6, ph - 6); c.restore(); }
    c.restore();
  }
  // balls: trail, then ball (sinking into the pocket when caught)
  for (let i = 0; i < balls.length; i++) { const b = balls[i]; if (!b.live) continue;
    if (b.done < 0) for (let j = 0; j < 8; j++) { const n = (b.tn - 1 - j + 80) % 8, tx = b.trail[n * 2], ty = b.trail[n * 2 + 1]; if (!tx) continue; c.globalAlpha = .16 * (1 - j / 8); c.drawImage(sprBall, tx - 6, ty - 6, 12, 12); }
    c.globalAlpha = 1 - b.sink; const r = 8 * (1 - b.sink * .4); c.drawImage(sprBall, b.x - r, b.y - r + b.sink * 10, r * 2, r * 2); c.globalAlpha = 1; }
  // sparks
  c.fillStyle = '#fde8ef';
  for (const s of SPK) if (s.l > 0) { c.globalAlpha = s.l; c.beginPath(); RG.heartPath(c, s.x, s.y, 2.6); c.fill(); }
  c.globalAlpha = 1;
  // vignette for slow-mo (screen space)
  if (vign > 0) { c.setTransform(k, 0, 0, k, 0, 0); const g = c.createRadialGradient(W / 2, H * .78, 60, W / 2, H * .7, 380); g.addColorStop(0, 'rgba(12,0,16,0)'); g.addColorStop(1, `rgba(12,0,16,${.62 * vign})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
}
})();

}
