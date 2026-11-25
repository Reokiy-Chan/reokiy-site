'use client'
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

/** a local copy of server data to edit: it follows the server while untouched, and `dirty` says there is something to save */
export function useDraft<T>(src: T): [T, Dispatch<SetStateAction<T>>, boolean] {
  const key = JSON.stringify(src)
  const [v, setV] = useState(src)
  const base = useRef(key)
  useEffect(() => {
    setV((cur) => (JSON.stringify(cur) === base.current ? src : cur))
    base.current = key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return [v, setV, JSON.stringify(v) !== key]
}
