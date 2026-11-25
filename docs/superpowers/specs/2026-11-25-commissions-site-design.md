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
| The model | Options | avatar edit | checkboxes with a price each: SPS, toggles/outfit swap, physbones tuning, face tracking, GoGo Loco, Quest/Android version (the admin edits the list) |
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

## Still open

- The client's **order page** (status, payments, thread, files, redeem code) is not mocked yet. An earlier idea the owner liked: she acts on the order as it moves (kicks the queue number, stamps "paid", cranks the progress bar, pulls the cover off the preview, throws the code).
- Not mocked: the gallery by type, the TOS page, the public queue view, the waitlist when full, the admin area.
- Multi-model renderer support for the collab avatars.
- Prices, add-ons, copy and reviews in the mockup are placeholders.

Sources for the provider table: [discorder.tools](https://discorder.tools/blog/best-discord-bot-hosting/), [Render · Discord bots](https://render.com/hosting/discord-bots), [pethost.dev](https://pethost.dev/blog/always-on-hosting-no-cold-starts/), [Vercel Daemons docs](https://vercel.com/docs/daemons), [Vercel Daemons beta](https://vercel.com/changelog/vercel-daemons-is-now-in-public-beta), [PricingSaaS on Daemons billing](https://pricingsaas.com/news/article/vercel-adds-usage-based-daemons-billing-at-0-128-hour-active-cpu).
