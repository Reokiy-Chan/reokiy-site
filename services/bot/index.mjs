// reokiy commissions bot. Runs on its own machine (see README.md). It owns no data: every DM it sends comes from the site's queue,
// and everything a client writes back goes to the site. Env: DISCORD_BOT_TOKEN, SITE_URL (https://commissions.reokiy.com), BOT_SHARED_SECRET.
import { Client, GatewayIntentBits, Partials, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, AttachmentBuilder } from 'discord.js'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { DISCORD_BOT_TOKEN, SITE_URL, BOT_SHARED_SECRET } = process.env
if (!DISCORD_BOT_TOKEN || !SITE_URL || !BOT_SHARED_SECRET) { console.error('set DISCORD_BOT_TOKEN, SITE_URL and BOT_SHARED_SECRET'); process.exit(1) }

const api = async (path, body) => {
  const r = await fetch(SITE_URL.replace(/\/$/, '') + '/api/bot/' + path, { method: 'POST', headers: { authorization: `Bearer ${BOT_SHARED_SECRET}`, 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) })
  if (!r.ok) throw new Error(`${path} ${r.status}`)
  return r.json()
}

const client = new Client({ intents: [GatewayIntentBits.DirectMessages], partials: [Partials.Channel, Partials.Message] })
let ready = false
client.once('clientReady', () => { ready = true; console.log('bot ready as', client.user.tag) })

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

// out: the site's queue, every 3 s. A DM Discord refuses is reported, so the admin sees "DM not delivered".
async function pump() {
  if (!ready) return
  try {
    const { dms } = await api('dms', { max: 20 })
    for (const d of dms) {
      try { await (await client.users.fetch(d.clientId)).send(payload(d)) }
      catch (e) { await api('failed', { ...d, reason: e?.code === 50007 ? 'the client closed their DMs' : String(e?.message ?? e).slice(0, 80) }).catch(() => {}) }
    }
  } catch (e) { console.warn('pump:', e.message) }
}
setInterval(pump, 3000)

// social alerts: once a minute the site says which of her accounts posted; each one goes to the channel set in the admin (needs "send messages" there)
async function watch() {
  if (!ready) return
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
}
setInterval(watch, 60000)
setInterval(() => api('beat').catch(() => {}), 30000)

// in: a client writes to the bot. One open order takes it; several get buttons to choose.
const pending = new Map() // message id -> { clientId, text, images }
client.on('messageCreate', async (m) => {
  if (m.author.bot || m.channel.type !== ChannelType.DM) return
  const text = m.content.trim() || (m.attachments.size ? '(image)' : '')
  if (!text) return
  const images = [...m.attachments.values()].filter((a) => a.contentType?.startsWith('image/')).map((a) => a.url)
  try {
    const r = await api('inbound', { clientId: m.author.id, text, images })
    if (r.ok) return void m.react('💌').catch(() => {})
    if (r.reason === 'banned') return
    if (r.reason === 'none') return void m.reply('hi! i only pass messages along for open commissions. start one at ' + SITE_URL).catch(() => {})
    const row = new ActionRowBuilder().addComponents(r.orders.slice(0, 5).map((o) => new ButtonBuilder().setCustomId(`pick:${o.id}`).setLabel(`#${o.number} ${o.type}`).setStyle(ButtonStyle.Secondary)))
    const ask = await m.reply({ content: 'which commission is this about?', components: [row] })
    pending.set(ask.id, { clientId: m.author.id, text, images })
  } catch (e) { console.warn('inbound:', e.message); m.reply('sorry, i could not pass that along. try again in a moment.').catch(() => {}) }
})
client.on('interactionCreate', async (i) => {
  if (!i.isButton() || !i.customId.startsWith('pick:')) return
  const p = pending.get(i.message.id)
  if (!p || p.clientId !== i.user.id) return void i.reply({ content: 'that one expired, write again', ephemeral: true }).catch(() => {})
  pending.delete(i.message.id)
  try { await api('inbound', { clientId: p.clientId, text: p.text, images: p.images, orderId: i.customId.slice(5) }); await i.update({ content: 'passed along ♡', components: [] }) }
  catch { await i.reply({ content: 'could not pass that along', ephemeral: true }).catch(() => {}) }
})

client.login(DISCORD_BOT_TOKEN)
