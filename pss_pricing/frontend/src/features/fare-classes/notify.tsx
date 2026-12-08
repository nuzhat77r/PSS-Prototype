/** The two toast styles of the fare-class prototypes: List of Fare Class's `showNotification` and webix.message. */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import './fare-classes.css'

type Kind = 'success' | 'error' | 'info'
interface Item {
  id: number
  message: string
  type: Kind
  leaving?: boolean
}

function useTimedList(lifetime: number, outDelay: number) {
  const [items, setItems] = useState<Item[]>([])
  const seq = useRef(0)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const show = useCallback(
    (message: string, type: Kind = 'info') => {
      const id = ++seq.current
      setItems((l) => [...l, { id, message, type }])
      timers.current.push(
        window.setTimeout(() => setItems((l) => l.map((i) => (i.id === id ? { ...i, leaving: true } : i))), lifetime),
        window.setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), lifetime + outDelay),
      )
    },
    [lifetime, outDelay],
  )
  return [items, show] as const
}

/** ListOfFareClass.html showNotification(): fixed top-right card, 5 s. */
export function useListNotifications() {
  const [items, show] = useTimedList(5000, 300)
  const nodes = items.map((n) => {
    const style: CSSProperties = {
      position: 'fixed',
      top: 80,
      right: 20,
      background: n.type === 'success' ? '#dcfce7' : n.type === 'error' ? '#fee2e2' : '#dbeafe',
      border: `1px solid ${n.type === 'success' ? '#86efac' : n.type === 'error' ? '#fca5a5' : '#93c5fd'}`,
      color: n.type === 'success' ? '#22543d' : n.type === 'error' ? '#742a2a' : '#1e3a8a',
      padding: '12px 20px',
      borderRadius: 6,
      fontSize: 12,
      fontWeight: 500,
      zIndex: 1002,
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
      animation: `${n.leaving ? 'fcSlideOut' : 'fcSlideIn'} 0.3s ease`,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
    }
    return (
      <div key={n.id} className={`notification ${n.type}`} style={style}>
        <span className={`mdi ${n.type === 'success' ? 'mdi-check-circle' : n.type === 'error' ? 'mdi-alert-circle' : 'mdi-information'}`}></span>
        {n.message}
      </div>
    )
  })
  return [nodes, show] as const
}

/** webix.message({type, text}) as used by CreateNewFareClass.html (webix default: 4 s, stacked top-right). */
export function useWebixMessages() {
  const [items, show] = useTimedList(4000, 0)
  const node = items.length ? (
    <div className="webix_message_area fc_webix_area" role="alert">
      {items.map((m) => (
        <div key={m.id} className={`webix_message webix_${m.type === 'info' ? 'info' : m.type}`}>
          <div>{m.message}</div>
        </div>
      ))}
    </div>
  ) : null
  return [node, show] as const
}
