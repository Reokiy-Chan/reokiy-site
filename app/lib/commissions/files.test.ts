for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'BLOB_READ_WRITE_TOKEN', 'COMMISSIONS_BLOB_READ_WRITE_TOKEN', 'BLOB_STORE_ID', 'COMMISSIONS_BLOB_STORE_ID', 'VERCEL_OIDC_TOKEN']) process.env[k] = ''
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
process.env.COMMISSIONS_DATA_DIR = mkdtempSync(path.join(tmpdir(), 'comm-files-'))
import test from 'node:test'
import assert from 'node:assert'

test('a preview is only ever stored watermarked', async () => {
  const sharp = (await import('sharp')).default
  const { putPreview, putPrivate, fileMeta, readPrivate } = await import('./files')
  const original = await sharp({ create: { width: 400, height: 300, channels: 3, background: '#2040c0' } }).png().toBuffer()
  await assert.rejects(putPrivate(original, 'image/png', { clientId: 'c1', kind: 'preview' })) // no way around the watermark
  const id = await putPreview(original, 2, { clientId: 'c1', orderId: 'o1' })
  const m = (await fileMeta(id))!
  assert.strictEqual(m.kind, 'preview'); assert.strictEqual(m.wm, 2); assert.strictEqual(m.contentType, 'image/jpeg')
  const bytes = Buffer.from((await readPrivate(m)) as Buffer)
  assert.notDeepStrictEqual(bytes, original)
  assert.strictEqual((await sharp(bytes).metadata()).width, 1600) // resized and re-encoded, the original size never leaves
})

test('push endpoints: only the real push services over https', async () => {
  const { validSub } = await import('../fansly-push')
  const k = { p256dh: 'a', auth: 'b' }
  const ok = (endpoint: string) => validSub({ endpoint, keys: k }) !== null
  assert.ok(ok('https://fcm.googleapis.com/fcm/send/abc'))
  assert.ok(ok('https://updates.push.services.mozilla.com/wpush/v2/abc'))
  assert.ok(ok('https://wns2-par02p.notify.windows.com/w/?token=x'))
  assert.ok(ok('https://web.push.apple.com/abc'))
  assert.ok(!ok('http://fcm.googleapis.com/x'))
  assert.ok(!ok('https://evil.example.com/x'))
  assert.ok(!ok('https://fcm.googleapis.com.evil.com/x'))
  assert.ok(!ok('https://127.0.0.1/x'))
  assert.ok(!ok('https://fcm.googleapis.com:8443/x'))
})

test('private Blob auth supports dedicated OIDC and legacy tokens', async () => {
  const { commissionBlobAuth } = await import('./blob-auth')
  assert.deepEqual(commissionBlobAuth({ COMMISSIONS_BLOB_STORE_ID: 'store_private', VERCEL_OIDC_TOKEN: 'identity', BLOB_READ_WRITE_TOKEN: 'public' }), {
    dedicated: { storeId: 'store_private', oidcToken: 'identity' }, legacy: { token: 'public' },
  })
  assert.deepEqual(commissionBlobAuth({ COMMISSIONS_BLOB_READ_WRITE_TOKEN: 'private', BLOB_READ_WRITE_TOKEN: 'public' }), {
    dedicated: { token: 'private' }, legacy: { token: 'public' },
  })
  assert.deepEqual(commissionBlobAuth({ COMMISSIONS_BLOB_READ_WRITE_TOKEN: '', BLOB_READ_WRITE_TOKEN: 'legacy' }), {
    dedicated: null, legacy: { token: 'legacy' },
  })
  assert.deepEqual(commissionBlobAuth({ COMMISSIONS_BLOB_STORE_ID: 'store_private' }), { dedicated: null, legacy: null })
  assert.deepEqual(commissionBlobAuth({ COMMISSIONS_BLOB_STORE_ID: 'store_private' }, 'runtime-identity'), {
    dedicated: { storeId: 'store_private', oidcToken: 'runtime-identity' }, legacy: null,
  })
})

test('storage probe operations preserve bytes and remove only the synthetic file', async () => {
  const { uploadPrivate, fileMeta, readPrivate, removePrivate } = await import('./files')
  const { sniffImage } = await import('../image-sniff')
  const sharp = (await import('sharp')).default
  const bytes = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#ff00ff' } }).png().toBuffer()
  assert.equal(sniffImage(bytes), 'image/png')
  const uploaded = await uploadPrivate(bytes, 'image/png', { clientId: 'build-probe:test', kind: 'ref' })
  const meta = (await fileMeta(uploaded.id))!
  assert.equal(meta.clientId, uploaded.clientId)
  assert.deepEqual(await readPrivate(meta, true), bytes)
  await removePrivate(uploaded, true)
  assert.equal(await fileMeta(uploaded.id), null)
  assert.equal(await readPrivate(meta), null)
})
