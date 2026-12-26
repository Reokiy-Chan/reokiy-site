/** Loads a local development mascot asset. `onProgress` gets 0..1 of the download. */
export async function fetchArt(url: string, onProgress?: (f: number) => void): Promise<ArrayBuffer> {
  if (process.env.NODE_ENV !== 'development') throw new Error('Mascot models are available only in local development')
  const res = await fetch(url)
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
  return buf
}
