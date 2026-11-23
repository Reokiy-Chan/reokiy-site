// Production build + server in file mode (Redis env blanked), for performance checks. Port 3476.
import { spawn } from 'node:child_process'
const env = { ...process.env, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' }
const run = (cmd) => new Promise((res, rej) => spawn(cmd, { shell: true, stdio: 'inherit', env }).on('exit', (c) => (c ? rej(new Error(cmd + ' ' + c)) : res())))
if (!process.argv.includes('--no-build')) await run('npx next build')
await run('npx next start -p 3476')
