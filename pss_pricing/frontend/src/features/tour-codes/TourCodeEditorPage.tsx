/** TourCodeCreate.html: the 11-section tour-code form with Authorized / Unauthorized dual lists.
 *  Edit: TourCodeCreate.html?edit=true&id=<id> (the prototype's localStorage hand-off becomes the id + an API read). */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { errorText, listAll, type PassengerTypeRow } from '@/features/settings/miscApi'
import type { TourCodeInput, TourCodeRow } from './api'

interface Item {
  value: string
  label: string
}
/** Extranet agencies: no agency master exists in Pricing or Inventory, so the prototype's list is kept (stored by agency id). */
const AGENCIES: Item[] = ['Horizon Travel', 'Skyline Tours', 'Global Wings', 'Bengal Travels', 'Eastern Holidays', 'Delta Tourism', 'Sunrise Voyages', 'Pearl Travel Agency',
  'Navigator Tours', 'Crescent Travel', 'Summit Travels', 'Blue Ocean Tourism'].map((n, i) => {
  const id = `AG${String(i + 1).padStart(3, '0')}`
  return { value: id, label: `${id} - ${n}` }
})

const TRIP_TO: Record<string, TourCodeRow['tripType']> = { '': 'BOTH', oneway: 'ONE_WAY', roundtrip: 'ROUND_TRIP', both: 'BOTH' }
const TRIP_FROM: Record<string, string> = { ONE_WAY: 'oneway', ROUND_TRIP: 'roundtrip', BOTH: 'both' }

interface Form {
  tourCode: string
  status: string
  discountMode: string
  discountValue: string
  preventMiles: boolean
  allCouponsEligible: boolean
  firstCouponOnly: boolean
  onlyDuringBooking: boolean
  applyOnGroupPNR: boolean
  autoTourCode: boolean
  tripType: string
  minPassengers: string
  maxPassengers: string
  eligibleFlights: string
  allFlights: string
  firstAirport: string
  allAirports: string
  currentUsage: number
  limitUsage: boolean
  maxUsage: string
  validFrom: string
  validTo: string
  timeFrom: string
  timeTo: string
  authorizeExtranet: boolean
  commissionOnDiscounted: boolean
  comment: string
}
const EMPTY: Form = {
  tourCode: '', status: 'active', discountMode: 'percentage', discountValue: '0.00', preventMiles: false, allCouponsEligible: false, firstCouponOnly: false,
  onlyDuringBooking: false, applyOnGroupPNR: false, autoTourCode: false, tripType: '', minPassengers: '0', maxPassengers: '0', eligibleFlights: '', allFlights: 'all',
  firstAirport: '', allAirports: 'all', currentUsage: 0, limitUsage: false, maxUsage: '0', validFrom: '2026-04-05', validTo: '2026-12-31', timeFrom: '00:00',
  timeTo: '23:59', authorizeExtranet: false, commissionOnDiscounted: false, comment: '',
}
const LISTS = ['pos', 'pax', 'fare', 'seg', 'agency'] as const
type ListKey = (typeof LISTS)[number]

function toForm(t: TourCodeRow): Form {
  return {
    tourCode: t.code, status: t.status === 'ACTIVE' ? 'active' : 'inactive', discountMode: t.discountMode === 'FIXED_AMOUNT' ? 'fixed' : 'percentage',
    discountValue: t.discountValue.toFixed(2), preventMiles: t.preventFfpMiles, allCouponsEligible: t.allCouponsEligible, firstCouponOnly: t.firstCouponOnly,
    onlyDuringBooking: t.bookingOnly, applyOnGroupPNR: t.groupPnr, autoTourCode: t.automatic, tripType: TRIP_FROM[t.tripType] ?? '', minPassengers: String(t.minPax),
    maxPassengers: String(t.maxPax), eligibleFlights: t.flightNumbers.join(', '), allFlights: t.flightNumbers.length ? 'specific' : 'all', firstAirport: t.firstAirports.join(', '),
    allAirports: t.firstAirports.length ? 'specific' : 'all', currentUsage: t.usageCount, limitUsage: t.maxUsage !== null, maxUsage: String(t.maxUsage ?? 0),
    validFrom: t.bookingDateFrom, validTo: t.bookingDateTo, timeFrom: t.timeFrom, timeTo: t.timeTo, authorizeExtranet: t.extranetAuthorized,
    commissionOnDiscounted: t.commissionOnDiscountedFare, comment: t.comment,
  }
}
const tokens = (s: string) => s.split(/[,\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean)

function DualList({ id, label, items, authorized, setAuthorized, filter, setFilter }: {
  id: string; label: string; items: Item[]; authorized: string[]; setAuthorized: (v: string[]) => void; filter: string; setFilter: (f: string) => void
}) {
  const labelOf = (v: string) => items.find((i) => i.value === v)?.label ?? v
  const f = filter.toLowerCase()
  const unauth = items.filter((i) => !authorized.includes(i.value) && i.label.toLowerCase().includes(f))
  const auth = authorized.filter((v) => labelOf(v).toLowerCase().includes(f))
  return (
    <div className="dual-list-wrapper" id={id}>
      <div className="dual-box">
        <div className="dual-header unauthorized"><span>🔴 Unauthorized {label}</span><span className="badge">{unauth.length}</span><button type="button" className="clear-filter-btn" onClick={() => setFilter('')}>✖</button></div>
        <input type="text" className="dual-filter" id={`${id}_unauth_filter`} placeholder="Filter..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="dual-items" id={`${id}_unauth_items`}>
          {unauth.map((i) => (
            <div key={i.value} className="dual-item" data-value={i.label} onClick={() => setAuthorized([...authorized, i.value])}>
              <span className="mdi mdi-arrow-right-bold" style={{ color: '#DC2626' }}></span> {i.label}
            </div>
          ))}
        </div>
      </div>
      <div className="dual-box">
        <div className="dual-header authorized"><span>🟢 Authorized {label}</span><span className="badge">{auth.length}</span><button type="button" className="clear-filter-btn" onClick={() => setFilter('')}>✖</button></div>
        <input type="text" className="dual-filter" id={`${id}_auth_filter`} placeholder="Filter..." value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="dual-items" id={`${id}_auth_items`}>
          {auth.map((v) => (
            <div key={v} className="dual-item" data-value={labelOf(v)} onClick={() => setAuthorized(authorized.filter((a) => a !== v))}>
              <span className="mdi mdi-arrow-left-bold" style={{ color: '#059669' }}></span> {labelOf(v)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function TourCodeEditorPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const editId = params.get('edit') === 'true' && params.get('id') ? Number(params.get('id')) : null
  const { data: ref } = useReference()
  const { data: paxTypes = [] } = useQuery({ queryKey: ['/passenger-types', 'design'], queryFn: () => listAll<PassengerTypeRow>('/passenger-types', { sort: 'id' }) })
  const { data: fareClasses = [] } = useQuery({ queryKey: ['/fare-classes', 'tour-picker'], queryFn: () => listAll<{ code: string; name: string }>('/fare-classes') })
  const { data: existing } = useQuery({ queryKey: ['/tour-codes', 'detail', editId], queryFn: () => api.get<TourCodeRow>(`/tour-codes/${editId}`), enabled: editId !== null })

  const [form, setForm] = useState<Form>(EMPTY)
  const [lists, setLists] = useState<Record<ListKey, string[]>>({ pos: [], pax: [], fare: [], seg: [], agency: [] })
  const [filters, setFilters] = useState<Record<ListKey, string>>({ pos: '', pax: '', fare: '', seg: '', agency: '' })
  const [success, setSuccess] = useState(false)
  const [note, setNote] = useState<{ message: string; type: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const notify = (message: string, type: string) => {
    setNote({ message, type })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNote(null), 3000)
  }

  const [loadedId, setLoadedId] = useState<number | null>(null)
  if (existing && loadedId !== existing.id) {
    setLoadedId(existing.id)
    setForm(toForm(existing))
    setLists({ pos: existing.pointsOfSale, pax: existing.passengerTypes, fare: existing.fareBases, seg: existing.segments.map((s) => `${s.origin}-${s.destination}`), agency: existing.agencies })
  }

  const items = useMemo<Record<ListKey, Item[]>>(() => {
    const airports = (ref?.airports ?? []).filter((a) => a.status === 'active').sort((a, b) => a.iataCode.localeCompare(b.iataCode))
    const pairs = new Map<string, Item>()
    for (const p of ref?.cityPairs ?? []) {
      if (p.status !== 'active') continue
      const v = `${p.origin}-${p.destination}`
      pairs.set(v, { value: v, label: `${p.origin} - ${p.destination}` })
    }
    return {
      pos: airports.map((a) => ({ value: a.iataCode, label: `${a.iataCode} - ${a.city || a.name}` })),
      pax: paxTypes.filter((p) => p.language === 'English' && p.status === 'ACTIVE').map((p) => ({ value: p.code, label: `${p.code} - ${p.designation}` })),
      fare: fareClasses.map((f) => ({ value: f.code, label: `${f.code} - ${f.name}` })),
      seg: [...pairs.values()],
      agency: AGENCIES,
    }
  }, [ref, paxTypes, fareClasses])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const dual = (key: ListKey, id: string, label: string) => (
    <DualList id={id} label={label} items={items[key]} authorized={lists[key]} setAuthorized={(v) => setLists((l) => ({ ...l, [key]: v }))}
      filter={filters[key]} setFilter={(f) => setFilters((x) => ({ ...x, [key]: f }))} />
  )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const code = form.tourCode.trim()
    if (!code) return notify('Please enter a Tour Code', 'error')
    const body: TourCodeInput = {
      code, status: form.status === 'active' ? 'ACTIVE' : 'INACTIVE', discountMode: form.discountMode === 'fixed' ? 'FIXED_AMOUNT' : 'PERCENTAGE',
      discountValue: parseFloat(form.discountValue) || 0, discountCurrency: existing?.discountCurrency ?? null, preventFfpMiles: form.preventMiles,
      allCouponsEligible: form.allCouponsEligible, firstCouponOnly: form.firstCouponOnly, bookingOnly: form.onlyDuringBooking, groupPnr: form.applyOnGroupPNR,
      automatic: form.autoTourCode, tripType: TRIP_TO[form.tripType], minPax: parseInt(form.minPassengers) || 0, maxPax: parseInt(form.maxPassengers) || 0,
      flightNumbers: form.allFlights === 'specific' ? tokens(form.eligibleFlights) : [], firstAirports: form.allAirports === 'specific' ? tokens(form.firstAirport) : [],
      maxUsage: form.limitUsage ? parseInt(form.maxUsage) || 0 : null, bookingDateFrom: form.validFrom, bookingDateTo: form.validTo, timeFrom: form.timeFrom,
      timeTo: form.timeTo, extranetAuthorized: form.authorizeExtranet, agencies: form.authorizeExtranet ? lists.agency : [],
      commissionOnDiscountedFare: form.commissionOnDiscounted, pointsOfSale: lists.pos, passengerTypes: lists.pax, fareBases: lists.fare,
      segments: lists.seg.map((s) => ({ origin: s.split('-')[0], destination: s.split('-')[1] })), channels: existing?.channels ?? [], comment: form.comment,
    }
    try {
      if (editId) await api.put(`/tour-codes/${editId}`, body)
      else await api.post('/tour-codes', body)
    } catch (err) {
      return notify(errorText(err), 'error')
    }
    await qc.invalidateQueries({ queryKey: ['/tour-codes'] })
    setSuccess(true)
    notify('Tour code saved successfully!', 'success')
    window.setTimeout(() => navigate(designHref('TourCode')), 1200)
  }

  const check = (k: keyof Form, id: string, text: string) => (
    <label className="checkbox_label"><input type="checkbox" id={id} checked={form[k] as boolean} onChange={(e) => set(k, e.target.checked as never)} /> {text}</label>
  )

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Tour Code Creation</h1>
        <button className="btn btn_cancel" id="backToListBtn" onClick={() => navigate(designHref('TourCode'))}><span className="mdi mdi-arrow-left"></span> Back to List</button>
      </div>
      <div id="successMsg" style={{ display: success ? 'flex' : 'none' }} className="success-message"><span className="mdi mdi-check-circle"></span> Tour code saved successfully! Redirecting...</div>

      <form id="tourCodeForm" onSubmit={(e) => void submit(e)}>
        {/* 1. Tour Code */}
        <div className="form_card">
          <div className="card_header"><div className="card_title"><span className="mdi mdi-tag"></span> 1. Tour code</div></div>
          <div className="card_body">
            <div className="form_row">
              <div className="form_group"><label className="form_label">Tour code</label><input type="text" className="form_control" id="tourCode" placeholder="Enter tour code" required value={form.tourCode} onChange={(e) => set('tourCode', e.target.value)} /></div>
              <div className="form_group"><label className="form_label">Status</label><select className="form_control" id="status" value={form.status} onChange={(e) => set('status', e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
            </div>
          </div>
        </div>

        {/* 2. Discount Mode */}
        <div className="form_card">
          <div className="card_header"><div className="card_title"><span className="mdi mdi-percent"></span> 2. Discount mode</div></div>
          <div className="card_body">
            <div className="form_row">
              <div className="form_group"><label className="form_label">Discount mode</label><select className="form_control" id="discountMode" value={form.discountMode} onChange={(e) => set('discountMode', e.target.value)}><option value="percentage">Percentage %</option><option value="fixed">Fixed Amount</option></select></div>
              <div className="form_group"><label className="form_label">Value</label><input type="number" step="0.01" className="form_control" id="discountValue" placeholder="0.00" value={form.discountValue} onChange={(e) => set('discountValue', e.target.value)} /></div>
            </div>
          </div>
        </div>

        {/* 3. Conditions */}
        <div className="form_card">
          <div className="card_header"><div className="card_title"><span className="mdi mdi-clipboard-list"></span> 3. Conditions</div></div>
          <div className="card_body">
            <div className="checkbox_group">
              {check('preventMiles', 'preventMiles', 'Prevents FFP members from accruing miles when applying Tour Code')}
              {check('allCouponsEligible', 'allCouponsEligible', 'Apply tour code discount if all coupons are eligible')}
              {check('firstCouponOnly', 'firstCouponOnly', 'Only apply discount on the first coupon of the ticket')}
              {check('onlyDuringBooking', 'onlyDuringBooking', 'Only available during booking')}
              {check('applyOnGroupPNR', 'applyOnGroupPNR', 'Apply tour code on Group PNR')}
              {check('autoTourCode', 'autoTourCode', 'Automatic Tour Code for End Customer')}
            </div>
            <div className="form_row" style={{ marginTop: 15 }}>
              <div className="form_group"><label className="form_label">Apply tour code if trip is</label><select className="form_control" id="tripType" value={form.tripType} onChange={(e) => set('tripType', e.target.value)}><option value="">-- Select --</option><option value="oneway">One Way</option><option value="roundtrip">Round Trip</option><option value="both">Both</option></select></div>
              <div className="form_group"><label className="form_label">Min passengers per PNR</label><input type="number" className="form_control" id="minPassengers" min={0} value={form.minPassengers} onChange={(e) => set('minPassengers', e.target.value)} /></div>
              <div className="form_group"><label className="form_label">Max passengers per PNR</label><input type="number" className="form_control" id="maxPassengers" min={0} value={form.maxPassengers} onChange={(e) => set('maxPassengers', e.target.value)} /></div>
            </div>
            <div className="form_row">
              <div className="form_group"><label className="form_label">Eligible flight number(s)</label><input type="text" className="form_control" id="eligibleFlights" placeholder="e.g., BG123, BG456" value={form.eligibleFlights} onChange={(e) => set('eligibleFlights', e.target.value)} /></div>
              <div className="form_group"><label className="form_label">All flights numbers</label><select className="form_control" id="allFlights" value={form.allFlights} onChange={(e) => set('allFlights', e.target.value)}><option value="all">All flights numbers</option><option value="specific">Specific flights only</option></select></div>
            </div>
            <div className="form_row">
              <div className="form_group"><label className="form_label">First airport of the coupon</label><input type="text" className="form_control" id="firstAirport" placeholder="Airport code" value={form.firstAirport} onChange={(e) => set('firstAirport', e.target.value)} /></div>
              <div className="form_group"><label className="form_label">All airports</label><select className="form_control" id="allAirports" value={form.allAirports} onChange={(e) => set('allAirports', e.target.value)}><option value="all">All airports</option><option value="specific">Specific airports only</option></select></div>
            </div>
          </div>
        </div>

        {/* 4. Usage Management */}
        <div className="form_card">
          <div className="card_header"><div className="card_title"><span className="mdi mdi-counter"></span> 4. Usage management</div></div>
          <div className="card_body">
            <div className="form_row">
              <div className="form_group"><label className="form_label">Current usage counter</label><input type="number" className="form_control" id="currentUsage" value={form.currentUsage} readOnly style={{ background: '#f3f4f6' }} /></div>
              <div className="form_group"><label className="form_label">Limit usage</label><div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 25 }}><input type="checkbox" id="limitUsageCheckbox" checked={form.limitUsage}
                onChange={(e) => setForm((f) => ({ ...f, limitUsage: e.target.checked, maxUsage: e.target.checked ? f.maxUsage : '0' }))} /> <span>Enable usage limit</span></div></div>
              <div className="form_group"><label className="form_label">Maximum usage allowed</label><input type="number" className="form_control" id="maxUsage" value={form.maxUsage} disabled={!form.limitUsage} onChange={(e) => set('maxUsage', e.target.value)} /></div>
            </div>
          </div>
        </div>

        {/* 5. Validity dates (GMT) */}
        <div className="form_card">
          <div className="card_header"><div className="card_title"><span className="mdi mdi-calendar"></span> 5. Validity dates (GMT)</div></div>
          <div className="card_body">
            <div className="form_row">
              <div className="form_group"><label className="form_label">Booking date from</label><input type="date" className="form_control" id="validFrom" value={form.validFrom} onChange={(e) => set('validFrom', e.target.value)} /></div>
              <div className="form_group"><label className="form_label">to</label><input type="date" className="form_control" id="validTo" value={form.validTo} onChange={(e) => set('validTo', e.target.value)} /></div>
            </div>
            <div className="form_row"><div className="form_group"><label className="form_label">Time range (GMT)</label><div style={{ display: 'flex', gap: 10 }}><input type="time" className="form_control" id="timeFrom" value={form.timeFrom} onChange={(e) => set('timeFrom', e.target.value)} style={{ width: '48%' }} /><input type="time" className="form_control" id="timeTo" value={form.timeTo} onChange={(e) => set('timeTo', e.target.value)} style={{ width: '48%' }} /></div></div></div>
          </div>
        </div>

        {/* 6. Extranet Agencies & Corporates */}
        <div className="form_card">
          <div className="card_header"><div className="card_title"><span className="mdi mdi-domain"></span> 6. Extranet Agencies &amp; Corporates</div></div>
          <div className="card_body">
            <div className="checkbox_group"><label className="checkbox_label"><input type="checkbox" id="authorizeExtranet" checked={form.authorizeExtranet}
              onChange={(e) => { set('authorizeExtranet', e.target.checked); if (!e.target.checked) { setLists((l) => ({ ...l, agency: [] })); setFilters((f) => ({ ...f, agency: '' })) } }} /> Authorize Extranet agencies and Corporates</label></div>
            <div className="checkbox_group" style={{ marginTop: 10 }}>{check('commissionOnDiscounted', 'commissionOnDiscounted', 'Calculate commission on discounted fare')}</div>
            <div id="extranetAgenciesSection" style={{ display: form.authorizeExtranet ? 'block' : 'none', marginTop: 15 }}>
              {form.authorizeExtranet && dual('agency', 'extranetAgenciesWrapper', 'Extranet Agencies')}
            </div>
          </div>
        </div>

        {/* 7. Points of sales */}
        <div className="form_card"><div className="card_header"><div className="card_title"><span className="mdi mdi-store"></span> 7. Points of sales</div></div><div className="card_body">{dual('pos', 'posWrapper', 'Points of Sales')}</div></div>
        {/* 8. Passenger types */}
        <div className="form_card"><div className="card_header"><div className="card_title"><span className="mdi mdi-account-group"></span> 8. Passenger types</div></div><div className="card_body">{dual('pax', 'passengerTypeWrapper', 'Passenger Types')}</div></div>
        {/* 9. Fare Basis */}
        <div className="form_card"><div className="card_header"><div className="card_title"><span className="mdi mdi-ticket-percent"></span> 9. Fare Basis</div></div><div className="card_body">{dual('fare', 'fareBasisWrapper', 'Fare Basis')}</div></div>
        {/* 10. Segments */}
        <div className="form_card"><div className="card_header"><div className="card_title"><span className="mdi mdi-airplane"></span> 10. Segments</div></div><div className="card_body">{dual('seg', 'segmentsWrapper', 'Segments')}</div></div>
        {/* 11. Comment */}
        <div className="form_card"><div className="card_header"><div className="card_title"><span className="mdi mdi-comment-text-outline"></span> 11. Comment</div></div><div className="card_body"><textarea className="comment_textarea" id="comment" rows={3} placeholder="Add any additional notes or comments..." value={form.comment} onChange={(e) => set('comment', e.target.value)}></textarea></div></div>

        <div className="action_buttons"><button type="button" className="btn btn_cancel" id="cancelBtn" onClick={() => { if (confirm('Discard changes?')) navigate(designHref('TourCode')) }}>Cancel</button><button type="submit" className="btn btn_save"><span className="mdi mdi-content-save"></span> Save Tour Code</button></div>
      </form>

      {/* Notification */}
      <div className={`notification${note ? ` ${note.type}` : ''}`} id="notification" style={{ display: note ? 'flex' : 'none' }}>{note?.message}</div>
    </>
  )
}
