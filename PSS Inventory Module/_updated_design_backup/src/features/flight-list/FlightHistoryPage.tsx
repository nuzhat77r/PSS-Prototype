import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { FlightHistoryEvent } from '@/api/types'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { flightDay, routeText, timeText, useDatedFlight, useFlightHistory } from './hooks'
import './flight-list-main.css'

const TYPES = ['File Modification', 'Ticket Modification', 'Changing flight time', 'Flight Schedule Creation', 'Flight Schedule Modification', 'Flight Creation', 'Flight Modification', 'Flight Closed', 'Nesting template modification', 'Nesting template application', 'Flight opened']
const PAGE = 15
const LT_HOURS = 6 // local time is GMT+6 (Dhaka), as in the prototype
const pad = (n: number) => String(n).padStart(2, '0')
const fmtD = (d: Date) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
const fmtT = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
const isoDay = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

/** Flight History page: every event of one dated flight, with event-type / date filters, paging and Excel (CSV) export. */
export function FlightHistoryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const flightQ = useDatedFlight(id)
  const histQ = useFlightHistory(id)
  const fl = flightQ.data
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [hide, setHide] = useState(false)
  const [applied, setApplied] = useState({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const ms = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (fl) document.title = `History ${fl.flightNumber} | US-Bangla Inventory`
  }, [fl])
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ms.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const events = histQ.data ?? []
  const shown = useMemo(
    () =>
      events.filter((e) => {
        if (chosen.size && !chosen.has(e.type)) return false
        if (hide && e.pnr) return false
        const iso = isoDay(new Date(new Date(e.at).getTime() + LT_HOURS * 3600000))
        if (applied.from && iso < applied.from) return false
        if (applied.to && iso > applied.to) return false
        return true
      }),
    [events, chosen, hide, applied],
  )
  const pages = Math.max(1, Math.ceil(shown.length / PAGE))
  const cur = Math.min(page, pages)
  const slice = shown.slice((cur - 1) * PAGE, cur * PAGE)
  const label = chosen.size === 0 ? 'Event type' : chosen.size === TYPES.length ? 'All event types' : `${chosen.size} selected`

  const route = fl ? routeText(fl) : ''
  const dep = fl?.legs[0]?.origin ?? ''
  const arr = fl?.legs[fl.legs.length - 1]?.destination ?? ''
  const when = fl ? `${fl.date.split('-').reverse().join('/')} ${fl.legs[0]?.departureTime ?? ''}` : ''

  const pager = () => (
    <>
      <button disabled={cur === 1} onClick={() => setPage(1)}><i className="fa-solid fa-angles-left" /></button>
      <button disabled={cur === 1} onClick={() => setPage(cur - 1)}><i className="fa-solid fa-angle-left" /></button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <button key={n} className={n === cur ? 'on' : ''} onClick={() => setPage(n)}>{n}</button>)}
      <button disabled={cur === pages} onClick={() => setPage(cur + 1)}><i className="fa-solid fa-angle-right" /></button>
      <button disabled={cur === pages} onClick={() => setPage(pages)}><i className="fa-solid fa-angles-right" /></button>
    </>
  )

  const excel = () => {
    const qt = (s: unknown) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'
    const rows = [['Date', 'Time (LT)', 'Time (GMT)', 'Created by', 'PNR', 'Passenger', 'Description', 'Type']].concat(
      shown.map((e: FlightHistoryEvent) => {
        const gmt = new Date(e.at)
        const lt = new Date(gmt.getTime() + LT_HOURS * 3600000)
        return [fmtD(lt), fmtT(lt), fmtT(gmt), e.by, e.pnr || '', e.passenger || '', e.description.replace(/\n/g, ' | '), e.type]
      }),
    )
    const blob = new Blob(['﻿' + rows.map((r) => r.map(qt).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `flight_history_${fl?.flightNumber ?? ''}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="fl-hs-root" id="historyView">
      <main className="hs-page">
        <header className="hs-head">
          <div>
            <nav className="hs-crumbs"><i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><span>Flight List</span><i className="fa-solid fa-chevron-right" /><b>History</b></nav>
            <h1 className="hs-title"><i className="fa-solid fa-clock-rotate-left" />Flight History</h1>
          </div>
          <button className="hs-btn hs-btn-ghost" id="hsCloseBtn" type="button" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
        </header>

        <section className="hs-flight" id="hsFlight">
          {fl ? (
            <>
              <div className="hs-fn"><b>{fl.flightNumber}</b><small>{flightDay(fl.date)}</small></div>
              <div className="hs-fitem"><label>Route</label><b>{route}</b></div>
              <div className="hs-fitem"><label>Departure</label><b>{timeText(fl, false, (c) => airports.byCode.get(c))}</b></div>
              <div className="hs-fitem"><label>Aircraft</label><b>{fl.aircraftType} · {fl.aircraftRegistration}</b></div>
              <div className="hs-fitem"><label>Seats</label><b>{fl.capacity} ({fl.booked} used · {fl.available} free)</b></div>
              <div className="hs-fitem"><label>Load factor</label><b>{fl.loadFactorPct}%</b></div>
              <span className={`hs-tag ${fl.salesOpen ? '' : 'closed'}`}><i className={`fa-solid ${fl.salesOpen ? 'fa-lock-open' : 'fa-lock'}`} /> {fl.salesOpen ? 'Open for sale' : 'Closed for sale'}</span>
            </>
          ) : null}
        </section>

        <section className="hs-filters">
          <div className="hs-grid">
            <div className="hs-field hs-evt">
              <label>Event type</label>
              <div className="hs-ms" id="hsMs" ref={ms}>
                <button type="button" className="hs-msbtn" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}><span>{label}</span><i className="fa-solid fa-caret-down" /></button>
                <div className={`hs-mspanel${open ? ' open' : ''}`}>
                  <div className="hs-msactions">
                    <button type="button" className="hs-all" onClick={() => setChosen(new Set(TYPES))}><i className="fa-solid fa-plus" /> Select all</button>
                    <button type="button" className="hs-none" onClick={() => setChosen(new Set())}><i className="fa-solid fa-trash-can" /> Deselect all</button>
                  </div>
                  <div className="hs-mslist">
                    {TYPES.map((t) => (
                      <label key={t}><input type="checkbox" value={t} checked={chosen.has(t)} onChange={(e) => setChosen((s) => { const n = new Set(s); if (e.target.checked) n.add(t); else n.delete(t); return n })} /> {t}</label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="hs-field"><label htmlFor="hsFrom">From</label><input type="date" className="hs-input" id="hsFrom" placeholder="dd/mm/yyyy" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="hs-field"><label htmlFor="hsTo">To</label><input type="date" className="hs-input" id="hsTo" placeholder="dd/mm/yyyy" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            <label className="hs-hide"><input type="checkbox" id="hsHideBooking" checked={hide} onChange={(e) => { setHide(e.target.checked); setPage(1) }} /> Hide Booking Events</label>
          </div>
          <div className="hs-actions">
            <button className="hs-btn hs-btn-primary" id="hsSearchBtn" type="button" onClick={() => { setApplied({ from, to }); setPage(1) }}><i className="fa-solid fa-magnifying-glass" /> Search</button>
            <button className="hs-btn hs-btn-ghost" id="hsResetBtn" type="button" onClick={() => { setChosen(new Set()); setHide(false); setFrom(''); setTo(''); setApplied({ from: '', to: '' }); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Reset</button>
            <button className="hs-btn hs-btn-excel" id="hsExcelBtn" type="button" onClick={excel}><i className="fa-solid fa-file-excel" /> Excel</button>
          </div>
        </section>

        <div className="hs-resultbar"><div className="hs-count">Number of results: <b>{shown.length}</b></div><div className="hs-pager">{pager()}</div></div>
        <div className="hs-thead"><div>Date</div><div>Description</div><div>Type</div></div>
        <div id="hsList">
          {flightQ.error || histQ.error ? (
            <div className="hs-empty"><i className="fa-regular fa-folder-open" />Flight data not found. Open History from the Flight List.</div>
          ) : !shown.length ? (
            <div className="hs-empty"><i className="fa-regular fa-clock" />{histQ.isLoading ? 'Loading history…' : 'No history events match your search.'}</div>
          ) : (
            slice.map((e, n) => {
              const gmt = new Date(e.at)
              const lt = new Date(gmt.getTime() + LT_HOURS * 3600000)
              const dayDiff = gmt.getUTCDate() !== lt.getUTCDate()
              return (
                <div className="hs-ev" key={`${e.at}-${n}-${e.type}`} style={{ animationDelay: `${Math.min(n, 8) * 0.03}s` }}>
                  <div className="hs-band">
                    <div className="hs-by"><label>Created by</label><b>{e.by}</b></div>
                    {e.pnr && fl && (
                      <>
                        <div className="hs-push"><label>Flight</label><b>{fl.flightNumber.replace(/^BS/, 'BS ')}<br />{`${dep} ${arr} ${when}`}</b></div>
                        {e.passenger ? <div><label>Passenger</label><b>{e.passenger}</b></div> : null}
                      </>
                    )}
                  </div>
                  <div className="hs-row">
                    <div className="hs-date"><span className="hs-d">{fmtD(lt)}</span>{fmtT(lt)} LT <span className="hs-tz">Your local time</span><br />{fmtT(lt)} LT <span className="hs-tz">User local time</span><br />{fmtT(gmt)}{dayDiff && <> <span className="hs-dm1">d-1</span></>} GMT</div>
                    <div className="hs-desc"><div>{e.description.split('\n').map((l, k) => <span key={k}>{k > 0 && <br />}{l}</span>)}</div></div>
                    <div className="hs-type"><span className={`hs-chip ${e.kind}`}>{e.type}</span></div>
                  </div>
                </div>
              )
            })
          )}
        </div>
        <div className="hs-resultbar hs-bottom"><div /><div className="hs-pager">{pager()}</div></div>
      </main>
    </div>
  )
}
