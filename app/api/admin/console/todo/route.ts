import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/app/lib/auth'
import { addTodo, deleteTodo, listTodo, setTodoDone } from '@/app/lib/todo'

export const dynamic = 'force-dynamic'

const bad = (error = 'bad body') => NextResponse.json({ error }, { status: 400 })
const list = async () => NextResponse.json({ todo: await listTodo() })

async function body(req: NextRequest): Promise<any | null> {
  try { const b = await req.json(); return b && typeof b === 'object' ? b : null } catch { return null }
}

export async function POST(req: NextRequest) {
  const s = await getSession(req)
  if (!s || s.setup) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const b = await body(req)
  if (!b || typeof b.label !== 'string') return bad()
  const r = await addTodo(b.label)
  if (!r.ok) return bad(r.error)
  return list()
}

export async function PATCH(req: NextRequest) {
  const s = await getSession(req)
  if (!s || s.setup) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const b = await body(req)
  if (!b || typeof b.id !== 'string' || typeof b.done !== 'boolean') return bad()
  if (!(await setTodoDone(b.id, b.done))) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return list()
}

export async function DELETE(req: NextRequest) {
  const s = await getSession(req)
  if (!s || s.setup) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const b = await body(req)
  if (!b || typeof b.id !== 'string') return bad()
  if (!(await deleteTodo(b.id))) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return list()
}
