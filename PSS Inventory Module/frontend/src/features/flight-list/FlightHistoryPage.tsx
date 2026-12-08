import { useEffect, useMemo, useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { FlightHistoryEvent } from '@/api/types'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { flightDay, routeText, timeText, useDatedFlight, useFlightHistory } from './hooks'
import './flight-list.css'

const TYPES = ['File Modification', 'Ticket Modification', 'Changing flight time', 'Flight Schedule Creation', 'Flight Schedule Modification', 'Flight Creation', 'Flight Modification', 'Flight Closed', 'Nesting template modification', 'Nesting template application', 'Flight opened']
const PAGE = 15
const LT_HOURS = 6 // local time is GMT+6 (Dhaka)
const pad = (n: number) => String(n).padStart(2, '0')
const fmtD = (d: Date) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
const fmtT = (d: Date) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
const isoDay = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

/** Flight History page: every event of one dated flight, with event-type / date filters, paging and Excel (CSV) export. */
export function FlightHistoryPage() {
  const { id: rawId } = useParams()
  const id = rawId ? decodeURIComponent(rawId) : undefined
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

  useEffect(() => {
    if (fl) document.title = `History ${fl.flightNumber} | US-Bangla Inventory`
  }, [fl])

  const events = useMemo(() => histQ.data ?? [], [histQ.data])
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

  const dep = fl?.legs[0]?.origin ?? ''
  const arr = fl?.legs[fl.legs.length - 1]?.destination ?? ''
  const when = fl ? `${fl.date.split('-').reverse().join('/')} ${fl.legs[0]?.departureTime ?? ''}` : ''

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

  const columns: Column<FlightHistoryEvent>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (e) => {
        const gmt = new Date(e.at)
        const lt = new Date(gmt.getTime() + LT_HOURS * 3600000)
        const dayDiff = gmt.getUTCDate() !== lt.getUTCDate()
        return (
          <div className="small text-nowrap">
            <strong>{fmtD(lt)}</strong>
            <div>{fmtT(lt)} LT <span className="text-muted">Your local time</span></div>
            <div>{fmtT(gmt)}{dayDiff && <span className="state-tag modified">d-1</span>} GMT</div>
          </div>
        )
      },
    },
    { key: 'by', header: 'Created by', render: (e) => e.by },
    {
      key: 'booking',
      header: 'Flight / Passenger',
      render: (e) =>
        e.pnr && fl ? (
          <div className="small">
            <div><strong>{fl.flightNumber.replace(/^BS/, 'BS ')}</strong> {`${dep} ${arr} ${when}`}</div>
            {e.passenger && <div className="text-muted">{e.passenger}</div>}
          </div>
        ) : <span className="text-muted">—</span>,
    },
    { key: 'desc', header: 'Description', render: (e) => <div className="small">{e.description.split('\n').map((l, k) => <div key={k}>{l}</div>)}</div> },
    { key: 'type', header: 'Type', render: (e) => <span className="status-badge status-info">{e.type}</span> },
  ]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-clock-rotate-left"
        title="Flight History"
        subtitle={<><Link to="/flights/list">Flight Lists</Link> / History{fl ? ` / ${fl.flightNumber}` : ''}</>}
        actions={<button className="btn-app btn-app-outline" id="hsCloseBtn" type="button" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>}
      />

      {fl && (
        <section className="panel panel-body mb-3">
          <div className="d-flex flex-wrap gap-3 align-items-center">
            <div className="flight-card"><div className="small text-muted">{flightDay(fl.date)}</div><strong>{fl.flightNumber}</strong></div>
            <div className="flight-card"><div className="small text-muted">Route</div><strong>{routeText(fl)}</strong></div>
            <div className="flight-card"><div className="small text-muted">Departure</div><strong>{timeText(fl, false, (c) => airports.byCode.get(c))}</strong></div>
            <div className="flight-card"><div className="small text-muted">Aircraft</div><strong>{fl.aircraftType} · {fl.aircraftRegistration}</strong></div>
            <div className="flight-card"><div className="small text-muted">Seats</div><strong>{fl.capacity}</strong> ({fl.booked} used · {fl.available} free)</div>
            <div className="flight-card"><div className="small text-muted">Load factor</div><strong>{fl.loadFactorPct}%</strong></div>
            <span className={`status-badge ${fl.salesOpen ? 'status-active' : 'status-inactive'}`}><i className={`fa-solid ${fl.salesOpen ? 'fa-lock-open' : 'fa-lock'}`} /> {fl.salesOpen ? 'Open for sale' : 'Closed for sale'}</span>
          </div>
        </section>
      )}

      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="hs-evt">Event type</label>
            <Dropdown autoClose="outside">
              <Dropdown.Toggle as="button" type="button" id="hs-evt" className="input-app fl-multi-toggle">{label}</Dropdown.Toggle>
              <Dropdown.Menu className="fl-multi-menu">
                <div className="d-flex gap-2 mb-2">
                  <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => setChosen(new Set(TYPES))}>Select all</button>
                  <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={() => setChosen(new Set())}>Deselect all</button>
                </div>
                {TYPES.map((t) => (
                  <label key={t} className="check-row fl-multi-opt">
                    <input type="checkbox" checked={chosen.has(t)} onChange={(e) => setChosen((s) => { const n = new Set(s); if (e.target.checked) n.add(t); else n.delete(t); return n })} />
                    <span>{t}</span>
                  </label>
                ))}
              </Dropdown.Menu>
            </Dropdown>
          </div>
          <div className="filter-group"><label htmlFor="hsFrom">From</label><input type="date" className="input-app" id="hsFrom" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="hsTo">To</label><input type="date" className="input-app" id="hsTo" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="filter-group justify-content-end">
            <label className="check-row mb-2" htmlFor="hsHideBooking"><input type="checkbox" id="hsHideBooking" checked={hide} onChange={(e) => { setHide(e.target.checked); setPage(1) }} /><span>Hide Booking Events</span></label>
          </div>
        </div>
        <div className="d-flex gap-2 mt-3">
          <button className="btn-app btn-app-primary" id="hsSearchBtn" type="button" onClick={() => { setApplied({ from, to }); setPage(1) }}><i className="fa-solid fa-magnifying-glass" /> Search</button>
          <button className="btn-app btn-app-outline" id="hsResetBtn" type="button" onClick={() => { setChosen(new Set()); setHide(false); setFrom(''); setTo(''); setApplied({ from: '', to: '' }); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Reset</button>
          <button className="btn-app btn-app-outline" id="hsExcelBtn" type="button" onClick={excel}><i className="fa-solid fa-file-excel" /> Excel</button>
          <span className="ms-auto align-self-center text-muted small">Number of results: <strong>{shown.length}</strong></span>
        </div>
      </section>

      <DataTable
        columns={columns}
        rows={slice}
        rowKey={(e) => `${e.at}-${e.type}-${e.description}-${e.pnr ?? ''}`}
        loading={histQ.isLoading}
        error={flightQ.error || histQ.error}
        emptyMessage="No history events match your search."
        footer={<Pagination page={cur} pageSize={PAGE} total={shown.length} onPageChange={setPage} />}
      />
    </>
  )
}
