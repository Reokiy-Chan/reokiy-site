// local test: queues a DM for each Discord id given (args or TEST_IDS=a,b,c) in the file-mode queue; the running bot sends it.
// node test-dm.mjs 1023628644213587998 123456789012345678 "optional text"
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
const f = new URL('../../data/commissions/dmq.json', import.meta.url)
const args = process.argv.slice(2)
const text = args.find((a) => !/^\d{15,22}$/.test(a)) ?? 'reokiy bot test ♡ if you can read this, the queue works. reply to this DM.'
const ids = [...args.filter((a) => /^\d{15,22}$/.test(a)), ...(process.env.TEST_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean)]
if (!ids.length) { console.error('give at least one discord id'); process.exit(1) }
mkdirSync(new URL('.', f), { recursive: true })
const q = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []
for (const id of ids) q.push({ clientId: id, text })
writeFileSync(f, JSON.stringify(q))
console.log('queued for', ids.join(', '))
