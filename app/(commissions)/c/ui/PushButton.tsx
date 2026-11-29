'use client'
// "get updates": Web Push for this device, for the order page's status changes and her messages
import { useEffect, useState } from 'react'

const bytes = (b64: string) => {
  const raw = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
const SW = '/commissions-sw.js'

export default function PushButton() {
  const [key, setKey] = useState<string | null>(null)
  const [on, setOn] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return
    fetch('/api/c/push').then((r) => r.json()).then((j) => setKey(j.key ?? null)).catch(() => {})
    navigator.serviceWorker.getRegistration(SW).then((r) => r?.pushManager.getSubscription()).then((s) => setOn(!!s)).catch(() => {})
  }, [])
  if (!key) return null
  const toggle = async () => {
    setMsg('')
    try {
      const reg = await navigator.serviceWorker.register(SW)
      const cur = await reg.pushManager.getSubscription()
      if (cur) {
        await fetch('/api/c/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: cur.endpoint }) })
        await cur.unsubscribe(); setOn(false); return
      }
      if ((await Notification.requestPermission()) !== 'granted') { setMsg('notifications are blocked in this browser'); return }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })
      const r = await fetch('/api/c/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON() }) })
      if (!r.ok) { await sub.unsubscribe(); setMsg('could not turn it on'); return }
      setOn(true)
    } catch { setMsg('could not turn it on') }
  }
  return <button onClick={toggle}>{on ? 'updates on this device ✓' : 'get updates on this device'}{msg && <small> · {msg}</small>}</button>
}
