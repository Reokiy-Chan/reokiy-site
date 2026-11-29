// @ts-nocheck
// Ported from docs/mockups/redeem-games/shell.js: the "checking" beat, the stage fit, the reveal card.
// What changed: the code is already validated and consumed by /api/redeem before this runs (no fake validation here),
// the dialog and the steps' markup come from RedeemPopup.tsx (React), the prize/reward is the real one, and start()/stop()
// own the whole lifetime (session, listeners, loop, audio), so closing the popup mid-game leaves nothing behind.

export default function createShell(RG) {
const { $, $$, A, M, fx } = RG
let D = null, game = null, prize = null, k = 1, cbStep = null, rz = 0, on = false

const q = (s) => $(s, D)
function step(s) {
  D.dataset.step = s
  $$('.pst', D).forEach((p) => p.classList.toggle('on', p.dataset.s === s))
  if (cbStep) cbStep(s) // keeps React's step state in line, so a re-render never flips it back
}

/* the "checking…" beat: she reads it letter by letter, then stamps it */
async function checking(code) {
  step('check'); const box = q('#chkCode'); box.textContent = ''
  const cells = [...code.slice(0, 12)].map((ch) => { const i = document.createElement('i'); i.textContent = ch; box.appendChild(i); return i })
  const st = document.createElement('b'); st.className = 'stamp'; st.textContent = 'ok ♡'; box.appendChild(st)
  M.beat('hmm, let me see…', 'squints at your code like a bouncer', 'squint')
  if (RG.reduced()) { cells.forEach((c) => c.classList.add('ok')); st.style.opacity = 1; await RG.sleep(500); return }
  await RG.sleep(260)
  for (const c of cells) {
    c.animate([{ transform: 'none' }, { transform: 'translateY(-12px) scale(1.1,.92)', offset: .4 }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' })
    c.classList.add('ok'); A.tick(.1); A.tone(900 + cells.indexOf(c) * 40, .04, 'sine', .04)
    await RG.sleep(55)
  }
  await RG.sleep(180)
  M.pose('nod')
  const a = st.animate([{ transform: 'scale(3) rotate(10deg)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' })
  await a.finished; RG.alive()
  const r = st.getBoundingClientRect(); fx.dust(r.left + r.width / 2, r.bottom, 7, .8); A.clack(); A.thud()
  fx.shake(box, 5, 260)
  M.say('legit ♡ okay, show time')
  await RG.sleep(650)
}

/* ---------- play ---------- */
async function play(gameId) {
  const G = RG.games[gameId]; if (!G) return reveal(null)
  const w0 = D.getBoundingClientRect().width
  step('play'); game = G
  q('#gTitle').textContent = G.title; q('#gKick').textContent = G.kick; q('#gHint').innerHTML = (matchMedia('(pointer: coarse)').matches && G.hintTouch) || G.hint
  const img = await RG.loadImg(prize.img); RG.alive()
  const hostEl = q('#gHost'); hostEl.textContent = ''
  G.mount(hostEl, { prize, img })
  fit(true)
  const w1 = D.getBoundingClientRect().width
  if (!RG.reduced() && Math.abs(w1 - w0) > 2) D.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' })
  if (innerWidth >= 1100) { await M.mode('side'); RG.alive(); M.landDust() }
  const origin = await G.start(); RG.alive()
  await reveal(origin)
}
function unmount() { if (game) { try { game.unmount() } catch (e) { console.error(e) } game = null } RG.Loop.stop() }
function fit(force) {
  if (!game || D.dataset.step !== 'play') return
  const wrap = q('#gWrap'), host = q('#gHost'), cs = getComputedStyle(D)
  const availW = D.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
  wrap.style.height = '0px'
  const other = D.offsetHeight // everything except the stage
  const availH = innerHeight - 32 - other - (!M.side && innerWidth > 600 ? 88 : 0) // headroom for her peeking over the top edge
  const nk = Math.max(.3, Math.min(1, availW / game.W, availH / game.H))
  wrap.style.width = game.W * nk + 'px'; wrap.style.height = game.H * nk + 'px'
  host.style.width = game.W + 'px'; host.style.height = game.H + 'px'; host.style.transform = `scale(${nk})`
  if (force || Math.abs(nk - k) > .01) { k = nk; game.resize(k) }
}
const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => {
  fit(); if (D && D.open && D.dataset.step === 'play') { const want = innerWidth >= 1100 ? 'side' : 'peek'; if ((M.side ? 'side' : 'peek') !== want) M.mode(want) }
}) }

/* ---------- reveal: the same card for every game ---------- */
async function reveal(origin) {
  const wasPlay = D.dataset.step === 'play'
  const w0 = D.getBoundingClientRect().width
  unmount()
  step('reveal')
  const box = q('.rc-img')
  M.mode('peek')
  if (RG.reduced()) {
    q('.pst[data-s=reveal]').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 })
    M.say('yours ♡'); M.act('waves, very calmly'); A.chime(); return
  }
  const w1 = D.getBoundingClientRect().width
  if (wasPlay && Math.abs(w1 - w0) > 2) D.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' })
  const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
  const ox = origin ? origin.x - cx : 0, oy = origin ? origin.y - cy : 120
  A.pof(); if (origin) fx.dust(origin.x, origin.y, 10, 1, true)
  box.animate([{ transform: `translate(${ox}px,${oy}px) scale(.18) rotate(-20deg)`, opacity: 0 },
    { transform: `translate(${ox * .3}px,${oy * .3 - 40}px) scale(.7) rotate(8deg)`, opacity: 1, offset: .4 },
    { transform: 'translateY(6px) scale(1.08,.94) rotate(-3deg)', offset: .75 }, { transform: 'none' }],
    { duration: 820, easing: 'cubic-bezier(.34,1.3,.64,1)' })
  q('#rcName').animate([{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'translateY(30px)', opacity: 0, offset: .5 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' })
  const s = RG.sess
  setTimeout(() => { if (s.dead) return; A.chime(); fx.confetti(cx, r.top + 20, 80, 2.6); fx.word(r.right - 10, r.top + 10, 'yours ♡', 34, 10, '#f0a0b8') }, 520)
  M.beat('it was yours all along ♡', 'claps so hard the popup wobbles', 'cheer')
  setTimeout(() => { if (!s.dead) { A.clap(); M.pose('clap') } }, 950)
}

/* ---------- lifetime ---------- */
const sync = () => { const b = q('#pMute'); if (!b) return; const m = A.muted; b.setAttribute('aria-pressed', m); b.setAttribute('aria-label', m ? 'unmute sound' : 'mute sound') }
const toggleMute = () => { A.init(); A.setMuted(!A.muted); sync(); if (!A.muted) A.tick(.2) }

/** Plays check -> game -> reveal for a reward that is already consumed. Resolves when the reveal is up (or the run was stopped). */
async function start({ dlg, prize: p, game: gameId, setStep, onSide }) {
  stop()
  D = dlg; prize = p; cbStep = setStep; on = true; k = 1
  RG.attach(); RG.newSession(); fx.clear()
  M.side = false; M.onMode = onSide || null; M.tok++
  addEventListener('resize', onResize)
  const mb = q('#pMute'); if (mb) { mb.onclick = toggleMute; sync() }
  RG.loadImg(prize.img)
  try {
    await checking(prize.code)
    if (RG.reduced()) return reveal(null)
    await play(gameId)
  } catch (e) { if (e !== RG.ABORT) console.error(e) }
}
/** Closing, reopening or leaving: nothing keeps running afterwards. */
function stop() {
  if (!on) return
  on = false
  RG.sess.dead = true; unmount()
  removeEventListener('resize', onResize); cancelAnimationFrame(rz)
  if (M.anim) { M.anim.cancel(); M.anim = null }
  M.tok++; if (M.res) { M.res(); M.res = null }
  M.side = false; if (M.onMode) M.onMode(false); M.onMode = null
  fx.clear(); RG.detach()
  if (D) { const mb = q('#pMute'); if (mb) mb.onclick = null; const h = q('#gHost'); if (h) h.textContent = ''; const w = q('#gWrap'); if (w) { w.style.width = ''; w.style.height = '' } }
  D = null; cbStep = null
}
return { start, stop }
}
