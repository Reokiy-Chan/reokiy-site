import { NextRequest } from 'next/server'
import { addPlan, cleanPlan, feedToken, listPlans, removePlan } from '@/app/lib/calendar'
import { gate, reply, fail } from '@/app/lib/admin-guard'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** the plans and the secret of the phone feed (admin sessions only) */
export async function GET(req: NextRequest) {
  const s = await gate(req)
  if (!('uid' in s)) return s
  const [plans, token] = await Promise.all([listPlans(), feedToken()])
  return reply({ plans, token })
}

/** { date, time?, who: { name, avatar? }, what? } adds a plan; { action: 'rotate' } makes a new feed address */
export async function POST(req: NextRequest) {
  const s = await gate(req)
  if (!('uid' in s)) return s
  const b = await req.json().catch(() => null)
  if (b?.action === 'rotate') return reply({ ok: true, token: await feedToken(true) })
  const c = cleanPlan(b)
  if (!c.ok) return fail(c.error)
  return reply({ ok: true, plan: await addPlan(c.plan) })
}

export async function DELETE(req: NextRequest) {
  const s = await gate(req)
  if (!('uid' in s)) return s
  const b = await req.json().catch(() => null)
  if (typeof b?.id !== 'string') return fail('which plan?')
  await removePlan(b.id)
  return reply({ ok: true })
}
