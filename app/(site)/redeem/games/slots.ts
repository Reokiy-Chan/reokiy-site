// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/slots.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 7 · sticker machine (three reels of stickers, a toy, not a casino)
   she pulls the lever, you stop each reel with a click. each reel eases onto the next prize sticker
   it can reach, the third one crawls past it and ticks back. always three of yours. */
(() => {
const { A, M, fx, clamp, lerp } = RG;
const W = 440, H = 600, RW = 112, RH = 270, RY = 150, SZ = 90, NS = 8, PRZ = 5;
const RX = [42, 164, 286];
let host, ctx, cv, c, el = {}, stat, spr, reels, state, resolveEnd, onKey, idleT, stopIdx, slowmo;

function mk(w, h, k) { const e = document.createElement('canvas'); e.width = Math.ceil(w * k); e.height = Math.ceil(h * k); const x = e.getContext('2d'); x.scale(k, k); return [e, x]; }
/* die-cut stickers: white outline, a tiny tilt */
function sticker(i, k) {
  const [e, x] = mk(SZ, SZ, k); x.translate(SZ / 2, SZ / 2); x.rotate([-.08, .06, -.04, .1, -.06, 0, .07, -.1][i]);
  const shape = (fill, line) => { x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#fdf3f6'; x.stroke(); x.fillStyle = fill; x.fill(); if (line) { x.lineWidth = 2; x.strokeStyle = 'rgba(12,0,16,.25)'; x.stroke(); } };
  x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowOffsetY = 3;
  if (i === 0) { x.beginPath(); RG.heartPath(x, 0, 2, 28); shape('#c41428'); }
  if (i === 1) { x.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 13 : 30; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); shape('#f0a0b8'); }
  if (i === 2) { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-30, -26, -36, 20, 0, 0); x.bezierCurveTo(36, 20, 30, -26, 0, 0); shape('#e48aa0'); x.shadowColor = 'transparent'; x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fillStyle = '#c41428'; x.fill(); }
  if (i === 3) { x.beginPath(); x.arc(0, 0, 28, .5, Math.PI * 2 - .5); x.arc(12, -6, 22, Math.PI * 2 - .9, .9, true); x.closePath(); shape('#ead2e6'); }
  if (i === 4) { x.beginPath(); x.arc(-12, 6, 14, Math.PI * .5, Math.PI * 1.5); x.arc(0, -6, 17, Math.PI, 0); x.arc(14, 6, 13, Math.PI * 1.5, Math.PI * .5); x.closePath(); shape('#fde8ef', 1); }
  if (i === 6) { x.beginPath(); x.arc(0, 0, 28, 0, 7); shape('#5c1028'); x.shadowColor = 'transparent'; x.fillStyle = '#f0a0b8'; x.font = '900 34px ' + RG.fd; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('r', 0, 0); }
  if (i === 7) { x.beginPath(); x.arc(0, 0, 26, Math.PI, 0); x.lineTo(26, 0); x.arc(0, 0, 26, 0, Math.PI); x.closePath(); shape('#fde8ef', 1); x.shadowColor = 'transparent'; x.beginPath(); x.arc(0, 0, 26, Math.PI, 0); x.closePath(); x.fillStyle = '#c41428'; x.fill(); }
  if (i === PRZ) { // the prize: a round sticker of the actual photo
    x.beginPath(); x.arc(0, 0, 34, 0, 7); x.fillStyle = '#fdf3f6'; x.fill(); x.shadowColor = 'transparent';
    x.save(); x.beginPath(); x.arc(0, 0, 29, 0, 7); x.clip(); RG.cover(x, ctx.img, -29, -29, 58, 58); x.restore();
    x.beginPath(); RG.heartPath(x, 22, -22, 8); x.fillStyle = '#c41428'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fdf3f6'; x.stroke();
  }
  return e;
}
function buildStatic(k) {
  const [e, x] = mk(W, H, k);
  x.fillStyle = '#3a0a1e'; RG.rr(x, 14, 50, W - 28, H - 54, 30); x.fill();
  x.fillStyle = '#c41428'; RG.rr(x, 14, 40, W - 28, H - 54, 30); x.fill();
  x.fillStyle = 'rgba(255,255,255,.14)'; RG.rr(x, 30, 48, W - 60, 6, 3); x.fill();
  // marquee
  x.fillStyle = '#0c0010'; RG.rr(x, 60, 62, W - 120, 58, 18); x.fill();
  x.fillStyle = '#f0a0b8'; x.font = '900 32px ' + RG.fd; x.textAlign = 'center'; x.shadowColor = 'rgba(240,160,184,.6)'; x.shadowBlur = 16; x.fillText('sticker machine', W / 2, 101); x.shadowBlur = 0;
  // reel wells
  for (const rx of RX) { x.fillStyle = '#6b0010'; RG.rr(x, rx - 6, RY - 6, RW + 12, RH + 12, 20); x.fill(); x.fillStyle = '#fbf6f0'; RG.rr(x, rx, RY, RW, RH, 16); x.fill(); }
  x.fillStyle = 'rgba(253,232,239,.85)'; x.font = '600 10px ' + RG.fb; x.fillText('collect three of the same ♡ no coins, no catch', W / 2, H - 34);
  return e;
}
function drawReel(i) {
  const r = reels[i], rx = RX[i];
  c.save(); RG.rr(c, rx, RY, RW, RH, 16); c.clip();
  const blur = clamp(Math.abs(r.v) / 22, 0, 1);
  const base = Math.floor(r.p), frac = r.p - base;
  for (let j = -2; j <= 2; j++) {
    const sym = r.strip[((base + j) % NS + NS) % NS], y = RY + RH / 2 + (j - frac) * SZ;
    if (blur > .2) { c.globalAlpha = .35; c.drawImage(spr[sym], rx + RW / 2 - SZ / 2, y - SZ / 2 - 18 * blur, SZ, SZ + 36 * blur); c.globalAlpha = .65; }
    c.drawImage(spr[sym], rx + RW / 2 - SZ / 2, y - SZ / 2, SZ, SZ); c.globalAlpha = 1;
    if (r.won && j === 0 && frac < .02) { c.strokeStyle = `rgba(196,20,40,${.5 + .5 * Math.sin(performance.now() / 120)})`; c.lineWidth = 4; RG.rr(c, rx + 6, y - SZ / 2, RW - 12, SZ, 14); c.stroke(); }
  }
  // curved-glass shading
  const g = c.createLinearGradient(0, RY, 0, RY + RH); g.addColorStop(0, 'rgba(12,0,16,.45)'); g.addColorStop(.25, 'rgba(12,0,16,0)'); g.addColorStop(.75, 'rgba(12,0,16,0)'); g.addColorStop(1, 'rgba(12,0,16,.45)');
  c.fillStyle = g; c.fillRect(rx, RY, RW, RH);
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(rx + 10, RY, 8, RH);
  c.restore();
}
function draw() {
  const k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
  c.drawImage(stat, 0, 0, W, H);
  for (let i = 0; i < 3; i++) drawReel(i);
  // centre line markers
  c.fillStyle = '#f0a0b8'; for (const s of [-1, 1]) { const x = s < 0 ? 26 : W - 26; c.beginPath(); c.moveTo(x, RY + RH / 2 - 10); c.lineTo(x + s * -12, RY + RH / 2); c.lineTo(x, RY + RH / 2 + 10); c.fill(); }
}
function frame(dt) {
  idleT += dt;
  if (state === 'ready' && idleT > 1.4) { idleT = -1e9; pullLever(); }
  if (state === 'spin' && idleT > 9) { idleT = 0; M.beat('stop one! any one!', 'points at the buttons, very helpful'); }
  for (const r of reels) { if (r.mode === 'spin') { r.v = lerp(r.v, 24, 1 - Math.pow(.02, dt)); r.p += r.v * dt; if (Math.random() < dt * 20) A.tick(.05); } }
  draw();
}
async function pullLever() {
  if (state !== 'ready') return; state = 'pull'; A.init();
  try {
    M.beat('here goes ♡', 'hangs off the lever with her whole body', 'leanR');
    await el.lev.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)', offset: .25 }, { transform: 'rotate(70deg) scaleY(.9)', offset: .55 }, { transform: 'rotate(66deg)', offset: .7 }, { transform: 'rotate(0)' }], { duration: 900, easing: 'cubic-bezier(.45,0,.55,1)' }).finished;
    RG.alive(); A.clack(); A.whoosh(.5);
    for (let i = 0; i < 3; i++) { reels[i].mode = 'spin'; reels[i].v = 4; await RG.sleep(140); A.tick(.2); }
    state = 'spin'; idleT = 0; el.btns.forEach(b => b.disabled = false);
    M.beat('stop them! one by one', 'bounces on her toes', 'hop');
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
async function stop(i) {
  if (state !== 'spin') return; if (i == null) i = reels.findIndex(r => r.mode === 'spin'); const r = reels[i]; if (!r || r.mode !== 'spin') return;
  r.mode = 'stop'; el.btns[i].disabled = true; el.btns[i].classList.add('press'); A.clack(); idleT = 0;
  const left = reels.filter(x => x.mode === 'spin').length, last = left === 0;
  try {
    // fate: the next prize sticker at least a couple of stickers ahead
    let target = Math.ceil(r.p) + 2; while (r.strip[((target % NS) + NS) % NS] !== PRZ) target++;
    const from = r.p, v0 = r.v;
    if (last) { // the tease: crawl past it, hang there, tick back
      slowmo = 1; M.beat('come onnn…', 'hands over her eyes, peeking through her fingers', 'bite');
      await RG.tw(2200, e => { r.p = from + (target + .45 - from) * e; r.v = v0 * (1 - e); }, t => 1 - Math.pow(1 - t, 4));
      A.tick(.2); M.say('nooo it went past');
      await RG.sleep(520);
      await RG.tw(520, e => { r.p = target + .45 - .45 * e; }, RG.ease.back);
    } else {
      await RG.tw(700, e => { r.p = from + (target - from) * e; r.v = v0 * (1 - e); }, RG.ease.back);
    }
    r.p = target; r.v = 0; r.won = true; A.thud(); A.flip();
    const p = RG.toClient(cv, RX[i] + RW / 2, RY + RH / 2, W, H); fx.stars(p.x, p.y, 5, '✦', 46); fx.shake(el.wrap, 3, 160);
    if (!last) M.beat(left === 1 ? 'two!! one more' : 'that\'s you!', 'grabs the machine with both hands', left === 1 ? 'gasp' : 'hop');
    else await win();
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
async function win() {
  state = 'win'; A.chime(); A.clap();
  const p = RG.toClient(cv, W / 2, RY + RH / 2, W, H); fx.confetti(p.x, p.y - 40, 90, 2.8); fx.word(p.x, p.y - 140, 'three of a kind ♡', 34, -6, '#f0a0b8'); fx.shake(el.wrap, 7, 380);
  M.beat('STICKERS ♡♡♡', 'slaps one on her cheek immediately', 'cheer');
  // the middle sticker peels off and floats out
  await RG.sleep(1500);
  const s = document.createElement('div'); s.style.cssText = `position:absolute;left:${RX[1] + RW / 2 - 60}px;top:${RY + RH / 2 - 60}px;width:120px;height:120px;border-radius:50%;background:#fdf3f6 center/cover;box-shadow:0 10px 0 rgba(0,0,0,.25);border:6px solid #fdf3f6;transform-origin:20% 20%`;
  s.style.backgroundImage = `url("${ctx.prize.img}")`; el.wrap.appendChild(s);
  A.squeak(); await s.animate([{ transform: 'scale(.75) rotate(0)', clipPath: 'circle(50%)' }, { transform: 'scale(.8) rotate(-14deg) skewX(-8deg)', offset: .3 }, { transform: 'translateY(-60px) scale(1.25) rotate(8deg)' }], { duration: 700, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' }).finished;
  RG.alive(); await RG.sleep(700);
  const r = s.getBoundingClientRect(); state = 'done'; resolveEnd({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
}
const G = RG.games.slots = {
  title: 'sticker machine', kick: 'she pulls · you stop · three stickers', W, H,
  hint: 'stop each reel with its button, a click on the reels, or <kbd>space</kbd>',
  hintTouch: 'tap stop under each reel',
  mount(h, cx) {
    host = h; ctx = cx; state = 'ready'; idleT = 0; slowmo = 0;
    const r = RG.rng(cx.prize.seed); reels = [0, 1, 2].map(() => { const strip = [0, 1, 2, 3, 4, PRZ, 6, 7].sort(() => r() - .5); return { strip, p: r() * NS, v: 0, mode: 'idle', won: false }; });
    h.innerHTML = `<div class="sl" style="position:relative;width:440px;height:600px"><canvas></canvas>
      <div class="sl-lev" style="position:absolute;right:-6px;top:150px;width:20px;height:150px;transform-origin:50% 100%"><i style="position:absolute;left:4px;top:20px;width:12px;height:130px;border-radius:6px;background:#d9c2cb"></i><b style="position:absolute;left:-12px;top:-10px;width:44px;height:44px;border-radius:50%;background:#f0a0b8;box-shadow:inset -5px -6px 0 #c97a93,0 4px 0 rgba(0,0,0,.3)"></b></div>
      ${[0, 1, 2].map(i => `<button class="drop sl-b" disabled style="position:absolute;left:${RX[i] + RW / 2 - 38}px;top:${RY + RH + 24}px;width:76px;height:76px;font-size:17px">stop</button>`).join('')}</div>`;
    el = { wrap: h.querySelector('.sl'), lev: h.querySelector('.sl-lev'), btns: [...h.querySelectorAll('.sl-b')] };
    el.btns.forEach((b, i) => b.addEventListener('click', () => stop(i)));
    cv = h.querySelector('canvas');
    cv.addEventListener('pointerdown', e => { const p = RG.local(cv, e, W, H); const i = RX.findIndex(x => p.x > x && p.x < x + RW); if (state === 'spin') stop(i >= 0 && reels[i].mode === 'spin' ? i : null); });
    el.lev.addEventListener('pointerdown', pullLever); el.lev.style.cursor = 'pointer';
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); if (state === 'ready') pullLever(); else stop(null); } };
    document.addEventListener('keydown', onKey);
  },
  resize(k) { c = RG.canvas(cv, W, H, k); const kk = cv.width / W; stat = buildStatic(kk); spr = []; for (let i = 0; i < NS; i++) spr.push(sticker(i, kk)); draw(); },
  start() { M.beat('i\'ll pull, you stop ♡', 'spits on her hands, grabs the lever', 'leanR'); return new Promise(res => { resolveEnd = res; RG.Loop.start(frame); }); },
  auto() { const go = () => { if (RG.sess.dead || state === 'win' || state === 'done') return; if (state === 'ready') pullLever(); else if (state === 'spin' && !reels.some(r => r.mode === 'stop' && !r.won)) stop(null); setTimeout(go, 700); }; go(); },
  unmount() { RG.Loop.stop(); document.removeEventListener('keydown', onKey); if (host) host.textContent = ''; state = 'off'; },
};
})();

}
