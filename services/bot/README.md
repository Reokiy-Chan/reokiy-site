# reokiy commissions bot

Sends the clients' DMs (status changes, her messages) and brings their replies back to the order thread.
It keeps no data: the site's queue (`dmq`) is the source of truth, so if the bot is down the DMs wait and go out when it returns.

## Contract (all POST, `Authorization: Bearer $BOT_SHARED_SECRET`, see `app/api/bot/*`)
| Route | Meaning |
|---|---|
| `/api/bot/dms` `{ max }` | takes the waiting DMs off the queue; also counts as a heartbeat |
| `/api/bot/failed` `{ clientId, text, orderId?, reason }` | Discord refused the DM: the order gets a "DM not delivered" event and the admin shows the count |
| `/api/bot/inbound` `{ clientId, text, orderId?, images? }` | a client wrote to the bot: one open order takes it, several answer `reason: "choose"` with the list, none answers `reason: "none"`, banned people get `reason: "banned"` and nothing is stored |
| `/api/bot/beat` | alive. The admin shows the bot online for 90 s after the last beat |

## Setup (once)
1. discord.com/developers → New Application. Bot tab: reset the token. **No privileged intents are needed** (DMs reach the bot without Message Content).
2. OAuth2 tab: add the redirect URLs listed in `.env.example`, and copy the client id and secret.
3. Invite the bot to the server (`bot` scope, permission to create invites is not needed; `guilds.join` is used through the site's OAuth, with the bot token).
4. Site (Vercel): `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `BOT_SHARED_SECRET` (24+ random characters).
5. VM: `git clone`, `cd services/bot && npm i`, create `/opt/reokiy-bot/.env` with `DISCORD_BOT_TOKEN`, `SITE_URL=https://commissions.reokiy.com`, `BOT_SHARED_SECRET` (the same), install `reokiy-bot.service`.
6. Check: the admin commissions sign must say `bot online` within a minute.

Not tested against real Discord yet: the web side of this contract is tested locally (see the notes in docs/superpowers/2026-12-20-panel-y-bot.md).

## Social alerts
Every minute the bot calls `/api/bot/watch`. The site looks at her accounts (Bluesky, Fansly, X through an RSS address), and what is new comes back to be sent to the channel chosen in the admin (commissions → social alerts). The bot needs **View Channel** and **Send Messages** in that channel. A new account only learns what is already posted, it never announces old posts.
