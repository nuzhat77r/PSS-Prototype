import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Dropdown } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { activityLogsApi, aircraftConfigsApi, cabinsApi, datedFlightsApi } from '@/api/endpoints'
import { ApiError } from '@/api/client'
import type { DatedFlight, DatedFlightFilters, InventoryStatus, Weekday } from '@/api/types'
import { AlTimelineModal, type AlCategory, type AlKey } from '@/components/AlTimelineModal'
import { RemarksModal } from '@/components/RemarksModal'
import { SplitLayout } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { exportCsv } from '@/utils/exportCsv'
import { blockMinutes, utcBlockMinutes, WEEKDAYS } from '@/utils/schedule'
import { EditFlightPanel } from './EditFlightPanel'
import { FlightHistoryModal } from './FlightHistoryModal'
import { durationText, FLIGHT_ENTITY, flightDay, INV_STATUS, routeText, timeText, useDatedFlights, useFlightAction, useSetInventoryStatus, type FlightAction } from './hooks'
import '../flight-schedules/flight-schedules.css'
import './flight-list.css'
import './flight-list-main.css'

const PER_PAGE = 15

/** Activity Logs modal of the Flight List: Added / Edited / Deleted / Exports. */
const LOG_CATEGORIES: AlCategory[] = [
  { key: 'added', badge: 'CREATE', icon: 'fa-plus-circle', stat: 'Added', stat_icon: 'fa-plus-circle', tab: 'Added' },
  { key: 'edited', badge: 'UPDATE', icon: 'fa-pen', stat: 'Edited', stat_icon: 'fa-pen', tab: 'Edited' },
  { key: 'deleted', badge: 'DELETE', icon: 'fa-trash', stat: 'Deleted', stat_icon: 'fa-trash', tab: 'Deleted' },
  { key: 'export', badge: 'EXPORT', icon: 'fa-download', stat: 'Exports', stat_icon: 'fa-download', tab: 'Exported' },
]
const classifyLog = (l: { action: string }): AlKey => (l.action === 'create' ? 'added' : l.action === 'delete' ? 'deleted' : l.action === 'export' ? 'export' : 'edited')

const BLANK = { airline: 'BS', number: '', reg: '', dep: '', conn: '', arr: '', from: '', to: '', lfFrom: '', lfTo: '' }
const BLANK_FLAGS = { onlyAvailable: false, overbooked: false, includeLocked: false, pending: false, includeCancelled: false }

type Tip = { kind: 'tip' | 'na'; text: string; rect: DOMRect } | null

/** Aircraft-type multi-select of the filter bar ("Select Aircraft Types" / "N Selected" / "All Aircraft Types"). */
function AircraftTypeSelect({ options, value, onChange }: { options: { code: string; name: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const all = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])
  const allOn = options.length > 0 && value.length === options.length
  useEffect(() => { if (all.current) all.current.indeterminate = value.length > 0 && !allOn }, [value, allOn])
  const label = value.length === 0 ? 'Select Aircraft Types' : allOn ? 'All Aircraft Types' : `${value.length} Selected`
  return (
    <div className="multi-select-container" id="aircraft-type-container" ref={root}>
      <div className="multi-select-dropdown" id="aircraft-type-dropdown" onClick={() => setOpen((o) => !o)}>
        <span>{label}</span>
        <i className={`fas ${open ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
      </div>
      <div className={`multi-select-options${open ? ' show' : ''}`} id="aircraft-type-options">
        <div className="multi-select-option select-all-option">
          <div className="multi-select-option-content">
            <input type="checkbox" id="select-all-aircraft" ref={all} checked={allOn} onChange={(e) => onChange(e.target.checked ? options.map((o) => o.code) : [])} />
            <label htmlFor="select-all-aircraft">Select All</label>
          </div>
        </div>
        {options.map((o) => {
          const on = value.includes(o.code)
          return (
            <div className="multi-select-option" key={o.code}>
              <div className="multi-select-option-content">
                <input type="checkbox" id={`aircraft-${o.code}`} value={o.code} checked={on} onChange={(e) => onChange(e.target.checked ? [...value, o.code] : value.filter((c) => c !== o.code))} />
                <label htmlFor={`aircraft-${o.code}`}>{o.code} - {o.name}</label>
              </div>
              <i className="fas fa-check check-icon" style={{ display: on ? 'inline' : 'none' }} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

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
  const [pageInput, setPageInput] = useState('1')
  const [editing, setEditing] = useState<DatedFlight | null>(null)
  const [action, setAction] = useState<FlightAction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [sales, setSales] = useState<{ flight: DatedFlight; value: boolean } | null>(null)
  const [lock, setLock] = useState<{ flight: DatedFlight; value: boolean } | null>(null)
  const [history, setHistory] = useState<DatedFlight | null>(null)
  const [showLogs, setShowLogs] = useState(false)
  const [tip, setTip] = useState<Tip>(null)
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
  useEffect(() => { setPageInput(String(cur)) }, [cur])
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

  // ---- tooltips (fixed position, like the prototype's) ----
  const tipOn = (text: string, kind: 'tip' | 'na' = 'tip') => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => setTip({ kind, text, rect: e.currentTarget.getBoundingClientRect() }),
    onMouseLeave: () => setTip(null),
  })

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

  const confirmSales = () => {
    if (!sales) return
    mut.mutate(
      { action: { kind: 'sales', flight: sales.flight, value: sales.value }, remarks: '' },
      { onSuccess: () => setSales(null), onError: (e) => { toast.error((e as Error).message); setSales(null) } },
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
      activityLogsApi.record({ entityType: FLIGHT_ENTITY, entityLabel: 'Flight list', action: 'export', details: `Flight list exported (CSV) · ${rows.items.length} flights` }).catch(() => undefined)
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }

  const changeInv = (r: DatedFlight, status: InventoryStatus) => {
    invMut.mutate({ id: r.id, status }, { onError: (e) => toast.error((e as Error).message) })
  }

  const items = data?.items ?? []
  const to_ = (r: DatedFlight, path: string) => `/flights/list/${encodeURIComponent(r.id)}/${path}`

  const rows = items.map((r) => {
    const dis = r.locked || r.status === 'cancelled'
    const blocked = (fn: () => void) => () => { if (!dis) { setTip(null); fn() } }
    const intl = isIntl(r)
    const block = utcBlockMinutes(r.legs, r.date, (c) => airports.byCode.get(c)).reduce<number>((s, b, i) => s + (b ?? blockMinutes(r.legs[i])), 0)
    const inv = r.inventoryStatus ?? 'AS'
    const cabs = r.cabins
    const many = cabs.length > 1
    const stack = (render: (c: (typeof cabs)[number]) => React.ReactNode, total?: React.ReactNode) => (
      <>
        {cabs.map((c) => <div key={c.cabinCode} className="fl-cabin-line">{render(c)}</div>)}
        {many && <div className="fl-cabin-line fl-cabin-total">{total}</div>}
      </>
    )
    return (
      <tr key={r.id} data-id={r.id} className={r.locked ? 'locked' : undefined}>
        <td className="schedule-cell">
          <div className="schedule-content">
            <div className="flight-code-container">
              <div className="flight-number-schedule">{r.flightNumber}</div>
              <span className="e-ticket-badge" {...tipOn('This flight is eligible for E - Ticketing')}>/E</span>
              {r.status === 'cancelled' && <span className="state-tag cancelled ms-1">Cancelled</span>}
              {r.modified && <span className="state-tag modified ms-1" title="Differs from its schedule on this date">Modified</span>}
            </div>
            <div className="flight-details">
              <button type="button" className="route-schedule route-btn" title="Open the flight passenger list" onClick={() => navigate(to_(r, 'pax-list'))}>{routeText(r)}</button>
              <div className="time-schedule" data-lt={timeText(r, false, () => undefined)}>{timeText(r, gmt, (c) => airports.byCode.get(c))}</div>
            </div>
            <div className="schedule-meta">
              <div className="meta-line"><i className="fa-regular fa-calendar" /><span className="day-date">{flightDay(r.date)}</span><span className="duration">{durationText(block)}</span></div>
              <div className="meta-line">
                <button type="button" className="seatmap-link" title="View seat map" onClick={() => navigate(to_(r, 'seat-map'))}><i className="fa-solid fa-plane" /></button>
                <span className="aircraft-model">{r.aircraftType}</span><span className="aircraft-reg">{r.aircraftRegistration}</span>
              </div>
              {showRevenue && <div className="meta-line flight-revenue-line"><i className="fa-solid fa-sack-dollar" /><span>Revenue: {r.revenueCurrency ?? 'BDT'} {Math.round(r.revenue ?? 0).toLocaleString('en-US')}</span></div>}
            </div>
          </div>
        </td>
        <td className="cabin-cell">{stack((c) => <span className={`cabin-${c.cabinCode}`}>{c.cabinCode} - {cabinName.get(c.cabinCode) ?? c.cabinCode}</span>, 'Total')}</td>
        <td>{stack((c) => c.capacity, r.capacity)}</td>
        <td>{stack((c) => c.booked, r.booked)}</td>
        <td className="ticketed-cell">{stack((c) => c.ticketed, r.ticketed)}</td>
        <td className="not-ticketed-cell">{stack((c) => c.unticketed, r.unticketed)}</td>
        <td className="voided-cell">{stack((c) => c.voided, r.voided)}</td>
        <td>{stack((c) => <span className={c.available < 0 ? 'text-danger fw-bold' : undefined}>{c.available}</span>, <span className={r.available < 0 ? 'text-danger fw-bold' : undefined}>{r.available}</span>)}</td>
        <td>{stack((c) => `${c.capacity ? Math.round((c.booked / c.capacity) * 100) : 0}%`, `${r.loadFactorPct}%`)}</td>
        <td>
          <div className="sales-toggle-container">
            <input type="checkbox" className="sales-checkbox" title={r.salesOpen ? 'Open' : 'Close'} checked={r.salesOpen} disabled={dis} onChange={(e) => setSales({ flight: r, value: e.target.checked })} />
          </div>
        </td>
        <td>
          <div className="action-buttons">
            <button className={`action-btn edit${dis ? ' disabled' : ''}`} title="Edit" onClick={blocked(() => setEditing(r))} {...(dis ? {} : tipOn('Edit'))}><i className="fa-solid fa-pen" /></button>
            <button className={`action-btn transfer-pax${dis ? ' disabled' : ''}`} title="Transfer Pax" onClick={blocked(() => navigate(to_(r, 'transfer-pax')))} {...(dis ? {} : tipOn('Transfer Pax'))}><i className="fa-solid fa-user-group" /></button>
            <button
              className={`action-btn pngov ${intl ? (dis ? 'disabled' : '') : 'pngov-na'}`}
              {...(intl ? { title: 'PNRGov' } : {})}
              onClick={intl ? blocked(() => navigate(to_(r, 'pnrgov'))) : undefined}
              {...(intl ? (dis ? {} : tipOn('PNRGov')) : tipOn('PNRGov is only applicable to international flights.', 'na'))}
            >
              <i className="fa-solid fa-file-invoice" />
            </button>
            <button className={`action-btn rbds${dis ? ' disabled' : ''}`} title="RBD Offer" onClick={blocked(() => navigate(to_(r, 'rbd-offer')))} {...(dis ? {} : tipOn('RBD Offer'))}><i className="fa-solid fa-cube" /></button>
            <button className={`action-btn ${r.locked ? 'lock locked' : 'lock'}`} title={r.locked ? 'Unlock Flight' : 'Emergency Lock'} onClick={() => { setTip(null); setLock({ flight: r, value: !r.locked }) }} {...tipOn(r.locked ? 'Unlock Flight' : 'Emergency Lock')}><i className={`fa-solid ${r.locked ? 'fa-lock-open' : 'fa-lock'}`} /></button>
            <button className={`action-btn booking-progress${dis ? ' disabled' : ''}`} title="Booking in Progress" onClick={blocked(() => navigate(to_(r, 'booking-in-progress')))} {...(dis ? {} : tipOn('Booking in Progress'))}><i className="fa-solid fa-spinner" /></button>
            <Dropdown align="end">
              <Dropdown.Toggle as="button" className="action-btn more no-caret" aria-label={`More actions for ${r.flightNumber} ${r.date}`}><i className="fa-solid fa-ellipsis-vertical" /></Dropdown.Toggle>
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
        </td>
        <td className="comm-cell">
          <div className="comm-buttons">
            {(['SSM', 'ASM', 'AVS'] as const).map((t) => (
              <button key={t} type="button" className={`comm-btn ${t.toLowerCase()}`} title={`Send ${t} for ${r.flightNumber}`} onClick={() => navigate(to_(r, t === 'AVS' ? 'messages/ssm?kind=avs' : t === 'ASM' ? 'messages/ssm?type=ASM' : 'messages/ssm'))}>
                <i className="fa-solid fa-message" />{t}
              </button>
            ))}
          </div>
        </td>
        <td className="history-cell"><div className="history-icon" title="View History" onClick={() => navigate(to_(r, 'history'))}><i className="fa-solid fa-eye" /></div></td>
        <td>
          <select className={`inv-status inv-${inv}`} value={inv} disabled={r.locked} onChange={(e) => changeInv(r, e.target.value as InventoryStatus)}>
            {INV_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </td>
      </tr>
    )
  })

  // numbered pager: 1 … prev cur next … last
  const pageNumbers: (number | 'gap-l' | 'gap-r')[] = []
  if (pages > 1) {
    pageNumbers.push(1)
    if (cur > 3) pageNumbers.push('gap-l')
    let a = Math.max(2, cur - 1)
    let b = Math.min(pages - 1, cur + 1)
    if (cur === 1) { a = 2; b = Math.min(3, pages - 1) } else if (cur === pages) { a = Math.max(2, pages - 2); b = pages - 1 }
    for (let i = a; i <= b; i++) if (i > 1 && i < pages) pageNumbers.push(i)
    if (cur < pages - 2) pageNumbers.push('gap-r')
    pageNumbers.push(pages)
  }
  const start = total ? (cur - 1) * PER_PAGE + 1 : 0
  const end = Math.min(cur * PER_PAGE, total)

  const tooltip =
    tip &&
    createPortal(
      tip.kind === 'tip' ? (
        <div className="fl-tooltip show" style={{ position: 'fixed', top: tip.rect.top - 35, left: tip.rect.left + tip.rect.width / 2, transform: 'translateX(-50%)' }}>{tip.text}</div>
      ) : (
        <div className="pg-na-tip show above" style={{ left: Math.max(10, Math.min(tip.rect.left + tip.rect.width / 2 - 135, window.innerWidth - 280)), top: tip.rect.top - 78, ['--arrow-x' as string]: '135px' }}>
          <div className="pg-na-head"><i className="fa-solid fa-circle-info" /><b>PNRGov not required</b></div>
          <div>{tip.text}</div>
        </div>
      ),
      document.body,
    )

  const actionTitle = action && { sales: action.kind === 'sales' && action.value ? 'Open for Sale' : 'Close Sales', lock: action.kind === 'lock' && action.value ? 'Emergency Lock' : 'Unlock Flight', cancel: 'Cancel Flight', reinstate: 'Reinstate Flight' }[action.kind]
  const flightLabel = (r: DatedFlight) => `${r.flightNumber} ${flightDay(r.date)}`

  return (
    <div className="fl-page">
      {/* Enhanced search and filter bar (hidden until "Search by Filter") */}
      <div className={`search-filter-container${filterOpen ? ' expanded' : ''}`} id="searchFilterContainer">
        <div className="search-filter-header">
          <div className="search-filter-title"><i className="fa-solid fa-filter" /> Search &amp; Filter Flights</div>
          <div className="search-actions-header">
            <button className="reset-btn-header" id="resetBtn" onClick={reset}><i className="fa-solid fa-rotate-left" /> Reset</button>
            <button className="search-btn-header" id="searchButton" onClick={() => { reset1(); refetch() }}><i className="fa-solid fa-search" /> Search</button>
          </div>
        </div>

        <div className="filter-row">
          <div className="filter-group">
            <label htmlFor="flight-number-code">Flight Number</label>
            <div className="flight-number-split">
              <input type="text" id="airline-code" className="airline-code" value={f.airline} maxLength={2} onChange={(e) => set('airline', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 2))} />
              <input type="text" id="flight-number-code" className="flight-number-code" placeholder="e.g., 101, 202" value={f.number} onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, '').substring(0, 4))} />
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="aircraft-type">Aircraft Type</label>
            <AircraftTypeSelect options={typeOptions} value={types} onChange={(v) => { setTypes(v); reset1() }} />
          </div>
          <div className="filter-group">
            <label htmlFor="aircraft-registration">Aircraft Registration</label>
            <select id="aircraft-registration" className="filter-control" value={f.reg} onChange={(e) => set('reg', e.target.value)}>
              <option value="">All Registrations</option>
              {registrations.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div className="display-options-group">
            <label>Display in</label>
            <div className="display-options-container">
              <div className="display-options-label">Display in</div>
              <div className="display-options-checkboxes">
                <div className="display-option"><input type="checkbox" id="display-gmt" checked={gmt} onChange={(e) => setGmt(e.target.checked)} /><label htmlFor="display-gmt">GMT</label></div>
                <div className="display-option"><input type="checkbox" id="display-lt" checked={!gmt} onChange={(e) => setGmt(!e.target.checked)} /><label htmlFor="display-lt">LT</label></div>
              </div>
            </div>
          </div>
          <div className="display-opposite-legs-checkbox-group">
            <label>Display Opposite legs</label>
            <div className="display-opposite-legs-checkbox-container">
              <div className="display-opposite-legs-checkbox">
                <input type="checkbox" id="display-opposite-legs" checked={opposite} onChange={(e) => { setOpposite(e.target.checked); reset1() }} />
                <label htmlFor="display-opposite-legs">Display Opposite legs</label>
              </div>
            </div>
          </div>
          <div className="flight-revenue-checkbox-group">
            <label>Flight Revenue</label>
            <div className="flight-revenue-checkbox-container">
              <div className="flight-revenue-checkbox">
                <input type="checkbox" id="flight-revenue" checked={showRevenue} onChange={(e) => setShowRevenue(e.target.checked)} />
                <label htmlFor="flight-revenue">Flight Revenue</label>
              </div>
            </div>
          </div>
        </div>

        <div className="filter-row">
          <div className="filter-group">
            <label htmlFor="departure-airport">Departure Airport</label>
            <select id="departure-airport" className="filter-control" value={f.dep} onChange={(e) => set('dep', e.target.value)}>
              <option value="">All Airports</option>
              {airportOpts.map((a) => <option key={a.iataCode} value={a.iataCode}>{a.iataCode} - {a.city}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="connecting-airport">Connecting Flight</label>
            <select id="connecting-airport" className="filter-control" value={f.conn} onChange={(e) => set('conn', e.target.value)}>
              <option value="">All Airports</option>
              {airportOpts.map((a) => <option key={a.iataCode} value={a.iataCode}>{a.iataCode} - {a.city}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="arrival-airport">Arrival Airport</label>
            <select id="arrival-airport" className="filter-control" value={f.arr} onChange={(e) => set('arr', e.target.value)}>
              <option value="">All Airports</option>
              {airportOpts.map((a) => <option key={a.iataCode} value={a.iataCode}>{a.iataCode} - {a.city}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="flight-from">Flight From</label>
            <input type="date" id="flight-from" className="filter-control" value={f.from} onChange={(e) => set('from', e.target.value)} />
          </div>
          <div className="filter-group">
            <label htmlFor="flight-to">Flight To</label>
            <input type="date" id="flight-to" className="filter-control" value={f.to} onChange={(e) => set('to', e.target.value)} />
          </div>
          <div className="load-factor-filter-group">
            <label htmlFor="load-factor">Load factor</label>
            <div className="load-factor-input-container">
              <input type="text" id="load-factor-from" className="load-factor-input" placeholder="0" inputMode="numeric" maxLength={3} value={f.lfFrom} onChange={(e) => { const d = e.target.value.replace(/[^0-9]/g, '').substring(0, 3); set('lfFrom', d !== '' && parseInt(d, 10) > 100 ? '100' : d) }} />
              <span className="load-factor-to-text">to</span>
              <input type="text" id="load-factor-to" className="load-factor-input" placeholder="100" inputMode="numeric" maxLength={3} value={f.lfTo} onChange={(e) => { const d = e.target.value.replace(/[^0-9]/g, '').substring(0, 3); set('lfTo', d !== '' && parseInt(d, 10) > 100 ? '100' : d) }} />
              <span className="load-factor-percent">%</span>
            </div>
          </div>
        </div>

        <div className="third-row-container">
          <div className="filter-on-double-container">
            <div className="filter-on-double-box">
              <div className="days-filter-label">Filter on</div>
              <div className="days-filter-buttons">
                {WEEKDAYS.map((w) => (
                  <button key={w.day} type="button" className={`day-button${days.includes(w.day) ? ' active' : ''}`} data-day={w.short} aria-pressed={days.includes(w.day)} onClick={() => { setDays((d) => (d.includes(w.day) ? d.filter((x) => x !== w.day) : [...d, w.day].sort() as Weekday[])); reset1() }}>
                    {w.label.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flights-available-single-container">
            <div className="flights-available-single-box">
              <div className="checkbox-label-container">
                <input type="checkbox" id="only-flights-available" checked={flags.onlyAvailable} onChange={(e) => flag('onlyAvailable', e.target.checked)} />
                <label htmlFor="only-flights-available">Only Flights Available for Sale</label>
              </div>
            </div>
          </div>
          <div className="overbooked-flight-single-container">
            <div className="overbooked-flight-single-box">
              <div className="checkbox-label-container">
                <input type="checkbox" id="show-overbooked-flight" checked={flags.overbooked} onChange={(e) => flag('overbooked', e.target.checked)} />
                <label htmlFor="show-overbooked-flight">Show Overbooked Flight</label>
              </div>
            </div>
          </div>
          <div className="locked-flights-single-container">
            <div className="locked-flights-single-box">
              <div className="checkbox-label-container">
                <input type="checkbox" id="include-locked-flights" checked={flags.includeLocked} onChange={(e) => flag('includeLocked', e.target.checked)} />
                <label htmlFor="include-locked-flights">Include Locked Flights</label>
              </div>
            </div>
          </div>
          <div className="pending-reservations-single-container">
            <div className="pending-reservations-single-box">
              <div className="checkbox-label-container">
                <input type="checkbox" id="pending-reservations" checked={flags.pending} onChange={(e) => flag('pending', e.target.checked)} />
                <label htmlFor="pending-reservations">Flights with pending Reservations</label>
              </div>
            </div>
          </div>
          <div className="locked-flights-single-container">
            <div className="locked-flights-single-box">
              <div className="checkbox-label-container">
                <input type="checkbox" id="include-cancelled-flights" checked={flags.includeCancelled} onChange={(e) => flag('includeCancelled', e.target.checked)} />
                <label htmlFor="include-cancelled-flights">Include Cancelled Flights</label>
              </div>
            </div>
          </div>
        </div>
      </div>

      <SplitLayout ratio="3fr 2fr" panel={editing && <EditFlightPanel key={editing.id} flight={editing} onClose={() => setEditing(null)} />}>
        {/* Flight list table */}
        <div className="flight-list-container">
          <div className="flight-list-header">
            <div className="flight-list-title"><i className="fa-solid fa-table-list" /> Flight Lists</div>
            <div className="table-controls">
              <button className={`search-filter-btn${filterOpen ? ' active' : ''}`} id="searchFilterBtn" onClick={() => setFilterOpen((o) => !o)}>
                {filterOpen ? <><i className="fa-solid fa-times" /> Hide Filter</> : <><i className="fa-solid fa-filter" /> Search by Filter</>}
              </button>
              <button className="search-filter-btn" id="activityLogBtn" onClick={() => setShowLogs(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
              <button className="search-filter-btn" id="exportBtn" onClick={handleExport}><i className="fa-solid fa-download" /> Export</button>
            </div>
          </div>

          <div className="table-container">
            <table className="flight-list-table">
              <thead>
                <tr>
                  <th>Flight Schedule</th>
                  <th>Cabin</th>
                  <th>Capacity</th>
                  <th>Booked</th>
                  <th>Ticketed</th>
                  <th>Not Ticketed</th>
                  <th>Voided</th>
                  <th>Available</th>
                  <th>Load Factor</th>
                  <th>Close Sales</th>
                  <th>Actions</th>
                  <th className="comm-th">Communication</th>
                  <th>History</th>
                  <th>Inventory Status</th>
                </tr>
              </thead>
              <tbody id="flightTableBody">
                {error ? (
                  <tr className="no-results-row"><td colSpan={14} style={{ textAlign: 'center', padding: '40px 12px', color: '#b02a37' }}><i className="fa-solid fa-triangle-exclamation" style={{ fontSize: 22, display: 'block', marginBottom: 8 }} />{(error as Error).message}</td></tr>
                ) : !items.length ? (
                  <tr className="no-results-row"><td colSpan={14} style={{ textAlign: 'center', padding: '40px 12px', color: '#6b7280' }}>
                    {isFetching ? <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: 22, display: 'block', marginBottom: 8 }} /> : <i className="fa-solid fa-plane-slash" style={{ fontSize: 22, display: 'block', marginBottom: 8 }} />}
                    {isFetching ? 'Loading flights…' : 'No flights match your search. Adjust the filters or press Reset.'}
                  </td></tr>
                ) : (
                  <Fragment>{rows}</Fragment>
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <div className="entries-info" id="paginationInfo">Showing {start} to {end} of {total} flights</div>
            <div className="pagination-controls">
              <button className="pagination-btn" id="firstPage" title="First Page" disabled={cur <= 1} onClick={() => setPage(1)}><i className="fa-solid fa-angles-left" /></button>
              <button className="pagination-btn" id="prevPage" disabled={cur <= 1} onClick={() => setPage(cur - 1)}><i className="fa-solid fa-chevron-left" /></button>
              <div className="pagination-numbers" id="pageNumbers">
                {pageNumbers.map((n, i) =>
                  typeof n === 'number' ? (
                    <span key={n} className={`page-number${n === cur ? ' active' : ''}`} onClick={() => n !== cur && setPage(n)}>{n}</span>
                  ) : (
                    <span key={n + i} className="page-number" style={{ cursor: 'default' }}>...</span>
                  ),
                )}
              </div>
              <button className="pagination-btn" id="nextPage" disabled={cur >= pages} onClick={() => setPage(cur + 1)}><i className="fa-solid fa-chevron-right" /></button>
              <button className="pagination-btn" id="lastPage" title="Last Page" disabled={cur >= pages} onClick={() => setPage(pages)}><i className="fa-solid fa-angles-right" /></button>
              <div>
                <span>Go to:</span>
                <input
                  type="number"
                  min={1}
                  max={pages}
                  className="page-input"
                  id="pageInput"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={() => { const n = Math.min(pages, Math.max(1, parseInt(pageInput, 10) || 1)); setPageInput(String(n)); setPage(n) }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                />
              </div>
            </div>
          </div>
        </div>
      </SplitLayout>

      {/* Sales status change confirmation */}
      <div className={`modal-overlay${sales ? ' active' : ''}`} id="statusChangeModal" onClick={(e) => e.target === e.currentTarget && setSales(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">Confirm Status Change</div>
            <button className="modal-close" onClick={() => setSales(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <div className="modal-message">{sales && `Are you sure you want to ${sales.value ? 'open' : 'close'} sales for flight ${flightLabel(sales.flight)}?`}</div>
          </div>
          <div className="modal-footer">
            <button className="modal-btn cancel" onClick={() => setSales(null)}>Cancel</button>
            <button className="modal-btn confirm" disabled={mut.isPending} onClick={confirmSales}>Confirm</button>
          </div>
        </div>
      </div>

      {/* Lock / unlock confirmation */}
      <div className={`modal-overlay${lock ? ' active' : ''}`} id="lockModal" onClick={(e) => e.target === e.currentTarget && setLock(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">Lock/Unlock Flight</div>
            <button className="modal-close" onClick={() => setLock(null)}>&times;</button>
          </div>
          <div className="modal-body">
            <div className="modal-message">{lock && <>Are you sure you want to <span>{lock.value ? 'lock' : 'unlock'}</span> flight <span>{flightLabel(lock.flight)}</span>?</>}</div>
          </div>
          <div className="modal-footer">
            <button className="modal-btn cancel" onClick={() => setLock(null)}>Cancel</button>
            <button className="modal-btn confirm" disabled={mut.isPending} onClick={confirmLock}>Confirm</button>
          </div>
        </div>
      </div>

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
      <AlTimelineModal show={showLogs} onHide={() => setShowLogs(false)} title="Activity Logs" subtitle="Track all flight list changes" entityType={FLIGHT_ENTITY} categories={LOG_CATEGORIES} classify={classifyLog} csvName="Flight_List_Activity_Log" />
      {tooltip}
    </div>
  )
}
