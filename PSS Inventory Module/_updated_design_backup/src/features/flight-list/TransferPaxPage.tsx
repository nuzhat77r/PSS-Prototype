import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { activityLogsApi } from '@/api/endpoints'
import { ApiError } from '@/api/client'
import { TRANSFER_REASONS, type DatedFlight, type TransferPnr, type TransferReason } from '@/api/types'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { addDays, utcOffsetHours } from '@/utils/schedule'
import { flightDay, routeText, useDatedFlight, useDatedFlights, useTransfer, useTransferPnrs } from './hooks'
import './transfer-pax.css'

const MAX_PNR = 10
const MAX_DEST = 10
const pad2 = (n: number) => String(n).padStart(2, '0')
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
/** "Mon, 15 Jan 2024" */
const longDate = (iso: string) => {
  const d = new Date(iso + 'T00:00:00Z')
  return `${DAYS[d.getUTCDay()]}, ${pad2(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
const slashDate = (iso: string) => iso.split('-').reverse().join('/')
/** "09DEC25" */
const cardDate = (iso: string) => flightDay(iso).split(' ')[1]
/** The reason as the prototype words it (the API keeps its lower-case "passenger"). */
const reasonLabel = (r: string) => r.replace('(passenger', '(Passenger')
const cabinWord = (c: string) => (c === 'Y' ? 'Economy' : c === 'J' ? 'Business' : c === 'F' ? 'First' : c === 'W' ? 'Premium Economy' : c)
const paxWord = (n: number) => `${n} Passenger${n === 1 ? '' : 's'}`

export function TransferPaxPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const source = useDatedFlight(flightId)
  if (source.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading flight…</div>
  if (source.error || !source.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{source.error?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  return <Transfer key={source.data.id} flight={source.data} />
}

/** One booking card: header (checkbox / drop state), then the flight line and a row per passenger. */
function PnrCard({ p, mode, flightLine, open, onToggle, checked, onCheck, onDragStart, onDragEnd, dragging, onUndo, transferred }: {
  p: TransferPnr; mode: 'source' | 'dropped' | 'ondest'; flightLine: { flight: string; date?: string; route?: string }; open: boolean; onToggle: () => void
  checked?: boolean; onCheck?: () => void; onDragStart?: (e: React.DragEvent) => void; onDragEnd?: () => void; dragging?: boolean; onUndo?: () => void; transferred?: boolean
}) {
  const badge = p.cancelled ? 'can' : p.status === 'Return Flight' ? 'ret' : ''
  return (
    <div className={`tp-pnr${p.cancelled ? ' tp-cancelled' : ''}${checked ? ' tp-selected' : ''}${dragging ? ' tp-dragging' : ''}`} draggable={mode === 'source'} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="tp-pnr-head">
        <span className="tp-pnr-left">
          {mode === 'source' ? <input type="checkbox" className="pnr-header-checkbox" checked={!!checked} onChange={onCheck} aria-label={`Select PNR ${p.locator}`} /> : mode === 'ondest' ? <i className="fa-solid fa-user-group" style={{ color: '#64748b' }} /> : <i className="fa-solid fa-circle-check" style={{ color: '#1f9d55' }} />}
          <span className="tp-pnrcode"><b>PNR: {p.locator}</b>{p.gdsLocator && <> <em>({p.gdsLocator})</em></>}</span>
          <span className="tp-paxcount"><i className="fa-solid fa-user-group" /> {paxWord(p.passengers.length)}</span>
          <span className={`tp-badge ${badge}`}>{p.cancelled ? 'Cancelled' : p.status}</span>
          {mode === 'dropped' && transferred && <span className="tp-badge done">Transferred</span>}
        </span>
        <span className="tp-pnr-tools">
          {mode === 'dropped' && !transferred && onUndo && <button type="button" className="tp-icon-btn" title="Move back to the original flight" onClick={onUndo}><i className="fa-solid fa-rotate-left" /></button>}
          <span className="tp-icon-btn pnr-toggle-icon" title="Show / hide passengers" onClick={onToggle}><i className={open ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right'} /></span>
        </span>
      </div>
      <div className={`tp-pax pnr-passengers-container${open ? '' : ' hidden'}`}>
        <div className="tp-pnr-meta">
          <span><i className="fa-solid fa-plane" /> {flightLine.flight}</span>
          {flightLine.date && <span><i className="fa-regular fa-calendar" /> {flightLine.date}</span>}
          {flightLine.route && <span><i className="fa-solid fa-route" /> {flightLine.route}</span>}
        </div>
        {p.passengers.map((x, i) => (
          <div className="tp-pax-row" key={i}>
            <div><span>{x.title} {x.name}</span>{x.dob && <span>DOB: {x.dob}</span>}{x.passport && <span>Passport: {x.passport}</span>}</div>
            <div><span><i className="fa-solid fa-user" />{x.agency}</span><span><i className="fa-solid fa-plane-departure" />{x.flight}</span>{x.ticket && <span><i className="fa-solid fa-ticket" />TKT: {x.ticket}/{x.coupon}</span>}</div>
            <div><span>{x.state}</span><span>{x.typeLine} ({x.cabinCode} - {cabinWord(x.cabinCode)})</span></div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Transfer({ flight }: { flight: DatedFlight }) {
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const origin = flight.legs[0].origin
  const destination = flight.legs[flight.legs.length - 1].destination
  const routeLabel = routeText(flight)

  // ---------- state ----------
  const [showCancelled, setShowCancelled] = useState(false)
  const [pnrQ, setPnrQ] = useState('')
  const [checked, setChecked] = useState<string[]>([])
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [dragged, setDragged] = useState<string[]>([])
  const [dropped, setDropped] = useState<TransferPnr[]>([])
  const [done, setDone] = useState<TransferPnr[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [searchFlight, setSearchFlight] = useState('')
  const [legSel, setLegSel] = useState('')
  const [fn, setFn] = useState('')
  const [win, setWin] = useState({ from: flight.date, to: addDays(flight.date, 2) })
  const [applied, setApplied] = useState({ fn: '', from: flight.date, to: addDays(flight.date, 2) })
  const [searchOpen, setSearchOpen] = useState(true)
  const [onlySeats, setOnlySeats] = useState(false)
  const [target, setTarget] = useState<DatedFlight | null>(null)
  const [destQ, setDestQ] = useState('')
  const [destCancelled, setDestCancelled] = useState(false)
  const [destHide, setDestHide] = useState(false)
  const [destLeg, setDestLeg] = useState('')
  const [modal, setModal] = useState(false)
  const [sendEmail, setSendEmail] = useState(false)
  const [reasonText, setReasonText] = useState('Flight cancelled')
  const [reason, setReason] = useState<TransferReason>('Flight cancelled')
  const [overbook, setOverbook] = useState(true)
  const [toast, setToast] = useState<{ msg: string; warn: boolean } | null>(null)
  const timer = useRef<number>(0)
  const mut = useTransfer()
  const show = (msg: string, warn = false) => {
    setToast({ msg, warn })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), 3200)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const blocked = flight.locked ? 'This flight is locked; unlock it in Flight Lists before transferring.' : flight.status === 'cancelled' ? 'This flight is cancelled.' : null

  // ---------- data ----------
  const pnrs = useTransferPnrs(flight.id, showCancelled)
  const candidates = useDatedFlights({ origin, destination, from: applied.from || flight.date, to: applied.to || addDays(applied.from || flight.date, 2), pageSize: 200, includeLocked: true })
  const destFlights = useMemo(
    () =>
      (candidates.data?.items ?? [])
        .filter((f) => f.id !== flight.id && f.legs[0].origin === origin && f.legs[f.legs.length - 1].destination === destination && (!applied.fn || f.flightNumber.includes(applied.fn)))
        .sort((a, b) => a.date.localeCompare(b.date) || a.legs[0].departureTime.localeCompare(b.legs[0].departureTime)),
    [candidates.data, flight.id, origin, destination, applied.fn],
  )
  const destPnrs = useTransferPnrs(target?.id, destCancelled)
  const logs = useQuery({ queryKey: ['activity-logs', 'dated-flight', 'transfers', flight.id], queryFn: () => activityLogsApi.list('dated-flight', '', flight.id) })
  const transferLogs = (logs.data ?? []).filter((l) => /^Transferred /.test(l.details))

  const droppedIds = dropped.map((p) => p.locator)
  const q = pnrQ.trim().toLowerCase()
  const matching = (pnrs.data ?? []).filter((p) => !droppedIds.includes(p.locator) && !done.some((d) => d.locator === p.locator) && (showCancelled || !p.cancelled) && (!q || (p.locator + ' ' + p.passengers.map((x) => `${x.name} ${x.passport} ${x.ticket}`).join(' ')).toLowerCase().includes(q)))
  const visible = matching.slice(0, MAX_PNR)
  const allChecked = visible.length > 0 && visible.every((p) => checked.includes(p.locator))
  const pendingPax = dropped.reduce((n, p) => n + p.passengers.length, 0)

  // ---------- summary: active passengers still on the flight ----------
  const remaining = (pnrs.data ?? []).filter((p) => !p.cancelled && !done.some((d) => d.locator === p.locator))
  const sum = { a: 0, c: 0, i: 0 }
  remaining.forEach((p) => p.passengers.forEach((x) => { if (x.kind === 'Child') sum.c++; else if (x.kind === 'Infant') sum.i++; else sum.a++ }))

  // ---------- time ----------
  const dep = flight.legs[0].departureTime
  const tz = airports.byCode.get(origin)
  const [hh, mm] = dep.split(':').map(Number)
  const gmtMin = (((hh * 60 + mm - Math.round((tz ? utcOffsetHours(tz, flight.date) : 6) * 60)) % 1440) + 1440) % 1440
  const gmtText = (f: DatedFlight, t: number) => { const a = airports.byCode.get(f.legs[0].origin); const [h, m] = f.legs[0].departureTime.split(':').map(Number); const x = ((((h * 60 + m - Math.round((a ? utcOffsetHours(a, f.date) : t) * 60)) % 1440) + 1440) % 1440); return `${pad2(Math.floor(x / 60))}:${pad2(x % 60)}` }

  // ---------- steps ----------
  const s1 = checked.length > 0 || dropped.length > 0 || done.length > 0
  const s2 = !!target
  const s3 = done.length > 0 && dropped.length === 0
  const stepState = [s1, s2, s3]
  const firstOpen = stepState.findIndex((x) => !x)

  // ---------- drag & drop ----------
  const onDragStart = (p: TransferPnr) => (e: React.DragEvent) => {
    const ids = checked.length ? visible.filter((x) => checked.includes(x.locator)).map((x) => x.locator) : [p.locator]
    if (!ids.includes(p.locator)) ids.push(p.locator)
    if (!checked.includes(p.locator)) setChecked((c) => [...c, p.locator])
    setDragged(ids)
    e.dataTransfer.setData('text/plain', ids.join(','))
    e.dataTransfer.effectAllowed = 'move'
  }
  const dropOn = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    if (!dragged.length) return
    if (!target) { show('Please select a destination flight first.', true); setDragged([]); return }
    if (blocked) { show(blocked, true); setDragged([]); return }
    const moving = (pnrs.data ?? []).filter((p) => dragged.includes(p.locator) && !droppedIds.includes(p.locator))
    setDropped((d) => [...d, ...moving])
    setChecked((c) => c.filter((x) => !dragged.includes(x)))
    setDragged([])
  }
  const undoDrop = (loc: string) => setDropped((d) => d.filter((p) => p.locator !== loc))
  const toggleCheck = (loc: string) => setChecked((c) => (c.includes(loc) ? c.filter((x) => x !== loc) : [...c, loc]))

  // ---------- transfer ----------
  const openModal = () => {
    if (!target) return show('Please select a destination flight first.', true)
    if (!dropped.length) return show('Please drag PNR(s) to destination before transfer.', true)
    setModal(true)
  }
  const confirm = () => {
    if (!target) return
    if (!overbook && pendingPax > Math.max(0, target.available)) {
      return show(`Only ${Math.max(0, target.available)} seat${target.available === 1 ? '' : 's'} left on ${target.flightNumber} for ${pendingPax} passenger${pendingPax === 1 ? '' : 's'}. Tick overbooking or pick another flight.`, true)
    }
    const moving = dropped
    mut.mutate(
      { id: flight.id, req: { toFlightId: target.id, locators: moving.map((p) => p.locator), reason, remarks: reasonText === reason ? '' : reasonText, allowOverbooking: overbook, informPassengers: sendEmail } },
      {
        onSuccess: (r) => {
          setDone((d) => [...d, ...moving])
          setDropped([])
          setModal(false)
          setTarget(r.to)
          show(`Transfer confirmed to ${r.to.flightNumber} (${routeText(r.to)}).`)
        },
        onError: (e) => {
          setModal(false)
          show(e instanceof ApiError ? (Object.values(e.body?.errors ?? {})[0] ?? e.message) : String(e), true)
        },
      },
    )
  }

  // ---------- destination list ----------
  const rows = destFlights.filter((f) => !onlySeats || f.available > 0).slice(0, MAX_DEST)
  const withSeats = rows.filter((f) => f.available > 0).length
  const pct = (f: DatedFlight) => (f.capacity ? Math.round((Math.max(f.available, 0) / f.capacity) * 100) : 0)
  const remClass = (f: DatedFlight) => { if (!f.capacity) return ''; const r = f.available / f.capacity; return r < 0.2 ? 'low' : r < 0.45 ? 'mid' : '' }
  const search = () => setApplied({ fn: fn.trim().toUpperCase(), from: win.from, to: win.to })
  const reset = () => { setFn(''); setWin({ from: flight.date, to: addDays(flight.date, 2) }); setApplied({ fn: '', from: flight.date, to: addDays(flight.date, 2) }) }
  const pick = (f: DatedFlight) => { setTarget(f); setSearchOpen(false); setDestLeg(routeText(f).replace(/ → /g, '-')) }
  const back = () => { setTarget(null); setSearchOpen(true) }

  const destPnrQ = destQ.trim().toLowerCase()
  const destHit = (destPnrs.data ?? []).filter((p) => (destCancelled || !p.cancelled) && (!destPnrQ || (p.locator + ' ' + p.passengers.map((x) => `${x.name} ${x.passport} ${x.ticket}`).join(' ')).toLowerCase().includes(destPnrQ)))
  const destShown = destHit.slice(0, 10)
  const cancelledOnDest = (destPnrs.data ?? []).filter((p) => p.cancelled).length

  const legOptions = flight.legs.map((l) => `${l.origin} - ${l.destination}`)

  return (
    <div className="tp-root">
      <main className="tp-page">
        {/* ===== Page header ===== */}
        <div className="tp-head">
          <div>
            <nav className="tp-crumbs"><i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><Link to="/flights/list" style={{ color: 'inherit' }}>Flight List</Link><i className="fa-solid fa-chevron-right" /><b>Passenger Transfer</b></nav>
            <h1 className="tp-title"><i className="fa-solid fa-people-arrows" />Passenger Transfer</h1>
          </div>
          <div className="tp-head-right">
            <ol className="tp-steps" id="tpSteps">
              {[['Select PNRs', 'Tick or drag the bookings to move'], ['Choose destination flight', 'Search and select the new flight'], ['Confirm transfer', 'Drop PNRs, then confirm the reason']].map(([b, s], i) => (
                <li key={b} className={`tp-step${stepState[i] ? ' done' : ''}${firstOpen === i ? ' active' : ''}`}><span>{i + 1}</span><div><b>{b}</b><small>{s}</small></div></li>
              ))}
            </ol>
            <div className="tp-summary" id="transferSummary">
              <span className="tp-sum tp-sum-total"><i className="fa-solid fa-users" /> Total: <b>{sum.a + sum.c + sum.i}</b></span>
              <span className="tp-sum">Adults: <b>{sum.a}</b></span><span className="tp-sum">Children: <b>{sum.c}</b></span><span className="tp-sum">Infants: <b>{sum.i}</b></span>
            </div>
            <button className="tp-btn tp-btn-ghost" type="button" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
          </div>
        </div>
        {blocked && <div className="alert alert-warning py-2"><i className="fa-solid fa-lock me-2" />{blocked}</div>}

        <div className="tp-board">
          {/* ===== ORIGINAL FLIGHT ===== */}
          <section className="tp-card tp-source">
            <header className="tp-card-head">
              <h2><i className="fa-solid fa-plane-departure" />Original Flight</h2>
              <button className="tp-btn" type="button" onClick={() => setDetailsOpen((o) => !o)}><i className={detailsOpen ? 'fa-solid fa-circle-chevron-down' : 'fa-solid fa-circle-chevron-right'} /> Flight details</button>
            </header>
            <div className="tp-card-body">
              <div className="tp-hero">
                <div className="tp-hero-top">
                  <div className="tp-fn"><span>{flight.flightNumber}</span><small>{longDate(flight.date)}</small></div>
                  <span className="tp-chip"><i className="fa-solid fa-plane" /><span>{flight.aircraftType} {flight.aircraftRegistration}</span></span>
                  <div className="tp-hero-route"><label>ROUTE</label><b>{routeLabel}</b></div>
                </div>
                <div className="tp-hero-grid">
                  <div className="tp-hcell"><label><i className="fa-regular fa-clock" /> DEPARTURE → ARRIVAL</label><b>{dep} → {flight.legs[flight.legs.length - 1].arrivalTime} LT</b></div>
                  <div className="tp-hcell"><label><i className="fa-regular fa-calendar" /> LOCAL TIME (LT)</label><b>{slashDate(flight.date)} {dep}</b></div>
                  <div className="tp-hcell"><label><i className="fa-solid fa-globe" /> GMT</label><b>{pad2(Math.floor(gmtMin / 60))}:{pad2(gmtMin % 60)}</b></div>
                </div>
              </div>
              {detailsOpen && (
                <div className="tp-stats">
                  <div className="tp-stat"><label>TOTAL SEATS</label><strong>{flight.capacity}</strong><em>OCCUPANCY: <b>{flight.loadFactorPct}%</b></em></div>
                  <div className="tp-stat ok"><label>CONFIRMED</label><strong>{flight.booked}</strong><em className="tp-stat-warn">CANCELLED: <b>{flight.voided}</b></em></div>
                  <div className="tp-stat"><label>TICKETS WITH CANCELLED SEGMENTS</label><strong>{flight.voided}</strong><em>Cancelled bookings</em></div>
                  <div className="tp-stat"><label>PASSENGER ON THIS SEGMENT ONLY</label><strong>{flight.ticketed}</strong><em>WL COUNT: <b>0</b></em></div>
                  <div className="tp-stat"><label>OPTIONS</label><strong>{flight.unticketed}</strong><em>WL COUNT: <b>0</b></em></div>
                </div>
              )}

              <div className="tp-scope">
                <div className="tp-field"><label htmlFor="searchFlight">Search Flight</label><input type="text" className="tp-input" id="searchFlight" placeholder="Enter Flight No." value={searchFlight} onChange={(e) => setSearchFlight(e.target.value)} /></div>
                <div className="tp-field"><label htmlFor="legSelect">Leg to Transfer</label>
                  <select className="tp-select" id="legSelect" value={legSel || legOptions[0]} onChange={(e) => setLegSel(e.target.value)}><option>Select Leg</option>{legOptions.map((o) => <option key={o}>{o}</option>)}<option>Other Leg</option></select></div>
                <div className="tp-field"><label htmlFor="inboundSelect">Filter Inbound Flights</label>
                  <select className="tp-select" id="inboundSelect"><option>Nothing selected</option><option>BS 101 - DAC → CGP</option><option>BS 102 - DAC → JSR</option><option>BS 103 - DAC → ZYL</option></select></div>
                <div className="tp-field"><label htmlFor="outboundSelect">Filter Outbound Flights</label>
                  <select className="tp-select" id="outboundSelect"><option>Nothing selected</option><option>BS 201 - DAC → CXB</option><option>BS 202 - DAC → RJL</option><option>BS 203 - DAC → SPD</option></select></div>
              </div>
              <div style={{ marginTop: 14 }}><label className="tp-check"><input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} /> Display cancelled bookings</label></div>

              <div className="tp-listbar">
                <h3><i className="fa-solid fa-users" /> Passenger List by PNR <span className="tp-count">{matching.length > visible.length ? `${visible.length} of ${matching.length}` : visible.length}</span></h3>
                <div className="tp-searchbox"><i className="fa-solid fa-magnifying-glass" /><input type="text" placeholder="Search PNR, name, passport..." value={pnrQ} onChange={(e) => setPnrQ(e.target.value)} /></div>
                <label className="tp-check"><input type="checkbox" checked={allChecked} disabled={!!blocked} onChange={(e) => setChecked(e.target.checked ? visible.map((p) => p.locator) : [])} /> Select All PNR <span className="tp-count">{checked.filter((l) => visible.some((p) => p.locator === l)).length} selected</span></label>
              </div>
              <div className="tp-pnr-list" id="originalPassengerList">
                {pnrs.isLoading && <div className="tp-empty"><i className="fa-solid fa-spinner fa-spin" />Loading PNRs…</div>}
                {visible.map((p) => (
                  <PnrCard
                    key={p.locator} p={p} mode="source" flightLine={{ flight: flight.flightNumber, date: cardDate(flight.date), route: routeLabel.replace(/ → /g, '-') }}
                    open={collapsed[p.locator] ?? visible.length <= 8} onToggle={() => setCollapsed((c) => ({ ...c, [p.locator]: !(c[p.locator] ?? visible.length <= 8) }))}
                    checked={checked.includes(p.locator)} onCheck={() => !blocked && toggleCheck(p.locator)} onDragStart={blocked ? undefined : onDragStart(p)} onDragEnd={() => setDragged([])} dragging={dragged.includes(p.locator)}
                  />
                ))}
                {!pnrs.isLoading && !visible.length && <div className="tp-empty"><i className="fa-regular fa-folder-open" />{(pnrs.data?.length ?? 0) > 0 && matching.length === 0 && (dropped.length || done.length) ? 'All PNRs have been moved to the destination flight' : 'No PNRs to show'}</div>}
                {matching.length > visible.length && <div className="tp-more"><i className="fa-solid fa-circle-info" /> Showing the first {visible.length} of {matching.length} PNRs. Use the search box to find others.</div>}
              </div>

              <div className="tp-log">
                <h3><i className="fa-solid fa-clock-rotate-left" /> Flight details &amp; transfer logs</h3>
                <div id="transferLog">
                  {transferLogs.length === 0 && <div className="tp-empty"><i className="fa-solid fa-plus-circle" />Completed transfers will be listed here</div>}
                  {transferLogs.map((l) => (
                    <div className="tp-log-item" key={l.id}><i className="fa-solid fa-circle-check" /><div><b>{l.details.replace(/^Transferred /, 'Transferred ')}</b><small>{l.user} · {new Date(l.timestamp).toLocaleString()}</small></div></div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ===== DESTINATION FLIGHT ===== */}
          <section
            className={`tp-card tp-dest${dragOver ? ' tp-drop-over' : ''}`} id="destinationFlightSection"
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false) }} onDrop={dropOn}
          >
            <header className="tp-card-head">
              <h2><i className="fa-solid fa-plane-arrival" />Destination Flight</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="tp-btn" type="button" onClick={() => setSearchOpen((o) => !o)}>{searchOpen ? <><i className="fa-solid fa-eye-slash" /> Hide Search</> : <><i className="fa-solid fa-eye" /> Show Search</>}</button>
                {target && <button className="tp-btn" type="button" onClick={back}><i className="fa-solid fa-arrow-left" /> Back</button>}
              </div>
            </header>
            <div className="tp-card-body">
              {searchOpen && !target && (
                <div className="tp-collapse">
                  <div className="tp-search-grid">
                    <div className="tp-field tp-wide"><label htmlFor="destinationFlightNumber">Flight Number</label><input type="text" className="tp-input" id="destinationFlightNumber" placeholder="e.g. BS350" value={fn} onChange={(e) => setFn(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} /></div>
                    <div className="tp-field"><label htmlFor="departureAirport">Departure Airport</label><select className="tp-select" id="departureAirport" value={origin} disabled title="Fixed to the original flight route"><option value={origin}>{airports.byCode.get(origin)?.city ?? origin} - {origin}</option></select></div>
                    <div className="tp-field"><label htmlFor="arrivalAirport">Arrival Airport</label><select className="tp-select" id="arrivalAirport" value={destination} disabled title="Fixed to the original flight route"><option value={destination}>{airports.byCode.get(destination)?.city ?? destination} - {destination}</option></select></div>
                    <div className="tp-field"><label htmlFor="departureDateFrom">Departure date from</label><input type="date" className="tp-input" id="departureDateFrom" value={win.from} onChange={(e) => setWin((w) => ({ ...w, from: e.target.value }))} /></div>
                    <div className="tp-field"><label htmlFor="departureDateTo">and to</label><input type="date" className="tp-input" id="departureDateTo" value={win.to} min={win.from} onChange={(e) => setWin((w) => ({ ...w, to: e.target.value }))} /></div>
                    <div className="tp-field tp-wide" style={{ display: 'flex', gap: 10 }}>
                      <button className="tp-btn tp-btn-teal" type="button" onClick={search}><i className="fa-solid fa-search" /> Search</button>
                      <button className="tp-btn tp-btn-ghost" type="button" onClick={reset}><i className="fa-solid fa-rotate-left" /> Reset</button>
                    </div>
                  </div>
                </div>
              )}

              {!target && (
                <>
                  <div className="tp-resultbar">
                    <div className="tp-summarybar">
                      <span className="tp-rb-chip"><i className="fa-solid fa-route" /> Same route as original: {routeLabel}</span>
                      <span className="tp-rb-ok"><i className="fa-solid fa-chair" /> <b>{withSeats}</b> with seats available</span>
                      {pendingPax > 0 && <span className="tp-rb-pax"><i className="fa-solid fa-users" /> {pendingPax} passenger{pendingPax === 1 ? '' : 's'} to place</span>}
                    </div>
                    <label className="tp-check"><input type="checkbox" checked={onlySeats} onChange={(e) => setOnlySeats(e.target.checked)} /> Only flights with seats</label>
                  </div>
                  <div className="tp-results" id="flightResultsTable">
                    {rows.length > 0 && (
                      <table className="tp-table">
                        <thead>
                          <tr><th rowSpan={2}>Actions</th><th rowSpan={2}>Flight info</th><th rowSpan={2}>Date</th><th rowSpan={2}>Aircraft</th><th rowSpan={2}>Cabin</th><th colSpan={2}>Tickets</th><th colSpan={4}>Seats</th></tr>
                          <tr><th>Issued</th><th>Issued WL</th><th>Confirmed</th><th>Options</th><th>WL</th><th>Remaining</th></tr>
                        </thead>
                        <tbody>
                          {rows.map((f) => {
                            const full = f.available <= 0
                            const unavailable = f.locked || f.status === 'cancelled'
                            const left = Math.max(f.available, 0)
                            const cls = remClass(f)
                            return (
                              <tr key={f.id}>
                                <td><button type="button" className={`tp-select-btn${full ? ' full' : ''}`} disabled={full || unavailable} title={unavailable ? (f.locked ? 'Flight is locked' : 'Flight is cancelled') : full ? 'No seats available' : undefined} onClick={() => pick(f)}>{unavailable ? (f.locked ? 'Locked' : 'Cancelled') : full ? 'Full' : 'Select'}</button></td>
                                <td><div className="tp-flightcell"><b>{f.flightNumber}</b><span><button type="button" className="tp-routetxt" title="Open the flight passenger list" onClick={(e) => { e.stopPropagation(); window.open(`/flights/list/${encodeURIComponent(f.id)}/pax-list`, '_blank') }}>{routeText(f)}</button><small>{f.legs[0].departureTime} → {f.legs[f.legs.length - 1].arrivalTime} LT</small></span></div></td>
                                <td className="tp-datecell"><b>{flightDay(f.date).split(' ')[0]}</b>{cardDate(f.date)}</td>
                                <td>{f.aircraftType}<br /><small style={{ color: '#94a3b8' }}>{f.aircraftRegistration}</small></td>
                                <td>{f.cabins.map((c) => <span key={c.cabinCode} className="tp-cabin">{c.cabinCode}</span>)}</td>
                                <td>{f.ticketed}({f.voided})</td><td>0(0)</td><td>{f.booked}(0)</td><td>{f.unticketed}(0)</td><td>0(0)</td>
                                <td className="tp-remcell"><div className={`tp-rem ${cls}`}><b>{left}</b> / {f.capacity} seats</div><div className="tp-meter"><i className={cls} style={{ width: `${pct(f)}%` }} /></div><small>{pct(f)}% free</small></td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    )}
                    {candidates.isLoading && <div className="tp-empty" style={{ border: 'none' }}><i className="fa-solid fa-spinner fa-spin" />Searching…</div>}
                    {!candidates.isLoading && rows.length === 0 && <div className="tp-empty" style={{ border: 'none' }}><i className="fa-solid fa-plane-slash" />No flights match your search.</div>}
                  </div>
                </>
              )}

              {/* Flight detail panel (shown after a flight is selected) */}
              {target && (
                <div className="tp-detail active">
                  <div className="tp-detail-top" />
                  <div className="tp-detail-hero">
                    <div className="tp-kv">
                      <div><label>Aircraft</label><b>{target.aircraftType}</b></div>
                      <div><label>Departure</label><b>{target.flightNumber}</b></div>
                      <div><label>Route</label><b className="tp-pill">{routeText(target).replace(/ → /g, ' - ')}</b></div>
                    </div>
                    <div className="tp-kv tp-time">
                      <div><label>Local Time</label><b>{slashDate(target.date)} {target.legs[0].departureTime}</b></div>
                      <div><label>GMT</label><b>{gmtText(target, 6)}</b></div>
                    </div>
                  </div>
                  <div className="tp-spec">
                    <div className="tp-spec-row"><span>Confirmed tickets:</span><b>{target.booked}</b></div>
                    <div className="tp-spec-row"><span>Tickets with cancelled segments:</span><b>{cancelledOnDest || target.voided}</b></div>
                    <div className="tp-spec-row"><span>Number of seats:</span><b>{target.capacity}</b></div>
                    <div className="tp-spec-row"><span>Occupancy rate:</span><b>{target.capacity ? ((target.booked / target.capacity) * 100).toFixed(2) : '0'}</b></div>
                    <div className="tp-spec-row"><span>Passenger on this segment only:</span><b>{target.booked}</b></div>
                    <div className="tp-spec-row"><span>of which:</span><b>0 WL</b></div>
                    <div className="tp-spec-row"><span>Options:</span><b>{target.unticketed}</b></div>
                    <div className="tp-spec-row"><span>of which:</span><b>0 WL</b></div>
                  </div>
                  <div className="tp-detail-tools">
                    <div className="tp-legpick"><label htmlFor="detailLegDropdown">Leg to transfer:</label>
                      <select id="detailLegDropdown" className="tp-select" value={destLeg} onChange={(e) => setDestLeg(e.target.value)}>
                        {[routeText(target).replace(/ → /g, '-'), ...target.legs.map((l) => `${l.origin}-${l.destination}`)].filter((v, i, a) => a.indexOf(v) === i).map((v) => <option key={v} value={v}>{v.replace(/-/g, ' - ')}</option>)}
                      </select></div>
                    <div className="tp-searchbox" style={{ maxWidth: 'none', flex: 1 }}><i className="fa-solid fa-magnifying-glass" /><input type="text" placeholder="Search passenger..." value={destQ} onChange={(e) => setDestQ(e.target.value)} /></div>
                    <button className="tp-btn tp-btn-ghost tp-btn-sm" type="button" onClick={() => setDestQ('')}><i className="fa-solid fa-eraser" /> Clear</button>
                  </div>
                  <div className="tp-detail-checks">
                    <label className="tp-check"><input type="checkbox" checked={onlySeats} onChange={(e) => setOnlySeats(e.target.checked)} /> Only flights with seats</label>
                    <label className="tp-check"><input type="checkbox" checked={destCancelled} onChange={(e) => setDestCancelled(e.target.checked)} /> Display also cancelled bookings</label>
                    <label className="tp-check"><input type="checkbox" checked={destHide} onChange={(e) => setDestHide(e.target.checked)} /> Hide all passengers already on the flight</label>
                  </div>
                  {!destHide && (
                    <div className="tp-destpax">
                      <div className="tp-destpax-head"><b>Passengers already on {target.flightNumber}</b><span className="tp-count">{destHit.length > destShown.length ? `${destShown.length} of ${destHit.length}` : destShown.length}</span></div>
                      <div className="tp-pnr-list">
                        {destPnrs.isLoading && <div className="tp-empty"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}
                        {destShown.map((p) => (
                          <PnrCard key={p.locator} p={p} mode="ondest" flightLine={{ flight: `${target.flightNumber} ${target.date}`.trim() }} open={destShown.length <= 3 ? collapsed['d' + p.locator] !== false : collapsed['d' + p.locator] === true} onToggle={() => setCollapsed((c) => ({ ...c, ['d' + p.locator]: destShown.length <= 3 ? c['d' + p.locator] === false : !(c['d' + p.locator] === true) }))} />
                        ))}
                        {!destPnrs.isLoading && !destShown.length && <div className="tp-empty"><i className="fa-regular fa-folder-open" />No passengers booked on this flight{destPnrQ ? ' match your search' : ''}</div>}
                        {destHit.length > destShown.length && <div className="tp-more"><i className="fa-solid fa-circle-info" /> Showing the first {destShown.length} of {destHit.length} PNRs. Use the search box to find others.</div>}
                      </div>
                    </div>
                  )}
                  {/* Drop zone: drag PNRs here to transfer */}
                  <div className={`tp-dropzone${dragOver ? ' tp-over' : ''}`} id="destinationDropZone" onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDrop={dropOn}>
                    {dropped.length === 0 && done.length === 0 && <div className="tp-drop-ph"><i className="fa-solid fa-hand-pointer" />Drag PNR here to transfer</div>}
                    {done.map((p) => <PnrCard key={'t' + p.locator} p={p} mode="dropped" transferred flightLine={{ flight: flight.flightNumber, date: cardDate(flight.date), route: routeLabel.replace(/ → /g, '-') }} open={collapsed['t' + p.locator] === true} onToggle={() => setCollapsed((c) => ({ ...c, ['t' + p.locator]: !(c['t' + p.locator] === true) }))} />)}
                    {dropped.map((p) => <PnrCard key={'p' + p.locator} p={p} mode="dropped" onUndo={() => undoDrop(p.locator)} flightLine={{ flight: flight.flightNumber, date: cardDate(flight.date), route: routeLabel.replace(/ → /g, '-') }} open={collapsed['p' + p.locator] !== false} onToggle={() => setCollapsed((c) => ({ ...c, ['p' + p.locator]: c['p' + p.locator] === false }))} />)}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* ===== Sticky transfer bar ===== */}
      <div className="tp-actionbar">
        <div className="tp-action-info">
          {dropped.length ? <><b>{dropped.length} PNR{dropped.length === 1 ? '' : 's'}</b> · <b>{pendingPax}</b> passenger{pendingPax === 1 ? '' : 's'}</> : 'No PNR dropped yet'} <i className="fa-solid fa-arrow-right tp-arrow" /> {target ? <><b>{target.flightNumber}</b> {routeText(target)} · {cardDate(target.date)}</> : 'No destination flight selected'}
        </div>
        <button className={`transfer-btn${dropped.length ? ' active' : ''}`} type="button" onClick={openModal} disabled={!!blocked}><i className="fa-solid fa-right-left" /><span>Transfer</span></button>
      </div>

      {toast && <div className={`tp-toast show${toast.warn ? ' warn' : ''}`}><i className={toast.warn ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-circle-check'} /><span>{toast.msg}</span></div>}

      {/* Transfer confirmation modal */}
      {modal && target && (
        <div className="modal-custom" style={{ display: 'flex' }} onClick={(e) => { if (e.target === e.currentTarget) setModal(false) }}>
          <div className="modal-content-custom">
            <div className="modal-header-custom"><i className="fa-solid fa-arrow-right-arrow-left" /> Do you confirm the transfer?</div>
            <div className="modal-body-custom">
              <div className="modal-recap">
                <span><i className="fa-solid fa-ticket" /> {dropped.length} PNR{dropped.length === 1 ? '' : 's'}</span>
                <span><i className="fa-solid fa-plane" /> {target.flightNumber} · {routeText(target)}</span>
                <span><i className="fa-regular fa-calendar" /> {cardDate(target.date)}</span>
              </div>
              <div className="modal-checkbox-item"><input type="checkbox" id="sendEmailCheckbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /><label htmlFor="sendEmailCheckbox">Send email to inform passengers of transfer</label></div>
              <div className="modal-field-row"><label htmlFor="transferReasonInput">Reason</label><input type="text" id="transferReasonInput" placeholder="Reason for transfer" value={reasonText} onChange={(e) => setReasonText(e.target.value)} /></div>
              <div className="modal-field-row"><label htmlFor="transferReasonDropdown">Reason for transfer</label>
                <select id="transferReasonDropdown" value={reason} onChange={(e) => setReason(e.target.value as TransferReason)}>
                  {TRANSFER_REASONS.map((r) => <option key={r} value={r}>{reasonLabel(r)}</option>)}
                </select></div>
              <div className="modal-checkbox-item" style={{ marginBottom: 0 }}><input type="checkbox" id="allowOverbookingCheckbox" checked={overbook} onChange={(e) => setOverbook(e.target.checked)} /><label htmlFor="allowOverbookingCheckbox">Transfer passengers, adapt the offer to accept all passengers (allow overbooking of flight)</label></div>
            </div>
            <div className="modal-actions">
              <button className="modal-btn cancel" type="button" onClick={() => setModal(false)}>Cancel</button>
              <button className="modal-btn confirm" type="button" onClick={confirm} disabled={mut.isPending}>{mut.isPending ? 'Transferring…' : 'Confirm'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
