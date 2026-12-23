# reokiy commissions bot

Sends the clients' DMs (status changes, her messages) and brings their replies back to the order thread.
It keeps no data: the site's queue (`dmq`) is the source of truth, so if the bot is down the DMs wait and go out when it returns.

## Contract (all POST over HTTPS, see `app/api/bot/*`)

Each request is signed with HMAC-SHA256 using `BOT_SHARED_SECRET`. The signature covers the method, path, timestamp, random nonce and exact JSON body, separated by newlines. The bot sends these in `X-Bot-Signature`, `X-Bot-Timestamp` (Unix milliseconds) and `X-Bot-Nonce` (16 random bytes in hex). The site rejects expired signatures and reused nonces. TLS encrypts requests and responses. Keep the shared secret in the two hosts' environment variables and deploy the site and bot together when switching from the previous bearer-token contract.
| Route | Meaning |
|---|---|
| `/api/bot/dms` `{ max }` | takes the waiting DMs off the queue; also counts as a heartbeat |
| `/api/bot/failed` `{ clientId, text, orderId?, reason }` | Discord refused the DM: the order gets a "DM not delivered" event and the admin shows the count |
| `/api/bot/inbound` `{ clientId, text, orderId?, images? }` | a client wrote to the bot: one open order takes it, several answer `reason: "choose"` with the list, none answers `reason: "none"`, banned people get `reason: "banned"` and nothing is stored |
| `/api/bot/beat` | alive. The admin shows the bot online for 90 s after the last beat |

## Discord setup
1. discord.com/developers → New Application. Bot tab: reset the token. **No privileged intents are needed** (DMs reach the bot without Message Content).
2. OAuth2 tab: add the redirect URLs listed in `.env.example`, and copy the client id and secret.
3. Invite the bot to the server (`bot` scope, permission to create invites is not needed; `guilds.join` is used through the site's OAuth, with the bot token).
4. Site (Vercel): `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `BOT_SHARED_SECRET` (generate with `openssl rand -hex 32`), and the existing Upstash Redis REST credentials for durable queues and replay protection.

## Render deployment

1. Connect the repository to Render and create a Blueprint using the root `render.yaml`. Alternatively, create a Free Web Service with root directory `services/bot`, Node.js 22, build command `npm install --omit=dev`, start command `npm start`, and health check `/health`.
2. Set `DISCORD_BOT_TOKEN` and `BOT_SHARED_SECRET` privately in Render. The signing secret must match Vercel. Set `SITE_URL` to the reachable website origin, currently `https://reokiy.s7lver.xyz`; Render supplies `PORT` automatically.
   For this deployment, set `NEXT_PUBLIC_COMMISSIONS_URL` and `COMMISSIONS_URL` on Vercel to `https://reokiy.s7lver.xyz/c` if you want to explicitly configure the shop location. The commissions route works on the main host without a separate DNS record.
3. Copy the service's origin, for example `https://reokiy-bot.onrender.com`, into Vercel as `BOT_WAKE_URL`, then redeploy the site.
4. Open the Render `/health` URL and check that the commissions admin reports the bot online after it connects. Send a test alert from the admin panel.

To receive a Discord DM for each new commission, save Reokiy's Discord user ID in the commissions admin under Social alerts. The message includes the order number, customer, type, and an admin link. The bot must be able to DM that account.

When a commission DM or test alert is queued, Vercel sends a signed empty `POST /wake` after responding to the user. On startup the bot drains pending DMs and checks the social feeds. While it is running, it polls every 15 seconds by default (`BOT_POLL_INTERVAL_MS` between 3000 and 30000). Run one instance so Discord messages are not handled twice.

Render's Free web service can sleep after 15 minutes without inbound traffic and may take about a minute to restart. Discord ordinary DMs need a live Gateway connection, so a DM sent while it sleeps does not trigger a restart or reliably reach the order thread. Use `/message` in the bot's DM for a message that works even while Render sleeps.

For social checks or another scheduled wake, a trusted scheduler can send `GET https://reokiy.s7lver.xyz/api/cron/bot-wake` with `Authorization: Bearer <CRON_SECRET>`. Use a long interval (for example 30 minutes) if sleeping between checks is desired. The scheduler needs the same private `CRON_SECRET` that is set on Vercel. This endpoint schedules a wake request and returns 202. The queue stays on the website, so a failed wake leaves pending DMs available for a later poll.

For a VM instead, clone the repo, install dependencies in `services/bot`, and use the included `reokiy-bot.service` with `DISCORD_BOT_TOKEN`, `SITE_URL`, and `BOT_SHARED_SECRET` in its environment file.

## Discord `/message` command

The slash command is received by Vercel over a signed Discord interaction, so it works regardless of the bot's Gateway connection. It takes `text`, optional `image`, and optional `order` (the commission number when there is more than one open commission). At least text or an image is required. The server verifies the Discord signature and commission ownership, writes the message to the order, acknowledges it privately, and schedules a Render wake-up. Ordinary DM replies still work while the bot is connected.

1. In the Discord Developer Portal, copy the app's **Public Key** from General Information into Vercel as `DISCORD_PUBLIC_KEY`. Keep the existing `DISCORD_CLIENT_ID` and `DISCORD_BOT_TOKEN` configured on Vercel.
2. Deploy the site and the updated Render bot. Verify `BOT_WAKE_URL` and the Upstash credentials are configured on Vercel.
3. In the same Discord application, set **Interactions Endpoint URL** to `https://reokiy.s7lver.xyz/api/discord/interactions` (use the actual website origin if it changes). Discord sends a signed verification request to the site. This switches application interactions (including commission selection buttons) to HTTP.
4. From the repository root, register the command using Node 22 and your local `.env`:

   ```sh
   node --env-file=.env services/bot/register-command.mjs
   ```

   The command is scoped to direct messages with the bot. It does not expose commission text in server channels. The bot must be installed with the `bot` and `applications.commands` scopes.
5. In Discord, open the bot's DM and try `/message text:Hello`. If you have several open commissions, specify `order` with the appropriate number. Confirm in the admin order thread that the message appears once, including while Render is asleep.

If an old order-selection button predates this deployment, send a new `/message`. New buttons contain the original Discord message ID and can be processed after a bot restart.

## Social alerts
Every minute the bot calls `/api/bot/watch`. The site looks at her accounts (Bluesky, Fansly, X through an RSS address), and what is new comes back to be sent to the channel chosen in the admin (commissions → social alerts). The bot needs **View Channel** and **Send Messages** in that channel. A new account only learns what is already posted, it never announces old posts.
