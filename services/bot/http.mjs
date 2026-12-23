import { createServer } from 'node:http'
import { createHmac, timingSafeEqual } from 'node:crypto'

// Render may spend about a minute starting an idle service before forwarding the request.
const WAKE_WINDOW_MS = 5 * 60_000

export function createWakeServer(secret, onWake) {
  if (!secret || secret.length < 32) throw new Error('BOT_SHARED_SECRET must be at least 32 characters')
  const nonces = new Map()
  const valid = (req) => {
    const timestamp = req.headers['x-bot-timestamp']
    const nonce = req.headers['x-bot-nonce']
    const signature = req.headers['x-bot-signature']
    const now = Date.now()
    if (typeof timestamp !== 'string' || !/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > WAKE_WINDOW_MS) return false
    if (typeof nonce !== 'string' || !/^[a-f0-9]{32}$/.test(nonce) || typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return false
    // This endpoint takes no data, only a signed request to check the private queue.
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0) return false
    const expected = createHmac('sha256', secret).update(`POST\n/wake\n${timestamp}\n${nonce}\n`).digest()
    if (!timingSafeEqual(Buffer.from(signature, 'hex'), expected)) return false
    for (const [used, expiry] of nonces) if (expiry < now) nonces.delete(used)
    if (nonces.has(nonce)) return false
    nonces.set(nonce, Number(timestamp) + WAKE_WINDOW_MS)
    return true
  }

  return createServer((req, res) => {
    res.setHeader('content-type', 'application/json')
    res.setHeader('cache-control', 'no-store')
    const send = (status, body) => { res.writeHead(status); res.end(JSON.stringify(body)) }
    if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true })
    if (req.method !== 'POST' || req.url !== '/wake') return send(404, { error: 'not found' })
    if (!valid(req)) return send(401, { error: 'unauthorized' })
    send(202, { ok: true })
    Promise.resolve().then(onWake).catch(() => console.warn('wake: could not check the queue'))
  })
}
