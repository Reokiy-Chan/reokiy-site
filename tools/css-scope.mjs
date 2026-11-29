// Fails if a selector in app/(site)/styles/sections/<name>.css does not start with #<name>.
// Popups: popup.css may also use #pRaffle, #pRedeem, #pComm. @keyframes names must start with <name>-.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'app/(site)/styles/sections';
if (!existsSync(dir)) {
  console.log(`css-scope: ${dir} does not exist yet, nothing to check`);
  process.exit(0);
}

const POPUP_IDS = ['pRaffle', 'pRedeem', 'pComm'];
const errors = [];

// Strip comments and string-free blocks into a flat list of {selector, atKeyframes}.
function walk(css, name, file) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  const parse = (end, inKeyframes) => {
    while (i < end) {
      // read prelude up to { or ; or }
      let j = i;
      while (j < end && css[j] !== '{' && css[j] !== ';' && css[j] !== '}') j++;
      const prelude = css.slice(i, j).trim();
      if (j >= end || css[j] === '}') { i = j + 1; return; }
      if (css[j] === ';') { i = j + 1; continue; }
      // css[j] === '{' : find matching close
      let depth = 1, k = j + 1;
      while (k < css.length && depth) { if (css[k] === '{') depth++; else if (css[k] === '}') depth--; k++; }
      const bodyStart = j + 1, bodyEnd = k - 1;
      if (/^@keyframes\b/i.test(prelude) || /^@-\w+-keyframes\b/i.test(prelude)) {
        const kf = prelude.split(/\s+/)[1] || '';
        if (!kf.startsWith(name + '-')) errors.push(`${file}: @keyframes "${kf}" must start with "${name}-"`);
      } else if (prelude.startsWith('@')) {
        // @media / @supports / @layer: check the rules inside
        const saved = i;
        i = bodyStart;
        parse(bodyEnd, false);
        i = saved;
      } else if (!inKeyframes && prelude) {
        for (const part of splitTop(prelude)) {
          const sel = part.trim();
          if (!allowed(sel, name)) errors.push(`${file}: selector "${sel}" must start with #${name}`);
        }
      }
      i = k;
    }
  };
  parse(css.length, false);
}

function splitTop(s) {
  const out = []; let d = 0, cur = '';
  for (const c of s) {
    if (c === '(' || c === '[') d++;
    if (c === ')' || c === ']') d--;
    if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

function allowed(sel, name) {
  const ids = name === 'popup' ? [name, ...POPUP_IDS] : [name];
  return ids.some((id) => new RegExp(`^#${id}(?![\\w-])`).test(sel));
}

for (const f of readdirSync(dir).filter((f) => f.endsWith('.css'))) {
  const name = f.slice(0, -4);
  walk(readFileSync(join(dir, f), 'utf8'), name, join(dir, f));
}

// the popup's lazy minigame chunk lives next to its code but follows the same rule
for (const [file, name] of [['app/(site)/redeem/redeem.css', 'pRedeem']]) {
  if (existsSync(file)) walk(readFileSync(file, 'utf8'), name, file);
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`css-scope: ${errors.length} violation(s)`);
  process.exit(1);
}
console.log('css-scope: ok');
