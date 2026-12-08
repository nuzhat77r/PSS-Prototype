import { useCallback, useState } from 'react'
import { ApiError, fieldErrors } from '@/api/client'

/**
 * Form state with field errors. `apiError` maps a 400/409 `{message, errors}` body onto the fields
 * (dotted keys such as `sectors.0.amount` are kept as-is; use `err('sectors.0.amount')`).
 */
export function useForm<T extends object>(initial: T | (() => T)) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)

  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => (e[key as string] ? { ...e, [key as string]: '' } : e))
  }, [])

  const patch = useCallback((p: Partial<T>) => setValues((v) => ({ ...v, ...p })), [])

  const apiError = useCallback((err: unknown) => {
    const fe = fieldErrors(err)
    setErrors(fe ?? {})
    setMessage(err instanceof ApiError ? (fe ? (err.body?.message === 'Validation failed' ? 'Please correct the highlighted fields.' : err.body?.message ?? err.message) : err.message) : (err as Error).message)
  }, [])

  const reset = useCallback((v: T) => {
    setValues(v)
    setErrors({})
    setMessage(null)
  }, [])

  /** Error for a key, or for any nested key under it (e.g. `sectors` matches `sectors.0.amount`). */
  const err = useCallback((key: string) => errors[key] || Object.entries(errors).find(([k]) => k.startsWith(`${key}.`))?.[1] || undefined, [errors])

  return { values, setValues, set, patch, errors, setErrors, message, setMessage, apiError, reset, err }
}

