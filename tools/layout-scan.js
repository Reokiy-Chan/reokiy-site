// Clip-aware layout scanner. Runs in the page (injected by visual-check.mjs) and in node (exports scan).
// Reports: OFFX <text>  and  OVER "<a>" x "<b>" (overlap > 4px on both axes, rects clipped by overflow/clip-path ancestors).
function scan() {
  const vis = (el) => {
    let e = el;
    while (e && e !== document.body) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.35) return false;
      e = e.parentElement;
    }
    return true;
  };
  const clipR = (el) => {
    const r = el.getBoundingClientRect();
    let L = r.left, T = r.top, R = r.right, B = r.bottom, e = el.parentElement;
    while (e && e !== document.body) {
      const s = getComputedStyle(e);
      if (s.overflow !== 'visible' || s.clipPath !== 'none') {
        const q = e.getBoundingClientRect();
        L = Math.max(L, q.left); T = Math.max(T, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom);
      }
      e = e.parentElement;
    }
    return { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T };
  };
  const W = innerWidth, H = innerHeight, out = [], items = [];
  const SKIP = 'dialog:not([open]),.loader,.gate,.palette,svg,canvas,.knock,.hang,.face.bk,.nav,.m .act';
  // An open modal dialog covers the page (backdrop): only scan what is inside it.
  const modal = document.querySelector('dialog[open]');
  document.querySelectorAll('body *').forEach((el) => {
    if (el.closest(SKIP)) return;
    if (modal && !modal.contains(el)) return;
    const t = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!t) return;
    const r = clipR(el);
    if (r.width < 3 || r.height < 3 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) return;
    if (!vis(el)) return;
    if (el.closest('.big,.yr,.g18,.bigword')) return;
    items.push({ el, r, t: t.slice(0, 30) });
    if (r.right > W + 1 || r.left < -1) out.push('OFFX ' + t.slice(0, 30));
  });
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 4 && y > 4) out.push('OVER "' + a.t + '" x "' + b.t + '"');
    }
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { scan };
