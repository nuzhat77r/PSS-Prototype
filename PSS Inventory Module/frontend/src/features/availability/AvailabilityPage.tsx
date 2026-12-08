import { Fragment, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { aircraftConfigsApi, availabilityApi, cabinsApi, offerTemplatesApi, rbdsApi } from '@/api/endpoints'
import type { AvailabilityFilters, AvailabilityStatus, FlightAvailability, RbdAvailability, Weekday } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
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
import { addDays } from '@/utils/schedule'
import '../flight-list/flight-list.css'
import './availability.css'

const PAGE_SIZE = 10
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const NESTING: Record<string, string> = { NONE: 'No Nesting', CLASSICAL: 'Classical', MIXED: 'Mixed', TOP_DOWN: 'Top down', BOTTOM_UP: 'Bottom up' }
const STATUS: Record<AvailabilityStatus, { text: string; cls: string; tip: (n: string) => string }> = {
  OPEN: { text: 'Open', cls: 'status-active', tip: (n) => `Open for sale - This flight ${n} is available for booking` },
  SALES_CLOSED: { text: 'Closed', cls: 'status-warning', tip: (n) => `DCS Closed - This flight ${n} is closed by DCS` },
  SOLD_OUT: { text: 'Closed', cls: 'status-inactive', tip: (n) => `Sold out - This flight ${n} has no seats left to sell` },
  CANCELLED: { text: 'Deactivated', cls: 'status-neutral', tip: (n) => `Systematically Closed - This flight ${n} is not operating` },
}
const timeInfo = (a: FlightAvailability) => {
  const f = a.flight
  const [y, m, d] = f.date.split('-')
  const first = f.legs[0]
  const last = f.legs[f.legs.length - 1]
  return `${d} ${MON[+m - 1]} ${y} • ${first?.departureTime} → ${last?.arrivalTime}`
}
const cabinText = (r: RbdAvailability, name: string) => `${r.cabinCode} - ${r.rbdCode} - ${name.replace(/^\s*[A-Z0-9]{1,3}\s*[-–]\s*/, '')}`
const groupNo = (r: RbdAvailability) => /(\d+)$/.exec(r.groupKey ?? '')?.[1] ?? r.groupName
type Edit = { fid: string; rbd: string; raw: string }

const blankFilters = (today: string) => ({ from: today, to: addDays(today, 6), airline: 'BS', number: '', aircraftRegistration: '', origin: '', destination: '', rbd: '', cabin: '', group: '', offerTemplateId: '', search: '' })

export function AvailabilityPage() {
  const today = todayIsoLocal()
  const [f, setF] = useState(blankFilters(today))
  const [flags, setFlags] = useState({ onlyOpenForSale: false, onlyGds: false })
  const [days, setDays] = useState<Weekday[]>([])
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()
  const airports = useAirportOptions()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })
  const rbds = useQuery({ queryKey: ['rbd', 'list', { pageSize: 1000 }], queryFn: () => rbdsApi.list({ pageSize: 1000 }) })
  const templates = useQuery({ queryKey: ['offer-template', 'list', { pageSize: 1000 }], queryFn: () => offerTemplatesApi.list({ pageSize: 1000 }) })
  const cabins = useQuery({ queryKey: ['aircraft-cabins', 'list', { pageSize: 1000 }], queryFn: () => cabinsApi.list({ pageSize: 1000 }), staleTime: 60_000 })
  const rbdName = (code: string) => rbds.data?.items.find((r) => r.code === code)?.name ?? ''

  const number = useDebouncedValue(f.number, 250)
  const search = useDebouncedValue(f.search, 250)
  const query: AvailabilityFilters = {
    from: f.from, to: f.to,
    flightNumber: number ? `${f.airline}${number}` : '',
    aircraftRegistration: f.aircraftRegistration, origin: f.origin, destination: f.destination,
    rbd: f.rbd, cabin: f.cabin, group: f.group,
    offerTemplateId: f.offerTemplateId === '' ? '' : Number(f.offerTemplateId),
    days: days.join(','), onlyOpenForSale: flags.onlyOpenForSale || '', onlyGds: flags.onlyGds || '',
    search, page, pageSize: PAGE_SIZE,
  }
  const q = useQuery({ queryKey: ['availability', query], queryFn: () => availabilityApi.search(query), placeholderData: keepPreviousData })
  const set = (k: keyof typeof f, v: string) => { setF((s) => ({ ...s, [k]: v })); setPage(1) }
  const items = q.data?.items ?? []
  const total = q.data?.total ?? 0
  const searchErrors = fieldErrors(q.error) ?? {}
  const searchErrorText = q.error ? Object.values(searchErrors).filter(Boolean).join(' · ') || q.error.message : ''
  const groupNames = [...new Set((templates.data?.items ?? []).flatMap((t) => t.allocation.groups.map((g) => g.name)).filter(Boolean))].sort()
  const cabinList = cabins.data?.items ?? []
  const airportFilter = [{ value: '', label: 'Any' }, ...airports.options.map((o) => ({ ...o, disabled: false }))]

  // ---- editable Offer column ----
  const key = (fid: string, rbd: string) => `${fid}|${rbd}`
  const find = (fid: string, rbd: string) => {
    const a = items.find((x) => x.flight.id === fid)
    return { a, r: a?.rbds.find((x) => x.rbdCode === rbd) }
  }
  const check = (r: RbdAvailability, raw: string) => {
    if (raw.trim() === '' || !/^\d+$/.test(raw.trim())) return 'Enter a whole number (0 or more)'
    const v = +raw
    if (v > 9999) return 'The offer cannot exceed 9999'
    const taken = r.booked + (r.held ?? 0)
    if (v < taken) return `The offer cannot be below the ${taken} seats already booked or held`
    return ''
  }
  const summary = Object.values(edits).flatMap((e) => {
    const { a, r } = find(e.fid, e.rbd)
    if (!a || !r) return []
    const bad = check(r, e.raw)
    return bad || +e.raw !== r.authorized ? [{ k: key(e.fid, e.rbd), a, r, v: +e.raw, bad }] : []
  })
  const canSave = summary.length > 0 && !summary.some((x) => x.bad)
  const setOffer = (fid: string, r: RbdAvailability, raw: string) => {
    setEdits((s) => {
      const n = { ...s }
      if (!check(r, raw) && +raw === r.authorized) delete n[key(fid, r.rbdCode)]
      else n[key(fid, r.rbdCode)] = { fid, rbd: r.rbdCode, raw }
      return n
    })
  }
  const doSave = async () => {
    if (!canSave) return
    setSaving(true)
    try {
      await availabilityApi.saveOffers(summary.map((x) => ({ flightId: x.a.flight.id, rbdCode: x.r.rbdCode, offer: x.v })))
      setFlash(new Set(summary.map((x) => x.k)))
      setEdits({})
      setConfirm(false)
      toast.success(summary.length === 1 ? `${summary[0].a.flight.flightNumber}/E · RBD ${summary[0].r.rbdCode} offer updated successfully.` : `${summary.length} offers updated successfully.`)
      window.setTimeout(() => setFlash(new Set()), 2000)
      qc.invalidateQueries({ queryKey: ['availability'] })
      qc.invalidateQueries({ queryKey: ['dated-flight'] })
    } catch (e) {
      const fe = fieldErrors(e)
      toast.error(fe ? Object.values(fe).join(' · ') : (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const exportData = async () => {
    try {
      const all = await availabilityApi.search({ ...query, page: 1, pageSize: 500 })
      const rows = all.items.flatMap((a) => a.rbds.map((r) => ({ a, r })))
      exportCsv(
        'availability.csv',
        [
          { header: 'Flight', value: (x: (typeof rows)[number]) => x.a.flight.flightNumber },
          { header: 'Date', value: (x) => x.a.flight.date },
          { header: 'Route', value: (x) => routeText(x.a.flight) },
          { header: 'Status', value: (x) => STATUS[x.a.status].text },
          { header: 'Template', value: (x) => x.a.template?.name ?? '' },
          { header: 'Cabin', value: (x) => x.r.cabinCode },
          { header: 'RBD', value: (x) => x.r.rbdCode },
          { header: 'Group', value: (x) => x.r.groupName },
          { header: 'Nesting level', value: (x) => x.r.nestingLevel },
          { header: 'Offer', value: (x) => x.r.authorized },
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
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const allOpen = items.length > 0 && items.every((i) => open.has(i.flight.id))
  const resetAll = () => {
    setF(blankFilters(today))
    setFlags({ onlyOpenForSale: false, onlyGds: false })
    setDays([])
    setPage(1)
  }
  const nFlights = new Set(summary.map((x) => x.a.flight.id)).size
  const cols = 9

  return (
    <>
      <PageHeader
        icon="fa-solid fa-chart-line"
        title="Availabilities Tracking"
        subtitle="Seat availability per flight and RBD, from the applied offer template and actual bookings. Offers can be edited inline."
        actions={
          <>
            <button className="btn-app btn-app-primary" disabled={!canSave} title={!summary.length ? 'Edit an Offer value to enable saving' : !canSave ? 'Fix the highlighted offers first' : 'Review and save the offer changes'} onClick={() => canSave && setConfirm(true)}>
              <i className="fa-solid fa-floppy-disk" /> Save changes{summary.length > 0 && ` (${summary.length})`}
            </button>
            <button className="btn-app btn-app-outline" onClick={exportData}><i className="fa-solid fa-download" /> Export</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="filter-grid">
          <div className="filter-group"><label htmlFor="av-from">Flights from</label><input id="av-from" type="date" className={`input-app${searchErrors.from ? ' is-invalid' : ''}`} value={f.from} onChange={(e) => set('from', e.target.value)} /></div>
          <div className="filter-group"><label htmlFor="av-to">Flights to</label><input id="av-to" type="date" className={`input-app${searchErrors.to ? ' is-invalid' : ''}`} value={f.to} min={f.from} onChange={(e) => set('to', e.target.value)} /></div>
          <div className="filter-group">
            <label htmlFor="av-fn">Flight number</label>
            <div className="av-fn-split">
              <input aria-label="Airline code" className="input-app" value={f.airline} maxLength={2} onChange={(e) => set('airline', e.target.value.toUpperCase().slice(0, 2))} />
              <input id="av-fn" className="input-app" placeholder="e.g. 116" value={f.number} onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
            </div>
          </div>
          <div className="filter-group">
            <label htmlFor="av-ac">Aircraft</label>
            <select id="av-ac" className="input-app" value={f.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
              <option value="">All aircraft</option>
              {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.aircraftType} -- {a.registration}</option>)}
            </select>
          </div>
          <div className="filter-group"><label htmlFor="av-org">Departure airport</label><SearchableSelect id="av-org" options={airportFilter} value={f.origin} onChange={(v) => set('origin', v)} placeholder="Any" /></div>
          <div className="filter-group"><label htmlFor="av-dst">Arrival airport</label><SearchableSelect id="av-dst" options={airportFilter} value={f.destination} onChange={(v) => set('destination', v)} placeholder="Any" /></div>
          <div className="filter-group">
            <label htmlFor="av-rbd">RBD</label>
            <select id="av-rbd" className="input-app" value={f.rbd} onChange={(e) => set('rbd', e.target.value)}>
              <option value="">All RBDs</option>
              {(rbds.data?.items ?? []).map((r) => <option key={r.code} value={r.code}>{r.code} - {r.name}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="av-cabin">Cabin</label>
            <select id="av-cabin" className="input-app" value={f.cabin} onChange={(e) => set('cabin', e.target.value)}>
              <option value="">All cabins</option>
              {cabinList.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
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
              {[...(templates.data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="av-search">Search</label>
            <input id="av-search" className="input-app" autoComplete="off" placeholder="Search anything..." title="Search by flight, route, airport, date, status, RBD, cabin, offer template, nesting or NAVS" value={f.search} onChange={(e) => set('search', e.target.value)} />
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 align-items-end mt-3">
          <div><div className="form-label-app">Days of operation</div><DayPicker value={days} onChange={(d) => { setDays(d); setPage(1) }} label="Days of operation" showBulk /></div>
          <label className="check-row mb-2"><input type="checkbox" checked={flags.onlyOpenForSale} onChange={(e) => { setFlags((s) => ({ ...s, onlyOpenForSale: e.target.checked })); setPage(1) }} /><span>Only flights open for sale</span></label>
          <label className="check-row mb-2"><input type="checkbox" checked={flags.onlyGds} onChange={(e) => { setFlags((s) => ({ ...s, onlyGds: e.target.checked })); setPage(1) }} /><span>Only GDS RBD<small>Broadcast to GDS in RBDs Setup</small></span></label>
          <div className="ms-auto d-flex gap-2 mb-2">
            <button className="btn-app btn-app-outline" onClick={resetAll}>Reset</button>
            <button className="btn-app btn-app-primary" onClick={() => setPage(1)}><i className="fa-solid fa-magnifying-glass" /> Search</button>
          </div>
        </div>
      </section>

      <div className="panel data-table-card">
        <div className="table-container" style={{ opacity: q.isFetching && q.data ? 0.6 : 1 }}>
          <table className="table-app avail-table">
            <colgroup><col style={{ width: 44 }} /><col style={{ width: 170 }} /><col style={{ width: 170 }} /><col style={{ width: 80 }} /><col style={{ width: 90 }} /><col style={{ width: 80 }} /><col style={{ width: 80 }} /><col style={{ width: 120 }} /><col style={{ width: 100 }} /></colgroup>
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <button type="button" className="expand-btn" aria-label={allOpen ? 'Collapse all' : 'Expand all'} onClick={() => setOpen(allOpen ? new Set() : new Set(items.map((i) => i.flight.id)))}>
                    <i className={`fa-solid ${allOpen ? 'fa-minus' : 'fa-plus'}`} />
                  </button>
                </th>
                <th>Flight</th><th>Date</th><th className="text-center">Capacity</th><th className="text-center">Confirmed</th><th className="text-center">Ticketed</th><th className="text-center">Available</th><th>Load</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {q.error && <tr><td colSpan={cols} className="table-empty" style={{ color: '#b91c1c' }}><i className="fa-solid fa-triangle-exclamation" />{searchErrorText}</td></tr>}
              {!q.error && q.isLoading && <tr><td colSpan={cols} className="table-empty"><i className="fa-solid fa-spinner fa-spin" />Loading…</td></tr>}
              {!q.error && !q.isLoading && items.length === 0 && <tr><td colSpan={cols} className="table-empty"><i className="fa-solid fa-inbox" />No flights match the selected filters.</td></tr>}
              {items.map((a) => {
                const fl = a.flight
                const st = STATUS[a.status]
                const isOpen = open.has(fl.id)
                return (
                  <Fragment key={fl.id}>
                    <tr className="flight-row" onClick={() => toggle(fl.id)} aria-expanded={isOpen}>
                      <td><button type="button" className="expand-btn" aria-label={isOpen ? 'Collapse RBDs' : 'Show RBDs'}><i className={`fa-solid ${isOpen ? 'fa-chevron-down' : 'fa-chevron-right'}`} /></button></td>
                      <td>
                        <strong className="flight-no">{fl.flightNumber}</strong><span className="text-muted small" title="This flight is eligible for E - Ticketing">/E</span>
                        <div className="small route-cell">{routeText(fl)}</div>
                      </td>
                      <td className="small text-nowrap">{dayLabel(fl.date)}<div className="text-muted">{timeInfo(a)}</div></td>
                      <td className="text-center">{fl.capacity}</td>
                      <td className="text-center">{Math.max(0, fl.booked - fl.ticketed)}</td>
                      <td className="text-center">{fl.ticketed}</td>
                      <td className={`text-center${fl.available < 0 ? ' text-danger fw-bold' : ''}`}>{fl.available}</td>
                      <td><div className="lf-bar" title={`${fl.loadFactorPct}% load factor`}><span style={{ width: `${Math.min(fl.loadFactorPct, 100)}%` }} className={fl.loadFactorPct > 100 ? 'over' : fl.loadFactorPct >= 90 ? 'high' : ''} /><em>{fl.loadFactorPct.toFixed(1)}%</em></div></td>
                      <td><span className={`status-badge ${st.cls}`} title={st.tip(fl.flightNumber)}>{st.text}</span></td>
                    </tr>
                    {isOpen && (
                      <tr className="rbd-detail">
                        <td colSpan={cols} style={{ paddingLeft: 12 }}>
                          {a.rbds.length === 0 ? (
                            <div className="small text-muted py-2">
                              No RBD allocation for this flight. {a.template ? '' : 'No offer template has been applied.'} <Link to={`/flights/list/${encodeURIComponent(fl.id)}/rbd-offer`}>RBD offer</Link>
                            </div>
                          ) : (
                            <div className="rbd-wrap"><table className="tl-table rbd-inner">
                              <thead><tr><th className="w1">RBD</th><th>Cabin</th><th className="c" title="Offer values can be edited">Offer</th><th className="c">Confirmed</th><th className="c">Ticketed</th><th className="c">Available</th><th className="c" title="Nesting group">Group</th><th className="w1" title="Nesting type">Type</th><th className="c" title="Nesting level">Level</th><th>Offer template</th><th className="c">NAVS</th></tr></thead>
                              <tbody>
                                {a.rbds.map((r) => {
                                  const k = key(fl.id, r.rbdCode)
                                  const e = edits[k]
                                  const raw = e ? e.raw : String(r.authorized)
                                  const bad = e ? check(r, raw) : ''
                                  const chg = e && !bad && +raw !== r.authorized
                                  return (
                                    <tr key={r.rbdCode} className={r.closed ? 'closed' : undefined}>
                                      <td className="w1"><span className="rbd-letter">{r.rbdCode}</span></td>
                                      <td>{cabinText(r, rbdName(r.rbdCode))}</td>
                                      <td className="c">
                                        <input type="number" min={0} max={9999} step={1} className={`input-app av-offer${bad ? ' bad' : chg ? ' changed' : ''}${flash.has(k) ? ' flash' : ''}`} value={raw} title={bad || undefined} aria-label={`Offer for RBD ${r.rbdCode}`} onChange={(ev) => setOffer(fl.id, r, ev.target.value)} />
                                      </td>
                                      <td className="c">{r.confirmed ?? r.booked}</td>
                                      <td className="c">{r.ticketed ?? 0}</td>
                                      <td className="c fw-bold">{r.available}</td>
                                      <td className="c">{groupNo(r)}</td>
                                      <td className="w1">{NESTING[r.nestingType ?? 'NONE'] ?? r.nestingType}</td>
                                      <td className="c">{r.nestingLevel}</td>
                                      <td className="small">{a.template ? <Link to={`/aircraft/offer-templates/${a.template.id}/settings`}>{a.template.name}</Link> : '—'}</td>
                                      <td className="c"><code className="navs" title={r.broadcastToGds ? 'GDS RBD' : 'Not broadcast to GDS'}>{r.broadcastToGds ? `${r.rbdCode}${(r as RbdAvailability & { navsSeats?: number }).navsSeats ?? 0}` : '—'}</code></td>
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </table></div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
        <div className="small text-muted px-3 pb-3"><b>M: MARKETING</b>: Codeshare flight. Sold by airline and operated by partner. &nbsp; <b>O: OPERATING</b>: Codeshare flight. Operated by airline. &nbsp; <b>E</b>: Electronic ticketing eligible</div>
      </div>

      <ConfirmModal show={confirm} title="Confirm offer changes" confirmLabel="Confirm changes" size="lg" busy={saving} onConfirm={doSave} onCancel={() => setConfirm(false)}>
        <p className="text-muted small">{summary.length} change{summary.length > 1 ? 's' : ''} in {nFlights} flight{nFlights > 1 ? 's' : ''}</p>
        <table className="av-sum">
          <thead><tr><th>Flight</th><th>RBD</th><th>Cabin</th><th>Current offer</th><th>New offer</th><th>Change</th></tr></thead>
          <tbody>
            {summary.map((x) => {
              const dl = x.v - x.r.authorized
              return (
                <tr key={x.k}>
                  <td>{x.a.flight.flightNumber}/E<small>{routeText(x.a.flight)} · {x.a.flight.date}</small></td>
                  <td><b>{x.r.rbdCode}</b></td><td>{cabinText(x.r, rbdName(x.r.rbdCode))}</td><td>{x.r.authorized}</td><td><b>{x.v}</b></td>
                  <td><span className={dl > 0 ? 'up' : 'dn'}>{dl > 0 ? '+' : ''}{dl}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="mt-3 mb-0">The Available seats of each changed RBD are adjusted by the same amount. Do you want to save these changes?</p>
      </ConfirmModal>
    </>
  )
}
