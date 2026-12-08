import { Fragment, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { aircraftConfigsApi, availabilityApi, cabinsApi, offerTemplatesApi, rbdsApi } from '@/api/endpoints'
import type { AvailabilityFilters, AvailabilityStatus, FlightAvailability, Weekday } from '@/api/types'
import { DayPicker } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { dayLabel, routeText } from '@/features/flight-list/hooks'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { todayIsoLocal } from '@/utils/dateRange'
import { exportCsv } from '@/utils/exportCsv'
import { addDays, departureText } from '@/utils/schedule'
import '../flight-list/flight-list.css'
import './availability.css'

const PAGE_SIZE = 15
const STATUS: Record<AvailabilityStatus, { label: string; cls: string; icon: string }> = {
  OPEN: { label: 'Open', cls: 'status-active', icon: 'fa-solid fa-circle-check' },
  SALES_CLOSED: { label: 'Sales closed', cls: 'status-warning', icon: 'fa-solid fa-lock' },
  SOLD_OUT: { label: 'Sold out', cls: 'status-inactive', icon: 'fa-solid fa-ban' },
  CANCELLED: { label: 'Cancelled', cls: 'status-neutral', icon: 'fa-solid fa-plane-slash' },
}

export function AvailabilityPage() {
  const today = todayIsoLocal()
  const [f, setF] = useState({ from: today, to: addDays(today, 6), flightNumber: '', aircraftRegistration: '', origin: '', destination: '', rbd: '', cabin: '', group: '', offerTemplateId: '' })
  const [flags, setFlags] = useState({ onlyOpenForSale: false, onlyGds: false })
  const [days, setDays] = useState<Weekday[]>([])
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toast = useToast()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })
  const rbds = useQuery({ queryKey: ['rbd', 'list', { pageSize: 1000 }], queryFn: () => rbdsApi.list({ pageSize: 1000 }) })
  const templates = useQuery({ queryKey: ['offer-template', 'list', { pageSize: 1000 }], queryFn: () => offerTemplatesApi.list({ pageSize: 1000 }) })
  // Cabins from Aircraft Cabins (incl. deactivated ones, which old flights may still have); F/J/W/Y only as a fallback.
  const cabins = useQuery({ queryKey: ['aircraft-cabins', 'list', { pageSize: 1000 }], queryFn: () => cabinsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const cabinOptions = cabins.data ? cabins.data.items.map((c) => ({ code: c.code, label: `${c.code} · ${c.name}` })) : ['F', 'J', 'W', 'Y'].map((c) => ({ code: c, label: c }))

  const fn = useDebouncedValue(f.flightNumber, 250)
  const query: AvailabilityFilters = {
    ...f,
    flightNumber: fn,
    offerTemplateId: f.offerTemplateId === '' ? '' : Number(f.offerTemplateId),
    days: days.join(','),
    onlyOpenForSale: flags.onlyOpenForSale || '',
    onlyGds: flags.onlyGds || '',
    page,
    pageSize: PAGE_SIZE,
  }
  const q = useQuery({ queryKey: ['availability', query], queryFn: () => availabilityApi.search(query), placeholderData: keepPreviousData })
  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const toggle = (id: string) => setOpen((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]
  const groupNames = [...new Set((templates.data?.items ?? []).flatMap((t) => t.allocation.groups.map((g) => g.name)).filter(Boolean))].sort()
  const items = q.data?.items ?? []
  // A 400's message is just "Validation failed"; the reason (e.g. the 31-day window) is in its field errors.
  const searchErrors = fieldErrors(q.error) ?? {}
  const searchErrorText = q.error ? (Object.values(searchErrors).filter(Boolean).join(' · ') || q.error.message) : ''
  const allOpen = items.length > 0 && items.every((i) => open.has(i.flight.id))

  const handleExport = async () => {
    try {
      const all = await availabilityApi.search({ ...query, page: 1, pageSize: 500 })
      const rows = all.items.flatMap((a) => a.rbds.map((r) => ({ a, r })))
      exportCsv(
        'availability.csv',
        [
          { header: 'Flight', value: (x: (typeof rows)[number]) => x.a.flight.flightNumber },
          { header: 'Date', value: (x) => x.a.flight.date },
          { header: 'Route', value: (x) => routeText(x.a.flight) },
          { header: 'Status', value: (x) => STATUS[x.a.status].label },
          { header: 'Template', value: (x) => x.a.template?.name ?? '' },
          { header: 'Cabin', value: (x) => x.r.cabinCode },
          { header: 'RBD', value: (x) => x.r.rbdCode },
          { header: 'Group', value: (x) => x.r.groupName },
          { header: 'Nesting', value: (x) => x.r.nestingLevel },
          { header: 'Authorized', value: (x) => x.r.authorized },
          { header: 'Booked', value: (x) => x.r.booked },
          { header: 'Available', value: (x) => x.r.available },
          { header: 'GDS', value: (x) => (x.r.broadcastToGds ? 'Yes' : 'No') },
        ],
        rows,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  return (
    <>
      <PageHeader
        icon="fa-solid fa-chart-line"
        title="Availabilities Tracking"
        subtitle="Seat availability per flight and RBD, from the applied offer template and actual bookings."
        actions={<button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>}
      />

      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group"><label htmlFor="av-from">Flights from</label><input id="av-from" type="date" className={`input-app${searchErrors.from ? ' is-invalid' : ''}`} value={f.from} onChange={(e) => set('from', e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="av-to">Flights to</label><input id="av-to" type="date" className={`input-app${searchErrors.to ? ' is-invalid' : ''}`} value={f.to} min={f.from} onChange={(e) => set('to', e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="av-fn">Flight number</label><input id="av-fn" className="input-app" placeholder="e.g. BS116" value={f.flightNumber} onChange={(e) => set('flightNumber', e.target.value.toUpperCase())} /></div>
          <div className="filter-group">
            <label htmlFor="av-ac">Aircraft</label>
            <select id="av-ac" className="input-app" value={f.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
              <option value="">All aircraft</option>
              {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.registration} · {a.aircraftType}</option>)}
            </select>
          </div>
          <div className="filter-group"><label htmlFor="av-org">Departure airport</label><SearchableSelect id="av-org" options={airportFilter} value={f.origin} onChange={(v) => set('origin', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="av-dst">Arrival airport</label><SearchableSelect id="av-dst" options={airportFilter} value={f.destination} onChange={(v) => set('destination', v)} placeholder="Any" /></div>
          <div className="filter-group">
            <label htmlFor="av-rbd">RBD</label>
            <select id="av-rbd" className="input-app" value={f.rbd} onChange={(e) => set('rbd', e.target.value)}>
              <option value="">All RBDs</option>
              {(rbds.data?.items ?? []).map((r) => <option key={r.code} value={r.code}>{r.code} · {r.name}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="av-cabin">Cabin</label>
            <select id="av-cabin" className="input-app" value={f.cabin} onChange={(e) => set('cabin', e.target.value)}>
              <option value="">All cabins</option>
              {cabinOptions.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="av-group">Nesting group</label>
            <select id="av-group" className="input-app" value={f.group} onChange={(e) => set('group', e.target.value)}>
              <option value="">All groups</option>
              {groupNames.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="av-tpl">Offer template</label>
            <select id="av-tpl" className="input-app" value={f.offerTemplateId} onChange={(e) => set('offerTemplateId', e.target.value)}>
              <option value="">Any template</option>
              {(templates.data?.items ?? []).map((t) => <option key={t.id} value={t.id}>{t.id} {t.name}</option>)}
            </select>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 align-items-end mt-3">
          <div><div className="form-label-app">Days of operation</div><DayPicker value={days} onChange={(d) => { setDays(d); setPage(1) }} label="Days of operation" /></div>
          <label className="check-row mb-2"><input type="checkbox" checked={flags.onlyOpenForSale} onChange={(e) => { setFlags((s) => ({ ...s, onlyOpenForSale: e.target.checked })); setPage(1) }} /><span>Only flights open for sale</span></label>
          <label className="check-row mb-2"><input type="checkbox" checked={flags.onlyGds} onChange={(e) => { setFlags((s) => ({ ...s, onlyGds: e.target.checked })); setPage(1) }} /><span>Only GDS RBDs<small>Broadcast to GDS in RBDs Setup</small></span></label>
        </div>
      </section>

      <div className="panel data-table-card">
        <div className="table-container" style={{ opacity: q.isFetching && q.data ? 0.6 : 1 }}>
          <table className="table-app avail-table">
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <button type="button" className="expand-btn" aria-label={allOpen ? 'Collapse all' : 'Expand all'} onClick={() => setOpen(allOpen ? new Set() : new Set(items.map((i) => i.flight.id)))}>
                    <i className={`fa-solid ${allOpen ? 'fa-minus' : 'fa-plus'}`} />
                  </button>
                </th>
                <th>Flight</th><th>Date</th><th className="text-end">Capacity</th><th className="text-end">Booked</th><th className="text-end">Ticketed</th><th className="text-end">Available</th><th>Load</th><th>Status</th><th>NAVS</th>
              </tr>
            </thead>
            <tbody>
              {q.error && <tr><td colSpan={10} className="table-empty" style={{ color: '#b91c1c' }}><i className="fa-solid fa-triangle-exclamation" />{searchErrorText}</td></tr>}
              {!q.error && q.isLoading && <tr><td colSpan={10} className="table-empty"><i className="fa-solid fa-spinner fa-spin" />Loading…</td></tr>}
              {!q.error && !q.isLoading && items.length === 0 && <tr><td colSpan={10} className="table-empty"><i className="fa-solid fa-inbox" />No flights match these filters</td></tr>}
              {items.map((a) => (
                <Fragment key={a.flight.id}>
                  <FlightRow a={a} expanded={open.has(a.flight.id)} onToggle={() => toggle(a.flight.id)} />
                  {open.has(a.flight.id) && <RbdRows a={a} />}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={PAGE_SIZE} total={q.data?.total ?? 0} onPageChange={setPage} />
      </div>
    </>
  )
}

function FlightRow({ a, expanded, onToggle }: { a: FlightAvailability; expanded: boolean; onToggle: () => void }) {
  const f = a.flight
  const s = STATUS[a.status]
  return (
    <tr className="flight-row" onClick={onToggle} aria-expanded={expanded}>
      <td><button type="button" className="expand-btn" aria-label={expanded ? 'Collapse RBDs' : 'Show RBDs'}><i className={`fa-solid ${expanded ? 'fa-chevron-down' : 'fa-chevron-right'}`} /></button></td>
      <td>
        <strong className="flight-no">{f.flightNumber}</strong>
        <div className="small route-cell">{routeText(f)} <span className="text-muted ms-1">{departureText(f.legs[0])}</span></div>
      </td>
      <td className="small text-nowrap">{dayLabel(f.date)}<div className="text-muted">{f.aircraftRegistration}</div></td>
      <td className="text-end">{f.capacity}</td>
      <td className="text-end">{f.booked}</td>
      <td className="text-end">{f.ticketed}</td>
      <td className={`text-end${f.available < 0 ? ' text-danger fw-bold' : ''}`}>{f.available}</td>
      <td>
        <div className="lf-bar" title={`${f.loadFactorPct}% load factor`}><span style={{ width: `${Math.min(f.loadFactorPct, 100)}%` }} className={f.loadFactorPct > 100 ? 'over' : f.loadFactorPct >= 90 ? 'high' : ''} /><em>{f.loadFactorPct}%</em></div>
      </td>
      <td><span className={`status-badge ${s.cls}`}><i className={`${s.icon} me-1`} />{s.label}</span></td>
      <td><code className="navs" title={a.template ? `Template ${a.template.id} ${a.template.name}` : 'No template applied'}>{a.navs || '—'}</code></td>
    </tr>
  )
}

function RbdRows({ a }: { a: FlightAvailability }) {
  if (!a.rbds.length)
    return (
      <tr className="rbd-detail"><td /><td colSpan={9} className="small text-muted py-2">
        No RBD allocation for this flight. {a.template ? '' : 'No offer template has been applied.'} <Link to={`/flights/list/${encodeURIComponent(a.flight.id)}/rbd-offer`} onClick={(e) => e.stopPropagation()}>RBD offer</Link>
      </td></tr>
    )
  return (
    <tr className="rbd-detail">
      <td />
      <td colSpan={9}>
        <table className="tl-table rbd-inner">
          <thead><tr><th>RBD</th><th>Cabin</th><th>Group</th><th>Nesting</th><th className="text-end">Authorized</th><th className="text-end">Booked</th><th className="text-end">Available</th><th>GDS</th><th>Template</th></tr></thead>
          <tbody>
            {a.rbds.map((r) => (
              <tr key={r.rbdCode} className={r.closed ? 'closed' : undefined}>
                <td><span className="rbd-letter">{r.rbdCode}</span></td>
                <td>{r.cabinCode}</td>
                <td>{r.groupName}</td>
                <td>{r.nestingLevel}</td>
                <td className="text-end">{r.authorized}</td>
                <td className="text-end">{r.booked}</td>
                <td className="text-end fw-bold">{r.closed ? <span className="text-muted">Closed</span> : r.available}</td>
                <td>{r.broadcastToGds ? <span className="indicator indicator-yes">Yes</span> : <span className="indicator indicator-no">No</span>}</td>
                <td className="small">{a.template && <Link to={`/aircraft/offer-templates/${a.template.id}/settings`} onClick={(e) => e.stopPropagation()}>{a.template.id}</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </td>
    </tr>
  )
}
