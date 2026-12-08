import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { aircraftConfigsApi, availabilityApi, cabinsApi, offerTemplatesApi, rbdsApi } from '@/api/endpoints'
import type { AvailabilityFilters, AvailabilityStatus, FlightAvailability, RbdAvailability, Weekday } from '@/api/types'
import { useToast } from '@/components/Toast'
import { routeText } from '@/features/flight-list/hooks'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldErrors } from '@/utils/apiErrors'
import { todayIsoLocal } from '@/utils/dateRange'
import { addDays } from '@/utils/schedule'
import { DAY2, downloadCsv, WEEKDAY_LIST } from '../flight-schedules/protoUi'
import './av-proto.css'
import './av-page.css'

const PAGE_SIZE = 10
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const NESTING: Record<string, string> = { NONE: 'No Nesting', CLASSICAL: 'Classical', MIXED: 'Mixed', TOP_DOWN: 'Top down', BOTTOM_UP: 'Bottom up' }
const STATUS: Record<AvailabilityStatus, { text: string; style: React.CSSProperties; tip: (n: string) => string }> = {
  OPEN: { text: 'OPEN', style: { background: '#e8f5e9', color: '#2e7d32', border: '1px solid #a5d6a7' }, tip: (n) => `Open for sale - This flight ${n} is available for booking` },
  SALES_CLOSED: { text: 'CLOSED', style: { background: '#fce4ec', color: '#b71c1c', border: '1px solid #ef9a9a' }, tip: (n) => `DCS Closed - This flight ${n} is closed by DCS` },
  SOLD_OUT: { text: 'CLOSED', style: { background: '#fce4ec', color: '#b71c1c', border: '1px solid #ef9a9a' }, tip: (n) => `Sold out - This flight ${n} has no seats left to sell` },
  CANCELLED: { text: 'DEACTIVATED', style: { background: '#fff3e0', color: '#e65100', border: '1px solid #ffb74d' }, tip: (n) => `Systematically Closed - This flight ${n} is not operating` },
}
const timeInfo = (a: FlightAvailability) => {
  const f = a.flight
  const [y, m, d] = f.date.split('-')
  const first = f.legs[0]
  const last = f.legs[f.legs.length - 1]
  return `${d} ${MON[+m - 1]} ${y} • ${first?.departureTime} → ${last?.arrivalTime}`
}
const groupNo = (r: RbdAvailability) => /(\d+)$/.exec(r.groupKey ?? '')?.[1] ?? r.groupName
type Edit = { fid: string; rbd: string; raw: string }

export function AvailabilityPage() {
  const today = todayIsoLocal()
  const [f, setF] = useState({ from: today, to: addDays(today, 6), airline: 'BS', number: '', aircraftRegistration: '', origin: '', destination: '', rbd: '', cabin: '', group: '', offerTemplateId: '', search: '' })
  const [flags, setFlags] = useState({ onlyOpenForSale: false, onlyGds: false })
  const [days, setDays] = useState<Weekday[]>([])
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toastBox, setToastBox] = useState<{ title: string; msg: string } | null>(null)
  const [eTip, setETip] = useState<{ x: number; y: number } | null>(null)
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
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const searchErrors = fieldErrors(q.error) ?? {}
  const searchErrorText = q.error ? Object.values(searchErrors).filter(Boolean).join(' · ') || q.error.message : ''
  const groupNames = [...new Set((templates.data?.items ?? []).flatMap((t) => t.allocation.groups.map((g) => g.name)).filter(Boolean))].sort()
  const cabinList = cabins.data?.items ?? []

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
  const step = (fid: string, r: RbdAvailability, dir: 1 | -1) => {
    const raw = edits[key(fid, r.rbdCode)]?.raw ?? String(r.authorized)
    setOffer(fid, r, String(Math.max(0, (parseInt(raw, 10) || 0) + dir)))
  }
  const doSave = async () => {
    if (!canSave) return
    setSaving(true)
    try {
      await availabilityApi.saveOffers(summary.map((x) => ({ flightId: x.a.flight.id, rbdCode: x.r.rbdCode, offer: x.v })))
      const done = new Set(summary.map((x) => x.k))
      setFlash(done)
      setEdits({})
      setConfirm(false)
      setToastBox({ title: 'Offer changes saved', msg: summary.length === 1 ? `${summary[0].a.flight.flightNumber}/E · RBD ${summary[0].r.rbdCode} offer updated successfully.` : `${summary.length} offers updated successfully.` })
      window.setTimeout(() => setFlash(new Set()), 2000)
      window.setTimeout(() => setToastBox(null), 3800)
      qc.invalidateQueries({ queryKey: ['availability'] })
      qc.invalidateQueries({ queryKey: ['dated-flight'] })
    } catch (e) {
      const fe = fieldErrors(e)
      toast.error(fe ? Object.values(fe).join(' · ') : (e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setConfirm(false)
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [])

  const exportData = async () => {
    try {
      const all = await availabilityApi.search({ ...query, page: 1, pageSize: 500 })
      downloadCsv('availability.csv', [
        ['Flight', 'Date', 'Route', 'Status', 'Template', 'Cabin', 'RBD', 'Group', 'Nesting level', 'Offer', 'Booked', 'Available', 'GDS'],
        ...all.items.flatMap((a) => a.rbds.map((r) => [a.flight.flightNumber, a.flight.date, routeText(a.flight), STATUS[a.status].text, a.template?.name ?? '', r.cabinCode, r.rbdCode, r.groupName, r.nestingLevel, r.authorized, r.booked, r.available, r.broadcastToGds ? 'Yes' : 'No'])),
      ])
    } catch (e) {
      toast.error(`Export failed: ${(e as Error).message}`)
    }
  }
  const firstP = Math.max(1, Math.min(page - 4, pages - 9))
  const lastP = Math.min(pages, firstP + 9)
  const airportOpts = airports.options.map((o) => ({ code: o.value, name: airports.byCode.get(o.value)?.city ?? '' }))
  const dowActive = days.length

  return (
    <div className="av-proto">
      <div className="av-page">
        <div className="search-filter-container">
          <div className="search-filter-header">
            <div className="search-filter-title">Availability checking<span id="resultCount" style={{ marginLeft: 10, fontSize: 12, fontWeight: 600, background: '#e8f0fe', color: '#1565c0', borderRadius: 12, padding: '2px 10px', verticalAlign: 'middle', display: 'inline-block' }}>{total} flight{total === 1 ? '' : 's'} found</span></div>
            <div className="search-actions-header">
              <button className="save-btn-header" id="saveChangesBtn" disabled={!canSave} title={!summary.length ? 'Edit an Offer value to enable saving' : !canSave ? 'Fix the highlighted offers first' : 'Review and save the offer changes'} onClick={() => canSave && setConfirm(true)}>
                <i className="fa-solid fa-floppy-disk" /> Save Changes <span className="sv-n" id="saveChangesN" style={{ display: summary.length ? '' : 'none' }}>{summary.length}</span>
              </button>
              <button className="export-btn-header" onClick={exportData}><i className="fa-solid fa-download" /> Export Data</button>
            </div>
          </div>

          <div className="filter-row">
            <div className="filter-group">
              <label htmlFor="prbd">RBD</label>
              <select id="prbd" className="filter-control" value={f.rbd} onChange={(e) => set('rbd', e.target.value)}>
                <option value="">Nothing selected</option>
                {(rbds.data?.items ?? []).map((r) => <option key={r.code} value={r.code}>{r.code} - {r.name}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="cabin">Cabin</label>
              <select id="cabin" className="filter-control" value={f.cabin} onChange={(e) => set('cabin', e.target.value)}>
                <option value="">Nothing selected</option>
                {cabinList.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="departure-airport">Departure airport</label>
              <select id="departure-airport" className="filter-control" value={f.origin} onChange={(e) => set('origin', e.target.value)}>
                <option value="">Nothing selected</option>
                {airportOpts.map((a) => <option key={a.code} value={a.code}>{a.code} - {a.name}</option>)}
              </select>
            </div>
            <div className="filter-group"><label htmlFor="flight-from">Flight from</label><input type="date" id="flight-from" className={`filter-control${searchErrors.from ? ' is-invalid' : ''}`} value={f.from} onChange={(e) => set('from', e.target.value)} /></div>
            <div className="checkbox-container-row1"><div className="checkbox-box checkbox-box-equal"><div className="checkbox-group"><input type="checkbox" id="only-flights-open" checked={flags.onlyOpenForSale} onChange={(e) => { setFlags((s) => ({ ...s, onlyOpenForSale: e.target.checked })); setPage(1) }} /><label htmlFor="only-flights-open">Only flights open for sale</label></div></div></div>
          </div>

          <div className="filter-row">
            <div className="filter-group">
              <label htmlFor="flight-number">Flight number</label>
              <div className="flight-number-split">
                <input type="text" id="airline-code" className="airline-code" value={f.airline} maxLength={2} onChange={(e) => set('airline', e.target.value.toUpperCase().slice(0, 2))} />
                <input type="text" id="flight-number-code" className="flight-number-code" placeholder="Flight number" value={f.number} onChange={(e) => set('number', e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} />
              </div>
            </div>
            <div className="filter-group">
              <label htmlFor="aircraft">Aircraft</label>
              <select id="aircraft" className="filter-control" value={f.aircraftRegistration} onChange={(e) => set('aircraftRegistration', e.target.value)}>
                <option value="">Nothing selected</option>
                {(fleet.data?.items ?? []).map((a) => <option key={a.id} value={a.registration}>{a.aircraftType} -- {a.registration}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="arrival-airport">Arrival airport</label>
              <select id="arrival-airport" className="filter-control" value={f.destination} onChange={(e) => set('destination', e.target.value)}>
                <option value="">Nothing selected</option>
                {airportOpts.map((a) => <option key={a.code} value={a.code}>{a.code} - {a.name}</option>)}
              </select>
            </div>
            <div className="filter-group"><label htmlFor="flight-to">Flight To</label><input type="date" id="flight-to" className={`filter-control${searchErrors.to ? ' is-invalid' : ''}`} value={f.to} min={f.from} onChange={(e) => set('to', e.target.value)} /></div>
            <div className="checkbox-container-row2"><div className="checkbox-box checkbox-box-equal"><div className="checkbox-group"><input type="checkbox" id="only-gds-prbd" checked={flags.onlyGds} onChange={(e) => { setFlags((s) => ({ ...s, onlyGds: e.target.checked })); setPage(1) }} /><label htmlFor="only-gds-prbd">Only GDS RBD</label></div></div></div>
          </div>

          <div className="filter-row dow-filter-row">
            <div className="filter-group">
              <label htmlFor="nesting-group">Nesting Group</label>
              <select id="nesting-group" className="filter-control" value={f.group} onChange={(e) => set('group', e.target.value)}>
                <option value="">Nothing selected</option>
                {groupNames.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="offer-template">Offer Template</label>
              <select id="offer-template" className="filter-control" value={f.offerTemplateId} onChange={(e) => set('offerTemplateId', e.target.value)}>
                <option value="">Nothing selected</option>
                {[...(templates.data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="filter-group dow-group">
              <label className="dow-top-label">Days of Operation</label>
              <div className="dow-inline">
                <div className="dow-options" id="dow-options">
                  {WEEKDAY_LIST.map((d) => <button type="button" key={d} className={`dow-chip${days.includes(d) ? ' active' : ''}`} data-dow={d % 7} onClick={() => { setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]); setPage(1) }}>{DAY2[d - 1]}</button>)}
                </div>
                <div className="dow-actions">
                  <span className="dow-count" id="dow-count" style={{ display: dowActive === 0 || dowActive === 7 ? 'none' : 'inline-block' }}>{dowActive} day{dowActive !== 1 ? 's' : ''} selected</span>
                  <button type="button" className="dow-btn dow-btn-primary" id="dow-all" onClick={() => { setDays([...WEEKDAY_LIST]); setPage(1) }}>All</button>
                  <button type="button" className="dow-btn" id="dow-clear" onClick={() => { setDays([]); setPage(1) }}>Clear</button>
                </div>
              </div>
            </div>
            <div className="filter-group any-group">
              <label htmlFor="any-search">Search</label>
              <div className="any-search">
                <i className="fa-solid fa-magnifying-glass any-ic" />
                <input type="text" id="any-search" autoComplete="off" placeholder="Search anything..." title="Search by flight, route, airport, date, status, RBD, cabin, offer template, nesting or NAVS" value={f.search} onChange={(e) => set('search', e.target.value)} />
                {f.search.trim() && <span className="any-count" id="any-count">{total} match{total === 1 ? '' : 'es'}</span>}
                {f.search && <button type="button" className="any-clear" id="any-clear" title="Clear search" onClick={() => set('search', '')}><i className="fa-solid fa-xmark" /></button>}
              </div>
            </div>
            <div className="dow-buttons">
              <button className="reset-btn-header" onClick={() => { setF({ from: today, to: addDays(today, 6), airline: 'BS', number: '', aircraftRegistration: '', origin: '', destination: '', rbd: '', cabin: '', group: '', offerTemplateId: '', search: '' }); setFlags({ onlyOpenForSale: false, onlyGds: false }); setDays([]); setPage(1) }}>Reset</button>
              <button className="search-btn-header" onClick={() => setPage(1)}>Search</button>
            </div>
          </div>
        </div>

        <div className="flights-wrapper" style={{ opacity: q.isFetching && q.data ? 0.6 : 1 }}>
          {q.error && <div style={{ textAlign: 'center', padding: 40, color: '#b91c1c', fontSize: 14 }}><i className="fa-solid fa-triangle-exclamation" style={{ fontSize: 28, marginBottom: 10, display: 'block' }} />{searchErrorText}</div>}
          {!q.error && q.isLoading && <div style={{ textAlign: 'center', padding: 40, color: '#888', fontSize: 14 }}><i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 8 }} />Loading…</div>}
          {!q.error && !q.isLoading && items.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: '#888', fontSize: 14 }}><i className="fa-solid fa-plane-slash" style={{ fontSize: 32, marginBottom: 10, display: 'block', color: '#ccc' }} />No flights match the selected filters.</div>
          )}
          {items.map((a, idx) => {
            const fl = a.flight
            const st = STATUS[a.status]
            const isOpen = open.has(fl.id)
            const confirmed = Math.max(0, fl.booked - fl.ticketed)
            return (
              <div className={`flight-data-container ${idx % 2 === 0 ? 'flight-odd' : 'flight-even'}`} key={fl.id}>
                <div className="flight-header-row">
                  <div className={`toggle-icon${isOpen ? ' expanded' : ''}`} onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(fl.id)) n.delete(fl.id); else n.add(fl.id); return n })}><i className="fa-solid fa-chevron-right" /></div>
                  <div className="flight-number-title">{fl.flightNumber}<span className="e-ticket-badge" data-tip="This flight is eligible for E - Ticketing" onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); setETip({ x: r.left + r.width / 2, y: r.top }) }} onMouseLeave={() => setETip(null)}>/E</span></div>
                  <div className="flight-route-display">{routeText(fl).replace(/ → /g, ' → ')}</div>
                  <div className="flight-time-info" style={{ fontSize: 12, color: '#666', marginRight: 15 }}>{timeInfo(a)}</div>
                  <div className="status-btn-container"><button className="status-btn" style={st.style}>{st.text}</button><div className="status-btn-tooltip">{st.tip(fl.flightNumber)}</div></div>
                  <div className="flight-metrics-container">
                    <div className="flight-metric"><span className="metric-label">Capacity</span><span className="metric-value capacity-value">{fl.capacity}</span></div>
                    <div className="flight-metric"><span className="metric-label">Confirmed</span><span className="metric-value confirmed-value">{confirmed}</span></div>
                    <div className="flight-metric"><span className="metric-label">Ticketed</span><span className="metric-value ticketed-value">{fl.ticketed}</span></div>
                    <div className="flight-metric"><span className="metric-label">Available</span><span className="metric-value available-value">{fl.available}</span></div>
                    <div className="flight-metric"><span className="metric-label">Load</span><span className="metric-value load-value">{fl.loadFactorPct.toFixed(1)}%</span></div>
                  </div>
                </div>
                <div className={`child-table-container${isOpen ? ' expanded' : ''}`} id={`dynTable_${fl.id}`}>
                  <table className="table-container-main">
                    <thead className="table-main-headers"><tr><th className="main-header-cell" colSpan={2}>RBD / Offer Info</th><th className="main-header-cell" colSpan={4}>Availability</th><th className="main-header-cell" colSpan={5}>Configuration</th></tr></thead>
                    <thead className="table-sub-headers">
                      <tr>
                        <th className="sub-header-cell" style={{ textAlign: 'center' }}>RBD</th><th className="sub-header-cell">Cabin</th>
                        <th className="sub-header-cell" title="Offer values can be edited">Offer</th><th className="sub-header-cell">Confirmed</th>
                        <th className="sub-header-cell">Ticketed</th><th className="sub-header-cell">Available</th>
                        <th className="sub-header-cell">Nesting Group</th><th className="sub-header-cell">Nesting Type</th>
                        <th className="sub-header-cell">Nesting Level</th><th className="sub-header-cell">Offer Template</th>
                        <th className="sub-header-cell">NAVS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.rbds.length === 0 && <tr><td className="table-body-cell" colSpan={11} style={{ textAlign: 'center', color: '#64748b' }}>No RBD allocation for this flight. {a.template ? '' : 'No offer template has been applied.'}</td></tr>}
                      {a.rbds.map((r) => {
                        const k = key(fl.id, r.rbdCode)
                        const e = edits[k]
                        const raw = e ? e.raw : String(r.authorized)
                        const bad = e ? check(r, raw) : ''
                        const chg = e && !bad && +raw !== r.authorized
                        return (
                          <tr key={r.rbdCode}>
                            <td className="table-body-cell rbd-cabin-cell rbd-col" style={{ textAlign: 'center' }}>{r.rbdCode}</td>
                            <td className="table-body-cell rbd-cabin-cell cabin-col">{r.cabinCode}- {rbdName(r.rbdCode)}</td>
                            <td className="table-body-cell numeric-col offer-col">
                              <span className="offer-box">
                                <input type="number" min={0} max={9999} step={1} className={`offer-input${bad ? ' bad' : chg ? ' changed' : ''}${flash.has(k) ? ' flash' : ''}`} value={raw} title={bad || undefined} aria-label={`Offer for RBD ${r.rbdCode}`} onChange={(ev) => setOffer(fl.id, r, ev.target.value)} />
                                <span className="offer-step">
                                  <button type="button" className="up" tabIndex={-1} aria-label="Increase offer" onClick={() => step(fl.id, r, 1)}><i className="fa-solid fa-chevron-up" /></button>
                                  <button type="button" className="down" tabIndex={-1} aria-label="Decrease offer" onClick={() => step(fl.id, r, -1)}><i className="fa-solid fa-chevron-down" /></button>
                                </span>
                              </span>
                            </td>
                            <td className="table-body-cell numeric-col confirmed-col">{r.confirmed ?? r.booked}</td>
                            <td className="table-body-cell numeric-col ticketed-col">{r.ticketed ?? 0}</td>
                            <td className="table-body-cell numeric-col available-col">{r.closed ? <span title="Closed">{r.available}</span> : r.available}</td>
                            <td className="table-body-cell config-col">{groupNo(r)}</td>
                            <td className="table-body-cell config-col">{NESTING[r.nestingType ?? 'NONE'] ?? r.nestingType}</td>
                            <td className="table-body-cell config-col">{r.nestingLevel}</td>
                            <td className="table-body-cell config-col">{a.template?.name ?? '—'}</td>
                            <td className="table-body-cell config-col navs-cell">
                              <span>{r.broadcastToGds ? `${r.rbdCode}${(r as RbdAvailability & { navsSeats?: number }).navsSeats ?? 0}` : '—'}</span>
                              <i className="fas fa-info-circle navs-icon" />
                              <div className="navs-tooltip">{r.broadcastToGds ? 'GDS RBD' : 'Not broadcast to GDS'}</div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })}
        </div>

        {total > 0 && (
          <div id="atPager">
            <div className="at-pager">
              <div className="at-side"><button className="at-nav" title="First page" disabled={page === 1} onClick={() => setPage(1)}><i className="fa-solid fa-angles-left" /></button><button className="at-nav" title="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><i className="fa-solid fa-chevron-left" /></button></div>
              <div className="at-nums">{Array.from({ length: lastP - firstP + 1 }, (_, i) => firstP + i).map((p) => <button key={p} className={`at-pg${p === page ? ' on' : ''}`} onClick={() => setPage(p)}>{p}</button>)}</div>
              <div className="at-side"><button className="at-nav" title="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}><i className="fa-solid fa-chevron-right" /></button><button className="at-nav" title="Last page" disabled={page === pages} onClick={() => setPage(pages)}><i className="fa-solid fa-angles-right" /></button></div>
            </div>
            <div className="at-count">Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, total)} of {total} flights</div>
            <div className="at-legend"><div><b>M: MARKETING</b> : Codeshare flight. Sold by airline and operated by partner. &nbsp;&nbsp;&nbsp; <b>O: OPERATING</b> : Codeshare flight. Operated by airline.</div><div><b>E</b>: Electronic ticketing eligible</div></div>
          </div>
        )}
      </div>

      {eTip && <div className="e-tip show" style={{ left: Math.max(8, Math.min(window.innerWidth - 240, eTip.x - 100)), top: eTip.y - 40 }}>This flight is eligible for E - Ticketing</div>}

      {confirm && (
        <div className="off-modal show" id="offModal" onMouseDown={(e) => e.target === e.currentTarget && setConfirm(false)}>
          <div className="off-box">
            <div className="off-hd"><i className="fa-solid fa-pen-to-square" /><div>Confirm offer changes<small>{summary.length} change{summary.length > 1 ? 's' : ''} in {new Set(summary.map((x) => x.a.flight.id)).size} flight{new Set(summary.map((x) => x.a.flight.id)).size > 1 ? 's' : ''}</small></div></div>
            <div className="off-body">
              <table className="off-tbl">
                <thead><tr><th>Flight</th><th>RBD</th><th>Cabin</th><th>Current offer</th><th>New offer</th><th>Change</th></tr></thead>
                <tbody>
                  {summary.map((x) => {
                    const dl = x.v - x.r.authorized
                    return (
                      <tr key={x.k}>
                        <td className="fl">{x.a.flight.flightNumber}/E<small>{routeText(x.a.flight)} · {x.a.flight.date}</small></td>
                        <td><b>{x.r.rbdCode}</b></td><td>{x.r.cabinCode}- {rbdName(x.r.rbdCode)}</td><td className="old">{x.r.authorized}</td><td className="new">{x.v}</td>
                        <td><span className={`dl ${dl > 0 ? 'up' : 'dn'}`}>{dl > 0 ? '+' : ''}{dl}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="off-ask">The Available seats of each changed RBD are adjusted by the same amount. Do you want to save these changes?</div>
            <div className="off-ft"><button className="no" id="offNo" onClick={() => setConfirm(false)}>Cancel</button><button className="yes" id="offYes" disabled={saving} onClick={doSave}><i className="fa-solid fa-check" /> Confirm changes</button></div>
          </div>
        </div>
      )}
      {toastBox && (
        <div className="off-toast show" id="offToast">
          <div className="ic"><i className="fa-solid fa-check" /></div>
          <div className="tx"><b>{toastBox.title}</b><span>{toastBox.msg}</span></div>
          <button className="x" title="Close" onClick={() => setToastBox(null)}><i className="fa-solid fa-xmark" /></button>
          <i className="bar" />
        </div>
      )}
    </div>
  )
}
