import { useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { aircraftConfigsApi, datedFlightsApi } from '@/api/endpoints'
import { ApiError } from '@/api/client'
import type { DatedFlight, DatedFlightFilters, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { DataTable, type Column } from '@/components/DataTable'
import { DayPicker } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RemarksModal } from '@/components/RemarksModal'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { todayIsoLocal } from '@/utils/dateRange'
import { exportCsv } from '@/utils/exportCsv'
import { addDays, blockMinutes, departureText, formatBlock, utcBlockMinutes } from '@/utils/schedule'
import { EditFlightPanel } from './EditFlightPanel'
import { dayLabel, FLIGHT_ENTITY, routeText, useDatedFlights, useFlightAction, type FlightAction } from './hooks'
import '../flight-schedules/flight-schedules.css'
import './flight-list.css'

const PAGE_SIZE = 20

export function FlightListPage() {
  const today = todayIsoLocal()
  const [f, setF] = useState({ flightNumber: '', aircraftRegistration: '', origin: '', destination: '', from: today, to: addDays(today, 13), loadFactorMin: '', loadFactorMax: '' })
  const [flags, setFlags] = useState({ onlyAvailable: false, onlyOverbooked: false, pendingTicketing: false, includeLocked: true, includeCancelled: false })
  const [days, setDays] = useState<Weekday[]>([])
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<DatedFlight | null>(null)
  const [action, setAction] = useState<FlightAction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [history, setHistory] = useState<DatedFlight | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })
  const mut = useFlightAction()

  const fn = useDebouncedValue(f.flightNumber, 250)
  const query: DatedFlightFilters = {
    ...f,
    flightNumber: fn,
    loadFactorMin: f.loadFactorMin === '' ? '' : Number(f.loadFactorMin),
    loadFactorMax: f.loadFactorMax === '' ? '' : Number(f.loadFactorMax),
    days: days.join(','),
    onlyAvailable: flags.onlyAvailable || '',
    onlyOverbooked: flags.onlyOverbooked || '',
    pendingTicketing: flags.pendingTicketing || '',
    includeLocked: flags.includeLocked ? '' : false,
    includeCancelled: flags.includeCancelled || '',
    page,
    pageSize: PAGE_SIZE,
  }
  const { data, isFetching, error } = useDatedFlights(query)
  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setPage(1)
  }
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]

  const runAction = (remarks: string) => {
    if (!action) return
    mut.mutate(
      { action, remarks },
      {
        onSuccess: (fl) => {
          const what = action.kind === 'sales' ? (fl.salesOpen ? 'opened for sale' : 'closed for sale') : action.kind === 'lock' ? (fl.locked ? 'locked' : 'unlocked') : action.kind === 'cancel' ? 'cancelled' : 'reinstated'
          toast.success(`${fl.flightNumber} ${fl.date} ${what}`)
          setAction(null)
          setActionError(null)
        },
        onError: (e) => setActionError(e instanceof ApiError ? (e.body?.errors?.remarks ?? e.message) : String(e)),
      },
    )
  }

  const handleExport = async () => {
    try {
      const rows = await datedFlightsApi.list({ ...query, page: 1, pageSize: 1000 })
      exportCsv(
        'flight_list.csv',
        [
          { header: 'Flight', value: (r: DatedFlight) => r.flightNumber },
          { header: 'Date', value: (r) => r.date },
          { header: 'Route', value: (r) => routeText(r) },
          { header: 'Departure', value: (r) => departureText(r.legs[0]) },
          { header: 'Aircraft', value: (r) => r.aircraftRegistration },
          { header: 'Capacity', value: (r) => r.capacity },
          { header: 'Booked', value: (r) => r.booked },
          { header: 'Ticketed', value: (r) => r.ticketed },
          { header: 'Unticketed', value: (r) => r.unticketed },
          { header: 'Voided', value: (r) => r.voided },
          { header: 'Available', value: (r) => r.available },
          { header: 'Load Factor %', value: (r) => r.loadFactorPct },
          { header: 'Sales', value: (r) => (r.salesOpen ? 'Open' : 'Closed') },
          { header: 'Status', value: (r) => (r.status === 'cancelled' ? 'Cancelled' : r.locked ? 'Locked' : 'Scheduled') },
        ],
        rows.items,
      )
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const compact = editing !== null
  const columns: Column<DatedFlight>[] = [
    {
      key: 'flight',
      header: 'Flight',
      render: (r) => (
        <div>
          <span className="flight-no">{r.flightNumber}</span>
          {r.locked && <span className="state-tag locked" title="Emergency lock"><i className="fa-solid fa-lock" /> Locked</span>}
          {r.status === 'cancelled' && <span className="state-tag cancelled">Cancelled</span>}
          {r.modified && <span className="state-tag modified" title="Differs from its schedule on this date">Modified</span>}
          <div className="route-cell small">{routeText(r)} <span className="text-muted ms-1">{departureText(r.legs[0])}–{r.legs[r.legs.length - 1].arrivalTime}</span></div>
        </div>
      ),
    },
    { key: 'date', header: 'Date', render: (r) => <div className="small text-nowrap"><div>{dayLabel(r.date)}</div><div className="text-muted">{formatBlock(utcBlockMinutes(r.legs, r.date, (c) => airports.byCode.get(c)).reduce<number>((s, b, i) => s + (b ?? blockMinutes(r.legs[i])), 0))}</div></div> },
    ...(compact ? [] : [{ key: 'ac', header: 'Aircraft', render: (r: DatedFlight) => <div><div className="small">{r.aircraftType}</div><code className="reg">{r.aircraftRegistration}</code></div> }]),
    {
      key: 'cabins',
      header: 'Cabins',
      render: (r) => (
        <span className="cabin-chips">
          {r.cabins.map((c) => (
            <span key={c.cabinCode} className={`cabin-chip${c.available < 0 ? ' over' : ''}`} title={`${c.cabinCode}: ${c.booked}/${c.capacity} booked, ${c.ticketed} ticketed, ${c.available} available`}>
              {c.cabinCode}<b>{c.booked}/{c.capacity}</b>
            </span>
          ))}
        </span>
      ),
    },
    ...(compact
      ? []
      : [
          { key: 'tk', header: 'Ticketed', align: 'right' as const, render: (r: DatedFlight) => r.ticketed },
          { key: 'utk', header: 'Unticketed', align: 'right' as const, render: (r: DatedFlight) => r.unticketed },
          { key: 'void', header: 'Voided', align: 'right' as const, render: (r: DatedFlight) => r.voided },
        ]),
    { key: 'avail', header: 'Available', align: 'right', render: (r) => <span className={r.available < 0 ? 'text-danger fw-bold' : undefined}>{r.available}{r.available < 0 && <i className="fa-solid fa-triangle-exclamation ms-1" title="Overbooked" />}</span> },
    ...(compact
      ? []
      : [
        {
          key: 'lf',
          header: 'Load',
          render: (r: DatedFlight) => (
            <div className="lf-bar" title={`${r.loadFactorPct}% load factor`}>
              <span style={{ width: `${Math.min(r.loadFactorPct, 100)}%` }} className={r.loadFactorPct > 100 ? 'over' : r.loadFactorPct >= 90 ? 'high' : ''} />
              <em>{r.loadFactorPct}%</em>
            </div>
          ),
        },
        ]),
    {
      key: 'sales',
      header: 'Sales',
      align: 'center',
      render: (r) => (
        <button type="button" className={`flag-toggle ${r.salesOpen ? 'on' : 'off'}`} disabled={r.locked || r.status === 'cancelled'} onClick={() => setAction({ kind: 'sales', flight: r, value: !r.salesOpen })}>
          <i className={`fa-solid ${r.salesOpen ? 'fa-circle-check' : 'fa-circle-xmark'}`} /> {r.salesOpen ? 'Open' : 'Closed'}
        </button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      width: '90px',
      render: (r) => (
        <div className="action-cell">
          <button className="action-btn action-btn-edit" title={r.locked ? 'Locked' : 'Edit this date'} disabled={r.locked || r.status === 'cancelled'} onClick={() => setEditing(r)}><i className="fa-solid fa-pencil" /></button>
          <Dropdown align="end">
            <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label={`More actions for ${r.flightNumber} ${r.date}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
            <Dropdown.Menu className="small">
              <Dropdown.Item disabled={r.locked || r.booked === 0} onClick={() => navigate(`/flights/list/${encodeURIComponent(r.id)}/transfer-pax`)}><i className="fa-solid fa-people-arrows me-2" />Transfer passengers</Dropdown.Item>
              <Dropdown.Item onClick={() => { setAction({ kind: 'lock', flight: r, value: !r.locked }); setActionError(null) }}><i className={`fa-solid ${r.locked ? 'fa-lock-open' : 'fa-lock'} me-2`} />{r.locked ? 'Unlock' : 'Emergency lock'}</Dropdown.Item>
              <Dropdown.Item as={Link} to={`/flights/list/${encodeURIComponent(r.id)}/rbd-offer`}><i className="fa-solid fa-cubes me-2" />RBD offer</Dropdown.Item>
              <Dropdown.Item onClick={() => setHistory(r)}><i className="fa-solid fa-clock-rotate-left me-2" />History</Dropdown.Item>
              <Dropdown.Item as={Link} to={`/flights/schedules/${r.scheduleId}/edit`}><i className="fa-solid fa-calendar-week me-2" />Open schedule</Dropdown.Item>
              <Dropdown.Divider />
              {r.status === 'cancelled' ? (
                <Dropdown.Item onClick={() => { setAction({ kind: 'reinstate', flight: r }); setActionError(null) }}><i className="fa-solid fa-rotate-left me-2" />Reinstate</Dropdown.Item>
              ) : (
                <Dropdown.Item className="text-danger" disabled={r.locked} onClick={() => { setAction({ kind: 'cancel', flight: r }); setActionError(null) }}><i className="fa-solid fa-ban me-2" />Cancel flight</Dropdown.Item>
              )}
            </Dropdown.Menu>
          </Dropdown>
        </div>
      ),
    },
  ]

  const actionTitle = action && { sales: action.kind === 'sales' && action.value ? 'Open for Sale' : 'Close Sales', lock: action.kind === 'lock' && action.value ? 'Emergency Lock' : 'Unlock Flight', cancel: 'Cancel Flight', reinstate: 'Reinstate Flight' }[action.kind]

  return (
    <>
      <PageHeader
        icon="fa-solid fa-list"
        title="Flight Lists"
        subtitle="Dated flights generated from Flight Schedules, with live seat counts per cabin."
        actions={
          <>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group">
            <label htmlFor="fl-from">From</label>
            <input id="fl-from" type="date" className="input-app" value={f.from} onChange={(e) => set('from', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="fl-to">To</label>
            <input id="fl-to" type="date" className="input-app" value={f.to} min={f.from} onChange={(e) => set('to', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="fl-fn">Flight number</label>
            <input id="fl-fn" className="input-app" placeholder="e.g. BS101" value={f.flightNumber} onChange={(e) => set('flightNumber', e.target.value.toUpperCase())} />
          </div>
          <div className="filter-group">
            <label htmlFor="fl-ac">Aircraft</label>
            <select id="fl-ac" className="input-app" value={f.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
              <option value="">All aircraft</option>
              {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.registration} · {a.aircraftType}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="fl-org">From airport</label>
            <SearchableSelect id="fl-org" options={airportFilter} value={f.origin} onChange={(v) => set('origin', v)} placeholder="Any" />
          </div>
          <div className="filter-group">
            <label htmlFor="fl-dst">To airport</label>
            <SearchableSelect id="fl-dst" options={airportFilter} value={f.destination} onChange={(v) => set('destination', v)} placeholder="Any" />
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 align-items-end mt-3">
          <div>
            <div className="form-label-app">Day</div>
            <DayPicker value={days} onChange={(d) => { setDays(d); setPage(1) }} label="Day" />
          </div>
          <div className="filter-group" style={{ width: 180 }}>
            <label htmlFor="fl-lfmin">Load factor %</label>
            <div className="d-flex gap-2">
              <input id="fl-lfmin" type="number" className="input-app" placeholder="Min" value={f.loadFactorMin} onChange={(e) => set('loadFactorMin', e.target.value)} />
              <input aria-label="Load factor max" type="number" className="input-app" placeholder="Max" value={f.loadFactorMax} onChange={(e) => set('loadFactorMax', e.target.value)} />
            </div>
          </div>
          {([['onlyAvailable', 'Seats available'], ['onlyOverbooked', 'Overbooked'], ['pendingTicketing', 'Pending ticketing'], ['includeLocked', 'Include locked'], ['includeCancelled', 'Include cancelled']] as const).map(([k, l]) => (
            <label key={k} className="check-row mb-2">
              <input type="checkbox" checked={flags[k]} onChange={(e) => { setFlags((s) => ({ ...s, [k]: e.target.checked })); setPage(1) }} />
              <span>{l}</span>
            </label>
          ))}
        </div>
      </section>

      <SplitLayout ratio="3fr 2fr" panel={editing && <EditFlightPanel key={editing.id} flight={editing} onClose={() => setEditing(null)} />}>
        <DataTable
          columns={columns}
          rows={data?.items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No flights in this window match the filters"
          isRowSelected={(r) => editing?.id === r.id}
          footer={<Pagination page={page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onPageChange={setPage} />}
        />
      </SplitLayout>

      {action && (
        <RemarksModal
          key={`${action.kind}-${action.flight.id}`}
          title={actionTitle!}
          variant={action.kind === 'cancel' || (action.kind === 'lock' && action.value) ? 'danger' : 'primary'}
          confirmLabel={actionTitle!}
          busy={mut.isPending}
          error={actionError}
          onConfirm={runAction}
          onClose={() => { setAction(null); setActionError(null) }}
        >
          <div className="sched-summary">
            <strong>{action.flight.flightNumber}</strong> {routeText(action.flight)} · {dayLabel(action.flight.date)}
            <div className="text-muted small">{action.flight.booked} booked / {action.flight.capacity} seats · {action.flight.aircraftRegistration}</div>
          </div>
          {action.kind === 'lock' && action.value && <p className="small text-muted mt-2 mb-0">A locked flight can’t be edited, sold, cancelled or used for transfers until it’s unlocked.</p>}
          {action.kind === 'cancel' && action.flight.booked > 0 && (
            <p className="small mt-2 mb-0 text-danger">
              {action.flight.booked} passengers are booked. <Link to={`/flights/list/${encodeURIComponent(action.flight.id)}/transfer-pax`}>Transfer them first</Link>.
            </p>
          )}
        </RemarksModal>
      )}

      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Flight Lists" entityType={FLIGHT_ENTITY} />
      <ActivityLogModal show={history !== null} onHide={() => setHistory(null)} title={`History ${history?.flightNumber ?? ''} ${history?.date ?? ''}`} entityType={FLIGHT_ENTITY} entityId={history?.id} />
    </>
  )
}
