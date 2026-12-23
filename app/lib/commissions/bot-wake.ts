import { createHmac, randomBytes } from 'node:crypto'
import { after } from 'next/server'
import { USE_KV } from '../redis'
import { store } from './store'

/** Wake a Render web service after the request finishes. The actual work stays in Redis. */
export function scheduleBotWake(): boolean {
  const secret = process.env.BOT_SHARED_SECRET
  if (!process.env.BOT_WAKE_URL || !secret || secret.length < 32 || (process.env.VERCEL && !USE_KV)) return false
  let url: URL
  try { url = new URL(process.env.BOT_WAKE_URL) } catch { return false }
  const local = process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return false
  url.pathname = '/wake'

  after(async () => {
    try {
      // One wake request is enough for simultaneous orders and bulk notifications.
      const release = await store.lock('bot-wake', 120)
      if (!release) return
      try {
        const timestamp = String(Date.now())
        const nonce = randomBytes(16).toString('hex')
        const signature = createHmac('sha256', secret).update(`POST\n/wake\n${timestamp}\n${nonce}\n`).digest('hex')
        const response = await fetch(url, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(90_000), cache: 'no-store',
          headers: { 'x-bot-timestamp': timestamp, 'x-bot-nonce': nonce, 'x-bot-signature': signature },
        })
        if (!response.ok) throw new Error(`wake HTTP ${response.status}`)
      } catch (error) {
        await release()
        throw error
      }
    } catch (error) {
      console.warn('[bot wake] request did not complete:', error instanceof Error ? error.message : 'unknown error')
    }
  })
  return true
}
