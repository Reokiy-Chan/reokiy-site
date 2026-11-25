# Handoff · reokiy web · 2026-11-25

Everything still pending, written so a fresh session can pick it up without the old conversation. Read this first, then the docs it points to.

## Rules (owner, binding)

**Agents and reviews**
- Subagents: **sonnet only, never opus, at most 2 at once**. Otherwise the work happens in the session itself.
- **Design mockups are made by the main session, never by a subagent.**
- **Review every 2 tasks** when executing a plan.

**Safety**
- `.env.local` holds **production** Upstash Redis credentials. Never write to production Redis from local.
- **Never run `npm run dev`.** Use only the file-mode servers:
  - `npm run dev:safe` on :3475, which is `.claude/launch.json` config `linktree-filemode` (start it with preview_start);
  - `npm run prod:safe` on :3476.
- The repo `Reokiy-Chan/Reokiy-Linktree` is **public**. Never commit `.superpowers/`.
- Branch `portfolio-redesign` stays **local**. Never push.

**Browser tests**
- Write as few as possible.
- One browser and one reused tab per script, using the GPU (`.superpowers/lib/browser.mjs`: `open()` / `reopen()`, d3d11 flags; the RTX 4070 SUPER works in headless).
- Run them in parallel (2–3) and fail fast.

**Design**
- **The wow comes from the mascot acting on real page elements**, and the page reacts.
- The collab avatars are **animated 3D models** like the mascot, never drawings or dots.
- Both themes, the tokens from `app/(site)/styles/base.css`, and the `reokiy-design` skill.

**Copy and code**
- Copy: lowercase English, ♡ sparingly, no em dashes, no emoji icons.
- CSS scope: every selector starts with `#<section-id>` and keyframes are prefixed `<id>-`. Lab CSS is scoped under `.ck`, with `ck-` keyframes.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## 1. Mascot polish plan (main site) · in progress

- Plan: `docs/superpowers/plans/2026-11-25-mascot-polish.md`
- Spec: `docs/superpowers/specs/2026-11-25-mascot-polish-design.md`
- Ledger and briefs, git-ignored: `.superpowers/sdd/2026-11-25-mascot-polish/progress.md` (read it before resuming; resume with the subagent-driven-development skill).

| Task | State |
|---|---|
| 1 Canvas lives in the shown slot | Done: `ce04a38`. Concerns go to T3 and T4: intro slots stay on the fixed layer; the canvas sits at z 1 inside `.m`; the bleed may add bottom scroll. |
| 2 Travel between slots | Committed as `edeffee`, but **`.superpowers/mascot-role/links.mjs` fails v2 even when run alone**: hover bubble null, pose sitWave, data-reach count 0. A sonnet subagent was on fix round 1 (baseline check with `ce04a38`'s stage.ts, then fix), expected commit `fix(mascot): links hover reacts after travel`. **If the conversation is gone, check `git log` and `git status`.** If `app/(site)/mascot/stage.ts` shows as modified, the baseline swap was left in place: restore it with `git checkout -- "app/(site)/mascot/stage.ts"` and redo the fix. |
| Review of 1+2 | Pending, after the links fix. |
| 3 Bigger slots, soft edges (`fade`) | Pending |
| 4 Gate → loader → hero continuity | Pending |
| 5 Music sleep on the platter | Pending |
| 6 Knock gag with the model (slot `kn`, pose `knockScreen`) | Pending |
| 7 Nav swing (`nv`, `hangNav`, `dropFall`) | Pending |
| 8 Full check and screenshots | Pending |
| Final review and fix wave | Pending |

Also pending here:
- Convert `fallbacks.mjs` (9 browser launches) and `links.mjs` to `lib/browser.mjs`: one browser each, GPU.
- Parked minors from the earlier mascot-role plan:
  - the won-marking test needs a mock seam;
  - the page can scroll behind a dialog;
  - hover direction in `#links`;
  - Music does not re-check `mascotOn` when the model loads late.
- The earlier dev server on :3475 got stuck in a Fast Refresh reload loop (about 67 reloads in 15 s). Restarting it fixed it. If tests die in boot (`#gyes` timeout), restart the server first.

## 2. commissions.reokiy.com · planning (nothing is built yet)

**Spec:** `docs/superpowers/specs/2026-11-25-commissions-site-design.md`. It holds the stack, goals, decisions, bot host, visual design, the builder calls, the configurator and the order page.

**Visual source of truth:** the lab mockup at `app/(lab)/lab/commissions/studio/`, served at `localhost:3475/lab/commissions/studio`. The order popup opens with `?order`.
- `page.tsx`: wires the sections.
- `cine.tsx` / `cine.css`: top bar, hero, models, the midnight-to-dawn process, reviews constellation, ask me, 3D model slot.
- `cine2.tsx` / `cine2.css`: products (stacked), the real `Configurator` filled in by her, footer.
- `orderpop.tsx` / `orderpop.css`: the order page as a popup.
- `kit.tsx` / `kit.css`: Shell, hooks, shared data.
- `scenes.tsx` / `scenes.css` / `studio.css`: older pieces; only `Pat` and some class names are still used. Beware class collisions with the new code: `.flip`, `.stars`, `.ticket`, `.stage` already bit us.
- Older alternatives: `guide/`, `work/`.

**The lab mockup is untracked (not committed).** It only exists on disk. Commit it if it should survive.

**Done:**
- The owner approved the landing mockup.
- The builder check ran; the designer's answers to it are in the spec ("Builder calls").
- Configurator planned.
- Order page planned and turned into a popup.

**Waiting on the owner:** approval of the order popup mockup. It was just shown, with no answer yet.

**Still to plan, in this order:**
1. **The admin commissions area**, inside the existing admin console (`docs/superpowers/specs`, admin redesign "direction E broadcast console"). It covers:
   - orders and statuses (custom statuses with the flags "counts as active" and "finished");
   - payments marked paid and payment methods;
   - per-type steps and fields (hybrid configurator);
   - extras, the price per extra change round, the per-client active-order limit;
   - bans, capacity, open/close and the waitlist;
   - the queue estimate (automatic or manual);
   - reviews with approval plus manual entry, gallery, FAQ, TOS;
   - discount codes (a new reward kind in the codes system);
   - preview upload with watermark, the delivery code bound to the client;
   - the conversation, and "DM not delivered" / "bot offline" states;
   - abandoned drafts.
2. **Not mocked yet:** gallery by type, TOS page, public queue view, waitlist when full.
3. **Main-site change:** "request a slot" opens `https://commissions.reokiy.com/?type=<photo|edit|video>` in a new tab, synchronously. The mascot plays a "hands you the ticket" act, and `CommissionPopup` is deleted.
4. **Phasing:** asked, not answered. The designer recommends 3 phases:
   - (1) landing, configurator, orders, order popup and admin, with web and push notifications only;
   - (2) the Discord bot (`services/bot/` on the owner's Arch VM, systemd), with DMs and the two-way thread;
   - (3) reviews, gallery, public queue, polish.
5. **Asked, not answered:** does the Discord application already exist (bot, client ID/secret, guild ID)?
6. Then write the implementation plan (writing-plans skill) and execute it.

**Known technical needs:**
- Multi-model renderer support for the collab avatars once their GLBs exist.
- Discord OAuth for real, behind the existing mock `discordLoginUrl()` / `getRaffleSession()` in `app/(site)/lib/backend.ts`, shared with raffles. Cookie on `.reokiy.com` in production, host-only in dev.
- Per-client Web Push, reusing the existing VAPID keys.
- Private Vercel Blob for references and previews.

## 3. Later (owner's queue)

- **Optimization pass in Chrome and Firefox**, "keeping everything exactly as it is". Playwright Firefox is installed. Includes the prod build deferred from mascot-role Task 8: stop dev first, because they share `.next`.
- **Redesign `#collabs` and `#journey`** on the main site.

## Useful hooks and facts

- Dev hooks in the browser: `window.__mascotLoad`, `__setPose`, `__pose`, `__say`.
- One mascot canvas `#mascot3d`, driven by `app/(site)/mascot/stage.ts`:
  - `pick()` chooses the slot with the largest visible area and skips `data-away` slots;
  - `data-shot` is one of full, bust, face, legs, glass;
  - poses are the `Pose` union in `app/(site)/mascot/director.ts`.
- Lab mockups reuse the real `MascotLayer`, `MascotSlot`, `setPose` and `say`.
