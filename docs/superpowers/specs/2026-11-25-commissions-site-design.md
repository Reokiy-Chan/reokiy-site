# commissions.reokiy.com · design

Status: in progress · 2026-11-25. This doc covers the stack and goals; the visual design comes next.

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

## Next

- Visual design of the commissions site (directions, mockups).
- Then the full spec, a builder check, and the plan.

Sources for the provider table: [discorder.tools](https://discorder.tools/blog/best-discord-bot-hosting/), [Render · Discord bots](https://render.com/hosting/discord-bots), [pethost.dev](https://pethost.dev/blog/always-on-hosting-no-cold-starts/), [Vercel Daemons docs](https://vercel.com/docs/daemons), [Vercel Daemons beta](https://vercel.com/changelog/vercel-daemons-is-now-in-public-beta), [PricingSaaS on Daemons billing](https://pricingsaas.com/news/article/vercel-adds-usage-based-daemons-billing-at-0-128-hour-active-cpu).
