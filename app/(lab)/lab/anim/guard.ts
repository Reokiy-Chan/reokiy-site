import { NextResponse } from 'next/server'

// Dev-only studio routes (save, upload, flag, slots, list): they write into public/anim on the local disk.
// Off in production unless NEXT_PUBLIC_LAB=1, only for a local Host/Origin (so a tunnel or another website
// open in the browser cannot write), and with a body size cap.
export const studioOn = () => !(process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_LAB !== '1')

const hostOf = (v: string | null) => {
  if (!v) return ''
  try { return new URL(v.includes('://') ? v : `http://${v}`).hostname.toLowerCase() } catch { return '' }
}
const isLocal = (h: string) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1' || h.endsWith('.localhost')

/** 404 when the studio is off, 403 for a non-local Host or a foreign Origin, 413 for a body over `max` bytes; otherwise null */
export function studioGuard(req: Request, max = 8 * 1024 * 1024): NextResponse | null {
  if (!studioOn()) return new NextResponse(null, { status: 404 })
  if (!isLocal(hostOf(req.headers.get('host')))) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const origin = req.headers.get('origin') // browsers send it on every POST; the Unity watcher / curl do not
  if (origin && !isLocal(hostOf(origin))) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const len = Number(req.headers.get('content-length') ?? 0)
  if (len > max) return NextResponse.json({ error: 'too large' }, { status: 413 })
  return null
}

/** the body as text, refusing more than `max` bytes even when Content-Length lies or is missing */
export async function readText(req: Request, max = 8 * 1024 * 1024): Promise<string | null> {
  const body = req.body
  if (!body) return ''
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    n += value.byteLength
    if (n > max) { reader.cancel().catch(() => {}); return null }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}
