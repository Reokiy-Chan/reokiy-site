// Dev server in file mode: blanks the Redis env so nothing touches production data.
import { spawn } from 'node:child_process'

const child = spawn('npx next dev -p 3475', {
  shell: true,
  stdio: 'inherit',
  env: {
    ...process.env,
    UPSTASH_REDIS_REST_URL: '',
    UPSTASH_REDIS_REST_TOKEN: '',
    KV_REST_API_URL: '',
    KV_REST_API_TOKEN: '',
  },
})
child.on('exit', code => process.exit(code ?? 0))
