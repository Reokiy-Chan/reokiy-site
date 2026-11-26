// A small fetch helper for the rooms: json in, { ok, error } out. A network failure is an answer too, never a throw.
export type Res = { ok: boolean; error?: string; [k: string]: unknown }

export async function call(url: string, method: 'POST' | 'PATCH' | 'DELETE' | 'PUT', body?: unknown): Promise<Res> {
  try {
    const r = await fetch(url, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    const d = (await r.json().catch(() => null)) as Res | null
    if (!r.ok) return { ...(d ?? {}), ok: false, error: (d?.error as string | undefined) ?? (r.status === 403 ? 'you are not allowed to do that' : 'that did not work, try again') }
    return { ...(d ?? {}), ok: true }
  } catch {
    return { ok: false, error: 'could not reach the server, try again' }
  }
}

export const when = (t: number | string | undefined) => (t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'never')
export const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000))
  if (m < 60) return `${m || 1} min ago`
  const h = Math.round(m / 60)
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}
