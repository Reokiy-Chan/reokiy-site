// The mascot's speech bubble: one line at a time, shown briefly. Sections call say(); MascotBubble renders it.
export type Bubble = { text: string; until: number } | null

let cur: Bubble = null
let timer = 0
const subs = new Set<(b: Bubble) => void>()

const emit = () => subs.forEach((cb) => cb(cur))

export function say(text: string, opts?: { ms?: number }): void {
  const ms = opts?.ms ?? 2200
  clearTimeout(timer)
  cur = { text, until: Date.now() + ms }
  emit()
  timer = window.setTimeout(hush, ms)
}

export const currentSay = (): string | null => cur?.text ?? null

export function hush(): void {
  clearTimeout(timer)
  if (!cur) return
  cur = null
  emit()
}

export function onSay(cb: (b: Bubble) => void): () => void {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') (window as unknown as { __say?: typeof say }).__say = say
