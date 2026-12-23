import { createPublicKey, verify } from 'node:crypto'
import type { InboundResult } from './bot'
import { siteUrl } from './embeds'

export const DISCORD_ID = /^\d{15,25}$/
const MAX_SKEW_MS = 5 * 60_000

/** Discord signs the original bytes, so verify before parsing or re-serializing JSON. */
export function verifyDiscordSignature(body: Buffer, timestamp: string, signature: string, publicKey: string, now = Date.now()): boolean {
  if (!/^\d{10}$/.test(timestamp) || Math.abs(now - Number(timestamp) * 1000) > MAX_SKEW_MS) return false
  if (!/^[a-f0-9]{128}$/i.test(signature) || !/^[a-f0-9]{64}$/i.test(publicKey)) return false
  try {
    const key = createPublicKey({ format: 'der', type: 'spki', key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(publicKey, 'hex')]) })
    return verify(null, Buffer.concat([Buffer.from(timestamp), body]), key, Buffer.from(signature, 'hex'))
  } catch { return false }
}

type Attachment = { url?: string; content_type?: string }
type CommandData = { name?: string; custom_id?: string; options?: { name: string; value: unknown }[]; resolved?: { attachments?: Record<string, Attachment> } }
export type Interaction = {
  type: number; id?: string; application_id?: string; token?: string; context?: number; guild_id?: string; channel_id?: string
  channel?: { id?: string; type?: number }; user?: { id?: string }; data?: CommandData
}

function imageUrl(attachment: Attachment | undefined): string | null {
  if (!attachment || typeof attachment.url !== 'string' || typeof attachment.content_type !== 'string' || !attachment.content_type.startsWith('image/')) return null
  try {
    const url = new URL(attachment.url)
    return url.protocol === 'https:' && ['cdn.discordapp.com', 'media.discordapp.net'].includes(url.hostname) ? url.href : null
  } catch { return null }
}

export function commandMessage(data: CommandData | undefined): { text: string; orderNumber?: number; images?: string[] } | null {
  if (data?.name !== 'message') return null
  const text = data.options?.find((o) => o.name === 'text')?.value
  const number = data.options?.find((o) => o.name === 'order')?.value
  const image = data.options?.find((o) => o.name === 'image')?.value
  const url = typeof image === 'string' ? imageUrl(data.resolved?.attachments?.[image]) : null
  const message = typeof text === 'string' ? text.trim().slice(0, 2000) : ''
  if ((!message && !url) || (image !== undefined && !url) || (number !== undefined && (typeof number !== 'number' || !Number.isSafeInteger(number) || number < 1))) return null
  return { text: message || '(image)', ...(typeof number === 'number' ? { orderNumber: number } : {}), ...(url ? { images: [url] } : {}) }
}

export function pickMessage(customId: string | undefined): { orderId: string; messageId: string } | null {
  const match = customId && /^pick:(\d{1,20}):(\d{15,25})$/.exec(customId)
  return match ? { orderId: match[1], messageId: match[2] } : null
}

/** Re-read the original DM for an order button, even after the Render process restarts. */
export async function readDiscordDm(channelId: string, messageId: string, clientId: string): Promise<{ text: string; images: string[] } | null> {
  const token = process.env.DISCORD_BOT_TOKEN
  if (!token || !DISCORD_ID.test(channelId) || !DISCORD_ID.test(messageId)) return null
  const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/${messageId}`, {
    headers: { authorization: `Bot ${token}` }, redirect: 'error', signal: AbortSignal.timeout(8000), cache: 'no-store',
  })
  if (response.status === 403 || response.status === 404) return null
  if (!response.ok) throw new Error('Discord message retrieval failed')
  const message = await response.json() as { id?: string; author?: { id?: string; bot?: boolean }; content?: string; attachments?: Attachment[] }
  if (message.id !== messageId || message.author?.id !== clientId || message.author.bot) return null
  const images = (message.attachments ?? []).map(imageUrl).filter((url): url is string => !!url).slice(0, 4)
  const text = typeof message.content === 'string' ? message.content.trim().slice(0, 2000) : ''
  return text || images.length ? { text: text || '(image)', images } : null
}

export function messageResult(result: InboundResult): string {
  if (result.ok) return `passed along to order #${result.number} ♡`
  if (result.reason === 'banned') return 'you cannot send commission messages right now.'
  if (result.reason === 'none') return `you do not have an open commission right now. open the shop at ${siteUrl()} ♡`
  const orders = result.orders.slice(0, 20).map((o) => `#${o.number}`).join(', ')
  return `choose one of your open orders (${orders}). use /message again with the order number in the \`order\` option ♡`
}
