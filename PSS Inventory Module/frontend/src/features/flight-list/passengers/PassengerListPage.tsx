import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { SearchableSelect } from '@/components/SearchableSelect'
import { MODULE_LINKS } from '@/config/navigation'
import { useManifest, type Manifest, type ManifestRow } from './api'
import { seatLabel } from './seatLayout'
import './passengers.css'

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const pad = (n: number) => String(n).padStart(2, '0')

const SSRS: Record<string, string> = { VGML: 'Vegetarian meal', WCHR: 'Wheelchair (ramp)', BSCT: 'Bassinet / carrycot', AVML: 'Asian vegetarian meal', XBAG: 'Excess baggage', PETC: 'Animal in cabin' }
const SSR_LIST: [string, string][] = [['ADTK', 'Advise if ticketed'], ['AOXY', 'Airline Supplied Oxygen'], ['AUTK', 'Used to authorise another subscriber, not in control of the booking'], ['AVIH', 'Animal In Hold'], ['AVML', 'Asian Vegetarian Meal'], ['BBML', 'Infant/Baby Food'], ['BIKE', 'Bicycle'], ['BLML', 'Bland/Soft Meal'], ['BLND', 'Blind Passenger'], ['BSCT', 'Bassinet / Carrycot / Baby Basket'], ['BULK', 'Bulky Baggage'], ['CBBG', 'Extra seat for cabin baggage'], ['CHLD', 'Child SSR Code'], ['CHML', 'Child Meal'], ['CLID', 'Client identification'], ['COUR', 'Courier'], ['CRUZ', 'Cruise Passenger'], ['DBML', 'Diabetic meal'], ['DEAF', 'Deaf Passenger'], ['DOCS', 'Travel document information'], ['FPML', 'Fruit Platter Meal'], ['GFML', 'Gluten Free Meal'], ['HNML', 'Hindu Meal'], ['INFT', 'Infant'], ['KSML', 'Kosher Meal'], ['LFML', 'Low Fat Meal'], ['MOML', 'Moslem Meal'], ['PETC', 'Animal in Cabin'], ['SPML', 'Special Meal'], ['UMNR', 'Unaccompanied Minor'], ['VGML', 'Vegetarian Meal'], ['WCHC', 'Wheelchair - Cabin seat'], ['WCHR', 'Wheelchair (ramp)'], ['WCHS', 'Wheelchair - Steps'], ['XBAG', 'Excess baggage']]
const COUPONS: [string, string][] = [['all', 'All statuses'], ['issued', 'Coupon issued'], ['option', 'Option (Non issued)'], ['optissued', 'Option or issued coupon'], ['notissued', 'Not issued coupon'], ['default', 'Issued option and WL coupon'], ['cancelled', 'Cancelled coupon'], ['waiting', 'Waiting list bookings'], ['voided', 'Confirmed segment with voided coupon'], ['pnrmod', 'PNR in the process of modification'], ['gdsmod', 'GDS PNR in the process of modification'], ['partner', 'Partner control'], ['itin', 'Itinerary cancelled'], ['noshow', 'No Show']]
const PTYPES: [string, string][] = [['adult', 'Adult(s)'], ['staff', 'Airline Staff(s)'], ['child', 'Child(ren)'], ['child5', 'Child(ren) Below 5 years'], ['hajj', 'HAJJ Passenger'], ['infant', 'Infant(s)'], ['infantseat', 'Infant(s) with seat'], ['mvadult', 'Maldivian National - Adult(s)'], ['mvchild', 'Maldivian National - Child(ren)'], ['mvinfant', 'Maldivian National - Infant(s)'], ['twoseats', 'Passenger occupying two seats'], ['stretcher', 'Stretcher - Passenger'], ['um', 'Unaccompanied Minor']]

const SSR_OPTIONS = [{ value: '', label: '-- SSR code --' }, { value: '__all', label: 'All SSR' }, ...SSR_LIST.map(([c, d]) => ({ value: c, label: c + ' - ' + d }))]

type SortKey = 'nr' | 'name' | 'cabin' | 'prbd' | 'cl' | 'web' | 'ticket' | 'seat' | 'bag' | 'pnr' | 'leg' | 'status' | 'agency' | 'dir'
const KEYS: Record<SortKey, (r: ManifestRow) => string | number> = {
  nr: (r) => r.nr, name: (r) => r.name, cabin: (r) => r.cabin, prbd: (r) => r.rbd, cl: (r) => r.fareClass, web: (r) => r.webClass, ticket: (r) => r.ticket,
  seat: (r) => seatLabel(r.seat), bag: (r) => r.baggage, pnr: (r) => r.pnr, leg: (r) => r.origin + r.destination, status: (r) => r.status, agency: (r) => r.issuingAgency, dir: (r) => r.direction,
}

export function PassengerListPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const m = useManifest(flightId)
  if (m.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading passenger list…</div>
  if (m.error || !m.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{m.error?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  return <PassengerList m={m.data} />
}

function PassengerList({ m }: { m: Manifest }) {
  const navigate = useNavigate()
  const [ssr, setSsr] = useState('')
  const [coupon, setCoupon] = useState('default')
  const [type, setType] = useState('')
  const [leg, setLeg] = useState(0)
  const [info, setInfo] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'nr', dir: 1 })
  const [mode, setMode] = useState<'leg' | 'pnl'>('leg')
  const [copied, setCopied] = useState(false)

  const first = m.legs[0]
  const last = m.legs[m.legs.length - 1]
  const city = (c: string) => m.airports[c] || c
  const flightTitle = 'Flight : ' + m.flightNumber + ' ' + city(first.origin) + ' - ' + city(last.destination)
  const whenTitle = 'The ' + first.flightDate.slice(8, 10) + '/' + first.flightDate.slice(5, 7) + '/' + first.flightDate.slice(0, 4) + ' at ' + first.departureTime
  useEffect(() => { const t = document.title; document.title = 'Passenger list ' + m.flightNumber + ' | US-Bangla Inventory'; return () => { document.title = t } }, [m.flightNumber])

  const onFlight = useMemo(() => m.rows.filter((r) => r.legIndex === leg), [m.rows, leg])
  const legLabel = (l: { origin: string; destination: string }) => l.origin + ' - ' + l.destination

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase()
    return onFlight.filter((r) => {
      if (term && !(r.title + ' ' + r.name + ' ' + r.pnr + ' ' + (r.gdsLocator || '') + ' ' + r.ticket + ' ' + r.passport + ' ' + r.issuingAgency + ' ' + r.status + ' ' + (r.ssr || '')).toLowerCase().includes(term)) return false
      const s = r.status, act = !r.cancelled
      const okCp = coupon === 'all' ? true : coupon === 'issued' ? act && /^Issued/.test(s) : coupon === 'option' ? act && /^Option/.test(s) : coupon === 'optissued' ? act && /^(Issued|Option)/.test(s)
        : coupon === 'notissued' ? act && /^(Option|Booked|Waiting)/.test(s) : coupon === 'cancelled' || coupon === 'voided' ? r.cancelled : coupon === 'itin' ? false
        : coupon === 'waiting' ? act && r.flag === 'wl' : coupon === 'pnrmod' || coupon === 'gdsmod' || coupon === 'partner' || coupon === 'noshow' ? act && r.flag === coupon : act // default: issued, option and waiting-list coupons
      if (!okCp) return false
      if (type) { if (type === 'adult' || type === 'child' || type === 'infant') { if (r.kind.toLowerCase() !== type) return false } else if (r.ptag !== type) return false }
      if (ssr) { if (ssr === '__all') { if (!r.ssr) return false } else if (r.ssr !== ssr) return false }
      if (invalid && !r.invalidConnection) return false
      return true
    })
  }, [onFlight, q, coupon, type, ssr, invalid])

  const list = useMemo(() => {
    const get = KEYS[sort.key]
    return visible.slice().sort((a, b) => {
      const x = String(get(a) ?? ''), y = String(get(b) ?? '')
      return (x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' }) * sort.dir) || (a.nr - b.nr) // natural order, ties keep the Nr. order
    })
  }, [visible, sort])

  // totals
  const act = list.filter((r) => !r.cancelled)
  const men = act.filter((r) => r.kind === 'Adult' && r.gender === 'M')
  const women = act.filter((r) => r.kind === 'Adult' && r.gender === 'F')
  const kids = act.filter((r) => r.kind === 'Child')
  const babies = act.filter((r) => r.kind === 'Infant')
  const sum = (a: ManifestRow[]) => a.reduce((s, r) => s + r.weight, 0)
  const wm = sum(men), wf = sum(women), wc = sum(kids) + sum(babies)
  const weights: [string, string][] = [['Weight male', '0.00 / ' + wm.toFixed(2)], ['Weight children', '0.00 / ' + wc.toFixed(2)], ['Weight female', '0.00 / ' + wf.toFixed(2)], ['Total weight pax', '0.00 / ' + (wm + wf + wc).toFixed(2)]]
  const counts: [string, string | number][] = [['- Adults:', men.length + women.length], ['of which:', ''], ['- Men:', men.length], ['- Women:', women.length], ['- Children:', kids.length], ['- Babies:', babies.length], ['- Others:', 0], ['PNL', act.length], ['- Inbound transfer:', m.inboundTransfer], ['- Outbound transfer:', m.outboundTransfer]]
  const ssrCounts: Record<string, number> = {}
  act.forEach((r) => { if (r.ssr) ssrCounts[r.ssr] = (ssrCounts[r.ssr] || 0) + 1 })
  const ssrCodes = Object.keys(ssrCounts).sort()

  const curLeg = m.legs.find((l) => l.index === leg) ?? first
  const dm = { d: pad(+curLeg.flightDate.slice(8, 10)), mon: MON[+curLeg.flightDate.slice(5, 7) - 1] }
  const pnl = useMemo(() => {
    const L = ['PNL', m.flightNumber + '/' + dm.d + dm.mon + '.' + curLeg.origin + '-' + curLeg.destination + '.PART1', '-' + curLeg.destination + pad(act.length).padStart(3, '0') + 'Y']
    act.forEach((r, i) => {
      const nm = r.name.split(' ')
      L.push((i + 1) + nm[0] + '/' + nm.slice(1).join(' ') + r.title.replace('.', '').toUpperCase(), '.L/' + (r.gdsLocator || '') + '/BS')
      if (r.ticket) L.push('.R/TKNE HK1 ' + r.ticket)
    })
    L.push('ENDPNL')
    return L.join('\n')
  }, [act, m.flightNumber, curLeg, dm.d, dm.mon])

  const reset = () => { setSsr(''); setCoupon('default'); setType(''); setInvalid(false); setInfo(false); setQ(''); setSort({ key: 'nr', dir: 1 }) }
  const copyPnl = () => { if (!navigator.clipboard) return; navigator.clipboard.writeText(pnl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => undefined) }

  // The PNR button opens the booking in the admin module's New PNR page (its own tab).
  const adminUrl = MODULE_LINKS.find((x) => x.key === 'administration')?.url
  const openPnr = (code: string) => {
    const mine = m.rows.filter((r) => r.pnr === code)
    const f = mine[0]
    if (!f || !adminUrl) return
    const states = mine.map((r) => r.status)
    const status = f.cancelled ? 'Cancelled' : states.every((s) => /^Issued/.test(s)) ? 'Issued' : 'Option'
    const flightAt = new Date(+curLeg.flightDate.slice(0, 4), +curLeg.flightDate.slice(5, 7) - 1, +curLeg.flightDate.slice(8, 10), +curLeg.departureTime.slice(0, 2), +curLeg.departureTime.slice(3, 5), 0)
    const rec = {
      pnrCode: f.pnr, crs: f.gdsLocator || '', passengers: mine.map((r) => r.name.toUpperCase()), ticketNumbers: mine.map((r) => r.ticket), status,
      flightCode: m.flightNumber.replace(/^BS/, 'BS '), flightDateTime: flightAt, originCode: curLeg.origin, destCode: curLeg.destination, prbd: f.rbd,
      customer: f.issuingAgency.replace(/^TA:\s*(\d+\s+)?/, '').trim() || 'Travel Agency', creationDateGMT: new Date(flightAt.getTime() - 20 * 86400000), timeLimitGMT: new Date(flightAt.getTime() - 2 * 86400000),
    }
    window.open(adminUrl.replace(/\/$/, '') + '/users.html?page=new-pnr&openView=book&data=' + encodeURIComponent(JSON.stringify(rec)), '_blank')
  }


  const columns: Column<ManifestRow>[] = [
    { key: 'nr', header: 'Nr.', sortKey: 'nr', render: (r) => <span className={r.cancelled ? 'pl-cancel' : undefined}>{r.nr}</span> },
    {
      key: 'name', header: 'Surname, First name, Weight', sortKey: 'name',
      render: (r) => (
        <div className={'pl-name' + (r.cancelled ? ' pl-cancel' : '')}>
          <div><i className="fa-regular fa-user" /><strong>{r.title}&nbsp; {r.name} {r.code} - {r.gender}</strong></div>
          <div><i className="fa-solid fa-cake-candles" />Born on: {r.dob}</div>
          <div><i className="fa-solid fa-passport" />Passport No.:{r.passport}</div>
          {r.connection && <div><i className="fa-solid fa-plane-departure" />{r.connection}</div>}
          {r.ssr && <div><i className="fa-solid fa-bell-concierge" />SSR: {r.ssr}</div>}
          {info && <div><i className="fa-solid fa-phone" />{r.contact}</div>}
          <div className="text-muted">{r.weight} Kg</div>
        </div>
      ),
    },
    { key: 'cabin', header: 'Cabin code', sortKey: 'cabin', render: (r) => r.cabin },
    { key: 'prbd', header: 'RBD', sortKey: 'prbd', render: (r) => r.rbd },
    { key: 'cl', header: 'Cl.', sortKey: 'cl', render: (r) => r.fareClass },
    { key: 'web', header: 'Web Cl.', sortKey: 'web', render: (r) => r.webClass },
    { key: 'ticket', header: 'Ticket', sortKey: 'ticket', render: (r) => (r.ticket ? <span className="small">TKNE:<br />{r.ticket}</span> : null) },
    { key: 'seat', header: 'Seat', sortKey: 'seat', render: (r) => seatLabel(r.seat) },
    { key: 'bag', header: 'Baggage weight allowed', sortKey: 'bag', render: (r) => r.baggage },
    { key: 'pnr', header: 'PNR', sortKey: 'pnr', render: (r) => <><button type="button" className="pl-pnr" title="Open this PNR" onClick={() => openPnr(r.pnr)}>{r.pnr}</button><div className="small text-muted">{r.gdsLocator || ''}</div></> },
    { key: 'leg', header: 'Leg', sortKey: 'leg', render: (r) => <>{r.origin}<br />{r.destination}</> },
    { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <span className="small">{r.status.split(' (')[0]}{r.status.includes(' (') && <><br />({r.status.split(' (').slice(1).join(' (')}</>}</span> },
    { key: 'agency', header: 'Issuing agency', sortKey: 'agency', render: (r) => <span className="small">{r.issuingAgency}</span> },
    { key: 'dir', header: 'OUT/IN', sortKey: 'dir', render: (r) => r.direction },
  ]

  const tableFooter = (
    <div className="pl-foot">
      <table className="tl-table pl-ssrtable">
        <thead><tr><th>SSR Code</th><th>Special Service</th><th>Number of services</th></tr></thead>
        <tbody>
          {ssrCodes.length ? ssrCodes.map((c) => <tr key={c}><td>{c}</td><td>{SSRS[c]}</td><td>{ssrCounts[c]}</td></tr>) : <tr><td colSpan={3} className="text-muted text-center">No special service requests on this flight</td></tr>}
        </tbody>
      </table>
      <div className="pl-sum">
        <div className="pl-stats">{weights.map((x) => <div key={x[0]} className="pl-srow"><span>{x[0]}</span><b>{x[1]}</b></div>)}</div>
        <div className="pl-stats">{counts.map((x) => <div key={x[0]} className={'pl-srow' + (x[0] === 'of which:' ? ' pl-sub' : '')}><span>{x[0]}</span><b>{x[1]}</b></div>)}</div>
      </div>
    </div>
  )

  return (
    <>
      <PageHeader
        icon="fa-solid fa-clipboard-user"
        title="Flight Passenger list"
        subtitle={<><Link to="/flights/list">Flight Lists</Link> / {flightTitle} · {whenTitle}</>}
        actions={
          <>
            <button type="button" className="btn-app btn-app-outline" onClick={() => window.print()}><i className="fa-solid fa-print" /> Print</button>
            <button type="button" className="btn-app btn-app-outline" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
          </>
        }
      />

      <section className="panel panel-body search-panel">
        <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
          <div className="filter-group flex-grow-1">
            <label htmlFor="pl-q">Search</label>
            <input id="pl-q" className="input-app" placeholder="Search name, PNR, ticket, passport or agency" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="d-flex gap-2">
            <button className={'btn-app ' + (mode === 'pnl' ? 'btn-app-primary' : 'btn-app-outline')} type="button" onClick={() => setMode('pnl')}><i className="fa-solid fa-check-double" /> PNL</button>
            <button className={'btn-app ' + (mode === 'leg' ? 'btn-app-primary' : 'btn-app-outline')} type="button" onClick={() => setMode('leg')}><i className="fa-solid fa-check" /> by leg</button>
          </div>
        </div>
        <div className="filter-grid">
          <div className="filter-group"><label htmlFor="pl-ssr">SSR code</label><SearchableSelect id="pl-ssr" options={SSR_OPTIONS} value={ssr} onChange={setSsr} placeholder="-- SSR code --" /></div>
          <div className="filter-group"><label htmlFor="pl-cp">Coupons statuses</label>
            <select id="pl-cp" className="input-app" value={coupon} onChange={(e) => setCoupon(e.target.value)}>{COUPONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          <div className="filter-group"><label htmlFor="pl-type">Passenger type</label>
            <select id="pl-type" className="input-app" value={type} onChange={(e) => setType(e.target.value)}><option value="">Passenger type</option>{PTYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          <div className="filter-group"><label htmlFor="plLeg">Filter per Leg</label>
            <select id="plLeg" className="input-app" value={leg} onChange={(e) => setLeg(+e.target.value)}>{m.legs.map((l) => <option key={l.index} value={l.index}>{legLabel(l)}</option>)}</select>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-4 align-items-center mt-3">
          <label className="check-row mb-0"><input type="checkbox" id="plInfo" checked={info} onChange={(e) => setInfo(e.target.checked)} /><span>Client and passenger information</span></label>
          <label className="check-row mb-0"><input type="checkbox" id="plInvalid" checked={invalid} onChange={(e) => setInvalid(e.target.checked)} /><span>Invalid connecting flight</span></label>
          <div className="ms-auto d-flex gap-2">
            <button className="btn-app btn-app-primary" type="button"><i className="fa-solid fa-magnifying-glass" /> Search</button>
            <button className="btn-app btn-app-outline" type="button" onClick={reset}><i className="fa-solid fa-rotate-left" /> Reset</button>
          </div>
        </div>
      </section>

      {mode === 'leg' ? (
        <div className="pl-list"><DataTable
          columns={columns}
          rows={list}
          rowKey={(r) => r.passengerId}
          emptyMessage="No passengers match your search."
          sort={{ key: sort.key, dir: sort.dir === 1 ? 'asc' : 'desc' }}
          onSort={(s) => setSort({ key: s.key as SortKey, dir: s.dir === 'asc' ? 1 : -1 })}
          footer={tableFooter}
        /></div>
      ) : (
        <section className="panel panel-body">
          <h2 className="panel-title"><i className="fa-solid fa-envelope-open-text" /> PNL
            <button className="btn-app btn-app-outline btn-sm-app ms-auto" type="button" onClick={copyPnl}>{copied ? <><i className="fa-solid fa-check" /> Copied</> : <><i className="fa-regular fa-copy" /> Copy</>}</button>
          </h2>
          <pre className="pl-pnl">{pnl}</pre>
        </section>
      )}
      <p className="field-hint mt-2"><span className="status-badge status-info">{list.length + (list.length === 1 ? ' passenger' : ' passengers')}</span> {flightTitle} · {whenTitle}</p>
    </>
  )
}
