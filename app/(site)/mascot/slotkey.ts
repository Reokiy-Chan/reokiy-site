// Which slots.json entry animates a pose taken on behalf of an action: `pose@action` if it exists; else the general `pose`
// only when it is marked `shared: true`; else none (the pose stays without a clip).
export type KeySlot = { shared?: boolean }
export function slotKeyFor(slots: Record<string, KeySlot>, pose: string, ctx: string): string | null {
  if (ctx && slots[`${pose}@${ctx}`]) return `${pose}@${ctx}`
  return slots[pose]?.shared ? pose : null
}
/** 'pose@action' -> { pose, action }; a bare pose has action ''. */
export function splitKey(key: string): { pose: string; action: string } {
  const i = key.indexOf('@')
  return i < 0 ? { pose: key, action: '' } : { pose: key.slice(0, i), action: key.slice(i + 1) }
}
