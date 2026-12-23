// reokiy commissions bot. Runs on its own machine (see README.md). It owns no data: every DM it sends comes from the site's queue,
// and everything a client writes back goes to the site. Env: DISCORD_BOT_TOKEN, SITE_URL (the live site origin), BOT_SHARED_SECRET.
import { Client, GatewayIntentBits, Partials, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, AttachmentBuilder } from 'discord.js'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHmac, randomBytes } from 'node:crypto'
import { createWakeServer } from './http.mjs'

const { DISCORD_BOT_TOKEN, SITE_URL, BOT_SHARED_SECRET } = process.env
if (!DISCORD_BOT_TOKEN || !SITE_URL || !BOT_SHARED_SECRET || BOT_SHARED_SECRET.length < 32) { console.error('set DISCORD_BOT_TOKEN, SITE_URL and a BOT_SHARED_SECRET of at least 32 characters'); process.exit(1) }
const site = new URL(SITE_URL)
const shop = site.hostname.startsWith('commissions.') ? site.origin : `${site.origin}/c`
const local = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname)
if ((site.protocol !== 'https:' && !(local && site.protocol === 'http:')) || site.username || site.password || site.pathname !== '/' || site.search || site.hash) {
  throw new Error('SITE_URL must be an HTTPS origin (HTTP is allowed for localhost only)')
}

const api = async (path, body) => {
  const url = new URL(`/api/bot/${path}`, site)
  const payload = JSON.stringify(body ?? {})
  const timestamp = String(Date.now())
  const nonce = randomBytes(16).toString('hex')
  const signature = createHmac('sha256', BOT_SHARED_SECRET).update(`POST\n${url.pathname}\n${timestamp}\n${nonce}\n${payload}`).digest('hex')
  const r = await fetch(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20_000), headers: { 'x-bot-timestamp': timestamp, 'x-bot-nonce': nonce, 'x-bot-signature': signature, 'content-type': 'application/json' }, body: payload })
  if (!r.ok) throw new Error(`${path} ${r.status}`)
  return r.json()
}

const client = new Client({ intents: [GatewayIntentBits.DirectMessages], partials: [Partials.Channel, Partials.Message] })
let stopping = false
client.once('clientReady', () => {
  console.log('bot ready as', client.user.tag)
  // A cold start may have been triggered by an expired request; always drain on connection.
  void pump()
  void watch()
})

// a queued DM becomes an embed with a link button when the site built one, plain text otherwise
const payload = (d) => {
  if (!d.embed) return { content: d.text.slice(0, 1900) }
  const e = d.embed
  const embed = new EmbedBuilder().setTitle(e.title.slice(0, 256)).setDescription(e.description.slice(0, 4000)).setColor(e.color ?? 0xf0a0b8).setTimestamp()
  if (e.fields?.length) embed.addFields(e.fields.slice(0, 6).map((f) => ({ name: f.name.slice(0, 256), value: f.value.slice(0, 1000), inline: !!f.inline })))
  if (e.footer) embed.setFooter({ text: e.footer.slice(0, 200) })
  const out = { embeds: [embed] }
  if (e.author) embed.setAuthor({ name: e.author.slice(0, 80), iconURL: `${SITE_URL}/images/icon-64.png` })
  // the banner travels with the message (attached from this folder), so it shows from any host, localhost included
  if (e.banner && /^[a-z]+$/.test(e.banner) && existsSync(new URL(`./assets/${e.banner}.gif`, import.meta.url))) {
    embed.setImage(`attachment://${e.banner}.gif`)
    out.files = [new AttachmentBuilder(fileURLToPath(new URL(`./assets/${e.banner}.gif`, import.meta.url)), { name: `${e.banner}.gif` })]
  }
  if (e.button) out.components = [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel(e.button.label.slice(0, 80)).setURL(e.button.url).setStyle(ButtonStyle.Link))]
  return out
}

// out: the site's queue. Poll at a modest rate to limit serverless invocations; each poll also counts as a heartbeat.
const pollMs = Math.max(3000, Math.min(30000, Number(process.env.BOT_POLL_INTERVAL_MS) || 15000))
let pumpTask = null
function pump() {
  if (stopping || !client.isReady() || pumpTask) return pumpTask
  pumpTask = (async () => {
    try {
      const { dms } = await api('dms', { max: 20 })
      for (const d of dms) {
        try { await (await client.users.fetch(d.clientId)).send(payload(d)) }
        catch (e) { await api('failed', { ...d, reason: e?.code === 50007 ? 'the client closed their DMs' : String(e?.message ?? e).slice(0, 80) }).catch(() => {}) }
      }
    } catch (e) { console.warn('pump:', e.message) }
  })().finally(() => { pumpTask = null })
  return pumpTask
}
const pumpTimer = setInterval(pump, pollMs)

// social alerts: once a minute the site says which of her accounts posted; each one goes to the channel set in the admin (needs "send messages" there)
let watchTask = null
function watch() {
  if (stopping || !client.isReady() || watchTask) return watchTask
  watchTask = (async () => {
    try {
      const { alerts } = await api('watch')
      for (const a of alerts) {
        try {
          const ch = await client.channels.fetch(a.channelId)
          const embed = new EmbedBuilder().setTitle((a.test ? 'test · ' : '') + a.message.slice(0, 250)).setURL(a.url).setColor(0xf0a0b8).setTimestamp()
          if (a.text) embed.setDescription(a.text.slice(0, 280))
          if (a.image) embed.setImage(a.image)
          const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('open').setURL(a.url).setStyle(ButtonStyle.Link))
          await ch.send({ embeds: [embed], components: [row] })
        } catch (e) { console.warn('watch send:', a.platform, String(e?.message ?? e).slice(0, 80)) }
      }
    } catch (e) { console.warn('watch:', e.message) }
  })().finally(() => { watchTask = null })
  return watchTask
}
const watchTimer = setInterval(watch, 60000)

// in: a client writes to the bot. One open order takes it; several get buttons to choose.
client.on('messageCreate', async (m) => {
  if (stopping || m.author.bot || m.channel.type !== ChannelType.DM) return
  const text = m.content.trim() || (m.attachments.size ? '(image)' : '')
  if (!text) return
  const images = [...m.attachments.values()].filter((a) => a.contentType?.startsWith('image/')).map((a) => a.url)
  try {
    const r = await api('inbound', { clientId: m.author.id, text, images, discordId: m.id })
    if (r.ok) return void m.react('💌').catch(() => {})
    if (r.reason === 'banned') return
    if (r.reason === 'none') return void m.reply('hi! i only pass messages along for open commissions. start one at ' + shop).catch(() => {})
    const row = new ActionRowBuilder().addComponents(r.orders.slice(0, 5).map((o) => new ButtonBuilder().setCustomId(`pick:${o.id}:${m.id}`).setLabel(`#${o.number} ${o.type}`).setStyle(ButtonStyle.Secondary)))
    await m.reply({ content: 'which commission is this about?', components: [row] })
  } catch (e) { console.warn('inbound:', e.message); m.reply('sorry, i could not pass that along. try again in a moment.').catch(() => {}) }
})
client.on('interactionCreate', async (i) => {
  if (stopping || !i.isButton() || !i.customId.startsWith('pick:')) return
  // When Discord's HTTP interactions endpoint is enabled, Vercel handles the same self-contained buttons.
  const pick = /^pick:(\d{1,20}):(\d{15,25})$/.exec(i.customId)
  if (!pick || i.channel?.type !== ChannelType.DM) return void i.reply({ content: 'that one expired, write again', ephemeral: true }).catch(() => {})
  try {
    await i.deferUpdate()
    const m = await i.channel.messages.fetch(pick[2])
    if (m.author.id !== i.user.id || m.author.bot) return void await i.editReply({ content: 'that one expired, write again', components: [] })
    const images = [...m.attachments.values()].filter((a) => a.contentType?.startsWith('image/')).map((a) => a.url)
    const text = m.content.trim() || (images.length ? '(image)' : '')
    if (!text) return void await i.editReply({ content: 'that one expired, write again', components: [] })
    const r = await api('inbound', { clientId: i.user.id, text, images, orderId: pick[1], discordId: m.id })
    await i.editReply({ content: r.ok ? 'passed along ♡' : 'that order is unavailable. use /message to write again.', components: [] })
  } catch { if (i.deferred) await i.editReply({ content: 'could not pass that along, try again', components: [] }).catch(() => {}); else await i.reply({ content: 'could not pass that along', ephemeral: true }).catch(() => {}) }
})

// Render provides PORT and terminates HTTPS at its load balancer. VM deployments can omit PORT.
const server = process.env.PORT ? createWakeServer(BOT_SHARED_SECRET, async () => {
  await Promise.all([pump(), watch()])
}) : null
if (server) server.listen(Number(process.env.PORT), '0.0.0.0', () => console.log('wake endpoint listening'))

async function shutdown() {
  if (stopping) return
  stopping = true
  clearInterval(pumpTimer)
  clearInterval(watchTimer)
  server?.close()
  await Promise.allSettled([pumpTask, watchTask])
  client.destroy()
}
process.once('SIGTERM', () => void shutdown())
process.once('SIGINT', () => void shutdown())

client.login(DISCORD_BOT_TOKEN).catch(() => { console.error('Discord login failed'); process.exit(1) })
