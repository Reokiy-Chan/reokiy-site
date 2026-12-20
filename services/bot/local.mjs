// local run: loads ../../.env.local and points the bot at the dev server
import { readFileSync } from 'node:fs'
for (const f of ['../../.env', '../../.env.local']) for (const l of readFileSync(new URL(f, import.meta.url), 'utf8').split(/\r?\n/)) { const m = /^([A-Z_]+)=(.*)$/.exec(l); if (m && ['DISCORD_BOT_TOKEN', 'BOT_SHARED_SECRET'].includes(m[1])) process.env[m[1]] = m[2].replace(/^"|"$/g, '') }
process.env.SITE_URL = 'http://localhost:3475'
await import('./index.mjs')
