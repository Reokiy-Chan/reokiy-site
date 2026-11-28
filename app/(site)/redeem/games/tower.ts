// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/tower.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 10 · tower
   a wobbly block tower with something glowing in its hollow core. click blocks to slide them out.
   every pull makes it lean more; the fourth one (always the fourth) brings it down, TIMBER,
   and your capsule is sitting in the rubble. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 640, FL = 572, BH = 26, TW = 168, TX = (W - TW) / 2, LAY = 14, PULLS = 4;
const WOOD = ['#f0a0b8', '#e48aa0', '#f5b8c8', '#ead2e6'];
let capY = 0, capV = 0, host, ctx, cv, c, el = {}, stat, blocks, state, pulls, lean, hover, resolveEnd, onKey, idleT, dust, glow;

function mk(k) { const e = document.createElement('canvas'); e.width = Math.ceil(W * k); e.height = Math.ceil(H * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
function buildStatic(k) {
  const [e, x] = mk(k);
  const g = x.createLinearGradient(0, 0, 0, FL); g.addColorStop(0, '#2a0d2e'); g.addColorStop(1, '#3a0a1e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(240,160,184,.05)'; for (let yy = 30; yy < FL; yy += 44) for (let xx = (yy / 44 % 2) * 22 + 10; xx < W; xx += 44) { x.beginPath(); RG.heartPath(x, xx, yy, 5); x.fill(); }
  x.fillStyle = '#6b0010'; x.fillRect(0, FL, W, H - FL); x.fillStyle = '#c41428'; x.fillRect(0, FL, W, 10); x.fillStyle = 'rgba(255,255,255,.15)'; x.fillRect(0, FL, W, 2);
  return e;
}
function build() {
  blocks = []; const r = RG.rng(ctx.prize.seed);
  for (let l = 0; l < LAY; l++) {
    const y = FL - (l + 1) * BH;
    if (l % 2) blocks.push({ l, kind: 'long', x: TX, y, w: TW, h: BH - 2, col: WOOD[l % 4], out: 0, free: 0 });
    else for (let i = 0; i < 3; i++) blocks.push({ l, kind: 'end', i, x: TX + i * (TW / 3), y, w: TW / 3 - 3, h: BH - 2, col: WOOD[(l + i) % 4], out: 0, free: 0, pull: l > 1 && l < LAY - 1 });
  }
  for (const b of blocks) { b.vx = 0; b.vy = 0; b.a = 0; b.va = 0; b.ox = 0; b.sc = 1; b.alpha = 1; }
}
/* tower lean: a shear around the base, springy */
function tf(b) { return { dx: lean.a * (FL - b.y) * .012 + b.ox, }; }
function frame(dt) {
  idleT += dt;
  if (state === 'play' && idleT > 8) { idleT = -1e9; M.beat('fine, i\'ll pull one', 'pulls a block with her teeth'); setTimeout(() => G.auto(), 700); }
  lean.v += (-(lean.a - lean.rest) * 30 - lean.v * 3.2) * dt; lean.a += lean.v * dt;
  glow += dt;
  if (state === 'fall') {
    capV += 1500 * dt; capY += capV * dt; if (capY > FL - 24) { capY = FL - 24; capV = capV > 200 ? -capV * .3 : 0; }
    for (const b of blocks) { if (b.out) continue; b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
      if (b.y + b.h > FL) { b.y = FL - b.h; if (b.vy > 200) { b.vy *= -.28; b.va *= .5; b.vx *= .6; if (A.ok('blk', 40)) A.clack(); } else { b.vy = 0; b.vx *= .9; b.va *= .8; b.a = lerp(b.a, Math.round(b.a / (Math.PI / 2)) * Math.PI / 2, .1); } }
      if (b.x < -60 || b.x > W + 10) b.vx *= -.5; }
  }
  for (const d of dust) if (d.l > 0) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .97; d.l -= dt * .8; }
  draw();
}
function shade(col, b) { c.fillStyle = col; RG.rr(c, 0, 0, b.w, b.h, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(3, 2, b.w - 6, 3); c.fillStyle = 'rgba(107,0,16,.18)'; c.fillRect(3, b.h - 5, b.w - 6, 3);
  c.strokeStyle = 'rgba(107,0,16,.14)'; c.lineWidth = 1; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(6, i * b.h / 3); c.quadraticCurveTo(b.w / 2, i * b.h / 3 + (i % 2 ? 3 : -3), b.w - 6, i * b.h / 3); c.stroke(); } }
function draw() {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
  c.drawImage(stat, 0, 0, W, H);
  // the secret: glowing capsule in the hollow core (only seen through the gaps, or after the fall)
  const cy = capY, gl = .5 + .3 * Math.sin(glow * 3);
  const gg = c.createRadialGradient(W / 2, cy, 4, W / 2, cy, 70); gg.addColorStop(0, `rgba(253,232,239,${.55 * gl})`); gg.addColorStop(1, 'rgba(240,160,184,0)'); c.fillStyle = gg; c.fillRect(W / 2 - 80, cy - 80, 160, 160);
  if (state !== 'pop') { const cx2 = W / 2 + (state === 'fall' ? 0 : lean.a * (FL - cy) * .012); c.fillStyle = '#c41428'; c.beginPath(); c.arc(cx2, cy, 22, Math.PI, 0); c.fill(); c.fillStyle = '#fde8ef'; c.beginPath(); c.arc(cx2, cy, 22, 0, Math.PI); c.fill(); }
  // shadow
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(W / 2, FL + 4, TW * .7, 8, 0, 0, 7); c.fill();
  for (const b of blocks) {
    if (b.alpha <= 0) continue;
    const t = state === 'fall' ? 0 : lean.a * (FL - b.y) * .012;
    c.save(); c.globalAlpha = b.alpha; c.translate(b.x + t + b.w / 2, b.y + b.h / 2); c.rotate(b.a + (state === 'fall' ? 0 : lean.a * .012)); c.scale(b.sc, b.sc); c.translate(-b.w / 2, -b.h / 2);
    shade(b.col, b);
    if (b.kind === 'end') { c.fillStyle = 'rgba(107,0,16,.12)'; c.beginPath(); c.ellipse(b.w / 2, b.h / 2, b.w * .28, b.h * .22, 0, 0, 7); c.fill(); }
    if (hover === b && state === 'play') { c.strokeStyle = '#fde8ef'; c.lineWidth = 3; RG.rr(c, 0, 0, b.w, b.h, 4); c.stroke(); }
    c.restore();
  }
  c.globalAlpha = 1;
  c.fillStyle = 'rgba(253,232,239,.8)'; for (const d of dust) if (d.l > 0) { c.globalAlpha = d.l * .6; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); } c.globalAlpha = 1;
  if (state === 'play') { c.font = '700 12px ' + RG.fb; c.textAlign = 'center'; c.fillStyle = 'rgba(253,232,239,.75)'; c.fillText(`pull a block · ${PULLS - pulls} until something happens`, W / 2, 618); }
}
function pick(p) { for (let i = blocks.length - 1; i >= 0; i--) { const b = blocks[i]; if (!b.pull || b.out) continue; const t = lean.a * (FL - b.y) * .012; if (p.x > b.x + t && p.x < b.x + t + b.w && p.y > b.y && p.y < b.y + b.h) return b; } return null; }
async function pullBlock(b) {
  if (state !== 'play' || !b) return; state = 'busy'; A.init(); idleT = 0; hover = null;
  try {
    pulls++; const side = b.i === 0 ? -1 : b.i === 2 ? 1 : 0;
    A.squeak();
    // wiggle wiggle… slide
    await RG.tw(260, e => { b.ox = Math.sin(e * Math.PI * 4) * 3; });
    A.noise(.4, .12, 900, 400, 2);
    if (side) await RG.tw(520, e => { b.ox = side * e * 220; }, RG.ease.inout);
    else await RG.tw(520, e => { b.sc = 1 + e * .5; b.alpha = 1 - e; b.ox = 0; }, RG.ease.out);
    b.out = 1; b.alpha = 0;
    lean.rest = (pulls % 2 ? 1 : -1) * pulls * .9; lean.v += (pulls % 2 ? 1 : -1) * (6 + pulls * 3); A.tick(.2);
    if (pulls < PULLS) {
      M.beat(['careful…', 'it\'s leaning!!', 'don\'t breathe. one more.'][pulls - 1], ['holds both hands out under the tower', 'leans the opposite way, as if that helps', 'covers her mouth with both hands'][pulls - 1], ['lean', 'leanR', 'bite'][pulls - 1]);
      state = 'play';
    } else await collapse();
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
async function collapse() {
  M.beat('uh oh', 'freezes mid-step', 'gasp');
  lean.v += 30; await RG.sleep(500); A.squeak(); await RG.sleep(300);
  state = 'fall'; const dir = lean.a >= 0 ? 1 : -1;
  for (const b of blocks) { if (b.out) continue; b.x += lean.a * (FL - b.y) * .012; const h = (FL - b.y) / (LAY * BH);
    b.vx = dir * (80 + h * 320) + (Math.random() - .5) * 160; b.vy = -Math.random() * 200 * h; b.va = (Math.random() - .5) * 8 + dir * h * 4; }
  A.noise(1.2, .4, 700, 120, .6, 'lowpass'); A.thud(); fx.shake(el.wrap, 12, 700);
  const p = RG.toClient(cv, W / 2, FL - 200, W, H); fx.word(p.x, p.y, 'TIMBERRR', 40, -8);
  for (const d of dust) { d.x = W / 2 + (Math.random() - .5) * 260; d.y = FL - Math.random() * 30; d.vx = (Math.random() - .5) * 160; d.vy = -Math.random() * 40; d.r = 8 + Math.random() * 16; d.l = 1.2; }
  M.beat('TIMBERRR', 'ducks, peeks out from behind her hands', 'slump');
  await RG.sleep(1300);
  const q = RG.toClient(cv, W / 2, FL - 30, W, H); fx.dust(q.x, q.y, 10, 1.3);
  M.beat('wait. something\'s in there ♡', 'digs through the rubble like a puppy', 'lean');
  await RG.sleep(500);
  state = 'pop';
  const origin = await RG.capsulePop(el.wrap, W / 2, FL - 40, '#c41428', ctx.prize, { from: { x: W / 2, y: capY }, scale: 1.4 });
  M.beat('it was holding the whole tower up', 'claps, kicks a block away casually', 'clap'); A.clap();
  await RG.sleep(1400); state = 'done'; resolveEnd(origin);
}
const G = RG.games.tower = {
  title: 'tower', kick: 'pull blocks · it falls · it\'s yours', W, H,
  hint: 'click a block to pull it out (or <kbd>space</kbd>) · the tower knows when',
  hintTouch: 'tap a block to pull it out',
  mount(h, cx) {
    host = h; ctx = cx; state = 'play'; pulls = 0; idleT = 0; capY = FL - 4 * BH - 4; capV = 0; glow = 0; hover = null; lean = { a: 0, v: 0, rest: 0 };
    dust = []; for (let i = 0; i < 40; i++) dust.push({ l: 0 }); build();
    h.innerHTML = '<div class="tw" style="position:relative;width:440px;height:640px;border-radius:28px;overflow:hidden"><canvas></canvas></div>';
    el = { wrap: h.querySelector('.tw') }; cv = h.querySelector('canvas');
    cv.addEventListener('pointermove', e => { hover = pick(RG.local(cv, e, W, H)); cv.style.cursor = hover && state === 'play' ? 'pointer' : ''; });
    cv.addEventListener('pointerdown', e => pullBlock(pick(RG.local(cv, e, W, H))));
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); G.auto(true); } };
    document.addEventListener('keydown', onKey);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); stat = buildStatic(cv.width / W); draw(); },
  start() { M.beat('pick a block, any block', 'stands way too close to the tower', 'hop'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto(one) { const go = () => { if (RG.sess.dead || pulls >= PULLS) return; if (state === 'play') { const free = blocks.filter(b => b.pull && !b.out); pullBlock(free[(Math.random() * free.length) | 0]); if (one) return; } setTimeout(go, 500); }; go(); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); if (host) host.textContent = ''; state = 'off'; },
};
})();

}
