import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

const nf = new Intl.NumberFormat('en-US')
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
export const fmtN = (n: number) => nf.format(Math.round(n))
export const fmtMoney = (n: number, currency: string) => `${currency} ${compact.format(n)}`

/** Prototype colour rule for load factor: red when nearly full, amber, blue, otherwise green. */
export function lfTone(pct: number): { bar: string; text?: string } {
  if (pct >= 85) return { bar: '#ef4444', text: 'var(--danger)' }
  if (pct >= 70) return { bar: '#f59e0b', text: 'var(--warning)' }
  if (pct >= 60) return { bar: '#3b82f6' }
  return { bar: '#10b981', text: 'var(--success)' }
}

export function DashAction({ to, children, icon = 'fa-chevron-right', onClick }: { to?: string; children: ReactNode; icon?: string; onClick?: () => void }) {
  const inner = (
    <>
      {children} <i className={`fa-solid ${icon}`} style={{ fontSize: 10 }} />
    </>
  )
  return to ? (
    <Link to={to} className="dash-card-action dash-link">
      {inner}
    </Link>
  ) : onClick ? (
    <button type="button" className="dash-card-action dash-link" style={{ background: 'none', border: 0, padding: 0, font: 'inherit' }} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <span className="dash-card-action">{inner}</span>
  )
}

/** Count-up animation of the prototype's KPI numbers. */
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const start = from.current
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 900)
      const v = start + (value - start) * k
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(step)
      else from.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className="count-up">{decimals ? shown.toFixed(decimals) : nf.format(Math.floor(shown))}</span>
}

