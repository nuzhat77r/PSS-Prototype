import { useEffect, useState } from 'react'

/** useState that persists to localStorage. Falls back to in-memory state when storage is unavailable. */
export function useLocalStorageState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw !== null ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Ignore: private mode or quota exceeded.
    }
  }, [key, value])

  return [value, setValue] as const
}
