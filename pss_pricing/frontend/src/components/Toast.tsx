import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

type ToastKind = 'success' | 'warning' | 'error'
/** Optional button on a toast, e.g. "View job" (callers pass their own navigate). */
export interface ToastAction {
  label: string
  onClick: () => void
}
interface ToastItem {
  id: number
  kind: ToastKind
  message: string
  action?: ToastAction
}

export interface ToastApi {
  success: (message: string, action?: ToastAction) => void
  /** Saved, but with something to look at (e.g. the aircraft also flying another flight then). Stays longer. */
  warning: (message: string, action?: ToastAction) => void
  error: (message: string, action?: ToastAction) => void
}

const ToastContext = createContext<ToastApi | null>(null)

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const push = useCallback((kind: ToastKind, message: string, action?: ToastAction) => {
    const id = nextId++
    setToasts((t) => [...t, { id, kind, message, action }])
    // Warnings, and toasts with an action, stay longer so there's time to read or click them.
    setTimeout(() => dismiss(id), kind === 'warning' ? 12000 : action ? 8000 : 3500)
  }, [dismiss])

  const api = useMemo<ToastApi>(() => ({ success: (m, a) => push('success', m, a), warning: (m, a) => push('warning', m, a), error: (m, a) => push('error', m, a) }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-app ${t.kind}`}>
            <i className={`fa-solid ${t.kind === 'success' ? 'fa-circle-check' : t.kind === 'warning' ? 'fa-triangle-exclamation' : 'fa-circle-exclamation'}`} />
            <span className="toast-message">{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 ms-2 align-baseline toast-action"
                onClick={() => {
                  t.action!.onClick()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
