# commissions.reokiy.com · design

Status: approved mockup · 2026-11-25. Stack, goals and the visual design of the landing page are settled; the open items are listed at the end.

## Why

The owner: on this separate site, the process, the payment, satisfied clients and how it all works are explained in much more detail. On the main site the shop counter is a quick gag. This is where someone decides to spend money.

## Goals (all three, owner)

1. **Trust to order.** Someone unsure understands the process, the payment and the guarantees, and orders.
2. **Less work for the owner.** She stops repeating the same answers by DM and runs everything from the admin.
3. **Looks pro.** It reads like a serious creator: past work, reviews, clear prices.

## Main site change

On reokiy.com, "request a slot" opens `https://commissions.reokiy.com/?type=<photo|edit|video>` synchronously in a new tab, with no popup. The mascot plays the "hands you the ticket" act, as in `#links`. `CommissionPopup` is deleted. Nothing real depended on it: `submitCommission` is a mock returning "not yet".

## Content (owner)

- How it works: the process step by step.
- Payment: how and when you pay.
- Reviews ("satisfied clients").
- Gallery of past commissions, by type.
- FAQ.
- Terms (TOS): rules, refunds, allowed use, 18+.
- Add-ons with extra prices (rush, extra photos, and so on).
- The order form, plus each client's order page.

Language: English only, same voice as the main site (lowercase, ♡ sparingly, no em dashes).

## Decisions

| Topic | Decision |
|---|---|
| Where it lives | Same Next.js project, served by subdomain (host-based routing). Shares login, admin, styles and data. |
| Data | The existing Upstash Redis. |
| Login | Discord OAuth for clients. Build the real login once, behind the `discordLoginUrl()` / session interface that already exists as a mock in `app/(site)/lib/backend.ts`. Raffles use it too. The session is shared across `reokiy.com` and `commissions.reokiy.com`. |
| Server membership | On login the client is added to the owner's Discord server (`guilds.join`, with consent on the Discord screen), so the bot can DM them. |
| Order flow | B: the request is stored, the client gets an order number and an order page with its status. |
| Statuses | Editable in the admin: the owner creates and orders the steps. Each order moves through them. |
| Payment | Manual, outside the site (PayPal, Ko-fi, bank transfer). The owner marks "paid" in the admin and the client sees it on the order. |
| References | Image uploads on the order, stored privately in Vercel Blob. The owner sees them in the admin. |
| Notifications | Every status change or owner message reaches the client three ways: on the order page, by Web Push (the existing VAPID setup), and by a DM from the Discord bot. A failed DM shows in the admin ("DM not delivered"). |
| Conversation | A two-way thread per order. Owner messages go to the order page and to the client's DMs. Client replies to the bot's DM land in the order thread. |
| Capacity | A limit on active orders: when full, the site closes itself and opens a waitlist. The owner can also open or close it by hand. A public, anonymous queue view shows in progress, queued and an estimated time. |
| Reviews | Both: clients leave a review with stars from a delivered order (the owner approves it before it shows), and the owner can add older reviews by hand in the admin. |
| Pricing | Both ways, chosen per commission type in the admin: **fixed** (type price plus the add-ons picked; the client sees the total when ordering, and the owner can adjust it) or **quote** (the client describes it, the owner sends a price, the client accepts). |
| Intake | Orders enter the queue directly while there is room. The owner can **ban** a client temporarily (until a date) or permanently. A banned client cannot order. Reuse the raffle blacklist pattern. |
| Delivery | The final link goes out as a **redeem code** from the existing codes system: the owner creates a code whose reward is the delivery link, and the client gets it on the order page and by DM, then redeems it. |
| Data retention | Keep everything; nothing is deleted automatically (owner). |
| Age gate | The same 18+ gate as reokiy.com. The acceptance is a cookie on `.reokiy.com`, so accepting on either site counts for both. |
| Order form | The fields are editable per type in the admin (text, choice, date, file upload, checkbox). The 18+ confirmation is always present. |
| Queue estimate | Configurable in the admin: either automatic (the average time of recent orders of that type × the orders ahead) or a manual time per type. |
| Mascot | Present as the shopkeeper: she guides the process and reacts to your order, in the same style as reokiy.com. The details come in the visual design. |
| Admin | A new commissions area in the existing admin console: orders, statuses, messages, payments, reviews, capacity, gallery, FAQ, TOS and add-ons. |

## Bot host (owner decision)

The bot runs on the owner's own **Arch Linux virtual machine**, a cloud server that is on 24/7. It is free, with no provider terms to break.

- It runs as a `systemd` service with `Restart=always`, so it comes back after crashes and reboots.
- It only makes **outbound** connections: the Discord gateway (a WebSocket) and HTTPS calls to the site's internal API, authenticated with a shared secret. No inbound ports or tunnel are needed.
- **When the VM is off**, the site keeps working:
  - orders, statuses and messages still land on the order page and in Web Push;
  - outgoing DMs wait in a Redis queue, and the bot sends them when it reconnects;
  - the admin shows "bot offline".
- The bot code lives in this repo (`services/bot/`) and is deployed to the VM with a small script, so moving it to another host later is easy.

Rejected:
- InstaBox: its terms forbid scheduled pings that keep a free sandbox awake, and the free plan is not meant for production.
- Paid providers: the owner does not want to pay.

## Researched alternatives (for reference)

Reading arbitrary DMs needs a process connected to Discord's gateway 24/7. Vercel Functions cannot do that. The owner wants a Vercel-like provider for this and for any future always-on backend.

| Option | What it is | Cost (as reported, verify) | Trade-off |
|---|---|---|---|
| **Railway** | Git-push deploys, dashboard, env vars, logs: the closest to Vercel's experience | Hobby about $5/mo, usage-based; a small always-on bot about $5–10/mo | The easiest; usage billing needs watching |
| **Fly.io** | Containers ("machines") billed per second, many regions | A 256 MB machine about $2/mo | The cheapest; Docker and CLI are heavier |
| **Render** | Background worker service | Paid workers from about $7/mo; free instances sleep | Stable, simple, a bit pricier |
| **Vercel Daemons** | Always-on workers inside Vercel, public beta | Reported $0.128/h of active CPU (unverified) | Same platform; beta, production only, cost unclear |
| **Koyeb** | Serverless containers | Free instance sleeps; Pro plan has a fixed fee | Not a fit for a cheap always-on bot |

Shape whatever the provider: the bot is a small service in this repo (for example `services/bot/`). It talks to the Next app through an internal API protected by a shared secret, so the provider can change later without touching the site.

Fallback that needs no provider: every bot DM carries a "reply" button that opens a text box in Discord (HTTP interactions run on Vercel). The cost: clients cannot type freely to the bot.

## Visual design (owner approved the mockup, 2026-11-25)

**Source of truth:** the lab mockup at `app/(lab)/lab/commissions/studio/` (`page.tsx`, `cine.tsx`, `cine2.tsx` and their CSS), served at `/lab/commissions/studio`. It uses the real mascot renderer, poses and bubble. If this text and the mockup disagree, the mockup wins.

### Approaches tried

| Round | Direction | Outcome |
|---|---|---|
| 1 | Static directions A and B ("Line") | Rejected: generic, did not inherit reokiy.com's palette |
| 2 | Three concepts (shop, guide, studio) | "studio" chosen, with bits of "work" |
| 3 | Studio as a cartoon room full of props | Rejected: cluttered, "basic", desk felt empty and meaningless |
| 4 | Cinematic (references: moonshot.ai, nousresearch.com, perplexity.ai/hub, phycode.site) | Approved after the changes below |

### Principles (owner)

- **The wow comes from the mascot and how she acts on the page.** She touches, kicks, stamps, fills in and throws the real UI, and the page reacts. Atmosphere is support, never the point.
- Few things on screen, each with a lot of atmosphere. Huge type, lots of air.
- The palette, fonts and tokens of reokiy.com (`base.css`), in both themes.
- The **collab avatars are animated 3D models** rendered like the mascot, never drawings or particle clouds. Until their GLBs exist, a dashed 3D capsule stands in. Showing them needs the renderer to draw more than one model.

### Page, top to bottom

| Section | What it is | What she does |
|---|---|---|
| Top bar | The same pill as reokiy.com's nav: logo, links, current section lit, theme toggle, glide on click | |
| Hero | Her bust backlit by an eclipse whose bright edge follows the cursor; "an avatar / like mine?" flank her; photo strips drift far behind; a prompt box ("tell me your idea") with type chips | She peeks and talks; the prompt leads to the products |
| Made here | One full scene per collab (two): the 3D model scans in as you reach it, name, details, photos, "bring them along" | The chosen one is born at the end of the process and follows you down the page |
| How it works | One pinned shot from midnight to dawn (stars, setting moon, rising sun, hills); a giant word per step (ask, wait, pay, make, approve, yours) crosses behind her; an example ticket fills in; a timeline rail | One pose and line per step; at "yours" the chosen avatar appears next to her |
| Products | Stacked, one block per type (no tabs), with an index at the top: photo carousel and price tag, pitch, you get / i need from you / how it goes, good for, extras with a live total, request button | She peeks from behind each product's photo |
| Ordering | **The real configurator** (type, your idea, references, extras and timing, send), with the order summary and total live. Pinned: as you scroll she fills it in (picks the type, types the idea, tosses references in, pokes the extras, slams "sign in with discord and send", confetti and the order number). "skip, let me do it" gives you the same form | Every step is a physical action on the form |
| Reviews | A constellation of client avatars orbiting a big quote; the client's photo blurs in behind; arrows and keys, a counter, drag to spin, "leave yours" | She reads them and blushes |
| Ask me | She answers in big typed text. Chips for common questions, or free text matched by keywords; anything else sends you to DM her through the bot | Pose per answer |
| Footer | "ready when you are" with the request button, link columns, live status, the fine print, a giant "reokiy" wordmark | She stands on the wordmark; headpats |

The configurator in the mockup is the real component (`Configurator` in `cine2.tsx`): the same UI is the order flow on the site, with the fields per type coming from the admin.

## Builder calls (settled by the designer after the builder check; the owner can override)

| Topic | Call |
|---|---|
| Session across hosts | One Discord OAuth callback on `reokiy.com`. In production the session cookie (signed, httpOnly) is set on `.reokiy.com`; on localhost and Vercel previews it is host-only, so both sites work in dev without the parent domain. |
| Declined `guilds.join` or closed DMs | Login still works. The client gets updates on the order page and by Web Push; the admin shows "DM not delivered". |
| Per-client push | A new subscription store keyed by Discord ID, with its own service worker on the commissions origin. The VAPID keys are shared with the existing Fansly push. |
| Delivery code | Bound to the client's Discord ID and single use: only that client can redeem it, from the order page. The DM carries the code but it is useless to anyone else. |
| DM replies to the bot | One active order: the reply goes to it. Several: the bot asks which, with buttons. Non-clients and banned users get a short auto-reply and nothing is stored. Images in a DM are attached to the thread. |
| Capacity | In the admin, each status is flagged "counts as active" and/or "finished". Quotes waiting for acceptance do not count. The last slot is claimed atomically in Redis. The waitlist is first in, first out, and everyone on it is notified when the shop opens. The automatic estimate uses the time from order to the first "finished" status. |
| Money | Euros, stored as integer cents. Two payments per order, the deposit and the rest, each marked paid in the admin. A quote has the states sent, accepted and declined; when the owner adjusts a fixed price, the client sees the new total on the order. A refund is a note plus a status. |
| References | Images only (jpg, png, webp), up to 10 MB each and 8 per order. They are served through an authenticated route, so only the client and the admin can see them. |
| Reviews | One per delivered order, editable until approved. The Discord name and avatar show publicly only if the client ticks "show my name and avatar"; otherwise the review is anonymous. A photo shows only if the client attaches one with that review. |
| Admin | A new "commissions" permission in the existing permission system. Only holders see orders, threads and files. |

## Configurator (owner, 2026-11-25)

The order form clients use. The landing page shows the same component with her filling it in.

**Entry**
- The client signs in with Discord **before starting**. The draft is saved to their account and resumes on any device. Abandoned drafts show in the admin (designer call).
- Gates before the first step (designer calls):
  - banned: a message with the end date, or "permanent";
  - at the **per-client active-order limit** (set in the admin): sent to their current order;
  - shop full or closed: they join the **waitlist** instead.

**Steps (hybrid)**
- Fixed: **type → [custom steps] → references → extras and date → send**.
- Per type, the owner adds one or more custom steps in the admin, each with its own fields (text, choice, date, file, checkbox). The 18+ confirmation is always on the send step.
- Her gags run on the fixed steps. On custom steps she reacts by field kind: reads text, looks at the picked choice, takes the file (designer call).

**Order fields (owner, 2026-11-25)**

They come as per-type custom steps (photo set, video, avatar edit), plus a "rights" block that every type shares on the send step. All of them are editable in the admin.

| Group | Field | Types | Notes |
|---|---|---|---|
| The shoot | Quantity | photo, video | number of photos or seconds of video; the base price includes some, and each extra unit has a price |
| The shoot | Format | photo, video | 16:9, 9:16, 4:5, 1:1; "4K" is an extra |
| The shoot | Avatar | photo, video | who appears: Reokiy and/or the family (Airi, Mira, Noa, Yuki, Rin, Hana), several allowed, plus the client's own avatar (VRChat avatar link) |
| The shoot | World | photo, video | VRChat world link (shown as a card) or "let her choose" |
| The shoot | Live session | photo, video | optional; pick a time slot to shoot together in VRChat, in the client's timezone |
| The model | Base model | avatar edit | **required**, and it must be a Booth link (validated and shown as a Booth card with photo, ID and price) |
| The model | Options | avatar edit | checkboxes with a price each: SPS, toggles/outfit swap, physbones tuning, face tracking (the admin edits the list). GoGo Loco and Quest/Android were removed (owner) |
| The model | Assets | avatar edit | Booth products to add (outfits, props): pasted as Booth links, shown as cards, each one's price added to the total automatically (see "Round 2") |
| The model | Avatar files | avatar edit | a link (drive, mega) or an upload of the unitypackage, plus "what to change" |
| Rights | Usage | all | personal / posting on socials / commercial (commercial has a surcharge) |
| Rights | Gallery permission | all | can she post it in her gallery: yes / after 30 days / never (never has a surcharge) |
| Rights | Credit | all | the client's handle to credit them when she posts it |
| Rights | Gift | all | for someone else: their Discord and a message; the delivery goes to them |
| Rights | License | avatar edit | **a license for the models must be written** (owner). Draft tiers: personal (wear it, no redistribution), creator (also streams, content and paid content), commercial (anything except reselling the files). The legal text is still to be written; the order shows the tier and links the license page. |

**Price**
- Fixed-price types show the total live, extras included.
- Quote types show no total. The order waits as "waiting for a price" and takes no slot; when the client accepts the price it takes a slot, or joins the waitlist if full (designer call).
- **Discount codes:** a new reward kind in the existing codes system (€X or X% off commissions), entered on the send step.
- A "need it by" date earlier than the current estimate shows a warning and suggests the rush extra (designer call).

**After sending**
- The client can **edit fields and references while the order is "new"**; once the owner moves it, it is fixed and changes go through the thread.
- The client can **cancel it themselves before the deposit is paid**. After that, they ask in the thread and the owner decides by the TOS.

## Order page (owner, 2026-11-25)

The client's order, shown as a **popup** (owner) over the commissions site. It pops out of the order pill in the nav ("#0043", with a badge for unread changes), like reokiy.com's popups. They come back to it many times, so it is practical first. Layout (mockup `studio/orderpop.tsx`): a stage on top where she walks along the status line and acts, and below it the configurator's panel language: a rail (payments, chat, your order, preview, your files), the active panel, and the order summary.

**Her act:** when something changed since the client's last visit, she performs it once on arrival, and several changes play one after another. With no news she stays calm in her spot. Acts: kicks the queue number down, stamps "paid" on the payment, brings a new message in, pulls the cover off the preview, throws the redeem code.

**Contents, top to bottom (designer calls on layout):**
1. Her, the order number, type, status and estimate.
2. The status timeline (the owner's statuses from the admin).
3. **Payments:** the deposit and the rest, with the payment methods set in the admin (name, link or handle, note). Each shows the amount and the order number as the reference, plus "i've paid", which notifies the owner to check and mark it.
4. **Conversation:** the thread, the same one that reaches the client by DM.
5. **Their order:** fields and references, editable while "new"; the cancel button while the deposit is unpaid.
6. **Preview:** the owner uploads it in the admin. Images get the owner's **watermark** and lower quality on the server. Videos stream at low resolution with the watermark on top and no download (designer call). "love it" or "changes". **Rounds are counted**: from the third, a change round costs an extra price set per type in the admin, which the client accepts before sending it.
7. **Delivery:** the redeem code (bound to their account), then the review form.

## Round 2 (owner, 2026-11-25)

Changes after the owner reviewed the configurator and the order popup. The mockup has them (commits `364b4a0`, `a68b26e`, `70549f4`).

**Configurator**
- **Steps lock and unlock** in the rail as they become possible:
  - nothing after "type" until a type is picked;
  - nothing after "your idea" until it has text;
  - for an avatar edit, nothing after "the model" until the base model is a valid Booth link.

  Locked steps show a lock, and unlocking pops. Unlocked steps are clickable. "next" stays disabled while the next step is locked.
- **Links in the idea are recognized as you type** and shown as cards.
  - Avatar edit: Booth links move to the assets of "the model" step on their own, tagged "goes to the model step".
  - Photo and video: they show as "outfit / props".
- **Assets** (avatar edit, in "the model"): Booth product links, one card each, removable. Each asset's price goes into the total as its own line.
  - Booth prices are in yen. The server reads the item's public data and converts it with a JPY to EUR rate set in the admin, rounded up to the euro (designer call).
  - An item whose price can't be read counts as €0 and is flagged for the owner.
- **"Skip the line"** replaces "rush, 48 h" and "rush, 1 week": the order goes first among the orders that haven't started.
  - It has a price per type.
  - Several skip-the-line orders keep their order among themselves (designer call).
  - The "need it by" warning now suggests skip the line.
- **License vs usage:** each question appears once.
  - Avatar edit: asks for the license tier in "the model" and doesn't ask "what's it for" on send.
  - Photo and video: ask usage on send.
- The landing page demo shows:
  - the steps as a list on the left, with the current one open, its caption and progress;
  - a hand that points at each field as she fills it in;
  - a "next" button that gets pressed.

**Order popup**
- The body is **the configurator's own shell**: the same rail (payments, chat, your order, preview, your files), panes and summary.
- **"your order"** shows every step of the configurator stacked, with the same controls. Editable while the order is "new", read-only after that.
- The summary is the configurator's, plus:
  - the lines the order picked up later (a discount code, an extra change round);
  - "paid" and "due now".

  The deposit and the rest are each **half of the real total**.

## Admin commissions area (designer calls, 2026-11-25)

A new room for the **commissions** key in the admin console (direction E, "broadcast console"). Today that key is locked as "soon". Only accounts with the new **commissions** permission see it. The main session mocks the visual design and the owner approves it before it gets built.

**1. The board** (the room's home)
- **The shop sign:** OPEN / CLOSED, slots used out of the capacity, the waitlist count, and the bot state (online or offline, DMs waiting). The owner can flip it by hand, and it closes by itself when full.
- **A kanban** with one column per status, in the owner's order. Each card shows:
  - the order number, and the client's Discord avatar and name;
  - the type, the total and what's paid;
  - Booth tags (base model and assets);
  - "need it by" or skip the line;
  - unread messages;
  - "DM not delivered" if the last DM failed.
- To move an order, drag its card to another column or press its **next step** button. The client gets notified with that status's text: on the order page, by push, and by DM in phase 2.
- Filters: type, unpaid, waiting for a price, unread, orders left behind by banned clients.

**2. The order** (opens from a card, in the same room)
- **The client's order**, shown with the configurator's own step bodies (`StepBody`) and editable by the owner, plus the references at full size.
- **Price:**
  - fixed types show the computed total, and the owner can adjust it with a reason;
  - quote types get a price field and "send quote", with the states sent, accepted, declined.
- **Payments:** the deposit and the rest, each with "mark paid", the method and the date. The client's "i've paid" notices show up here first.
- **Thread:** the same conversation the client sees. The owner writes, attaches images, and sees for each message whether the DM was delivered.
- **Preview:**
  - images: the server lowers the quality and applies the watermark (the logo scattered, with a seeded pattern per round);
  - video: streams at low resolution with the watermark on top.

  Rounds are counted. From the third, the client is asked to accept the extra round's price.
- **Delivery:** the owner pastes the delivery link. The system creates a single-use redeem code bound to the client's Discord ID and sends it.
- **Client box:** past orders, a private note, ban (until a date or permanent), and their active orders out of the per-client limit.
- **Cancel or refund:** a status plus a note.

**3. Shop settings**
- **Statuses:** for each one:
  - name, order and the text the client sees;
  - the act she plays on the order page (kick, stamp, mail, push, curtain, throw);
  - the flags "counts as active" and "finished".
- **Types:** for each one:
  - name, pricing mode (fixed or quote) and base price;
  - quantity: unit, how many are included, step, max and price per step;
  - extras with their prices (skip the line among them) and the price of an extra change round;
  - the **custom steps** and their fields. The kinds are text, choice, multi-choice, number, date, link, file and checkbox; a link can be restricted, for example "booth only". Each field can have a price.
- **Rights:**
  - usage options and their surcharges;
  - gallery options and their surcharges;
  - the license tiers (name, short text, link to the license page).
- **Capacity:**
  - max active orders and the per-client active limit;
  - auto close when full, and manual open/close;
  - the queue estimate: automatic, or a manual time per type.
- **Payment methods:** name, link or handle, note.
- **Booth:** the JPY to EUR rate.

**4. Content**
- Reviews: approve, hide, add by hand.
- The gallery: items per type, picked from delivered orders whose client allowed it, or uploaded.
- FAQ: question, answer, and keywords for "ask me".
- The TOS and the license text, in markdown.

**5. People waiting**
- The waitlist: first in, first out, with "notify all" when the shop opens.
- Abandoned drafts: client, type, last step, age.

**Discount codes** are made in the existing **rewards** room, as a new reward kind "commission discount": €X or X% off, optionally limited to one type. The client enters it on the send step.

## Pages not mocked yet (designer calls)

| Page | Phase | What it is |
|---|---|---|
| Closed / full gate | 1 | Shown instead of the configurator when the shop is closed or full: the sign flipped to CLOSED, why, an estimate of when it opens, and "join the waitlist" (Discord login). Her pose: hanging the sign. Banned clients and clients at their limit get their own message here (see "Entry"). |
| Waitlist | 1, inside the gate | Your place, "we'll dm you when it opens", and "leave the waitlist". |
| TOS | 1 | One long page from the admin's markdown, with an index. The send step's checkbox links to it. The license text is a section of it with its own anchor. |
| Public queue | 3 | Anonymous: one row per active order (type, status, "#3 in line"), the estimate per type and the OPEN/CLOSED sign. If you're signed in, your own order is highlighted. |
| Gallery | 3 | By type: a masonry of delivered work the clients allowed, each with its type and date. Clicking opens it large, with the review if there is one. |

## Phase 1 scope (of the 3 phases)

**In phase 1:**
- The site for the client:
  - the landing page, built from the mockup;
  - the configurator, with real drafts and sending;
  - the gates;
  - the order popup: payments, thread, your order, preview and files;
  - the TOS page.
- The admin room: board, order, shop settings and people waiting. Content limited to FAQ and TOS.
- Discount codes.
- Discord login for real.
- Notifications on the order page and by Web Push.
- References and previews in private Blob.
- The change on the main site.

**Phase 2:** the Discord bot, DMs, DM replies going into the thread, "DM not delivered" and "bot offline".

**Phase 3:** reviews, the gallery, the public queue, polish.

## Still open

- Mockups still to make: the admin room (before building it), the closed/full gate, the TOS page. The gallery and public queue wait for phase 3.
- The license text for the models (owner writes it).
- Open questions for the owner: the JPY to EUR rate (set by hand or updated from a source); whether skip the line has a limit of orders at once.
- Multi-model renderer support for the collab avatars.
- Prices, add-ons, copy and reviews in the mockup are placeholders.

Sources for the provider table: [discorder.tools](https://discorder.tools/blog/best-discord-bot-hosting/), [Render · Discord bots](https://render.com/hosting/discord-bots), [pethost.dev](https://pethost.dev/blog/always-on-hosting-no-cold-starts/), [Vercel Daemons docs](https://vercel.com/docs/daemons), [Vercel Daemons beta](https://vercel.com/changelog/vercel-daemons-is-now-in-public-beta), [PricingSaaS on Daemons billing](https://pricingsaas.com/news/article/vercel-adds-usage-based-daemons-billing-at-0-128-hour-active-cpu).
