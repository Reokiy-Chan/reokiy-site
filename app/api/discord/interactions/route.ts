import { after, NextRequest, NextResponse } from 'next/server'
import { USE_KV } from '@/app/lib/redis'
import { store } from '@/app/lib/commissions/store'
import { inbound } from '@/app/lib/commissions/bot'
import { scheduleBotWake } from '@/app/lib/commissions/bot-wake'
import { commandMessage, DISCORD_ID, messageResult, pickMessage, readDiscordDm, verifyDiscordSignature, type Interaction } from '@/app/lib/commissions/discord-interactions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const reply = (content: string) => NextResponse.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } })

export async function POST(req: NextRequest) {
  const key = process.env.DISCORD_PUBLIC_KEY
  const application = process.env.DISCORD_CLIENT_ID
  if (!key || !application) return NextResponse.json({ error: 'interactions not configured' }, { status: 503 })
  if (Number(req.headers.get('content-length')) > 256 * 1024) return NextResponse.json({ error: 'request too large' }, { status: 413 })
  const raw = await req.arrayBuffer().then((body) => Buffer.from(body)).catch(() => null)
  if (!raw) return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  if (raw.length > 256 * 1024) return NextResponse.json({ error: 'request too large' }, { status: 413 })
  const timestamp = req.headers.get('x-signature-timestamp') ?? ''
  const signature = req.headers.get('x-signature-ed25519') ?? ''
  if (!verifyDiscordSignature(raw, timestamp, signature, key)) return NextResponse.json({ error: 'invalid signature' }, { status: 401 })
  let interaction: Interaction
  try { interaction = JSON.parse(raw.toString('utf8')) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  if (interaction?.application_id !== application) return NextResponse.json({ error: 'invalid application' }, { status: 401 })
  if (interaction.type === 1) return NextResponse.json({ type: 1 }) // Discord endpoint verification
  if (process.env.VERCEL && !USE_KV) return reply('the commissions chat is temporarily unavailable. please try again later.')

  const id = interaction.id ?? ''
  const clientId = interaction.user?.id ?? ''
  const token = interaction.token
  if (interaction.guild_id || (interaction.context !== undefined && interaction.context !== 1) || !DISCORD_ID.test(clientId) || !DISCORD_ID.test(id) || typeof token !== 'string' || !token) return reply('use this command in the bot’s direct messages.')
  const command = interaction.type === 2 ? commandMessage(interaction.data) : null
  const pick = interaction.type === 3 ? pickMessage(interaction.data?.custom_id) : null
  const channelId = interaction.channel_id ?? interaction.channel?.id ?? ''
  if (!command && !pick) return reply('use /message with your commission message or an image. if you have multiple orders, include the order number.')

  // Discord needs an acknowledgement within three seconds. Complete the private order update afterwards.
  after(async () => {
    let response: string
    try {
      if (!(await store.lock(`discord-interaction:${id}`, 900))) return
      if (command) {
        const result = await inbound(clientId, command.text, { orderNumber: command.orderNumber, images: command.images, discordId: id })
        if (result.ok) scheduleBotWake()
        response = messageResult(result)
      } else {
        const original = await readDiscordDm(channelId, pick!.messageId, clientId)
        if (!original) response = 'that message expired. use /message to write again ♡'
        else {
          const result = await inbound(clientId, original.text, { orderId: pick!.orderId, images: original.images, discordId: pick!.messageId })
          if (result.ok) scheduleBotWake()
          response = messageResult(result)
        }
      }
    } catch { response = 'could not pass that along. please try again in a moment.' }
    try {
      const r = await fetch(`https://discord.com/api/v10/webhooks/${application}/${encodeURIComponent(token)}/messages/@original`, {
        method: 'PATCH', redirect: 'error', signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: response, components: [], allowed_mentions: { parse: [] } }),
      })
      if (!r.ok) console.warn('[discord interactions] response update failed', r.status)
    } catch { console.warn('[discord interactions] response update failed') }
  })
  return NextResponse.json(pick ? { type: 6 } : { type: 5, data: { flags: 64 } })
}
