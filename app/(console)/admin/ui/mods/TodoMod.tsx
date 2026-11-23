'use client'

import { useEffect, useRef, useState } from 'react'
import type { TodoItem } from '@/app/lib/todo'
import { useShell } from '../Shell'

const URL_ = '/api/admin/console/todo'

export default function TodoMod({ todo }: { todo: TodoItem[] }) {
  const { toast } = useShell()
  const [items, setItems] = useState<TodoItem[]>(todo)
  const [text, setText] = useState('')
  const busy = useRef(0)

  // adopt polled data unless a write is in flight
  useEffect(() => { if (busy.current === 0) setItems(todo) }, [todo])

  const send = async (method: 'POST' | 'PATCH' | 'DELETE', body: object, rollback: TodoItem[]) => {
    busy.current++
    try {
      const res = await fetch(URL_, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const d = await res.json().catch(() => null)
      if (!res.ok || !d?.todo) {
        setItems(rollback)
        toast(d?.error === 'too many items' ? 'the list is full, tick some off first' : "that didn't save, try again")
      } else if (busy.current === 1) setItems(d.todo)
    } catch {
      setItems(rollback)
      toast("that didn't save, try again")
    } finally { busy.current-- }
  }

  const flip = (t: TodoItem) => {
    const before = items
    setItems(items.map(x => (x.id === t.id ? { ...x, done: !x.done } : x)))
    void send('PATCH', { id: t.id, done: !t.done }, before)
  }
  const remove = (t: TodoItem) => {
    const before = items
    setItems(items.filter(x => x.id !== t.id))
    void send('DELETE', { id: t.id }, before)
  }
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const label = text.trim()
    if (!label) return
    const before = items
    setItems([...items, { id: `tmp-${Date.now()}`, label, done: false, createdAt: Date.now() }])
    setText('')
    void send('POST', { label }, before)
  }

  const left = items.filter(t => !t.done).length
  return (
    <div className="mod">
      <div className="kick"><span>to do</span><span>{left} left</span></div>
      <div className="notes tape">
        {items.map(t => (
          <div className="trow" key={t.id}>
            <button type="button" className={t.done ? 'done' : ''} aria-pressed={t.done} onClick={() => flip(t)}>
              <i>{t.done ? '✓' : ''}</i><span>{t.label}</span>
            </button>
            <button type="button" className="del" aria-label={`delete ${t.label}`} onClick={() => remove(t)}>×</button>
          </div>
        ))}
        <form onSubmit={add}>
          <input value={text} onChange={e => setText(e.target.value)} maxLength={80} placeholder="add a note ♡" aria-label="new to do" />
        </form>
      </div>
    </div>
  )
}
