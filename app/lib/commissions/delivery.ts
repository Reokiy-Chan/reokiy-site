import { getCode, consumeCode, type RedeemCode } from '../codes'
import { redeemReward } from '../redeem-reward'
import { getOrder, listOrders, patchOrder } from './orders'
import { withLock } from './lock'

/** Older deliveries also used the code library, but only stored the association on the order. */
export async function deliveryOrderFor(code: RedeemCode) {
  if (code.deliveryOrderId) {
    const order = await getOrder(code.deliveryOrderId)
    return order?.delivery?.codeId === code.id ? order : null
  }
  return (await listOrders((order) => order.delivery?.codeId === code.id))[0] ?? null
}

/** Single-use, account-bound gifts remain accessible to their buyer after opening. */
export function redeemDelivery(id: string, clientId: string, input?: string) {
  return withLock('delivery:' + id, async () => {
    const order = await getOrder(id)
    if (!order?.delivery || order.clientId !== clientId || order.status === 'cancelled') return null
    const code = await getCode(order.delivery.codeId)
    if (!code || (input !== undefined && code.code.toLowerCase() !== input.trim().toLowerCase())) return null
    if (!order.delivery.redeemedAt) {
      // If the process previously stopped after consuming the code, recover the buyer's reward.
      if (!code.used && !await consumeCode(code.id)) return null
      await patchOrder(id, (o) => ({ ...o, delivery: { ...o.delivery!, redeemedAt: Date.now() } }))
    }
    return redeemReward({ ...code, giftAnimation: true }, 1)
  })
}
