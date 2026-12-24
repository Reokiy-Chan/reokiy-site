import { randomUUID } from 'node:crypto'
import { USE_KV } from '../app/lib/redis'
import { resolveCommissionBlobAuth } from '../app/lib/commissions/blob-auth'
import { uploadPrivate, fileMeta, readPrivate, removePrivate, type FileMeta } from '../app/lib/commissions/files'
import { withLock } from '../app/lib/commissions/lock'
import { sniffImage } from '../app/lib/image-sniff'

const label = '[commission storage build check]'
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4b5wGAAPNAZkV5HzPAAAAAElFTkSuQmCC', 'base64')

function safeError(error: unknown): string {
  let message = error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error'
  for (const key of ['VERCEL_OIDC_TOKEN', 'COMMISSIONS_BLOB_READ_WRITE_TOKEN', 'BLOB_READ_WRITE_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN']) {
    const secret = process.env[key]?.trim()
    if (secret) message = message.split(secret).join('[REDACTED]')
  }
  return message.replace(/vercel_blob_rw_[A-Za-z0-9_-]+/g, '[REDACTED]').slice(0, 1000)
}

async function check() {
  const { dedicated, legacy } = await resolveCommissionBlobAuth()
  const auth = dedicated ?? legacy
  const configured = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'COMMISSIONS_BLOB_STORE_ID', 'COMMISSIONS_BLOB_READ_WRITE_TOKEN', 'BLOB_STORE_ID', 'BLOB_READ_WRITE_TOKEN'].some((key) => process.env[key]?.trim())
  if (process.env.VERCEL_ENV === 'preview' && !configured) {
    console.log(`${label} SKIP: preview environment has no commission storage connection. Production requires both providers.`)
    return
  }
  console.log(`${label} starting private PNG upload and Redis metadata round trip (${process.env.VERCEL_ENV || 'configured environment'})`)
  if (!USE_KV) throw new Error('Redis configuration: set a complete UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN pair, or the KV_REST_API aliases')
  if (process.env.COMMISSIONS_BLOB_STORE_ID?.trim() && !dedicated) throw new Error('Blob configuration: COMMISSIONS_BLOB_STORE_ID is present but its Vercel OIDC identity or private read/write token is unavailable')
  if (!auth) throw new Error('Blob configuration: connect the private Blob store (COMMISSIONS_BLOB_STORE_ID) or set COMMISSIONS_BLOB_READ_WRITE_TOKEN')
  console.log(`${label} credentials configured: Redis and ${dedicated ? 'dedicated' : 'default'} Blob store (${('storeId' in auth) ? 'OIDC' : 'read/write token'})`)

  const clientId = `build-probe:${randomUUID()}`
  let uploaded: FileMeta | undefined
  let stage = 'Redis reference lock'
  let failed = false
  try {
    await withLock(`refs:${clientId}`, async () => {
      stage = 'private Blob upload and Redis metadata write'
      if (sniffImage(png) !== 'image/png') throw new Error('invalid test PNG')
      uploaded = await uploadPrivate(png, 'image/png', { clientId, kind: 'ref' })
      if (!uploaded.blob) throw new Error('test file did not reach Blob storage')
      console.log(`${label} PASS: private PNG uploaded`)

      stage = 'Redis metadata read'
      const meta = await fileMeta(uploaded.id)
      if (!meta || meta.clientId !== clientId || meta.blob !== uploaded.blob || meta.size !== png.length) throw new Error('stored file metadata did not match the test image')
      console.log(`${label} PASS: metadata persisted in Redis`)

      stage = 'private Blob download'
      const body = await readPrivate(meta, true)
      if (!body) throw new Error('private image could not be downloaded')
      const bytes = Buffer.isBuffer(body) ? body : Buffer.from(await new Response(body).arrayBuffer())
      if (!bytes.equals(png)) throw new Error('downloaded image bytes differ from the original')
      console.log(`${label} PASS: downloaded image matches the original bytes`)
      stage = 'Redis reference lock release'
    }, 60)
  } catch (error) {
    console.error(`${label} FAIL (${stage}): ${safeError(error)}`)
    failed = true
  } finally {
    if (uploaded) {
      try {
        await removePrivate(uploaded, true)
        if (await fileMeta(uploaded.id)) throw new Error('test metadata still exists after cleanup')
        console.log(`${label} PASS: synthetic Blob and metadata deleted`)
      } catch (error) {
        console.error(`${label} FAIL (cleanup of test file ${uploaded.id}): ${safeError(error)}`)
        failed = true
      }
    }
  }
  if (failed) process.exitCode = 1
  else console.log(`${label} PASS: commission storage is ready`)
}

check().catch((error) => {
  console.error(`${label} FAIL (configuration): ${safeError(error)}`)
  process.exitCode = 1
})
