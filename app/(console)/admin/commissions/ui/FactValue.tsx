'use client'
// A fact's value; booth links turn into the item (picture, name, shop, price) through the same public route the order form uses.
import { useEffect, useState } from 'react'
import { sniff } from '@/app/lib/commissions/links'

type Item = { name: string; shop: string; img: string | null; eurCents: number | null }
const cache = new Map<string, Item | null>()
const wait = new Map<string, Promise<void>>()
const load = (id: string) => {
  let p = wait.get(id)
  if (!p) { p = fetch(`/api/c/booth/${id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => { cache.set(id, j) }); wait.set(id, p) }
  return p
}

function Booth({ id, url }: { id: string; url: string }) {
  const [, bump] = useState(0)
  useEffect(() => { let live = true; if (!cache.has(id)) load(id).then(() => live && bump((n) => n + 1)); return () => { live = false } }, [id])
  const it = cache.get(id)
  return (
    <a className="boothrow" href={url} target="_blank" rel="noreferrer">
      <i style={it?.img ? { backgroundImage: `url(${it.img})` } : undefined} />
      <span><b>{it ? it.name : cache.has(id) ? `booth #${id}` : 'reading booth…'}</b><small>{it ? `${it.shop} · #${id}` : url.replace(/^https?:\/\//, '')}</small></span>
      {it && typeof it.eurCents === 'number' && <em>€{it.eurCents / 100}</em>}
    </a>
  )
}

export default function FactValue({ v }: { v: string }) {
  const parts = v.split('\n')
  return <>{parts.map((p, i) => { const l = /^https?:\/\//i.test(p.trim()) ? sniff(p.trim()) : null; return l?.kind === 'booth' && l.id ? <Booth key={i} id={l.id} url={l.url} /> : <span key={i}>{p}{i < parts.length - 1 ? <br /> : null}</span> })}</>
}
