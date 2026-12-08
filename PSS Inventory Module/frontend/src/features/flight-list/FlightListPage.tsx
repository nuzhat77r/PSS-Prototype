import { useMemo, useState } from 'react'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { activityLogsApi, aircraftConfigsApi, cabinsApi, datedFlightsApi } from '@/api/endpoints'
import { ApiError } from '@/api/client'
import type { DatedFlight, DatedFlightFilters, InventoryStatus, Weekday } from '@/api/types'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { ConfirmModal } from '@/components/ConfirmModal'
import { DataTable, type Column } from '@/components/DataTable'
import { DayPicker } from '@/components/DayPicker'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RemarksModal } from '@/components/RemarksModal'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { Tooltip } from '@/components/Tooltip'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { blockMinutes, utcBlockMinutes } from '@/utils/schedule'
import { EditFlightPanel } from './EditFlightPanel'
import { FlightHistoryModal } from './FlightHistoryModal'
import { durationText, FLIGHT_ENTITY, flightDay, INV_STATUS, routeText, timeText, useDatedFlights, useFlightAction, useSetInventoryStatus, type FlightAction } from './hooks'
import '../flight-schedules/flight-schedules.css'
import './flight-list.css'

const PER_PAGE = 15

/** Aircraft-type multi-select of the filter bar ("Select Aircraft Types" / "N Selected" / "All Aircraft Types"). */
function AircraftTypeSelect({ options, value, onChange }: { options: { code: string; name: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const allOn = options.length > 0 && value.length === options.length
  const label = value.length === 0 ? 'Select Aircraft Types' : allOn ? 'All Aircraft Types' : `${value.length} Selected`
  return (
    <Dropdown autoClose="outside">
      <Dropdown.Toggle as="button" type="button" id="aircraft-type" className="input-app fl-multi-toggle">{label}</Dropdown.Toggle>
      <Dropdown.Menu className="fl-multi-menu">
        <label className="check-row fl-multi-opt">
          <input type="checkbox" checked={allOn} onChange={(e) => onChange(e.target.checked ? options.map((o) => o.code) : [])} />
          <span><strong>Select All</strong></span>
        </label>
        {options.map((o) => (
          <label className="check-row fl-multi-opt" key={o.code}>
            <input type="checkbox" checked={value.includes(o.code)} onChange={(e) => onChange(e.target.checked ? [...value, o.code] : value.filter((c) => c !== o.code))} />
            <span>{o.code} - {o.name}</span>
          </label>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  )
}

const BLANK = { airline: 'BS', number: '', reg: '', dep: '', conn: '', arr: '', from: '', to: '', lfFrom: '', lfTo: '' }
const BLANK_FLAGS = { onlyAvailable: false, overbooked: false, includeLocked: false, pending: false, includeCancelled: false }


export function FlightListPage() {
  const [f, setF] = useState(BLANK)
  const [types, setTypes] = useState<string[]>([])
  const [days, setDays] = useState<Weekday[]>([])
  const [flags, setFlags] = useState(BLANK_FLAGS)
  const [gmt, setGmt] = useState(false)
  const [showRevenue, setShowRevenue] = useState(false)
  const [opposite, setOpposite] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<DatedFlight | null>(null)
  const [action, setAction] = useState<FlightAction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [sales, setSales] = useState<{ flight: DatedFlight; value: boolean } | null>(null)
  const [lock, setLock] = useState<{ flight: DatedFlight; value: boolean } | null>(null)
  const [history, setHistory] = useState<DatedFlight | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })
  const cabinList = useQuery({ queryKey: ['aircraft-cabins', 'list', { pageSize: 1000 }], queryFn: () => cabinsApi.list({ pageSize: 1000 }), staleTime: 5 * 60_000 })
  const cabinName = useMemo(() => new Map((cabinList.data?.items ?? []).map((c) => [c.code, c.name])), [cabinList.data])
  const mut = useFlightAction()
  const invMut = useSetInventoryStatus()

  const registrations = useMemo(() => [...new Set((fleet.data?.items ?? []).map((a) => a.registration))].sort(), [fleet.data])
  const typeOptions = useMemo(() => {
    const m = new Map<string, string>()
    ;(fleet.data?.items ?? []).forEach((a) => m.set(a.aircraftCode, a.aircraftType))
    return [...m].map(([code, name]) => ({ code, name })).sort((a, b) => a.code.localeCompare(b.code))
  }, [fleet.data])
  const airportOpts = useMemo(() => [...airports.byCode.values()].filter((a) => a.status === 'active').sort((a, b) => a.iataCode.localeCompare(b.iataCode)), [airports.byCode])

  // text filters apply shortly after typing, the rest straight away
  const debounced = useDebouncedValue(f, 250)
  const live = { ...f, airline: debounced.airline, number: debounced.number, lfFrom: debounced.lfFrom, lfTo: debounced.lfTo }
  const range = (a: string, b: string): [number | '', number | ''] => {
    let x: number | '' = a === '' ? '' : Math.min(100, parseInt(a, 10) || 0)
    let y: number | '' = b === '' ? '' : Math.min(100, parseInt(b, 10) || 0)
    if (x !== '' && y !== '' && x > y) [x, y] = [y, x]
    return [x, y]
  }
  const [lfMin, lfMax] = range(live.lfFrom, live.lfTo)
  const [from, to] = live.from && live.to && live.from > live.to ? [live.to, live.from] : [live.from, live.to]
  const query: DatedFlightFilters = {
    flightNumber: (live.airline + live.number).trim(),
    aircraftRegistration: live.reg,
    origin: live.dep,
    destination: live.arr,
    connecting: live.conn,
    from,
    to,
    days: days.join(','),
    aircraftTypes: types.join(','),
    loadFactorMin: lfMin,
    loadFactorMax: lfMax,
    onlyAvailable: flags.onlyAvailable || '',
    onlyOverbooked: flags.overbooked || '',
    pendingTicketing: flags.pending || '',
    includeLocked: flags.includeLocked ? '' : false,
    includeCancelled: flags.includeCancelled || '',
    oppositeLegs: opposite || '',
    page,
    pageSize: PER_PAGE,
  }
  const { data, isFetching, error, refetch } = useDatedFlights(query)
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PER_PAGE))
  const cur = Math.min(page, pages)
  const reset1 = () => setPage(1)
  const set = (k: keyof typeof BLANK, v: string) => { setF((s) => ({ ...s, [k]: v })); reset1() }
  const flag = (k: keyof typeof BLANK_FLAGS, v: boolean) => { setFlags((s) => ({ ...s, [k]: v })); reset1() }

  const reset = () => {
    setF(BLANK)
    setTypes([])
    setDays([])
    setFlags(BLANK_FLAGS)
    setGmt(false)
    setShowRevenue(false)
    setOpposite(false)
    reset1()
  }

  const isIntl = (r: DatedFlight) => {
    const codes = [r.legs[0]?.origin, ...r.legs.map((l) => l.destination)].map((c) => airports.byCode.get(c)?.countryCode)
    return codes.some((c) => c && c !== codes[0])
  }

  const runAction = (remarks: string) => {
    if (!action) return
    mut.mutate(
      { action, remarks },
      {
        onSuccess: (fl) => {
          const what = action.kind === 'sales' ? (fl.salesOpen ? 'opened for sale' : 'closed for sale') : action.kind === 'lock' ? (fl.locked ? 'locked' : 'unlocked') : action.kind === 'cancel' ? 'cancelled' : 'reinstated'
          toast.success(`${fl.flightNumber} ${flightDay(fl.date)} ${what}`)
          setAction(null)
          setActionError(null)
        },
        onError: (e) => setActionError(e instanceof ApiError ? (e.body?.errors?.remarks ?? e.message) : String(e)),
      },
    )
  }

  const confirmSales = () => {
    if (!sales) return
    mut.mutate(
      { action: { kind: 'sales', flight: sales.flight, value: sales.value }, remarks: '' },
      { onSuccess: (fl) => { toast.success(`Sales ${fl.salesOpen ? 'opened' : 'closed'} for ${fl.flightNumber} ${flightDay(fl.date)}`); setSales(null) }, onError: (e) => { toast.error((e as Error).message); setSales(null) } },
    )
  }
  const confirmLock = () => {
    if (!lock) return
    const { flight, value } = lock
    mut.mutate(
      { action: { kind: 'lock', flight, value }, remarks: '' },
      {
        onSuccess: () => {
          toast.success(`Flight ${flight.flightNumber} has been ${value ? 'locked. All actions are now disabled.' : 'unlocked. All actions are now enabled.'}`)
          // a locked flight would otherwise vanish from the list (locked flights are hidden by default), so it could not be unlocked again
          if (value) setFlags((s) => ({ ...s, includeLocked: true }))
          setLock(null)
        },
        onError: (e) => { toast.error((e as Error).message); setLock(null) },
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
          { header: 'Departure', value: (r) => timeText(r, gmt, (c) => airports.byCode.get(c)) },
          { header: 'Aircraft', value: (r) => `${r.aircraftType} ${r.aircraftRegistration}` },
          { header: 'Capacity', value: (r) => r.capacity },
          { header: 'Booked', value: (r) => r.booked },
          { header: 'Ticketed', value: (r) => r.ticketed },
          { header: 'Not Ticketed', value: (r) => r.unticketed },
          { header: 'Voided', value: (r) => r.voided },
          { header: 'Available', value: (r) => r.available },
          { header: 'Load Factor %', value: (r) => r.loadFactorPct },
          { header: 'Sales', value: (r) => (r.salesOpen ? 'Open' : 'Closed') },
          { header: 'Inventory Status', value: (r) => r.inventoryStatus ?? 'AS' },
          { header: 'Status', value: (r) => (r.status === 'cancelled' ? 'Cancelled' : r.locked ? 'Locked' : 'Scheduled') },
        ],
        rows.items,
      )
      toast.success(`Exported ${rows.items.length} flight${rows.items.length === 1 ? '' : 's'} to flight_list.csv`)
      activityLogsApi.record({ entityType: FLIGHT_ENTITY, entityLabel: 'Flight list', action: 'export', details: `Flight list exported (CSV) · ${rows.items.length} flights` }).catch(() => undefined)
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const changeInv = (r: DatedFlight, status: InventoryStatus) => {
    invMut.mutate({ id: r.id, status }, { onSuccess: () => toast.success(`${r.flightNumber} ${flightDay(r.date)} inventory status set to ${INV_STATUS.find(([v]) => v === status)?.[1] ?? status}`), onError: (e) => toast.error((e as Error).message) })
  }

  const items = data?.items ?? []
  const to_ = (r: DatedFlight, path: string) => `/flights/list/${encodeURIComponent(r.id)}/${path}`
  const compact = editing !== null

  const stack = (r: DatedFlight, render: (c: DatedFlight['cabins'][number]) => React.ReactNode, total: React.ReactNode) => (
    <>
      {r.cabins.map((c) => <div key={c.cabinCode} className="fl-cabin-line">{render(c)}</div>)}
      {r.cabins.length > 1 && <div className="fl-cabin-line fl-cabin-total">{total}</div>}
    </>
  )
  const neg = (n: number) => (n < 0 ? 'text-danger fw-bold' : undefined)

  const columns: Column<DatedFlight>[] = [
    {
      key: 'flight',
      header: 'Flight Schedule',
      render: (r) => {
        const block = utcBlockMinutes(r.legs, r.date, (c) => airports.byCode.get(c)).reduce<number>((s, b, i) => s + (b ?? blockMinutes(r.legs[i])), 0)
        return (
          <div>
            <span className="flight-no">{r.flightNumber}</span>
            <Tooltip content="This flight is eligible for E - Ticketing"><span className="e-ticket-badge" tabIndex={0}>/E</span></Tooltip>
            {r.locked && <span className="state-tag locked"><i className="fa-solid fa-lock" /> Locked</span>}
            {r.status === 'cancelled' && <span className="state-tag cancelled">Cancelled</span>}
            {r.modified && <span className="state-tag modified" title="Differs from its schedule on this date">Modified</span>}
            <div className="route-cell small">
              <button type="button" className="route-btn" title="Open the flight passenger list" onClick={() => navigate(to_(r, 'pax-list'))}>{routeText(r)}</button>
              <span className="text-muted ms-1">{timeText(r, gmt, (c) => airports.byCode.get(c))}</span>
            </div>
            <div className="small text-muted text-nowrap"><i className="fa-regular fa-calendar" /> {flightDay(r.date)} · {durationText(block)}</div>
            <div className="small">
              <button type="button" className="route-btn" title="View seat map" onClick={() => navigate(to_(r, 'seat-map'))}><i className="fa-solid fa-plane" /></button>{' '}
              {r.aircraftType} <code className="reg">{r.aircraftRegistration}</code>
            </div>
            {showRevenue && <div className="small text-muted"><i className="fa-solid fa-sack-dollar" /> Revenue: {r.revenueCurrency ?? 'BDT'} {Math.round(r.revenue ?? 0).toLocaleString('en-US')}</div>}
          </div>
        )
      },
    },
    { key: 'cabin', header: 'Cabin', render: (r) => stack(r, (c) => <span className="cabin-chip">{c.cabinCode}<b>{cabinName.get(c.cabinCode) ?? c.cabinCode}</b></span>, 'Total') },
    { key: 'cap', header: 'Capacity', align: 'right', render: (r) => stack(r, (c) => c.capacity, r.capacity) },
    { key: 'booked', header: 'Booked', align: 'right', render: (r) => stack(r, (c) => c.booked, r.booked) },
    ...(compact ? [] : [
      { key: 'tk', header: 'Ticketed', align: 'right' as const, render: (r: DatedFlight) => stack(r, (c) => c.ticketed, r.ticketed) },
      { key: 'utk', header: 'Not Ticketed', align: 'right' as const, render: (r: DatedFlight) => stack(r, (c) => c.unticketed, r.unticketed) },
      { key: 'void', header: 'Voided', align: 'right' as const, render: (r: DatedFlight) => stack(r, (c) => c.voided, r.voided) },
    ]),
    { key: 'avail', header: 'Available', align: 'right', render: (r) => stack(r, (c) => <span className={neg(c.available)}>{c.available}</span>, <span className={neg(r.available)}>{r.available}</span>) },
    { key: 'lf', header: 'Load Factor', align: 'right', render: (r) => stack(r, (c) => `${c.capacity ? Math.round((c.booked / c.capacity) * 100) : 0}%`, `${r.loadFactorPct}%`) },
    {
      key: 'sales',
      header: 'Close Sales',
      align: 'center',
      render: (r) => (
        <input type="checkbox" className="sales-checkbox" title={r.salesOpen ? 'Open' : 'Close'} checked={r.salesOpen} disabled={r.locked || r.status === 'cancelled'} onChange={(e) => setSales({ flight: r, value: e.target.checked })} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'center',
      render: (r) => {
        const dis = r.locked || r.status === 'cancelled'
        const intl = isIntl(r)
        return (
          <div className="action-cell fl-actions">
            <button className="action-btn action-btn-edit" title="Edit" disabled={dis} onClick={() => setEditing(r)}><i className="fa-solid fa-pen" /></button>
            <button className="action-btn" title="Transfer Pax" disabled={dis} onClick={() => navigate(to_(r, 'transfer-pax'))}><i className="fa-solid fa-user-group" /></button>
            {intl ? (
              <button className="action-btn" title="PNRGov" disabled={dis} onClick={() => navigate(to_(r, 'pnrgov'))}><i className="fa-solid fa-file-invoice" /></button>
            ) : (
              <Tooltip content={<><strong>PNRGov not required</strong><br />PNRGov is only applicable to international flights.</>}>
                <span className="action-btn fl-na" tabIndex={0} aria-disabled="true"><i className="fa-solid fa-file-invoice" /></span>
              </Tooltip>
            )}
            <button className="action-btn" title="RBD Offer" disabled={dis} onClick={() => navigate(to_(r, 'rbd-offer'))}><i className="fa-solid fa-cube" /></button>
            <button className={`action-btn${r.locked ? ' fl-locked' : ''}`} title={r.locked ? 'Unlock Flight' : 'Emergency Lock'} onClick={() => setLock({ flight: r, value: !r.locked })}><i className={`fa-solid ${r.locked ? 'fa-lock-open' : 'fa-lock'}`} /></button>
            <button className="action-btn" title="Booking in Progress" disabled={dis} onClick={() => navigate(to_(r, 'booking-in-progress'))}><i className="fa-solid fa-spinner" /></button>
            <Dropdown align="end">
              <Dropdown.Toggle as="button" className="action-btn no-caret" aria-label={`More actions for ${r.flightNumber} ${r.date}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
              <Dropdown.Menu className="small" popperConfig={{ strategy: 'fixed' }}>
                <Dropdown.Item as={Link} to={to_(r, 'pax-list')}><i className="fa-solid fa-clipboard-user me-2" />Passenger list</Dropdown.Item>
                <Dropdown.Item as={Link} to={to_(r, 'seat-map')}><i className="fa-solid fa-chair me-2" />Seat map</Dropdown.Item>
                <Dropdown.Item as={Link} to={to_(r, 'pnrgov')}><i className="fa-solid fa-passport me-2" />PNRGov</Dropdown.Item>
                <Dropdown.Item as={Link} to={to_(r, 'messages')}><i className="fa-solid fa-envelopes-bulk me-2" />Message exchange</Dropdown.Item>
                <Dropdown.Item as={Link} to={to_(r, 'messages/ssm?type=ASM')}><i className="fa-solid fa-message me-2" />ASM</Dropdown.Item>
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
        )
      },
    },
    ...(compact ? [] : [{
      key: 'comm',
      header: <abbr title="Communication (SSM / ASM / AVS)" style={{ textDecoration: 'none' }}>Comms</abbr>,
      align: 'center' as const,
      render: (r: DatedFlight) => (
        <div className="fl-comm">
          {(['SSM', 'ASM', 'AVS'] as const).map((t) => (
            <button key={t} type="button" className="btn-app btn-app-outline btn-sm-app" title={`Send ${t} for ${r.flightNumber}`} onClick={() => navigate(to_(r, t === 'AVS' ? 'messages/ssm?kind=avs' : t === 'ASM' ? 'messages/ssm?type=ASM' : 'messages/ssm'))}>{t}</button>
          ))}
        </div>
      ),
    }]),
    { key: 'history', header: 'History', align: 'center', render: (r) => <button className="action-btn action-btn-view" title="View History" onClick={() => navigate(to_(r, 'history'))}><i className="fa-solid fa-eye" /></button> },
    ...(compact ? [] : [{
      key: 'inv',
      header: 'Inventory Status',
      render: (r: DatedFlight) => {
        const inv = r.inventoryStatus ?? 'AS'
        return (
          <select className={`input-app fl-inv fl-inv-${inv}`} title={INV_STATUS.find(([v]) => v === inv)?.[1]} aria-label="Inventory status" value={inv} disabled={r.locked} onChange={(e) => changeInv(r, e.target.value as InventoryStatus)}>
            {INV_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )
      },
    }]),
  ]

  const actionTitle = action && { sales: action.kind === 'sales' && action.value ? 'Open for Sale' : 'Close Sales', lock: action.kind === 'lock' && action.value ? 'Emergency Lock' : 'Unlock Flight', cancel: 'Cancel Flight', reinstate: 'Reinstate Flight' }[action.kind]
  const flightLabel = (r: DatedFlight) => `${r.flightNumber} ${flightDay(r.date)}`
  const apt = (v: string, onChange: (x: string) => void, id: string) => (
    <select id={id} className="input-app" value={v} onChange={(e) => onChange(e.target.value)}>
      <option value="">All Airports</option>
      {airportOpts.map((a) => <option key={a.iataCode} value={a.iataCode}>{a.iataCode} - {a.city}</option>)}
    </select>
  )
  const lfInput = (k: 'lfFrom' | 'lfTo', ph: string, label: string) => (
    <input aria-label={label} type="text" className="input-app" placeholder={ph} inputMode="numeric" maxLength={3} value={f[k]} onChange={(e) => { const d = e.target.value.replace(/[^0-9]/g, '').substring(0, 3); set(k, d !== '' && parseInt(d, 10) > 100 ? '100' : d) }} />
  )

  return (
    <>
      <PageHeader
        icon="fa-solid fa-list"
        title="Flight Lists"
        subtitle="Dated flights generated from Flight Schedules, with live seat counts per cabin."
        actions={
          <>
            <button className="btn-app btn-app-outline" onClick={() => setFilterOpen((o) => !o)}>{filterOpen ? <><i className="fa-solid fa-times" /> Hide Filter</> : <><i className="fa-solid fa-filter" /> Search by Filter</>}</button>
            <button className="btn-app btn-app-info" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
            <button className="btn-app btn-app-outline" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      {filterOpen && (
        <section className="panel panel-body search-panel">
          <div className="filter-grid">
            <div className="filter-group">
              <label htmlFor="flight-number-code">Flight Number</label>
              <div className="d-flex gap-2">
                <input type="text" id="airline-code" aria-label="Airline code" className="input-app" style={{ width: 64 }} value={f.airline} maxLength={2} onChange={(e) => set('airline', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 2))} />
                <input type="text" id="flight-number-code" className="input-app" placeholder="e.g., 101, 202" value={f.number} onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, '').substring(0, 4))} />
              </div>
            </div>
            <div className="filter-group">
              <label htmlFor="aircraft-type">Aircraft Type</label>
              <AircraftTypeSelect options={typeOptions} value={types} onChange={(v) => { setTypes(v); reset1() }} />
            </div>
            <div className="filter-group">
              <label htmlFor="aircraft-registration">Aircraft Registration</label>
              <select id="aircraft-registration" className="input-app" value={f.reg} onChange={(e) => set('reg', e.target.value)}>
                <option value="">All Registrations</option>
                {registrations.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="departure-airport">Departure Airport</label>
              {apt(f.dep, (v) => set('dep', v), 'departure-airport')}
            </div>
            <div className="filter-group">
              <label htmlFor="connecting-airport">Connecting Flight</label>
              {apt(f.conn, (v) => set('conn', v), 'connecting-airport')}
            </div>
            <div className="filter-group">
              <label htmlFor="arrival-airport">Arrival Airport</label>
              {apt(f.arr, (v) => set('arr', v), 'arrival-airport')}
            </div>
            <div className="filter-group">
              <label htmlFor="flight-from">Flight From</label>
              <input type="date" id="flight-from" className="input-app" value={f.from} onChange={(e) => set('from', e.target.value)} />
            </div>
            <div className="filter-group">
              <label htmlFor="flight-to">Flight To</label>
              <input type="date" id="flight-to" className="input-app" value={f.to} onChange={(e) => set('to', e.target.value)} />
            </div>
            <div className="filter-group">
              <label htmlFor="load-factor-from">Load factor %</label>
              <div className="d-flex gap-2 align-items-center">{lfInput('lfFrom', '0', 'Load factor from')}<span className="text-muted small">to</span>{lfInput('lfTo', '100', 'Load factor to')}</div>
            </div>
            <div className="filter-group">
              <label htmlFor="display-in">Display in</label>
              <select id="display-in" className="input-app" value={gmt ? 'GMT' : 'LT'} onChange={(e) => setGmt(e.target.value === 'GMT')}>
                <option value="LT">LT</option>
                <option value="GMT">GMT</option>
              </select>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-4 align-items-end mt-3">
            <div>
              <div className="form-label-app">Filter on</div>
              <DayPicker value={days} onChange={(d) => { setDays(d); reset1() }} label="Filter on" />
            </div>
            {([
              ['display-opposite-legs', 'Display Opposite legs', opposite, (v: boolean) => { setOpposite(v); reset1() }],
              ['flight-revenue', 'Flight Revenue', showRevenue, setShowRevenue],
              ['only-flights-available', 'Only Flights Available for Sale', flags.onlyAvailable, (v: boolean) => flag('onlyAvailable', v)],
              ['show-overbooked-flight', 'Show Overbooked Flight', flags.overbooked, (v: boolean) => flag('overbooked', v)],
              ['include-locked-flights', 'Include Locked Flights', flags.includeLocked, (v: boolean) => flag('includeLocked', v)],
              ['pending-reservations', 'Flights with pending Reservations', flags.pending, (v: boolean) => flag('pending', v)],
              ['include-cancelled-flights', 'Include Cancelled Flights', flags.includeCancelled, (v: boolean) => flag('includeCancelled', v)],
            ] as const).map(([id, l, v, fn]) => (
              <label key={id} className="check-row mb-2" htmlFor={id}>
                <input id={id} type="checkbox" checked={v} onChange={(e) => fn(e.target.checked)} />
                <span>{l}</span>
              </label>
            ))}
            <div className="ms-auto d-flex gap-2 mb-2">
              <button className="btn-app btn-app-outline" id="resetBtn" onClick={reset}><i className="fa-solid fa-rotate-left" /> Reset</button>
              <button className="btn-app btn-app-primary" id="searchButton" onClick={() => { reset1(); refetch() }}><i className="fa-solid fa-search" /> Search</button>
            </div>
          </div>
        </section>
      )}

      <SplitLayout ratio="3fr 2fr" panel={editing && <EditFlightPanel key={editing.id} flight={editing} onClose={() => setEditing(null)} />}>
        <div className={`fl-list${compact ? ' fl-compact' : ''}`}><DataTable
          columns={columns}
          rows={items}
          rowKey={(r) => r.id}
          loading={isFetching}
          error={error}
          emptyMessage="No flights match your search. Adjust the filters or press Reset."
          isRowSelected={(r) => editing?.id === r.id}
          footer={<Pagination page={cur} pageSize={PER_PAGE} total={total} onPageChange={setPage} />}
        /></div>
      </SplitLayout>

      <ConfirmModal show={sales !== null} title="Confirm Status Change" busy={mut.isPending} onConfirm={confirmSales} onCancel={() => setSales(null)}>
        {sales && `Are you sure you want to ${sales.value ? 'open' : 'close'} sales for flight ${flightLabel(sales.flight)}?`}
      </ConfirmModal>
      <ConfirmModal show={lock !== null} title="Lock/Unlock Flight" variant={lock?.value ? 'danger' : 'primary'} busy={mut.isPending} onConfirm={confirmLock} onCancel={() => setLock(null)}>
        {lock && <>Are you sure you want to <strong>{lock.value ? 'lock' : 'unlock'}</strong> flight <strong>{flightLabel(lock.flight)}</strong>?</>}
      </ConfirmModal>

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
            <strong>{action.flight.flightNumber}</strong> {routeText(action.flight)} · {flightDay(action.flight.date)}
            <div className="text-muted small">{action.flight.booked} booked / {action.flight.capacity} seats · {action.flight.aircraftRegistration}</div>
          </div>
          {action.kind === 'cancel' && action.flight.booked > 0 && (
            <p className="small mt-2 mb-0 text-danger">
              {action.flight.booked} passengers are booked. <Link to={to_(action.flight, 'transfer-pax')}>Transfer them first</Link>.
            </p>
          )}
        </RemarksModal>
      )}

      <FlightHistoryModal flight={history} onClose={() => setHistory(null)} />
      <ActivityLogModal show={showLogs} onHide={() => setShowLogs(false)} title="Flight Lists" entityType={FLIGHT_ENTITY} />
    </>
  )
}
