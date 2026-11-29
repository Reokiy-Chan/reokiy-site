import { NextRequest } from 'next/server'
import { getConfig, saveConfig } from '@/app/lib/commissions/config'
import { parsePromo } from '@/app/lib/commissions/promos'
import type { Promo } from '@/app/lib/commissions/types'
import { createCode, deleteCode, getCode, getCodeByString, listCodes, updateCode } from '@/app/lib/codes'
import { guard, audit, send, bad } from '../guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the promotions, each with how many times its code has been used */
export async function GET(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const [cfg, codes] = await Promise.all([getConfig(), listCodes()])
  const promos = (cfg.promos ?? []).map((p) => ({ ...p, uses: codes.find((c) => c.id === p.codeId)?.useCount ?? 0 }))
  return send({ promos, types: cfg.types.map((t) => ({ key: t.key, name: t.name })) })
}

/** create or edit one promotion (an `id` in the body edits). Its code, when it has one, is made or kept in step in the codes system, which counts and limits the uses */
export async function POST(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b) return bad('bad promotion')
  const cfg = await getConfig()
  const list = cfg.promos ?? []
  const old = typeof b.id === 'string' ? list.find((p) => p.id === b.id) : undefined
  if (typeof b.id === 'string' && !old) return bad('unknown promotion', 404)
  const r = parsePromo(b, cfg.types.map((t) => t.key), old)
  if (!r.ok) return bad(r.error)
  const p: Promo = r.promo

  const existing = p.code ? await getCodeByString(p.code) : null
  if (existing && existing.id !== old?.codeId) return bad('that code already exists')
  if (!p.code) {
    if (old?.codeId) await deleteCode(old.codeId)
    delete p.codeId
  } else {
    const fields = p.kind === 'gift'
      ? { code: p.code, label: p.name, rewardType: 'image' as const, rewardContent: p.image, rewardTitle: p.name, giftAnimation: true, maxUses: p.maxUses, discount: undefined }
      : { code: p.code, label: p.name, rewardType: 'discount' as const, rewardContent: 'commission discount', maxUses: p.maxUses, discount: { ...(p.kind === 'percent' ? { percent: p.value } : { cents: p.value }), ...(p.types.length === 1 ? { type: p.types[0] } : {}) } }
    if (old?.codeId && (await getCode(old.codeId))) await updateCode(old.codeId, fields)
    else p.codeId = (await createCode(fields)).id
  }

  await saveConfig({ ...cfg, promos: old ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p] })
  await audit(s, 'commission.config', 'promo', `${old ? 'edit' : 'new'} ${p.name}`)
  return send({ ok: true, promo: p })
}

export async function DELETE(req: NextRequest) {
  const s = await guard(req)
  if (!('uid' in s)) return s
  const id = req.nextUrl.searchParams.get('id')
  const cfg = await getConfig()
  const p = (cfg.promos ?? []).find((x) => x.id === id)
  if (!p) return bad('unknown promotion', 404)
  if (p.codeId) await deleteCode(p.codeId)
  await saveConfig({ ...cfg, promos: (cfg.promos ?? []).filter((x) => x.id !== id) })
  await audit(s, 'commission.config', 'promo', `deleted ${p.name}`)
  return send({ ok: true })
}
