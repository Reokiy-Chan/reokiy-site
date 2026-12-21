// Visual review: screenshots mockup vs app at shared checkpoints and runs the layout scanner.
// One-time setup: npm install && npx playwright install chromium
// node tools/visual-check.mjs --section <id|all> [--theme dark|light|both] [--offline] [--reduced]
//                             [--mobile] [--self-test] [--out <dir>]
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { scan } = require('./layout-scan.js');

const MOCKUP = 'http://localhost:3481/v11.html?mockup';
const APP = 'http://localhost:3000/?mockup';
const DESKTOP = [[1440, 900], [1280, 720]];
const MOBILE = [[390, 844]];

// ---- args
const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const val = (n, d) => {
  const i = argv.indexOf('--' + n);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d;
};
const section = val('section', 'all');
const themeArg = val('theme', 'dark');
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg];
const offline = flag('offline');
const reduced = flag('reduced');
const mobile = flag('mobile');
const selfTest = flag('self-test');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = val('out', join('docs', 'visual-check', `${section}-${stamp}`));
if (!['dark', 'light', 'both'].includes(themeArg)) {
  console.error('--theme must be dark|light|both');
  process.exit(2);
}

// ---- checkpoints (one definition drives both pages)
// step kinds: scroll(sel,f) | click(sel) | fill(sel,v) | wait(ms) | unlock (wait until body.locked is gone, i.e. the nav is usable)
const sc = (sel, f) => ['scroll', sel, f];
const CP = [];
const add = (id, steps, opts = {}) => CP.push({ id, section: id.split('@')[0], steps, ...opts });
add('home@end-of-story', [['wait', 16000]]);
add('avatars@closed', [['unlock'], sc('#avatars', 0), ['wait', 1200]]);
for (let n = 0; n <= 5; n++) {
  add(`avatars@sheet${n}`, [sc('#avatars', 0), ['wait', 1000], ['click', `#avatars .fc:nth-of-type(${n + 1})`], ['wait', 2400]]);
}
for (const f of [0.08, 0.22, 0.5, 0.95]) add(`journey@${f}`, [['unlock'], sc('#journey', f), ['wait', 1500]]);
add('journey@navjump', [['unlock'], ['wait', 500], ['click', '.nav a[href="#journey"]'], ['wait', 1700]]);
for (const f of [0.3, 0.6, 0.95]) add(`collabs@${f}`, [sc('#collabs', f), ['wait', 1500]]);
for (const f of [0.1, 0.35, 0.6, 0.85]) add(`stats@${f}`, [sc('#stats', f), ['wait', 1500]]);
add('stats@navjump', [['unlock'], ['wait', 500], ['click', '.nav a[href="#stats"]'], ['wait', 1700]]);
add('commissions@0', [sc('#commissions', 0), ['wait', 1500]]);
add('commissions@tag2', [sc('#commissions', 0), ['wait', 1500], ['click', '.ptag[data-t="2"]'], ['wait', 2400]]);
add('raffles@0', [sc('#raffles', 0), ['wait', 1500]]);
add('raffles@popup-confirm', [sc('#raffles', 0), ['wait', 1000], ['click', '#enter'], ['wait', 700], ['click', '#pLogin'], ['wait', 1500]]);
add('music@0', [sc('#music', 0), ['wait', 1500]]);
add('links@0', [sc('#links', 0), ['wait', 1500]]);
add('popup-redeem@gift', [sc('#links', 0), ['wait', 1000], ['click', '#links .tk.red'], ['wait', 700], ['fill', '#rCode', 'ABCD-1234'], ['click', '#rGo'], ['wait', 700]]);
add('popup-comm@form', [sc('#commissions', 0), ['wait', 2500], ['click', '.receipt .go'], ['wait', 800]]);
add('gate', [['wait', 1500]], { gate: true });

const selected = CP.filter((c) => section === 'all' || c.section === section || c.id === section);
if (!selected.length) {
  console.error(`No checkpoints for --section ${section}. Known: ${[...new Set(CP.map((c) => c.section))].join(', ')}`);
  process.exit(2);
}

// ---- allowlist (accepted-by-design overlaps, spec 11)
const allowFile = join('tools', 'layout-allow.json');
const allow = existsSync(allowFile) ? JSON.parse(readFileSync(allowFile, 'utf8')) : [];
// entry: { checkpoint, pattern, viewport? ("1280x720"), page? ("mockup"|"app") }; unset viewport/page = any
const allowed = (cp, vp, page, issue) => allow.some((a) => (a.checkpoint === '*' || a.checkpoint === cp) && (!a.viewport || a.viewport === vp) && (!a.page || a.page === page) && issue.includes(a.pattern));

const scanSrc = `(${scan.toString()})()`;
const safe = (s) => s.replace(/[^\w.-]+/g, '_');

// Loader / age gate must be gone (detached or hidden) and the body unlocked before any capture or click.
const overlaysGone = () => {
  const hidden = (el) => {
    const s = getComputedStyle(el);
    return s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0;
  };
  return !document.body.classList.contains('locked') && [...document.querySelectorAll('#loader,.loader,#gate,.gate')].every(hidden);
};
const settle = (page, cp) => (cp.gate ? Promise.resolve() : page.waitForFunction(overlaysGone, null, { timeout: 25000 }));

async function openPage(browser, url, cp, [w, h], theme) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    ...(reduced ? { reducedMotion: 'reduce' } : {}),
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
  });
  // the app calls the real /api/redeem; stub it so the popup-redeem checkpoint is deterministic
  await ctx.route(/\/api\/redeem$/, (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ rewardType: 'image', rewardContent: '/images/journey/s_bg3.webp', rewardTitle: 'Exclusive photo ♡', giftAnimation: true, scratchCard: false, maxUses: 1, useCount: 1 }) }));
  if (offline) await ctx.route(/^https?:\/\/(api\.lanyard\.rest|cdn\.discordapp\.com)\//, (r) => r.abort());
  await ctx.addInitScript(([gate, th]) => {
    try {
      if (!gate) localStorage.setItem('rk-age', String(Date.now()));
      localStorage.setItem('rk-theme', th);
    } catch (e) {}
  }, [!!cp.gate, theme]);
  const page = await ctx.newPage();
  const problems = [];
  await page.goto(cp.gate ? url + '&gate' : url, { waitUntil: 'load', timeout: 30000 });
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  for (const [kind, a, b] of cp.steps) {
    try {
      if (kind === 'wait') await page.waitForTimeout(a);
      else if (kind === 'unlock') await page.waitForFunction(() => !document.body.classList.contains('locked'), null, { timeout: 25000 });
      else if (kind === 'scroll') {
        const ok = await page.evaluate(([sel, f]) => {
          const el = document.querySelector(sel);
          if (!el) return false;
          const top = el.getBoundingClientRect().top + scrollY;
          scrollTo(0, top + Math.max(0, el.offsetHeight - innerHeight) * f);
          return true;
        }, [a, b]);
        if (!ok) problems.push(`MISSING ${a}`);
      } else if (kind === 'click') {
        await settle(page, cp);
        await page.waitForSelector(a, { state: 'visible', timeout: 5000 });
        // the nav slides in after unlock: wait until it is actually on screen
        if (a.startsWith('.nav')) await page.waitForFunction((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; }, a, { timeout: 5000 });
        await page.click(a, { timeout: 3000, force: true });
      }
      else if (kind === 'fill') await page.fill(a, b, { timeout: 3000 });
    } catch (e) {
      problems.push(`ACTION FAILED ${kind} ${a} (${String(e.message).slice(0, 90).replace(/\s+/g, ' ')})`);
    }
  }
  try { await settle(page, cp); } catch (e) { problems.push('OVERLAY still covering the page (loader/gate)'); }
  return { ctx, page, problems };
}

const hscroll = (page) => page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);

async function run(browser, cp, vp, theme) {
  const dir = join(outDir, safe(cp.id), `${vp[0]}x${vp[1]}`, theme);
  mkdirSync(dir, { recursive: true });
  const issues = [];
  const doMockup = async () => {
    const m = await openPage(browser, MOCKUP, cp, vp, theme);
    try {
      if (!mobile) await m.page.screenshot({ path: join(dir, 'mockup.png') });
      if (selfTest) {
        issues.push(...m.problems.map((p) => ['mockup', 'MOCKUP ' + p]));
        issues.push(...(await m.page.evaluate(scanSrc)).map((t) => ['mockup', t]));
        if (mobile) {
          const [sw, iw] = await hscroll(m.page);
          if (sw !== iw) issues.push(['mockup', `HSCROLL scrollWidth ${sw} != innerWidth ${iw}`]);
        }
      }
    } finally { await m.ctx.close(); }
  };
  const doApp = async () => {
    let a;
    try { a = await openPage(browser, APP, cp, vp, theme); }
    catch (e) { issues.push(['app', `APP LOAD FAILED ${e.message.split('\n')[0]}`]); return; }
    try {
      issues.push(...a.problems.map((t) => ['app', t]));
      if (!mobile) await a.page.screenshot({ path: join(dir, 'app.png') });
      issues.push(...(await a.page.evaluate(scanSrc)).map((t) => ['app', t]));
      if (mobile) {
        const [sw, iw] = await hscroll(a.page);
        if (sw !== iw) issues.push(['app', `HSCROLL scrollWidth ${sw} != innerWidth ${iw}`]);
      }
    } finally { await a.ctx.close(); }
  };
  if (selfTest) await doMockup();
  else if (mobile) await doApp();
  else await Promise.all([doMockup(), doApp()]);
  const kept = [], dropped = [];
  const vpStr = `${vp[0]}x${vp[1]}`;
  for (const t of [...new Set(issues.map((i) => i.join('\u0001')))]) {
    const [pg, text] = t.split('\u0001');
    (allowed(cp.id, vpStr, pg, text) ? dropped : kept).push(text);
  }
  return { checkpoint: cp.id, viewport: `${vp[0]}x${vp[1]}`, theme, issues: kept, allowed: dropped };
}

const browser = await chromium.launch();
const jobs = [];
for (const cp of selected) for (const vp of mobile ? MOBILE : DESKTOP) for (const th of themes) jobs.push([cp, vp, th]);
const results = new Array(jobs.length);
let next = 0;
const worker = async () => {
  while (next < jobs.length) {
    const i = next++;
    try { results[i] = await run(browser, ...jobs[i]); }
    catch (e) {
      results[i] = { checkpoint: jobs[i][0].id, viewport: `${jobs[i][1][0]}x${jobs[i][1][1]}`, theme: jobs[i][2], issues: [`RUN FAILED ${e.message.split('\n')[0]}`], allowed: [] };
    }
    const r = results[i];
    console.log(`${r.issues.length ? 'FAIL' : 'ok  '} ${r.checkpoint} ${r.viewport} ${r.theme}${r.issues.length ? ' (' + r.issues.length + ')' : ''}`);
    for (const s of r.issues.slice(0, 5)) console.log('       ' + s);
  }
};
await Promise.all([worker(), worker(), worker()]);
await browser.close();

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'report.json'), JSON.stringify(results, null, 2));
const bad = results.filter((r) => r.issues.length);
console.log(`\n${results.length} runs, ${bad.length} with issues, ${results.reduce((n, r) => n + r.issues.length, 0)} issues. Report: ${join(outDir, 'report.json')}`);
process.exit(bad.length ? 1 : 0);
