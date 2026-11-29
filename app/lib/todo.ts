import path from 'path'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { USE_KV, getRedis } from './redis'

export interface TodoItem { id: string; label: string; done: boolean; createdAt: number; doneAt?: number }

const KV_KEY = 'reokiy:todo'
const MAX_ITEMS = 30
const DONE_TTL = 7 * 24 * 3600_000
const DATA_DIR = process.env.VERCEL ? '/tmp' : path.join(/* turbopackIgnore: true */ process.cwd(), 'data')
const FILE = path.join(/* turbopackIgnore: true */ DATA_DIR, 'todo.json')

async function load(): Promise<TodoItem[]> {
  if (USE_KV) {
    const raw = await (await getRedis()).get<TodoItem[] | string>(KV_KEY)
    if (!raw) return []
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(v) ? v : []
  }
  try {
    if (!existsSync(FILE)) return []
    const v = JSON.parse(readFileSync(FILE, 'utf-8'))
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

async function save(list: TodoItem[]): Promise<void> {
  if (USE_KV) { await (await getRedis()).set(KV_KEY, JSON.stringify(list)); return }
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  writeFileSync(FILE, JSON.stringify(list))
}

export async function listTodo(): Promise<TodoItem[]> {
  const list = await load()
  const now = Date.now()
  const kept = list.filter(t => !(t.done && t.doneAt && now - t.doneAt > DONE_TTL))
  if (kept.length !== list.length) await save(kept).catch(() => {})
  return kept
}

export async function addTodo(label: string): Promise<{ ok: true; item: TodoItem } | { ok: false; error: string }> {
  const text = String(label ?? '').trim()
  if (text.length < 1 || text.length > 80) return { ok: false, error: 'label must be 1 to 80 characters' }
  const list = await listTodo()
  if (list.length >= MAX_ITEMS) return { ok: false, error: 'too many items' }
  const item: TodoItem = { id: crypto.randomUUID(), label: text, done: false, createdAt: Date.now() }
  await save([...list, item])
  return { ok: true, item }
}

export async function setTodoDone(id: string, done: boolean): Promise<TodoItem | null> {
  const list = await listTodo()
  const it = list.find(t => t.id === id)
  if (!it) return null
  it.done = done
  if (done) it.doneAt = Date.now(); else delete it.doneAt
  await save(list)
  return it
}

export async function deleteTodo(id: string): Promise<boolean> {
  const list = await listTodo()
  const next = list.filter(t => t.id !== id)
  if (next.length === list.length) return false
  await save(next)
  return true
}
