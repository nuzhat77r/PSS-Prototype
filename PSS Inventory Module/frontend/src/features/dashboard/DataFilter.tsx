import { useEffect, useRef, useState } from 'react'
import type { DateRange } from '@/api/types'

export type FilterPreset = 'all' | 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear' | 'custom'
export interface FilterState { preset: FilterPreset; from?: string; to?: string }

const OPTIONS: { id: FilterPreset; label: string }[] = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'thisYear', label: 'This Year' },
  { id: 'lastYear', label: 'Last Year' },
  { id: 'custom', label: 'Custom Range...' },
]

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

export interface ResolvedFilter extends DateRange { label: string; days: number }

/** Turns the Data Filter into the date range the dashboard queries use. "All Dates" is the default
 *  rolling view: the last 7 days up to today. The ops snapshot (flights, alerts, …) is for the range end. */
export function resolveFilter(f: FilterState, now = new Date()): ResolvedFilter {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let from = addDays(today, -6)
  let to = today
  switch (f.preset) {
    case 'today': from = today; break
    case 'yesterday': from = to = addDays(today, -1); break
    case 'last7': break
    case 'thisMonth': from = new Date(today.getFullYear(), today.getMonth(), 1); break
    case 'lastMonth': from = new Date(today.getFullYear(), today.getMonth() - 1, 1); to = new Date(today.getFullYear(), today.getMonth(), 0); break
    case 'thisYear': from = new Date(today.getFullYear(), 0, 1); break
    case 'lastYear': from = new Date(today.getFullYear() - 1, 0, 1); to = new Date(today.getFullYear() - 1, 11, 31); break
    case 'custom':
      if (f.from && f.to && f.to >= f.from && (new Date(f.to).getTime() - new Date(f.from).getTime()) / 86400000 < 366) return { from: f.from, to: f.to, label: `${f.from} → ${f.to}`, days: Math.round((new Date(f.to).getTime() - new Date(f.from).getTime()) / 86400000) + 1 }
      break
  }
  const label = OPTIONS.find((o) => o.id === f.preset)?.label ?? 'All Dates'
  return { from: iso(from), to: iso(to), label, days: Math.round((to.getTime() - from.getTime()) / 86400000) + 1 }
}

/** The prototype's "Data Filter" dropdown with its custom-range inputs. */
export function DataFilter({ value, onChange }: { value: FilterState; onChange: (f: FilterState) => void }) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(() => iso(new Date()))
  const [to, setTo] = useState(() => iso(new Date()))
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const text = value.preset === 'custom' && value.from && value.to ? `${value.from} → ${value.to}` : (OPTIONS.find((o) => o.id === value.preset)?.label ?? 'All Dates')
  const apply = (f: string, t: string) => {
    if (f && t) onChange({ preset: 'custom', from: f, to: t })
  }
  const pick = (id: FilterPreset) => {
    setOpen(false)
    if (id === 'custom') apply(from, to)
    else onChange({ preset: id })
  }

  return (
    <div className="data-filter-wrap" ref={ref}>
      <label className="data-filter-label">Data Filter</label>
      <div className="data-filter-dropdown-wrap">
        <button type="button" className={`data-filter-btn${open ? ' open' : ''}`} onClick={() => setOpen((o) => !o)}>
          <i className="fa-solid fa-calendar-days" />
          <span>{text}</span>
          <i className="fa-solid fa-chevron-down data-filter-chevron" />
        </button>
        <div className={`data-filter-menu${open ? ' open' : ''}`}>
          {OPTIONS.map((o) => (
            <div key={o.id} className={`df-option${o.id === 'custom' ? ' df-custom-trigger' : ''}${value.preset === o.id ? ' active' : ''}`} onClick={() => pick(o.id)}>{o.label}</div>
          ))}
        </div>
      </div>
      {value.preset === 'custom' && (
        <div className="data-filter-custom" style={{ display: 'block' }}>
          <div className="df-custom-range">
            <label className="df-range-label">From</label>
            <input type="date" className="df-date-input" value={from} max={to} onChange={(e) => { setFrom(e.target.value); apply(e.target.value, to) }} />
            <label className="df-range-label">To</label>
            <input type="date" className="df-date-input" value={to} min={from} onChange={(e) => { setTo(e.target.value); apply(from, e.target.value) }} />
            <button type="button" className="df-apply-btn" onClick={() => apply(from, to)}><i className="fa-solid fa-check" /> Apply</button>
          </div>
        </div>
      )}
    </div>
  )
}
