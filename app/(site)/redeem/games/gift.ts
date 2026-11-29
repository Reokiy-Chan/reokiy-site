// @ts-nocheck
// Ported verbatim from docs/mockups/redeem-games/gift.js (only: RG injected, canvas fonts via RG.fd/RG.fb, #fx scoped, debug hooks removed).
export default function register(RG) {
/* 11 · gift box (the site's current redeem, redone)
   tap 1: it rattles. tap 2: it hops and the lid lifts a crack, light leaks out. tap 3: the bow
   unties, the box squashes down (anticipation), the lid launches with stretch and lands on her
   head (BONK). rays, and your prize rises out on a little spring. */
(() => {
const { A, M, fx } = RG;
const W = 440, H = 600;
let host, ctx, el = {}, state, taps, resolveEnd, onKey, idleT, wig, raf;

function wiggle() { if (wig) wig.cancel(); if (RG.reduced()) return;
  wig = el.box.animate([{ transform: 'none' }, { transform: 'none', offset: .62 }, { transform: 'rotate(-6deg) translateY(-4px)', offset: .7 }, { transform: 'rotate(5deg)', offset: .8 }, { transform: 'rotate(-3deg)', offset: .88 }, { transform: 'none' }], { duration: 1600, iterations: Infinity }); }
async function tap() {
  if (state !== 'tap') return; A.init(); idleT = 0; taps++; state = 'busy';
  try {
    if (wig) wig.cancel();
    if (taps === 1) {
      M.beat('shake it! what\'s inside?', 'ear pressed to the box, eyes wide', 'lean');
      for (let i = 0; i < 4; i++) setTimeout(() => A.clack(), 60 + i * 90);
      await el.box.animate([{ transform: 'none' }, { transform: 'rotate(-9deg) translateX(-8px)' }, { transform: 'rotate(8deg) translateX(8px)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { duration: 520, easing: 'ease-in-out' }).finished;
      M.beat('it RATTLED. again!', 'bounces, clapping tiny claps', 'clap');
    } else if (taps === 2) {
      M.beat('ooh it wants out', 'hides behind her hands, peeks', 'gasp');
      A.boing();
      el.box.animate([{ transform: 'none' }, { transform: 'scale(1.08,.88)', offset: .2 }, { transform: 'translateY(-46px) scale(.94,1.08) rotate(4deg)', offset: .55 }, { transform: 'scale(1.1,.9)', offset: .85 }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
      el.leak.animate([{ opacity: 0 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 700 });
      await el.lid.animate([{ transform: 'none' }, { transform: 'none', offset: .5 }, { transform: 'translateY(-14px) rotate(-3deg)', offset: .62 }, { transform: 'translateY(2px)', offset: .8 }, { transform: 'none' }], { duration: 700 }).finished;
      A.thud(); const r = el.box.getBoundingClientRect(); fx.dust(r.left + r.width / 2, r.bottom, 7, .9);
      M.beat('one more! pull the ribbon!', 'points at the bow, very insistent', 'hop');
    } else return open();
    RG.alive(); state = 'tap'; wiggle();
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
async function open() {
  state = 'open';
  try {
    // 1 · the bow unties
    M.beat('ooooh', 'holds her breath, cheeks puffed', 'squint');
    A.squeak();
    el.lpL.animate([{ transform: 'rotate(-20deg)' }, { transform: 'rotate(-50deg) scale(1.1,.8)', offset: .4 }, { transform: 'translate(-40px,60px) rotate(-120deg) scale(.6)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    el.lpR.animate([{ transform: 'rotate(20deg)' }, { transform: 'rotate(50deg) scale(1.1,.8)', offset: .4 }, { transform: 'translate(40px,60px) rotate(120deg) scale(.6)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards', delay: 60 });
    await el.kn.animate([{ transform: 'none' }, { transform: 'scale(1.5)', offset: .5 }, { transform: 'scale(0)', opacity: 0 }], { duration: 420, delay: 300, fill: 'forwards' }).finished;
    RG.alive(); A.pof();
    el.rl.animate([{ transform: 'none' }, { transform: 'scaleX(0)', opacity: 0 }], { duration: 300, fill: 'forwards' });
    await el.rv.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], { duration: 380, easing: 'ease-in', fill: 'forwards' }).finished;
    RG.alive();
    // 2 · anticipation: squash down hard
    A.tone(200, .4, 'sine', .08, 90);
    await el.box.animate([{ transform: 'none' }, { transform: 'scale(1.16,.78)' }], { duration: 380, easing: 'cubic-bezier(.3,0,.7,1)', fill: 'forwards' }).finished;
    RG.alive();
    // 3 · launch: box springs, lid flies with stretch
    A.boing(); A.whoosh(.5);
    el.box.animate([{ transform: 'scale(1.16,.78)' }, { transform: 'scale(.9,1.14)', offset: .3 }, { transform: 'scale(1.04,.97)', offset: .65 }, { transform: 'none' }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
    const lr = el.lid.getBoundingClientRect(); el.lid.style.visibility = 'hidden';
    const flyer = el.lid.cloneNode(true); flyer.style.cssText = `position:fixed;left:${lr.left}px;top:${lr.top}px;width:${lr.width}px;height:${lr.height}px;margin:0;visibility:visible;transform-origin:50% 50%`;
    flyer.querySelectorAll('.gb-bow,.gb-rl').forEach(n => n.remove()); document.querySelector('#pRedeem .fxl').appendChild(flyer);
    const mv = M.visible() ? M.body.getBoundingClientRect() : null;
    const tx = mv ? mv.left + mv.width / 2 - (lr.left + lr.width / 2) : 60, ty = mv ? mv.top - lr.height * .3 - lr.top : innerHeight - lr.top + 40;
    const fly = flyer.animate([{ transform: 'none' }, { transform: 'translateY(-60px) scale(.9,1.3)', offset: .12 }, { transform: `translate(${tx * .5}px,${-lr.top - 60}px) rotate(400deg) scale(1)`, offset: .5 },
      { transform: `translate(${tx}px,${ty}px) rotate(720deg) scale(${mv ? .55 : 1})`, offset: .92 }, { transform: `translate(${tx}px,${ty + 6}px) rotate(712deg) scale(${mv ? .6 : 1},${mv ? .45 : 1})` }], { duration: 1500, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
    // 4 · light and the prize rising
    el.rays.style.opacity = 1; el.rays.animate([{ transform: 'scale(.2) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(40deg)', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
    el.rays.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 14000, iterations: Infinity, composite: 'add' });
    A.chime(); const br = el.box.getBoundingClientRect(); fx.confetti(br.left + br.width / 2, br.top, 70, 1.6, 1.1); fx.stars(br.left + br.width / 2, br.top, 8, '✦', 90);
    M.beat('WHAT IS IT WHAT IS IT', 'stares up, mouth wide open', 'gasp');
    await el.card.animate([{ transform: 'translateY(0) scale(.7)' }, { transform: 'translateY(-300px) scale(1.06,1.1) rotate(-4deg)', offset: .7 }, { transform: 'translateY(-266px) scale(.98) rotate(3deg)', offset: .86 }, { transform: 'translateY(-276px) rotate(-2deg)' }], { duration: 1300, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' }).finished;
    RG.alive();
    el.card.animate([{ translate: '0 0' }, { translate: '0 -8px' }, { translate: '0 0' }], { duration: 1800, iterations: Infinity, easing: 'ease-in-out' });
    await fly.finished; RG.alive();
    if (mv) { const fr = flyer.getBoundingClientRect(); A.bonk(); fx.word(fr.left + fr.width / 2, fr.top - 10, 'BONK', 30, -10); fx.stars(fr.left + fr.width / 2, fr.top + 10, 6, '✦', 40); M.beat('ow. worth it ♡', 'wears the lid like a hat now, refuses to take it off', 'slump'); }
    else { flyer.remove(); M.say('yours ♡'); }
    A.clap(); await RG.sleep(1500);
    flyer.remove();
    const cr = el.card.getBoundingClientRect(); state = 'done'; resolveEnd({ x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 });
  } catch (e) { if (e !== RG.ABORT) console.error(e); }
}
function tick() { if (state === 'off') return; idleT += .1;
  if (state === 'tap' && idleT > 7) { idleT = 0; M.beat('just tap it ♡ i can\'t wait', 'taps the box herself, then pretends she didn\'t'); setTimeout(tap, 600); } }
const G = RG.games.gift = {
  title: 'gift box', kick: 'three taps · one bow · yours', W, H,
  hint: 'tap the box three times (or <kbd>space</kbd>)', hintTouch: 'tap the box three times',
  mount(h, cx) {
    host = h; ctx = cx; state = 'tap'; taps = 0; idleT = 0;
    h.innerHTML = `<div class="gb"><div class="gb-floor"></div><div class="gb-rays"></div>
      <div class="gb-box" role="button" tabindex="0" aria-label="the gift box: tap it">
        <div class="gb-in"><div class="gb-card"><img alt=""><b></b></div></div>
        <div class="gb-back"></div><div class="gb-leak"></div>
        <div class="gb-front"><i class="gb-rv"></i><span class="gb-tag">for you ♡</span></div>
        <div class="gb-lid"><i class="gb-rl"></i><div class="gb-bow"><i class="gb-lp l"></i><i class="gb-lp r"></i><i class="gb-kn"></i></div></div>
      </div></div>`;
    const q = s => h.querySelector(s);
    el = { stage: q('.gb'), box: q('.gb-box'), lid: q('.gb-lid'), rl: q('.gb-rl'), rv: q('.gb-rv'), lpL: q('.gb-lp.l'), lpR: q('.gb-lp.r'), kn: q('.gb-kn'), card: q('.gb-card'), rays: q('.gb-rays'), leak: q('.gb-leak') };
    q('.gb-card img').src = cx.prize.img; q('.gb-card b').textContent = cx.prize.name;
    el.box.addEventListener('click', tap);
    onKey = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,input')) { e.preventDefault(); tap(); } };
    document.addEventListener('keydown', onKey);
  },
  resize() {},
  start() { M.beat('a present! for you!', 'pushes the box towards you with her foot', 'hop'); wiggle(); raf = setInterval(tick, 100); return new Promise(res => { resolveEnd = res; }); },
  auto() { const go = () => { if (RG.sess.dead || state === 'open' || state === 'done') return; if (state === 'tap') tap(); setTimeout(go, 400); }; go(); },
  unmount() { clearInterval(raf); if (wig) wig.cancel(); document.removeEventListener('keydown', onKey); if (host) host.textContent = ''; state = 'off'; },
};
})();

}
