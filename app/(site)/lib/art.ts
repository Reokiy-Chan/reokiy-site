// Models and their textures are published sealed ("RKWEB1\0" + nonce 12 + AES-256-GCM of the gzipped file). In dev they are plain files and pass through.
const MAGIC = 'RKWEB1\0'
let key: Promise<CryptoKey> | null = null
const getKey = () =>
  (key ??= fetch('/api/art', { headers: { 'x-rk': '1' } })
    .then((r) => { if (!r.ok) throw new Error(`art key ${r.status}`); return r.json() as Promise<{ k: string }> })
    .then(({ k }) => crypto.subtle.importKey('raw', Uint8Array.from(atob(k), (c) => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']))
    .catch((e) => { key = null; throw e }))

/** Downloads a file of the mascot and opens it when it is sealed. `onProgress` gets 0..1 of the download. */
export async function fetchArt(url: string, onProgress?: (f: number) => void, fresh = false): Promise<ArrayBuffer> {
  const res = await fetch(url, fresh ? { cache: 'reload' } : undefined)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  let buf: ArrayBuffer
  const total = Number(res.headers.get('content-length')) || 0
  if (onProgress && res.body && total) {
    const parts: BlobPart[] = []
    let got = 0
    const rd = res.body.getReader()
    for (let x; !(x = await rd.read()).done; ) { parts.push(x.value as Uint8Array<ArrayBuffer>); got += x.value.length; onProgress(Math.min(1, got / total)) }
    buf = await new Blob(parts).arrayBuffer()
  } else buf = await res.arrayBuffer()
  const b = new Uint8Array(buf)
  for (let i = 0; i < 7; i++) if (b[i] !== MAGIC.charCodeAt(i)) return buf
  let zipped: ArrayBuffer
  try {
    zipped = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(7, 19) }, await getKey(), b.subarray(19))
  } catch (e) {
    if (fresh) throw e
    key = null // sealed with an older key and still in this browser's cache: get both again, once
    return fetchArt(url, onProgress, true)
  }
  return new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
