import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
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

interface DdOption { value: string; label: string; kind?: 'sep' | 'line' }
const SSR_OPTIONS: DdOption[] = [
  { value: '', label: '-- SSR code --' }, { value: '', label: '-----------------', kind: 'line' }, { value: '__all', label: 'All SSR' }, { value: '', label: '- SSR List', kind: 'sep' },
  ...SSR_LIST.map(([c, d]) => ({ value: c, label: (c === 'AOXY' ? 'AOXY-' : '-' + c + '- ') + d })),
]
const COUPON_OPTIONS: DdOption[] = COUPONS.map(([value, label]) => ({ value, label }))
const TYPE_OPTIONS: DdOption[] = [{ value: '', label: 'Passenger type' }, { value: '', label: '-----------------', kind: 'line' }, ...PTYPES.map(([value, label]) => ({ value, label }))]

/** Custom drop-down that looks like the reference: cyan highlight, optional search box. */
function Dd({ options, value, onChange, withSearch }: { options: DdOption[]; value: string; onChange: (v: string) => void; withSearch?: boolean }) {
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [q, setQ] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [open])
  useEffect(() => { if (open) list.current?.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }) }, [open])
  const current = options.find((o) => !o.kind && o.value === value)
  const f = q.trim().toLowerCase()
  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (!open) {
      const r = e.currentTarget.getBoundingClientRect()
      setUp(window.innerHeight - r.bottom < 320 && r.top > window.innerHeight - r.bottom)
      setQ('')
      setTimeout(() => search.current?.focus(), 0)
    }
    setOpen(!open)
  }
  return (
    <div className="pl-dd" ref={wrap}>
      <button type="button" className="pl-ddbtn" onClick={toggle}><span>{current ? current.label : ''}</span><i className="fa-solid fa-caret-down" /></button>
      <div className={'pl-ddpanel' + (open ? ' open' : '') + (open && up ? ' up' : '')}>
        {withSearch && <input ref={search} className="pl-ddsearch" type="text" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />}
        <div className="pl-ddlist" ref={list}>
          {options.filter((o) => !f || o.label.toLowerCase().includes(f)).map((o, i) =>
            o.kind === 'line' ? <div key={i} className="pl-ddline" />
              : o.kind === 'sep' ? <div key={i} className="pl-dditem pl-ddsep">{o.label}</div>
              : <div key={i} className={'pl-dditem' + (o.value === value ? ' sel' : '')} onClick={() => { onChange(o.value); setOpen(false) }}>{o.label}</div>,
          )}
        </div>
      </div>
    </div>
  )
}

type SortKey = 'nr' | 'name' | 'cabin' | 'prbd' | 'cl' | 'web' | 'ticket' | 'seat' | 'bag' | 'pnr' | 'leg' | 'status' | 'agency' | 'dir'
const KEYS: Record<SortKey, (r: ManifestRow) => string | number> = {
  nr: (r) => r.nr, name: (r) => r.name, cabin: (r) => r.cabin, prbd: (r) => r.rbd, cl: (r) => r.fareClass, web: (r) => r.webClass, ticket: (r) => r.ticket,
  seat: (r) => seatLabel(r.seat), bag: (r) => r.baggage, pnr: (r) => r.pnr, leg: (r) => r.origin + r.destination, status: (r) => r.status, agency: (r) => r.issuingAgency, dir: (r) => r.direction,
}
const COLS: [SortKey, string | null][] = [['nr', 'Nr.'], ['name', 'Surname, First name, Weight'], ['cabin', 'Cabin code'], ['prbd', 'RBD'], ['cl', 'Cl.'], ['web', 'Web Cl.'], ['ticket', 'Ticket'], ['seat', null], ['bag', 'Baggage weight allowed'], ['pnr', 'PNR'], ['leg', 'Leg'], ['status', 'Status'], ['agency', 'Issuing agency'], ['dir', 'OUT/IN']]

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
  const clickSort = (key: SortKey, dir: 1 | -1) => setSort(sort.key === key && sort.dir === dir ? { key: 'nr', dir: 1 } : { key, dir }) // click the active arrow again to clear the sort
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

  return (
    <div id="paxView">
      <main className="pl-page">
        <div className="pl-top">
          <div className="pl-t1"><b>{flightTitle}</b><b>{whenTitle}</b></div>
          <button className="pl-btn pl-ghost" type="button" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
        </div>
        <section className="pl-filters pl-merged">
          <div className="pl-headrow">
            <div className="pl-hero"><h1><span className="pl-hico"><i className="fa-solid fa-clipboard-user" /></span> Flight Passenger list</h1></div>
            <label className={'pl-qbox' + (q ? ' has' : '')}>
              <i className="fa-solid fa-magnifying-glass" />
              <input type="text" placeholder="Search name, PNR, ticket, passport or agency" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
              <button type="button" title="Clear search" onClick={(e) => { e.preventDefault(); setQ('') }}><i className="fa-solid fa-xmark" /></button>
            </label>
            <div className="pl-modes">
              <button className={'pl-mbtn pl-pnl' + (mode === 'pnl' ? ' on' : '')} type="button" onClick={() => setMode('pnl')}><i className="fa-solid fa-check-double" /> PNL</button>
              <button className={'pl-mbtn pl-leg' + (mode === 'leg' ? ' on' : '')} type="button" onClick={() => setMode('leg')}><i className="fa-solid fa-check" /> by leg</button>
            </div>
          </div>
          <div className="pl-fgrid pl-f3">
            <div className="pl-f"><label>SSR CODE</label><Dd options={SSR_OPTIONS} value={ssr} onChange={setSsr} withSearch /></div>
            <div className="pl-f"><label>Coupons statuses</label><Dd options={COUPON_OPTIONS} value={coupon} onChange={setCoupon} /></div>
            <div className="pl-f"><label>Passenger type</label><Dd options={TYPE_OPTIONS} value={type} onChange={setType} /></div>
            <div className="pl-f"><label className="pl-lab2" htmlFor="plLeg">Filter per Leg</label>
              <select id="plLeg" className="pl-select" value={leg} onChange={(e) => setLeg(+e.target.value)}>
                {m.legs.map((l) => <option key={l.index} value={l.index}>{legLabel(l)}</option>)}
              </select>
            </div>
            <div className="pl-f"><label className="pl-lab2" htmlFor="plInfo">Client and passenger information</label><span className="pl-chk"><input type="checkbox" id="plInfo" checked={info} onChange={(e) => setInfo(e.target.checked)} /></span></div>
            <div className="pl-f"><label className="pl-lab2" htmlFor="plInvalid">Invalid connecting flight</label><span className="pl-chk"><input type="checkbox" id="plInvalid" checked={invalid} onChange={(e) => setInvalid(e.target.checked)} /></span></div>
            <div className="pl-fbtns2">
              <button className="pl-btn pl-search" type="button"><i className="fa-solid fa-magnifying-glass" /> Search</button>
              <button className="pl-btn pl-reset" type="button" onClick={reset}><i className="fa-solid fa-rotate-left" /> Reset</button>
              <button className="pl-btn pl-print" type="button" onClick={() => window.print()}><i className="fa-solid fa-print" /> Print</button>
            </div>
          </div>
        </section>

        <section className="pl-card">
          <div className="pl-tbl-title"><b>{flightTitle}</b><b>{whenTitle}</b><span className="pl-countchip">{list.length + (list.length === 1 ? ' passenger' : ' passengers')}</span></div>
          <div className="pl-scroll" style={{ display: mode === 'leg' ? '' : 'none' }}>
            <table className="pl-table">
              <thead>
                <tr>
                  {COLS.map(([k, t]) => (
                    <th key={k} className={k === 'name' ? 'pl-name-h' : undefined}>
                      {t ?? <i className="fa-solid fa-chair" />}
                      <span className="pl-sort">
                        <button className={sort.key === k && sort.dir === 1 ? 'on' : ''} title="Sort ascending (A → Z, low → high)" onClick={() => clickSort(k, 1)}>&#9662;</button>
                        <button className={sort.key === k && sort.dir === -1 ? 'on' : ''} title="Sort descending (Z → A, high → low)" onClick={() => clickSort(k, -1)}>&#9652;</button>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.length ? list.map((r) => (
                  <tr key={r.passengerId} className={r.cancelled ? 'pl-cancel' : undefined}>
                    <td className="pl-nr">{r.nr}</td>
                    <td className="pl-name">
                      <div><i className="fa-regular fa-user" /><b>{r.title}&nbsp; {r.name} {r.code} - {r.gender}</b></div>
                      <div><i className="fa-solid fa-cake-candles" />Born on: {r.dob}</div>
                      <div><i className="fa-solid fa-passport" />Passport No.:{r.passport}</div>
                      {r.connection && <div><i className="fa-solid fa-plane-departure" />{r.connection}</div>}
                      {r.ssr && <div><i className="fa-solid fa-bell-concierge" />SSR: {r.ssr}</div>}
                      {info && <div className="pl-contact"><i className="fa-solid fa-phone" />{r.contact}</div>}
                      <div className="pl-w">{r.weight} Kg</div>
                    </td>
                    <td>{r.cabin}</td><td>{r.rbd}</td><td>{r.fareClass}</td><td>{r.webClass}</td>
                    <td className="pl-tkt">{r.ticket && <>TKNE:<br />{r.ticket}</>}</td>
                    <td>{seatLabel(r.seat)}</td><td>{r.baggage}</td>
                    <td><button type="button" className="pl-pnr" title="Open this PNR" onClick={() => openPnr(r.pnr)}>{r.pnr}</button><div className="pl-gds">{r.gdsLocator || ''}</div></td>
                    <td>{r.origin}<br />{r.destination}</td>
                    <td>{r.status.split(' (')[0]}{r.status.includes(' (') && <><br />({r.status.split(' (').slice(1).join(' (')}</>}</td>
                    <td className="pl-ag">{r.issuingAgency}</td><td>{r.direction}</td>
                  </tr>
                )) : <tr><td colSpan={14} className="pl-empty"><i className="fa-regular fa-folder-open" />No passengers match your search.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="pl-pnlbox" style={{ display: mode === 'pnl' ? 'block' : 'none' }}>
            <div className="pl-pnlhead"><b>PNL</b><button className="pl-btn pl-ghost pl-sm" type="button" onClick={copyPnl}>{copied ? <><i className="fa-solid fa-check" /> Copied</> : <><i className="fa-regular fa-copy" /> Copy</>}</button></div>
            <pre>{pnl}</pre>
          </div>

          <div className="pl-foot">
            <table className="pl-ssrtable">
              <thead><tr><th>SSR Code</th><th>Special Service</th><th>Number of services</th></tr></thead>
              <tbody>
                {ssrCodes.length ? ssrCodes.map((c) => <tr key={c}><td>{c}</td><td>{SSRS[c]}</td><td>{ssrCounts[c]}</td></tr>) : <tr><td colSpan={3} className="pl-none">No special service requests on this flight</td></tr>}
              </tbody>
            </table>
            <div className="pl-sum">
              <div className="pl-stats">{weights.map((x) => <div key={x[0]} className="pl-srow"><span>{x[0]}</span><b>{x[1]}</b></div>)}</div>
              <div className="pl-stats">{counts.map((x) => <div key={x[0]} className={'pl-srow' + (x[0] === 'of which:' ? ' pl-sub' : '')}><span>{x[0]}</span><b>{x[1]}</b></div>)}</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
