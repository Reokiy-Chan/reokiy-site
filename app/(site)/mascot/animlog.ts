/** Dev log of every animation the site plays: what, where (pose, slot host, section, framing) and when. Read it from the console (`__animLog`) or with the studio's «Copiar registro». */
export type AnimLogEntry = { at: string; t: number; src: string; pose: string; clip: string | null; variant?: number; action?: string; slot?: string | null; host: string; slotId?: string; section: string; path: string; shot?: string; layer?: string; loop?: boolean }
const MAX = 400
const buf: AnimLogEntry[] = []
const t0 = typeof performance !== 'undefined' ? performance.now() : 0

const sectionNow = (): string => {
  if (typeof document === 'undefined') return ''
  const mid = innerHeight / 2
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('main section[id], section[id], [data-section]'))) {
    const r = el.getBoundingClientRect()
    if (r.top <= mid && r.bottom >= mid) return el.id || el.dataset.section || ''
  }
  return ''
}

/** src: 'page' (the site chose it), 'studio-pose' (forced from the studio), 'studio-raw' (clip being edited), 'stop'. */
export function logAnim(e: Pick<AnimLogEntry, 'src' | 'pose' | 'clip'> & Partial<AnimLogEntry>): void {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return
  const host = document.getElementById('mascot3d')?.parentElement
  const row: AnimLogEntry = { at: new Date().toISOString(), t: Math.round(performance.now() - t0), host: host?.id || host?.className || '', slotId: (window as unknown as { __mascot?: { slot?: string } }).__mascot?.slot || '', section: sectionNow(), path: location.pathname + location.search, ...e }
  buf.push(row)
  if (buf.length > MAX) buf.shift()
  ;(window as unknown as { __animLog?: AnimLogEntry[] }).__animLog = buf
  console.info(`[anim] ${row.at.slice(11, 23)} ${row.src} pose=${row.pose} clip=${row.clip ?? '-'} host=${row.host} section=${row.section || '-'}`)
}
