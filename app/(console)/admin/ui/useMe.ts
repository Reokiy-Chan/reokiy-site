'use client'
import { useEffect, useState } from 'react'
import { canAdmin, canOwner } from '@/app/lib/admin-perms'

export type Me = { loaded: boolean; id: string; isRoot: boolean; admin: boolean; owner: boolean }

/** who is at the console, from /api/admin/me; the server still gates every call, this only decides what to show */
export function useMe(): Me {
  const [me, setMe] = useState<Me>({ loaded: false, id: '', isRoot: false, admin: false, owner: false })
  useEffect(() => {
    fetch('/api/admin/me', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j?.user) return
      const s = { r: j.isRoot ? 'root' : 'user', p: (j.permissions ?? []) as string[] }
      setMe({ loaded: true, id: j.user.id, isRoot: !!j.isRoot, admin: canAdmin(s), owner: canOwner(s) })
    }).catch(() => {})
  }, [])
  return me
}
