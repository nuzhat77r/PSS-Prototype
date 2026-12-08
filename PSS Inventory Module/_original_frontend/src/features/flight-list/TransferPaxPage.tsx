import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { TRANSFER_REASONS, type DatedFlight, type TransferReason } from '@/api/types'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/components/Toast'
import { addDays, departureText } from '@/utils/schedule'
import { dayLabel, routeText, useDatedFlight, useDatedFlights, usePnrs, useTransfer } from './hooks'
import '../flight-schedules/flight-schedules.css'
import './flight-list.css'

export function TransferPaxPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const source = useDatedFlight(flightId)
  if (source.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading flight…</div>
  if (source.error || !source.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{source.error?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  return <Transfer key={source.data.id} flight={source.data} />
}

function Transfer({ flight }: { flight: DatedFlight }) {
  const [selected, setSelected] = useState<string[]>([])
  const [cabin, setCabin] = useState('')
  const [search, setSearch] = useState('')
  const [window, setWindow] = useState({ from: flight.date, to: addDays(flight.date, 7) })
  const [target, setTarget] = useState<DatedFlight | null>(null)
  const [reason, setReason] = useState<TransferReason>('Schedule change')
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()
  const pnrs = usePnrs(flight.id)
  const mut = useTransfer()
  const origin = flight.legs[0].origin
  const destination = flight.legs[flight.legs.length - 1].destination
  const candidates = useDatedFlights({ origin, destination, from: window.from, to: window.to, pageSize: 200, includeLocked: true })
  // Only flights that start and end at the same airports are valid targets.
  const targets = (candidates.data?.items ?? []).filter((f) => f.id !== flight.id && f.legs[0].origin === origin && f.legs[f.legs.length - 1].destination === destination)

  const visible = useMemo(() => {
    const q = search.trim().toUpperCase()
    return (pnrs.data ?? []).filter((p) => (!cabin || p.cabinCode === cabin) && (!q || p.locator.includes(q) || p.passengers.some((x) => x.name.includes(q))))
  }, [pnrs.data, cabin, search])
  const picked = (pnrs.data ?? []).filter((p) => selected.includes(p.locator))
  const needByCabin = picked.reduce<Record<string, number>>((m, p) => ({ ...m, [p.cabinCode]: (m[p.cabinCode] ?? 0) + p.passengers.filter((x) => x.type !== 'INF').length }), {})
  const downgrade = reason.startsWith('Involuntary downgrade')
  const fits = (t: DatedFlight) =>
    downgrade
      ? t.available >= Object.values(needByCabin).reduce((s, n) => s + n, 0)
      : Object.entries(needByCabin).every(([c, n]) => (t.cabins.find((x) => x.cabinCode === c)?.available ?? 0) >= n)
  const toggle = (loc: string) => setSelected((s) => (s.includes(loc) ? s.filter((x) => x !== loc) : [...s, loc]))
  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.includes(p.locator))

  const submit = () => {
    if (!target) return setError('Choose a destination flight')
    if (!selected.length) return setError('Select at least one PNR')
    setError(null)
    mut.mutate(
      { id: flight.id, req: { toFlightId: target.id, locators: selected, reason, remarks } },
      {
        onSuccess: (r) => {
          toast.success(`Moved ${r.moved} passengers to ${r.to.flightNumber} ${r.to.date}`)
          setSelected([])
          setTarget(r.to)
          setRemarks('')
        },
        onError: (e) => setError(e instanceof ApiError ? (Object.values(e.body?.errors ?? {})[0] ?? e.message) : String(e)),
      },
    )
  }

  const blocked = flight.locked ? 'This flight is locked; unlock it in Flight Lists before transferring.' : flight.status === 'cancelled' ? 'This flight is cancelled.' : null

  return (
    <>
      <PageHeader
        icon="fa-solid fa-people-arrows"
        title="Transfer Passengers"
        subtitle={<><Link to="/flights/list">Flight Lists</Link> / {flight.flightNumber} {dayLabel(flight.date)}</>}
      />
      {blocked && <div className="alert alert-warning py-2"><i className="fa-solid fa-lock me-2" />{blocked}</div>}

      <div className="transfer-grid">
        <section className="panel panel-body">
          <div className="flight-card mb-3">
            <h3>{flight.flightNumber} · {routeText(flight)}</h3>
            <div className="small text-muted">{dayLabel(flight.date)} · {departureText(flight.legs[0])} · {flight.aircraftRegistration}</div>
            <div className="cabin-chips mt-2">{flight.cabins.map((c) => <span key={c.cabinCode} className="cabin-chip">{c.cabinCode}<b>{c.booked}/{c.capacity}</b></span>)}</div>
          </div>
          <div className="toolbar mb-2">
            <div className="filter-group grow">
              <label htmlFor="tp-search">Find PNR or passenger</label>
              <input id="tp-search" className="input-app" placeholder="e.g. 08FVIX or KHAN" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="filter-group" style={{ minWidth: 120 }}>
              <label htmlFor="tp-cabin">Cabin</label>
              <select id="tp-cabin" className="input-app" value={cabin} onChange={(e) => setCabin(e.target.value)}>
                <option value="">All</option>
                {flight.cabins.map((c) => <option key={c.cabinCode}>{c.cabinCode}</option>)}
              </select>
            </div>
          </div>
          <label className="check-row small mb-1">
            <input type="checkbox" checked={allVisibleSelected} onChange={() => setSelected((s) => (allVisibleSelected ? s.filter((l) => !visible.some((p) => p.locator === l)) : [...new Set([...s, ...visible.map((p) => p.locator)])]))} disabled={!!blocked} />
            <span>Select all shown ({visible.length} PNRs)</span>
          </label>
          <div className="pnr-list" role="listbox" aria-multiselectable aria-label="PNRs on this flight">
            {pnrs.isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading PNRs…</div>}
            {pnrs.data?.length === 0 && <div className="state-box"><i className="fa-solid fa-inbox" />No passengers on this flight</div>}
            {visible.map((p) => (
              <label key={p.locator} className={`pnr-row${selected.includes(p.locator) ? ' selected' : ''}`} role="option" aria-selected={selected.includes(p.locator)}>
                <input type="checkbox" checked={selected.includes(p.locator)} onChange={() => toggle(p.locator)} disabled={!!blocked} />
                <div>
                  <span className="pnr-loc">{p.locator}</span> <span className="cabin-chip ms-1">{p.cabinCode}<b>{p.rbd}</b></span>
                  <div className="pnr-names">{p.passengers.map((x) => `${x.name}${x.type !== 'ADT' ? ` (${x.type})` : ''}`).join(', ')}</div>
                </div>
                <div className="pnr-meta">
                  {p.passengers.length} pax<br />
                  {p.passengers.every((x) => x.ticketNumber) ? <span className="text-success">Ticketed</span> : <span className="text-warning">Unticketed</span>}
                  <br />{p.bookedBy}
                </div>
              </label>
            ))}
          </div>
        </section>

        <section className="panel panel-body">
          <h2 className="panel-title"><i className="fa-solid fa-plane-arrival" /> Destination flight <span className="panel-title-meta">{origin} → {destination}</span></h2>
          <div className="d-flex gap-2 mb-3">
            <div className="filter-group"><label htmlFor="tp-from">From</label><input id="tp-from" type="date" className="input-app" value={window.from} onChange={(e) => setWindow((w) => ({ ...w, from: e.target.value }))} /></div>
            <div className="filter-group"><label htmlFor="tp-to">To</label><input id="tp-to" type="date" className="input-app" value={window.to} min={window.from} onChange={(e) => setWindow((w) => ({ ...w, to: e.target.value }))} /></div>
          </div>
          <div className="pnr-list" role="radiogroup" aria-label="Destination flights">
            {candidates.isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Searching…</div>}
            {!candidates.isLoading && targets.length === 0 && <div className="state-box"><i className="fa-solid fa-plane-slash" />No other {origin}→{destination} flights in this window</div>}
            {targets.map((t) => {
              const unavailable = t.locked || t.status === 'cancelled'
              const ok = fits(t)
              return (
                <button key={t.id} type="button" role="radio" aria-checked={target?.id === t.id} className={`target-row${target?.id === t.id ? ' selected' : ''}`} disabled={unavailable} onClick={() => { setTarget(t); setError(null) }}>
                  <div className="grow">
                    <strong>{t.flightNumber}</strong> · {dayLabel(t.date)} · {departureText(t.legs[0])}
                    {t.locked && <span className="state-tag locked">Locked</span>}
                    <div className="cabin-chips mt-1">{t.cabins.map((c) => <span key={c.cabinCode} className={`cabin-chip${(needByCabin[c.cabinCode] ?? 0) > c.available && !downgrade ? ' over' : ''}`} title={`${c.available} available`}>{c.cabinCode}<b>{Math.max(c.available, 0)} free</b></span>)}</div>
                  </div>
                  {picked.length > 0 && !unavailable && (ok ? <i className="fa-solid fa-circle-check text-success" title="Enough seats" /> : <i className="fa-solid fa-triangle-exclamation text-danger" title="Not enough seats" />)}
                </button>
              )
            })}
          </div>

          <h3 className="form-section-title mt-3">Transfer</h3>
          <div className="field">
            <label htmlFor="tp-reason">Reason *</label>
            <select id="tp-reason" className="input-app" value={reason} onChange={(e) => setReason(e.target.value as TransferReason)}>
              {TRANSFER_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
            {downgrade && <div className="field-hint">Passengers may be placed in a lower cabin if theirs is full.</div>}
          </div>
          <div className="field">
            <label htmlFor="tp-remarks">Remarks</label>
            <input id="tp-remarks" className="input-app" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          <button type="button" className="btn-app btn-app-primary w-100 justify-content-center" onClick={submit} disabled={mut.isPending || !!blocked || !selected.length || !target}>
            {mut.isPending && <i className="fa-solid fa-spinner fa-spin" />}
            Transfer {picked.length} PNR{picked.length === 1 ? '' : 's'} ({picked.reduce((s, p) => s + p.passengers.length, 0)} pax){target ? ` to ${target.flightNumber} ${target.date}` : ''}
          </button>
        </section>
      </div>
    </>
  )
}
