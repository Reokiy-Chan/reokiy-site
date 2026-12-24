import path from 'path'
import { randomUUID } from 'crypto'
import { readFile, writeFile, mkdir, unlink } from 'fs/promises'
import { store } from './store'
import { LOGO_PNG, GLYPHS } from './wm-assets'
import { USE_KV } from '../redis'
import { resolveCommissionBlobAuth } from './blob-auth'

/** private files: Vercel Blob (access private) in production, data/commissions/files/ without a token */
export type FileMeta = { id: string; clientId: string; orderId?: string; kind: 'ref' | 'preview' | 'file'; contentType: string; size: number; at: number; blob?: string; commissionStore?: boolean; wm?: number /* previews only: the round it was watermarked for */ }
export type Owner = { orderId?: string; clientId: string; kind?: FileMeta['kind'] }

const DIR = path.join(/* turbopackIgnore: true */ process.env.COMMISSIONS_DATA_DIR ?? path.join(process.cwd(), 'data', 'commissions'), 'files')
const onDisk = (id: string) => path.join(/* turbopackIgnore: true */ DIR, id)
const credentialsFor = async (meta: FileMeta) => {
  const { dedicated, legacy } = await resolveCommissionBlobAuth()
  return meta.commissionStore ? [dedicated ?? legacy] : [legacy, dedicated]
}

/** Return the full metadata for callers that need to clean up their own uploaded file. */
export async function uploadPrivate(buf: Buffer, contentType: string, owner: Owner, wm?: number): Promise<FileMeta> {
  if (owner.kind === 'preview' && !wm) throw new Error('previews are stored through putPreview, watermarked')
  const id = randomUUID()
  const meta: FileMeta = { id, clientId: owner.clientId, orderId: owner.orderId, kind: owner.kind ?? 'file', contentType, size: buf.length, at: Date.now(), ...(wm ? { wm } : {}) }
  const { dedicated, legacy } = await resolveCommissionBlobAuth()
  const auth = dedicated ?? legacy
  if (process.env.VERCEL && !USE_KV) throw new Error('commission storage requires persistent Upstash Redis credentials')
  if (process.env.VERCEL && process.env.COMMISSIONS_BLOB_STORE_ID?.trim() && !dedicated) throw new Error('the commission Blob store is configured but Vercel OIDC is unavailable')
  if (process.env.VERCEL && !auth) throw new Error('commission storage requires a private Blob connection (COMMISSIONS_BLOB_STORE_ID with Vercel OIDC, or COMMISSIONS_BLOB_READ_WRITE_TOKEN)')
  if (auth) {
    const { put } = await import('@vercel/blob')
    meta.blob = (await put(`commissions/${id}`, buf, { access: 'private', contentType, addRandomSuffix: true, ...auth })).url
    meta.commissionStore = !!dedicated
  } else {
    await mkdir(DIR, { recursive: true })
    await writeFile(onDisk(id), buf)
  }
  try { await store.hset('files', id, meta) }
  catch (error) {
    if (meta.blob && auth) { const { del } = await import('@vercel/blob'); await del(meta.blob, auth).catch(() => {}) }
    else await unlink(onDisk(id)).catch(() => {})
    throw error
  }
  return meta
}

export async function putPrivate(buf: Buffer, contentType: string, owner: Owner, wm?: number): Promise<string> {
  return (await uploadPrivate(buf, contentType, owner, wm)).id
}

/** a preview for the client: only the watermarked bytes are ever stored, the original never gets a file id */
export async function putPreview(original: Buffer, round: number, owner: Omit<Owner, 'kind'>): Promise<string> {
  return putPrivate(await watermark(original, round), 'image/jpeg', { ...owner, kind: 'preview' }, Math.max(1, round))
}

export const fileMeta = (id: string) => store.hget<FileMeta>('files', id)

/** the bytes of a file; null when it is gone */
export async function readPrivate(meta: FileMeta, strict = false): Promise<ReadableStream<Uint8Array> | Buffer | null> {
  if (meta.blob) {
    const { get } = await import('@vercel/blob')
    let failure: unknown
    for (const auth of await credentialsFor(meta)) {
      if (!auth) continue
      try {
        const r = await get(meta.blob, { access: 'private', useCache: !strict, ...auth })
        if (r?.statusCode === 200) return r.stream
      } catch (error) { failure = error }
    }
    if (strict && failure) throw failure
    return null
  }
  return readFile(onDisk(meta.id)).catch(() => null)
}

export async function removePrivate(meta: FileMeta, strict = false): Promise<void> {
  if (!strict) await store.hdel('files', meta.id)
  if (meta.blob) {
    const { del } = await import('@vercel/blob')
    let failure: unknown = new Error('no matching Blob credentials for deletion')
    for (const auth of await credentialsFor(meta)) {
      if (!auth) continue
      try { await del(meta.blob, auth); failure = undefined; break }
      catch (error) { failure = error }
    }
    if (strict && failure) throw failure
  }
  else if (strict) await unlink(onDisk(meta.id))
  else await unlink(onDisk(meta.id)).catch(() => {})
  if (strict) await store.hdel('files', meta.id)
}

/** references still waiting for an order: they belong to the draft */
export async function pendingRefs(clientId: string): Promise<FileMeta[]> {
  return Object.values(await store.hgetall<FileMeta>('files')).filter((f) => f.clientId === clientId && f.kind === 'ref' && !f.orderId)
}

/** keeps only the reference ids this client owns, and ties them to the order */
export async function claimRefs(clientId: string, ids: string[], orderId: string): Promise<string[]> {
  const out: string[] = []
  for (const id of ids) {
    const m = await fileMeta(id)
    if (m && m.clientId === clientId && m.kind === 'ref' && !m.orderId) { await store.hset('files', id, { ...m, orderId }); out.push(id) }
  }
  return out
}

/* ---- watermark ---- */
// seeded per round: stable while you look, different on every round (harder to clone out). Same jittered grid as scatter() in the mockup.
function scatter(seed: number, n: number) {
  let s = seed * 9301 + 49297
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const cols = 8, rows = Math.ceil(n / cols)
  return Array.from({ length: n }, (_, k) => ({ x: ((k % cols) + r()) / cols, y: (Math.floor(k / cols) + r()) / rows, size: 26 + r() * 54, rot: -40 + r() * 80, op: 0.28 + r() * 0.3, word: r() < 0.35 }))
}

/** text as svg paths (Geist glyphs): the serverless function has no system font. Returns the path elements and the text width */
function textPath(text: string, size: number, x: number, y: number, anchor: 'start' | 'middle', fill: string, stroke = 0): string {
  const k = size / 1000
  let adv = 0
  const parts: string[] = []
  for (const ch of text) {
    const g = GLYPHS[ch] ?? GLYPHS[' ']
    parts.push(`<path transform="translate(${adv} 0)" d="${g.d}"/>`)
    adv += g.a
  }
  const x0 = anchor === 'middle' ? x - (adv * k) / 2 : x
  return `<g transform="translate(${x0} ${y}) scale(${k})" fill="${fill}"${stroke ? ` stroke="${fill}" stroke-width="${stroke / k}" stroke-linejoin="round"` : ''}>${parts.join('')}</g>`
}

export async function watermark(buf: Buffer, round: number): Promise<Buffer> {
  const sharp = (await import('sharp')).default
  const base = await sharp(buf).rotate().resize({ width: 1600 }).toBuffer({ resolveWithObject: true })
  const W = base.info.width, H = base.info.height
  const k = W / 700 // the mockup's marks are sized for a panel about 700 px wide
  const logo = `data:image/png;base64,${LOGO_PNG}` // embedded: public/ is not inside the function bundle
  const marks = scatter(round, 48).map((m) => {
    const s = m.size * k, cx = m.x * W, cy = m.y * H
    return `<g transform="translate(${cx} ${cy}) rotate(${m.rot})" opacity="${m.op}"><image href="${logo}" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}"/>${m.word ? textPath('reokiy', s * 0.42, s / 2 + s * 0.15, s * 0.15 + s * 0.14, 'start', '#fde8ef', s * 0.03) : ''}</g>`
  }).join('')
  const seal = Math.min(W * 0.42, 260 * k)
  const label = `PREVIEW · ROUND ${Math.max(1, Math.floor(round))}`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${marks}<image href="${logo}" x="${W / 2 - seal / 2}" y="${H / 2 - seal / 2}" width="${seal}" height="${seal}" opacity="0.72"/><rect x="${W / 2 - 150 * k}" y="${H / 2 + seal / 2 + 6 * k}" width="${300 * k}" height="${30 * k}" rx="${15 * k}" fill="#0c0010" fill-opacity="0.55"/>${textPath(label, 18 * k, W / 2, H / 2 + seal / 2 + 6 * k + 21 * k, 'middle', '#fde8ef', 0.6 * k)}</svg>`
  return sharp(base.data).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 62 }).toBuffer()
}
