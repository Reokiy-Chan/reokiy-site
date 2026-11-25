import path from 'path'
import { randomUUID } from 'crypto'
import { readFile, writeFile, mkdir, unlink } from 'fs/promises'
import { store } from './store'

/** private files: Vercel Blob (access private) in production, data/commissions/files/ without a token */
export type FileMeta = { id: string; clientId: string; orderId?: string; kind: 'ref' | 'preview' | 'file'; contentType: string; size: number; at: number; blob?: string }
export type Owner = { orderId?: string; clientId: string; kind?: FileMeta['kind'] }

const DIR = path.join(/* turbopackIgnore: true */ process.cwd(), 'data', 'commissions', 'files')
const onDisk = (id: string) => path.join(DIR, id)

export async function putPrivate(buf: Buffer, contentType: string, owner: Owner): Promise<string> {
  const id = randomUUID()
  const meta: FileMeta = { id, clientId: owner.clientId, orderId: owner.orderId, kind: owner.kind ?? 'file', contentType, size: buf.length, at: Date.now() }
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob')
    meta.blob = (await put(`commissions/${id}`, buf, { access: 'private', contentType, addRandomSuffix: true })).url
  } else {
    await mkdir(DIR, { recursive: true })
    await writeFile(onDisk(id), buf)
  }
  await store.hset('files', id, meta)
  return id
}

export const fileMeta = (id: string) => store.hget<FileMeta>('files', id)

/** the bytes of a file; null when it is gone */
export async function readPrivate(meta: FileMeta): Promise<ReadableStream<Uint8Array> | Buffer | null> {
  if (meta.blob) {
    const { get } = await import('@vercel/blob')
    const r = await get(meta.blob, { access: 'private' })
    return r?.statusCode === 200 ? r.stream : null
  }
  return readFile(onDisk(meta.id)).catch(() => null)
}

export async function removePrivate(meta: FileMeta): Promise<void> {
  await store.hdel('files', meta.id)
  if (meta.blob) { const { del } = await import('@vercel/blob'); await del(meta.blob).catch(() => {}) }
  else await unlink(onDisk(meta.id)).catch(() => {})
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

export async function watermark(buf: Buffer, round: number): Promise<Buffer> {
  const sharp = (await import('sharp')).default
  const base = await sharp(buf).rotate().resize({ width: 1600 }).toBuffer({ resolveWithObject: true })
  const W = base.info.width, H = base.info.height
  const k = W / 700 // the mockup's marks are sized for a panel about 700 px wide
  // the svg renderer does not read webp: hand it a small png
  const png = await sharp(path.join(/* turbopackIgnore: true */ process.cwd(), 'public', 'images', 'logo-1024.webp')).resize(256).png().toBuffer()
  const logo = `data:image/png;base64,${png.toString('base64')}`
  const marks = scatter(round, 48).map((m) => {
    const s = m.size * k, cx = m.x * W, cy = m.y * H
    return `<g transform="translate(${cx} ${cy}) rotate(${m.rot})" opacity="${m.op}"><image href="${logo}" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}"/>${m.word ? `<text x="${s / 2 + s * 0.15}" y="${s * 0.15}" font-family="sans-serif" font-weight="900" font-size="${s * 0.42}" fill="#fde8ef">reokiy</text>` : ''}</g>`
  }).join('')
  const seal = Math.min(W * 0.42, 260 * k)
  const label = `preview · round ${round}`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${marks}<image href="${logo}" x="${W / 2 - seal / 2}" y="${H / 2 - seal / 2}" width="${seal}" height="${seal}" opacity="0.72"/><rect x="${W / 2 - 150 * k}" y="${H / 2 + seal / 2 + 6 * k}" width="${300 * k}" height="${30 * k}" rx="${15 * k}" fill="#0c0010" fill-opacity="0.55"/><text x="${W / 2}" y="${H / 2 + seal / 2 + 27 * k}" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="${18 * k}" letter-spacing="${2 * k}" fill="#fde8ef">${label.toUpperCase()}</text></svg>`
  return sharp(base.data).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 62 }).toBuffer()
}
