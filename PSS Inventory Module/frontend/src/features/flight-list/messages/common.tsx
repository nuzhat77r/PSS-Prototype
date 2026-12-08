import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { DatedFlight } from '@/api/types'
import { useToast } from '@/components/Toast'
import { routeText, useDatedFlight } from '../hooks'
import './messages.css'

// ---------- dates / formatting (everything GMT, as the screens say) ----------

export const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
export const DAY = 86_400_000
export const pad = (n: number, l = 2) => String(n).padStart(l, '0')
export const fmtD = (ms: number) => {
  const d = new Date(ms)
  return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear()
}
export const fmtT = (ms: number) => {
  const d = new Date(ms)
  return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds())
}
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const ddmmm = (ms: number) => pad(new Date(ms).getUTCDate()) + MON[new Date(ms).getUTCMonth()]
export const ddmmmyy = (ms: number) => ddmmm(ms) + String(new Date(ms).getUTCFullYear()).slice(-2)
/** Date input + time input -> epoch ms (UTC), or null when no date is given. */
export const tms = (d: string, t: string, def: string): number | null => {
  if (!d) return null
  let tv = t || def
  if (tv.length === 5) tv += ':00'
  const v = Date.parse(d + 'T' + tv + 'Z')
  return Number.isNaN(v) ? null : v
}
/** "BS201%OCT26" style search: % is a wildcard, case-insensitive. */
export const like = (s: string): RegExp | null => {
  s = s.trim()
  return s ? new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*'), 'i') : null
}
export const STAFF = ['Kamal Md. Asif', 'Robin Robayet Ahmed', 'Tanni Nishat Tasnim', 'Rizu Rizuana Hasan', 'Al Mamun', 'Haque Sabbir', 'Kader Ripon', 'Lakshmi', 'Nizu', 'Pranto', 'Hasan', 'Kabir']
/** "System", the staff, and anyone else who appears in the loaded messages. */
export const peopleList = (seen: string[] = []) => ['System', ...Array.from(new Set([...STAFF, 'Milon Hossain', ...seen.filter((s) => s !== 'System')])).sort((a, b) => a.localeCompare(b))]
export const L = (a: string[]) => a.map((x) => ({ v: x, l: x }))
export const PER_PAGE = ['10', '20', '50', '100']

export function downloadBlob(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
export const downloadText = (name: string, txt: string) => downloadBlob(name, new Blob([txt], { type: 'text/plain' }))

export async function copyText(t: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(t)
      return true
    }
  } catch {
    /* fall through to the textarea fallback */
  }
  const a = document.createElement('textarea')
  a.value = t
  a.style.position = 'fixed'
  a.style.opacity = '0'
  document.body.appendChild(a)
  a.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  a.remove()
  return ok
}

// ---------- the flight ----------

export interface FlightInfo {
  id: string
  code: string
  al: string
  num: string
  dep: string
  arr: string
  dateIso: string
  day: number
  dayText: string
  route: string
  time: string
  aircraft: string
  aircraftType: string
  reg: string
  capacity: number
  used: number
  available: number
}

export function flightInfo(f: DatedFlight): FlightInfo {
  const first = f.legs[0]
  const last = f.legs[f.legs.length - 1]
  const day = Date.parse(f.date + 'T00:00:00Z')
  return {
    id: f.id,
    code: f.flightNumber,
    al: f.flightNumber.slice(0, 2),
    num: f.flightNumber.slice(2),
    dep: first?.origin ?? '',
    arr: last?.destination ?? '',
    dateIso: f.date,
    day,
    dayText: ddmmmyy(day),
    route: routeText(f),
    time: first && last ? first.departureTime + ' → ' + last.arrivalTime + ' LT' : '',
    aircraft: f.aircraftType + ' · ' + f.aircraftRegistration,
    aircraftType: f.aircraftType,
    reg: f.aircraftRegistration,
    capacity: f.capacity,
    used: f.booked,
    available: f.available,
  }
}

/** Loads the flight of the route (/flights/list/:id/...) and renders the screen once it is there. */
export function FlightGate({ children }: { children: (flight: FlightInfo, id: string) => ReactNode }) {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const q = useDatedFlight(flightId)
  if (q.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading flight…</div>
  if (q.error || !q.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{q.error?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  return <>{children(flightInfo(q.data), q.data.id)}</>
}

export const menuPath = (id: string) => '/flights/list/' + encodeURIComponent(id) + '/messages'
export const screenPath = (id: string, screen: string) => menuPath(id) + '/' + screen

// ---------- toast ----------

/** Screen toasts go through the app's shared toast stack (the element is kept for the callers' markup). */
export function useScreenToast(_p?: string, _defaultIcon?: string, _errIcon?: string) {
  const app = useToast()
  const toast = useCallback(
    (text: string, opt?: { icon?: string; err?: boolean }, _ms?: number) => {
      if (opt?.err) app.error(text)
      else if (opt?.icon === 'fa-triangle-exclamation') app.warning(text)
      else app.success(text)
    },
    [app],
  )
  return [null, toast] as const
}

/** Flight summary strip under the page header. */
export function FlightStrip({ flight }: { flight: FlightInfo }) {
  return (
    <section className="panel panel-body msg-flight">
      <span className="flight-no">{flight.code}</span>
      <div><label>Date</label><b>{flight.dayText}</b></div>
      <div><label>Route</label><b>{flight.route}</b></div>
      <div><label>Departure</label><b>{flight.time}</b></div>
      <div><label>Aircraft</label><b>{flight.aircraft}</b></div>
      <div><label>Seats</label><b>{flight.capacity} ({flight.used} used · {flight.available} free)</b></div>
    </section>
  )
}

// ---------- searchable single / multi select ----------

export interface Opt {
  v: string
  l: string
}

interface ComboBase {
  /** Kept for the callers; the combo is styled once as .msg-combo. */
  p?: string
  options: Opt[]
  blank?: string
  placeholder: string
  search?: boolean
  cols?: boolean
}

function ComboInner({ options, blank, placeholder, search, cols, multi, value, onChange }: ComboBase & { multi: boolean; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const host = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const opts: Opt[] = (blank ? [{ v: '', l: blank }] : []).concat(options)
  useEffect(() => {
    if (!open) return
    const click = (e: MouseEvent) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('click', click)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('click', click)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  useEffect(() => {
    if (open && search) input.current?.focus()
  }, [open, search])
  let label = placeholder
  if (value.length === 1) label = opts.find((x) => x.v === value[0])?.l ?? value[0]
  else if (value.length > 1) label = value.length + ' selected'
  const t = q.trim().toLowerCase()
  const rows = opts.filter((x) => !t || x.l.toLowerCase().includes(t))
  return (
    <div ref={host} className={`msg-combo${open ? ' open' : ''}`}>
      <button
        type="button"
        className={`msg-cbtn`}
        onClick={() => {
          if (!open) setQ('')
          setOpen(!open)
        }}
      >
        <span className={`msg-clabel${value.length ? '' : ' ph'}`}>{label}</span>
        <i className="fa-solid fa-caret-down" />
      </button>
      <div className={`msg-cpanel`} onClick={(e) => e.stopPropagation()}>
        {search && <input ref={input} className={`msg-csearch`} placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} />}
        {multi && (
          <div className={`msg-cact`}>
            <button type="button" onClick={() => onChange(opts.filter((x) => x.v !== '').map((x) => x.v))}>Select all</button>
            <button type="button" onClick={() => onChange([])}>Clear</button>
          </div>
        )}
        <div className={`msg-clist${cols ? ' cols' : ''}`}>
          {rows.length ? (
            rows.map((x) => {
              const on = multi ? value.includes(x.v) : value.includes(x.v) || (x.v === '' && !value.length)
              return (
                <div
                  key={x.v}
                  className={`msg-copt${on ? ' on' : ''}`}
                  onClick={() => {
                    if (multi) onChange(value.includes(x.v) ? value.filter((y) => y !== x.v) : [...value, x.v])
                    else {
                      onChange(x.v === '' ? [] : [x.v])
                      setOpen(false)
                    }
                  }}
                >
                  {multi && <span className="bx">{on && <i className="fa-solid fa-check" />}</span>}
                  <span>{x.l}</span>
                </div>
              )
            })
          ) : (
            <div className={`msg-cempty`}>No match</div>
          )}
        </div>
      </div>
    </div>
  )
}

export function SelectCombo(props: ComboBase & { value: string; onChange: (v: string) => void }) {
  const { value, onChange, ...rest } = props
  return <ComboInner {...rest} multi={false} value={value ? [value] : []} onChange={(v) => onChange(v[0] ?? '')} />
}

export function MultiCombo(props: ComboBase & { value: string[]; onChange: (v: string[]) => void }) {
  return <ComboInner {...props} multi />
}

// ---------- pager ----------

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const set = [...new Set([1, pages, page - 1, page, page + 1])].filter((x) => x >= 1 && x <= pages).sort((a, b) => a - b)
  const out: ReactNode[] = []
  let last = 0
  set.forEach((x) => {
    if (x - last > 1) out.push(<span key={'g' + x} className="pagination-ellipsis">…</span>)
    out.push(
      <button key={x} type="button" className={`pagination-btn${x === page ? ' active' : ''}`} onClick={() => onPage(x)}>
        {x}
      </button>,
    )
    last = x
  })
  return (
    <div className="pagination-controls">
      <button type="button" className="pagination-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><i className="fa-solid fa-angle-left" /></button>
      {out}
      <button type="button" className="pagination-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><i className="fa-solid fa-angle-right" /></button>
    </div>
  )
}
