'use client'
import { useSyncExternalStore } from 'react'

const noop = () => () => {}

/** True when the URL has ?mockup (server snapshot is false, so hydration is safe). */
export function useMockupMode(): boolean {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(location.search).has('mockup'),
    () => false,
  )
}
