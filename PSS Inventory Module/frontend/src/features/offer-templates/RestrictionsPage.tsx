import { useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { referenceApi } from '@/api/endpoints'
import type { RestrictionLogEntry, RestrictionStatus, Restrictions } from '@/api/types'
import { ConfirmModal } from '@/components/ConfirmModal'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { CITY_PAIR_WILDCARD, checkApplicability } from '@/utils/allocation'
import { useSaveRestrictions, useTemplate } from './hooks'
import { cityPairName, lc, pad2, partnerName } from './otUtils'
import './offer-templates.css'
type Kind = 'aircraft' | 'city' | 'flight' | 'partner' | 'codeshare'
type Item = { kind: Kind; index: number; name: string; status?: RestrictionStatus; sub: React.ReactNode; icon: React.ReactNode }

const META: Record<Kind, { icon: string; label: string; hasStatus: boolean; tab: string; plural: string; clear: string }> = {
  aircraft: { icon: 'fa-plane', label: 'Aircraft Type', hasStatus: true, tab: 'Aircraft Types', plural: 'aircraft types', clear: 'Clear All Aircraft Types' },
  city: { icon: 'fa-route', label: 'City Pair', hasStatus: true, tab: 'City Pairs', plural: 'city pairs', clear: 'Clear All City Pairs' },
  flight: { icon: 'fa-hashtag', label: 'Flight Number', hasStatus: false, tab: 'Flight Numbers', plural: 'flight numbers', clear: 'Clear All Flight Numbers' },
  partner: { icon: 'fa-handshake', label: 'Partner', hasStatus: true, tab: 'Partners', plural: 'partners', clear: 'Clear All Partners' },
  codeshare: { icon: 'fa-code-branch', label: 'CodeShare Type', hasStatus: true, tab: 'CodeShare Types', plural: 'codeshare types', clear: 'Clear All CodeShare Types' },
}
const STAT: Record<Kind, { color: string; bg: string; label: string }> = {
  aircraft: { bg: '#e8f0fe', color: '#1a73e8', label: 'Aircraft Types' },
  city: { bg: '#e6f4ea', color: '#0d9d58', label: 'City Pairs' },
  flight: { bg: '#e0f4f8', color: '#0891b2', label: 'Flight Numbers' },
  partner: { bg: '#fce8e6', color: '#d93025', label: 'Partners' },
  codeshare: { bg: '#ede7f6', color: '#5e35b1', label: 'CodeShare Types' },
}
const PANEL: Record<Kind, { title: string; icon: string; desc: string; search: string; addTitle: string }> = {
  aircraft: { title: 'Aircraft Types', icon: 'fa-plane', desc: 'Click an aircraft type to authorize or unauthorize it for this template.', search: 'Search aircraft...', addTitle: 'Add Aircraft Type' },
  city: { title: 'City Pairs', icon: 'fa-route', desc: 'Authorize the routes (origin to destination) this template can be sold on.', search: 'Search city pairs...', addTitle: 'Add City Pair' },
  flight: { title: 'Allowed Flight Numbers', icon: 'fa-hashtag', desc: 'Only these flight numbers are allowed for the template (no status needed).', search: 'Search flight numbers...', addTitle: 'Add Flight Number' },
  partner: { title: 'Partners', icon: 'fa-handshake', desc: 'Partner airlines this template may be combined with.', search: 'Search partners...', addTitle: 'Add Partner' },
  codeshare: { title: 'CodeShare Types', icon: 'fa-code-branch', desc: 'Code share arrangements permitted for this template.', search: 'Search codeshare types...', addTitle: 'Add CodeShare Type' },
}
const KINDS: Kind[] = ['aircraft', 'city', 'flight', 'partner', 'codeshare']
/** The prototype's aircraft dropdown, by IATA description. */
const AIRCRAFT_CHOICES: [string, string][] = [
  ['Airbus A300-600 Freighter', 'ABY'], ['Airbus A310-200 Passenger', '312'], ['Airbus A330-300', '333'], ['Airbus A380-800 Passenger', '388'], ['ATR 72-600', 'ATT'], ['Cessna 172/207', 'CN1'],
  ['DHC8-Q400', 'DH4'], ['Boeing 737-800', '738'], ['Boeing 737 MAX 8', '7M8'], ['Boeing 777-300ER', '77W'], ['Boeing 787-9 Dreamliner', '789'], ['Airbus A320neo', '32N'], ['Airbus A350-900', '359'],
]
const empty = (): Restrictions => ({ aircraftTypes: [], cityPairs: [], flightNumbers: [], flightDetails: [], partners: [], codeshareTypes: [] })

type Form = { aircraft: string; dep: string; arr: string; fn: string; fdep: string; fcon: string; farr: string; name: string; desc: string; status: RestrictionStatus }
const blankForm = (): Form => ({ aircraft: '', dep: '', arr: '', fn: '', fdep: '', fcon: '', farr: '', name: '', desc: '', status: 'authorized' })

export function RestrictionsPage() {
  const { id } = useParams()
  const q = useTemplate(id)
  if (q.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading template…</div>
  if (q.error || !q.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{q.error?.message ?? 'Template not found'} <Link to="/aircraft/offer-templates">Back to templates</Link></div>
  return <Editor templateId={q.data.id} name={q.data.name} initial={q.data.restrictions} />
}

function Editor({ templateId, name, initial }: { templateId: number; name: string; initial: Restrictions }) {
  const navigate = useNavigate()
  const save = useSaveRestrictions()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const airports = useAirportOptions()
  const [r, setR] = useState<Restrictions>({ ...empty(), ...initial, flightDetails: initial.flightDetails ?? [] })
  const [tab, setTab] = useState<Kind>(() => { try { const s = localStorage.getItem('restrictionsActiveTab') as Kind; return KINDS.includes(s) ? s : 'aircraft' } catch { return 'aircraft' } })
  const [search, setSearch] = useState<Record<Kind, string>>({ aircraft: '', city: '', flight: '', partner: '', codeshare: '' })
  const [filter, setFilter] = useState<Record<Kind, string>>({ aircraft: 'authorized', city: 'authorized', flight: 'all', partner: 'authorized', codeshare: 'authorized' })
  const [dlg, setDlg] = useState<{ type: 'add' | 'edit' | 'clear' | 'bulk'; kind: Kind; item?: Item; status?: RestrictionStatus } | null>(null)
  const [form, setForm] = useState<Form>(blankForm())
  const [err, setErr] = useState('')
  const [chk, setChk] = useState({ aircraftCode: '738', route: 'DAC-CGP', flightNumber: 'BS141' })
  const [confirmReset, setConfirmReset] = useState(false)
  const toastApi = useToast()
  const [savedAt, setSavedAt] = useState('')

  const modelName = useMemo(() => new Map((models.data ?? []).map((m) => [m.code, m.description])), [models.data])
  const airportName = (code: string) => { const a = airports.byCode.get(code); return a ? a.name?.replace(/ International Airport$/, ' Intl').replace(/ Airport$/, '') ?? code : code }
  const toast = (m: string) => (m.startsWith('Not saved') ? toastApi.error(m) : toastApi.success(m))
  const airportOpts = [{ value: CITY_PAIR_WILDCARD, label: `${CITY_PAIR_WILDCARD} - Any airport` }, ...airports.options.filter((o) => !o.disabled).map((o) => ({ value: o.value, label: `${o.value} - ${o.hint ?? ''}` }))]
  const plainAirports = airportOpts.slice(1)

  const items = (k: Kind): Item[] => {
    const meta = META[k]
    const icon = <i className={`fa-solid ${meta.icon}`} />
    if (k === 'aircraft') return r.aircraftTypes.map((a, index) => { const n = modelName.get(a.aircraftCode) ?? a.aircraftCode; const fam = /airbus/i.test(n) ? 'Airbus' : /boeing/i.test(n) ? 'Boeing' : /atr|dhc/i.test(n) ? 'Turboprop' : /cessna/i.test(n) ? 'Light aircraft' : 'Aircraft'; return { kind: k, index, name: n, status: a.status, sub: <span>{fam}</span>, icon } })
    if (k === 'city') return r.cityPairs.map((c, index) => ({ kind: k, index, name: cityPairName(c), status: c.status, sub: <><span>{airportName(c.origin)}</span><i className="fa-solid fa-arrow-right route-arrow" /><span>{airportName(c.destination)}</span></>, icon }))
    if (k === 'flight') return (r.flightDetails ?? []).map((f, index) => ({ kind: k, index, name: `${f.flightNumber} - ${[f.departure, f.connecting, f.arrival].filter(Boolean).join('-')}`, sub: <>{[f.departure, f.connecting, f.arrival].filter(Boolean).map((c, i) => <span key={i}>{i > 0 && <i className="fa-solid fa-arrow-right route-arrow" />}<span className="route-pill" title={airportName(c)}>{c}</span></span>)}</>, icon }))
    if (k === 'partner') return r.partners.map((p, index) => ({ kind: k, index, name: partnerName(p), status: p.status, sub: <span>Code {p.airlineCode}</span>, icon: p.airlineCode }))
    return r.codeshareTypes.map((c, index) => { const n = c.type; const role = /marketing/i.test(n) ? 'Marketing carrier' : /operating/i.test(n) ? 'Operating carrier' : /wet/i.test(n) ? 'Wet lease' : 'Code share'; const mode = /block/i.test(n) ? 'Block seat' : /free/i.test(n) ? 'Free flow' : ''; return { kind: k, index, name: n, status: c.status, sub: <><span>{role}</span>{mode && <span>· {mode}</span>}</>, icon } })
  }
  const lists = { aircraft: items('aircraft'), city: items('city'), flight: items('flight'), partner: items('partner'), codeshare: items('codeshare') }
  const visible = (k: Kind) => lists[k].filter((i) => (!search[k].trim() || lc(i.name).includes(lc(search[k].trim()))) && (filter[k] === 'all' || !i.status || i.status === filter[k]))

  const persist = (next: Restrictions, action: RestrictionLogEntry['action'], description: string, message?: string) => {
    const prev = r
    setR(next)
    save.mutate({ id: templateId, restrictions: next, log: { action, description } }, {
      onSuccess: (t) => { setR({ ...empty(), ...t.restrictions, flightDetails: t.restrictions.flightDetails ?? [] }); setSavedAt(`${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`); if (message) toast(message) },
      onError: (e) => { setR(prev); toast(`Not saved: ${e.message}`) },
    })
  }

  const setStatus = (item: Item, status: RestrictionStatus) => {
    const n = structuredClone(r)
    if (item.kind === 'aircraft') n.aircraftTypes[item.index].status = status
    if (item.kind === 'city') n.cityPairs[item.index].status = status
    if (item.kind === 'partner') n.partners[item.index].status = status
    if (item.kind === 'codeshare') n.codeshareTypes[item.index].status = status
    return n
  }
  const toggle = (item: Item) => {
    const s: RestrictionStatus = item.status === 'authorized' ? 'unauthorized' : 'authorized'
    persist(setStatus(item, s), 'RESTRICTION', `"${item.name}" set to ${s === 'authorized' ? 'Authorized' : 'Unauthorized'}`, `"${item.name}" status updated to ${s === 'authorized' ? 'Authorized' : 'Unauthorized'}`)
  }

  const closeDlg = () => { setDlg(null); setErr('') }
  const openAdd = (k: Kind) => { setForm(blankForm()); setErr(''); setDlg({ type: 'add', kind: k }) }
  const openEdit = (item: Item) => {
    const f = blankForm()
    f.status = item.status ?? 'authorized'
    if (item.kind === 'aircraft') f.aircraft = r.aircraftTypes[item.index].aircraftCode
    if (item.kind === 'city') { f.dep = r.cityPairs[item.index].origin; f.arr = r.cityPairs[item.index].destination }
    if (item.kind === 'flight') { const d = r.flightDetails![item.index]; f.fn = d.flightNumber; f.fdep = d.departure; f.fcon = d.connecting; f.farr = d.arrival }
    if (item.kind === 'partner') { f.name = partnerName(r.partners[item.index]); f.desc = r.partners[item.index].description ?? '' }
    if (item.kind === 'codeshare') { f.name = r.codeshareTypes[item.index].type; f.desc = r.codeshareTypes[item.index].description ?? '' }
    setForm(f); setErr(''); setDlg({ type: 'edit', kind: item.kind, item })
  }

  /** Applies the form to a copy of the restrictions; returns an error message or the new state. */
  const applyForm = (kind: Kind, index: number | null): { error: string } | { next: Restrictions; label: string } => {
    const n = structuredClone(r)
    const put = <T,>(arr: T[], v: T) => { if (index === null) arr.push(v); else arr[index] = v }
    const dup = (names: string[], nm: string) => names.some((x, i) => i !== index && lc(x) === lc(nm))
    if (kind === 'aircraft') {
      if (!form.aircraft) return { error: 'Please select an aircraft type' }
      if (r.aircraftTypes.some((a, i) => i !== index && a.aircraftCode === form.aircraft)) return { error: 'This item already exists in the list' }
      put(n.aircraftTypes, { aircraftCode: form.aircraft, status: form.status })
      return { next: n, label: modelName.get(form.aircraft) ?? form.aircraft }
    }
    if (kind === 'city') {
      if (!form.dep) return { error: 'Please select departure airport' }
      if (!form.arr) return { error: 'Please select arrival airport' }
      if (form.dep === form.arr) return { error: 'Departure and arrival airports cannot be the same' }
      const prevConn = index === null ? null : r.cityPairs[index].connection
      const nm = `${form.dep} → ${form.arr}`
      if (dup(r.cityPairs.map((c) => `${c.origin} → ${c.destination}`), nm)) return { error: 'This item already exists in the list' }
      put(n.cityPairs, { origin: form.dep, connection: prevConn, destination: form.arr, status: form.status })
      return { next: n, label: nm }
    }
    if (kind === 'flight') {
      const fn = form.fn.trim()
      if (!fn) return { error: 'Please enter flight number' }
      if (!form.fdep) return { error: 'Please select departure airport' }
      if (!form.farr) return { error: 'Please select arrival airport' }
      if (form.fdep === form.farr) return { error: 'Departure and arrival airports cannot be the same' }
      if (form.fcon && (form.fcon === form.fdep || form.fcon === form.farr)) return { error: 'Connecting airport must be different from departure and arrival airports' }
      if (!/^[A-Za-z0-9]{2}\s*\d{1,4}[A-Za-z]?$/.test(fn)) return { error: `${fn} isn’t a valid flight number (e.g. BS321)` }
      const label = `${fn} - ${[form.fdep, form.fcon, form.farr].filter(Boolean).join('-')}`
      if (dup((r.flightDetails ?? []).map((d) => `${d.flightNumber} - ${[d.departure, d.connecting, d.arrival].filter(Boolean).join('-')}`), label)) return { error: 'This item already exists in the list' }
      put(n.flightDetails!, { flightNumber: fn.toUpperCase().replace(/\s+/g, ''), departure: form.fdep, connecting: form.fcon, arrival: form.farr })
      n.flightNumbers = [...new Set(n.flightDetails!.map((d) => d.flightNumber))]
      return { next: n, label }
    }
    if (kind === 'partner') {
      const nm = form.name.trim()
      if (!nm) return { error: 'Please enter a name' }
      const m = nm.match(/^\s*([A-Za-z0-9]{2,3})\s*-\s*(.+)$/)
      if (!m) return { error: 'Enter the partner as "XX - Airline name" (e.g. QR - Qatar Airways)' }
      if (dup(r.partners.map(partnerName), `${m[1].toUpperCase()} - ${m[2].trim()}`)) return { error: 'This item already exists in the list' }
      put(n.partners, { airlineCode: m[1].toUpperCase(), name: m[2].trim(), status: form.status, description: form.desc.trim() })
      return { next: n, label: nm }
    }
    const nm = form.name.trim()
    if (!nm) return { error: 'Please enter a name' }
    if (dup(r.codeshareTypes.map((c) => c.type), nm)) return { error: 'This item already exists in the list' }
    put(n.codeshareTypes, { type: nm, status: form.status, description: form.desc.trim() })
    return { next: n, label: nm }
  }
  const submitForm = () => {
    if (!dlg) return
    const out = applyForm(dlg.kind, dlg.type === 'edit' ? dlg.item!.index : null)
    if ('error' in out) { setErr(out.error); return }
    const adding = dlg.type === 'add'
    persist(out.next, adding ? 'RESTRICTION' : 'MODIFIED', adding ? `Added ${dlg.kind} restriction "${out.label}"` : `Updated ${dlg.kind} restriction to "${out.label}"`, `"${out.label}" has been ${adding ? 'added' : 'updated'} successfully!`)
    closeDlg()
  }
  const clearAll = (k: Kind) => {
    const n = structuredClone(r)
    if (k === 'aircraft') n.aircraftTypes = []
    if (k === 'city') n.cityPairs = []
    if (k === 'flight') { n.flightDetails = []; n.flightNumbers = [] }
    if (k === 'partner') n.partners = []
    if (k === 'codeshare') n.codeshareTypes = []
    persist(n, 'RESTRICTION', `Cleared all ${k} restrictions`, `All ${k} items have been deleted.`)
    closeDlg()
  }
  const targetsOf = (k: Kind, status: RestrictionStatus) => visible(k).filter((i) => i.status && i.status !== status)
  const bulk = (k: Kind, status: RestrictionStatus) => {
    const targets = targetsOf(k, status)
    let n = structuredClone(r)
    targets.forEach((t) => { n = ((): Restrictions => { const c = n; if (k === 'aircraft') c.aircraftTypes[t.index].status = status; if (k === 'city') c.cityPairs[t.index].status = status; if (k === 'partner') c.partners[t.index].status = status; if (k === 'codeshare') c.codeshareTypes[t.index].status = status; return c })() })
    persist(n, 'RESTRICTION', `${targets.length} ${META[k].label.toLowerCase()} items set to ${status === 'authorized' ? 'Authorized' : 'Unauthorized'}`, `${targets.length} item${targets.length === 1 ? '' : 's'} set to ${status === 'authorized' ? 'Authorized' : 'Unauthorized'}`)
    closeDlg()
  }
  const startBulk = (k: Kind, status: RestrictionStatus) => {
    if (!targetsOf(k, status).length) { toast(`Nothing to change - all shown items are already ${status}.`); return }
    setDlg({ type: 'bulk', kind: k, status })
  }
  const resetPage = () => {
    const code = (d: string, fb: string) => (models.data ?? []).find((m) => m.description === d)?.code ?? fb
    const A = (n: string, s: RestrictionStatus) => { const c = AIRCRAFT_CHOICES.find((x) => x[0] === n)![1]; return { aircraftCode: code(n, c), status: s } }
    const C = (o: string, d: string, s: RestrictionStatus) => ({ origin: o, connection: null, destination: d, status: s })
    const F = (fn: string, d: string, c: string, a: string) => ({ flightNumber: fn, departure: d, connecting: c, arrival: a })
    const P = (c: string, n: string, s: RestrictionStatus) => ({ airlineCode: c, name: n, status: s })
    const def: Restrictions = {
      aircraftTypes: [A('Airbus A300-600 Freighter', 'unauthorized'), A('Airbus A310-200 Passenger', 'authorized'), A('Airbus A330-300', 'authorized'), A('Airbus A380-800 Passenger', 'authorized'), A('ATR 72-600', 'authorized'), A('Cessna 172/207', 'unauthorized'), A('DHC8-Q400', 'authorized'), A('Boeing 737-800', 'authorized'), A('Boeing 777-300ER', 'authorized'), A('Boeing 787-9 Dreamliner', 'authorized'), A('Boeing 737 MAX 8', 'authorized')],
      cityPairs: [C('DAC', 'CGP', 'authorized'), C('DAC', 'MCT', 'authorized'), C('CGP', 'MCT', 'authorized'), C('DAC', 'DXB', 'authorized'), C('CGP', 'DXB', 'authorized'), C('DAC', 'KUL', 'authorized'), C('DAC', 'SIN', 'authorized'), C('DAC', 'BKK', 'authorized'), C('CGP', 'KUL', 'unauthorized')],
      flightDetails: [F('BS321', 'DAC', 'CGP', 'MCT'), F('BS322', 'MCT', 'CGP', 'DAC'), F('BS501', 'DAC', '', 'DXB'), F('BS502', 'DXB', '', 'DAC'), F('BS601', 'DAC', '', 'KUL'), F('BS602', 'KUL', '', 'DAC')],
      flightNumbers: ['BS321', 'BS322', 'BS501', 'BS502', 'BS601', 'BS602'],
      partners: [P('QR', 'Qatar Airways', 'authorized'), P('EK', 'Emirates', 'authorized'), P('GF', 'Gulf Air', 'unauthorized'), P('SV', 'Saudia', 'authorized'), P('TK', 'Turkish Airlines', 'authorized'), P('AA', 'American Airlines', 'authorized'), P('SQ', 'Singapore Airlines', 'authorized'), P('MH', 'Malaysia Airlines', 'authorized'), P('WY', 'Oman Air', 'authorized'), P('KU', 'Kuwait Airways', 'unauthorized')],
      codeshareTypes: [['Code share marketing block seat', 'authorized'], ['Code share marketing free flow', 'authorized'], ['Code share operating block seat', 'authorized'], ['Code share operating free flow', 'authorized'], ['Wet Lease', 'unauthorized']].map(([type, status]) => ({ type, status: status as RestrictionStatus })),
    }
    persist(def, 'MODIFIED', 'Restrictions reset to defaults', 'Defaults reloaded.')
  }

  const counts = (k: Kind) => { const l = lists[k]; return { auth: l.filter((i) => i.status === 'authorized').length, un: l.filter((i) => i.status === 'unauthorized').length, all: l.length } }
  const emptyText = (k: Kind, shown: number) => (lists[k].length === 0 ? 'Nothing here yet. Use "Add" to create the first item.' : search[k].trim() ? 'No items match your search.' : `No ${filter[k]} items.`) && shown === 0
  const empText = (k: Kind) => (lists[k].length === 0 ? 'Nothing here yet. Use "Add" to create the first item.' : search[k].trim() ? 'No items match your search.' : `No ${filter[k]} items.`)
  const showTab = (k: Kind) => { setTab(k); try { localStorage.setItem('restrictionsActiveTab', k) } catch { /* ignore */ } }

  const airportSelect = (value: string, onChange: (v: string) => void, placeholder: string, opts = airportOpts, none?: string) => (
    <select className="input-app" value={value} onChange={(e) => { onChange(e.target.value); setErr('') }}>
      <option value="">{none ?? placeholder}</option>
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
  const field = (label: string, control: React.ReactNode) => <div className="field"><label>{label}</label>{control}</div>
  const formBody = (kind: Kind, edit: boolean) => (
    <>
      {kind === 'aircraft' && field('Aircraft Type', (
        <select className="input-app" value={form.aircraft} onChange={(e) => { setForm({ ...form, aircraft: e.target.value }); setErr('') }}>
          <option value="">Select Aircraft Type</option>
          {AIRCRAFT_CHOICES.map(([n, c]) => { const code = (models.data ?? []).find((m) => m.description === n)?.code ?? c; const taken = r.aircraftTypes.some((a, i) => a.aircraftCode === code && !(edit && dlg?.item?.index === i)); return !taken && <option key={n} value={code}>{n}</option> })}
        </select>
      ))}
      {kind === 'city' && (
        <>
          {field('Departure Airport', airportSelect(form.dep, (v) => setForm({ ...form, dep: v }), 'Select Departure Airport'))}
          {field('Arrival Airport', airportSelect(form.arr, (v) => setForm({ ...form, arr: v }), 'Select Arrival Airport'))}
        </>
      )}
      {kind === 'flight' && (
        <>
          {field('Flight Number', <input type="text" className="input-app" placeholder="Enter flight number (e.g., BS321)" value={form.fn} onChange={(e) => { setForm({ ...form, fn: e.target.value }); setErr('') }} />)}
          {field('Departure Airport', airportSelect(form.fdep, (v) => setForm({ ...form, fdep: v }), 'Select Departure Airport', plainAirports))}
          {field('Connecting Airport (Optional)', airportSelect(form.fcon, (v) => setForm({ ...form, fcon: v }), '', plainAirports, 'None (Direct Flight)'))}
          {field('Arrival Airport', airportSelect(form.farr, (v) => setForm({ ...form, farr: v }), 'Select Arrival Airport', plainAirports))}
        </>
      )}
      {(kind === 'partner' || kind === 'codeshare') && field(kind === 'partner' ? (edit ? 'Name' : 'Partner Name') : edit ? 'Name' : 'CodeShare Type', (
        <input type="text" className="input-app" placeholder={kind === 'partner' ? 'Enter partner name (e.g., QR - Qatar Airways)' : 'Enter codeshare type name'} value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setErr('') }} />
      ))}
      {META[kind].hasStatus && field('Status', (
        <div className="d-flex gap-3">
          {(['authorized', 'unauthorized'] as const).map((s) => (
            <label key={s} className="d-inline-flex align-items-center gap-2" style={{ fontWeight: 400 }}>
              <input type="radio" name={`itemStatus${edit ? 'E' : 'A'}`} checked={form.status === s} onChange={() => setForm({ ...form, status: s })} /> {s === 'authorized' ? 'Authorized' : 'Unauthorized'}
            </label>
          ))}
        </div>
      ))}
      {(kind === 'partner' || kind === 'codeshare') && field('Description (Optional)', <textarea className="input-app" rows={2} placeholder="Enter description" value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} />)}
      {err && <div className="field-error"><i className="fa-solid fa-circle-exclamation" /> {err}</div>}
    </>
  )

  const bulkTargets = dlg?.type === 'bulk' ? targetsOf(dlg.kind, dlg.status!) : []
  const bulkAll = dlg?.type === 'bulk' ? lists[dlg.kind] : []
  void emptyText

  const check = checkApplicability(r, { aircraftCode: chk.aircraftCode.toUpperCase(), route: chk.route.toUpperCase().split('-').filter(Boolean), flightNumber: chk.flightNumber.toUpperCase().replace(/\s/g, '') })

  return (
    <>
      <PageHeader
        icon="fa-solid fa-ban"
        title="Offer Restrictions"
        subtitle={<><Link to="/aircraft/offer-templates">Offer Templates</Link> / {templateId} {name} · <Link to={`/aircraft/offer-templates/${templateId}/settings`}>Settings</Link> · <Link to={`/aircraft/offer-templates/${templateId}/restrictions-log`}>Restrictions Log</Link> · <span className="unsaved"><i className="fa-solid fa-circle-check" /> All changes saved{savedAt ? ` · ${savedAt}` : ''}</span></>}
        actions={
          <>
            <button className="btn-app btn-app-outline" onClick={() => navigate('/aircraft/offer-templates')}><i className="fa-solid fa-arrow-left" /> Back to Template</button>
            <button className="btn-app btn-app-outline" onClick={() => setConfirmReset(true)}><i className="fa-solid fa-rotate-left" /> Reset</button>
            <button className="btn-app btn-app-primary" disabled={save.isPending} onClick={() => persist(r, 'MODIFIED', 'Restrictions saved', 'All changes have been saved successfully!')}>{save.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-floppy-disk" />} Save Changes</button>
          </>
        }
      />

      <section className="panel panel-body mb-3">
        <h2 className="panel-title"><i className="fa-solid fa-magnifying-glass-chart" /> Check a flight <span className="panel-title-meta">uses the current rules below</span></h2>
        <div className="toolbar">
          <div className="filter-group"><label htmlFor="ck-ac">Aircraft type</label><input id="ck-ac" className="input-app" value={chk.aircraftCode} onChange={(e) => setChk({ ...chk, aircraftCode: e.target.value })} placeholder="738" /></div>
          <div className="filter-group"><label htmlFor="ck-route">Route</label><input id="ck-route" className="input-app" value={chk.route} onChange={(e) => setChk({ ...chk, route: e.target.value })} placeholder="DAC-CGP-MCT" /></div>
          <div className="filter-group"><label htmlFor="ck-fn">Flight</label><input id="ck-fn" className="input-app" value={chk.flightNumber} onChange={(e) => setChk({ ...chk, flightNumber: e.target.value })} placeholder="BS321" /></div>
          <div className={`check-panel grow ${check.applies ? 'text-success' : 'text-danger'}`} role="status">
            {check.applies ? <><i className="fa-solid fa-circle-check me-2" />This template can be applied.</> : <><i className="fa-solid fa-circle-xmark me-2" />Not applicable: {check.reasons.join('; ')}</>}
          </div>
        </div>
      </section>

      <section className="panel panel-body mb-3">
        <div className="restr-stats">
          {KINDS.map((k) => (
            <button key={k} type="button" className={`restr-stat${tab === k ? ' active' : ''}`} title={META[k].hasStatus ? `${counts(k).auth} authorized, ${counts(k).un} unauthorized` : `${counts(k).all} allowed flights`} onClick={() => showTab(k)}>
              <i className={`fa-solid ${META[k].icon}`} style={{ color: STAT[k].color, backgroundColor: STAT[k].bg }} />
              <span><span className="restr-stat-label">{STAT[k].label}</span><b>{counts(k).all}</b></span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="tl-tabs" role="tablist" style={{ padding: '0 14px', paddingTop: 10 }}>
          {KINDS.map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`tl-tab${tab === k ? ' active' : ''}`} onClick={() => showTab(k)}>{META[k].tab}<span className="tl-count">{counts(k).all}</span></button>)}
        </div>
        {(() => {
          const k = tab
          const p = PANEL[k], shown = visible(k), c = counts(k)
          return (
            <div className="panel-body" role="tabpanel">
              <h2 className="panel-title"><i className={`fa-solid ${p.icon}`} /> {p.title}</h2>
              <p className="restr-rule">{p.desc}</p>
              <div className="toolbar mb-2">
                <div className="filter-group grow"><label htmlFor="restr-search">Search</label><input id="restr-search" type="text" className="input-app" placeholder={p.search} value={search[k]} onChange={(e) => setSearch({ ...search, [k]: e.target.value })} /></div>
                {META[k].hasStatus && (
                  <div className="filter-group">
                    <label htmlFor="restr-filter">Show</label>
                    <select id="restr-filter" className="input-app" value={filter[k]} onChange={(e) => setFilter({ ...filter, [k]: e.target.value })}>
                      <option value="authorized">Authorized ({c.auth})</option>
                      <option value="unauthorized">Unauthorized ({c.un})</option>
                      <option value="all">All ({c.all})</option>
                    </select>
                  </div>
                )}
                <div className="d-flex gap-2 flex-wrap ms-auto align-items-end">
                  {META[k].hasStatus && (
                    <>
                      <button type="button" className="btn-app btn-app-outline" title="Authorize every item currently shown" onClick={() => startBulk(k, 'authorized')}><i className="fa-solid fa-check-double" /> Authorize all</button>
                      <button type="button" className="btn-app btn-app-outline" title="Unauthorize every item currently shown" onClick={() => startBulk(k, 'unauthorized')}><i className="fa-solid fa-ban" /> Unauthorize all</button>
                    </>
                  )}
                  <button type="button" className="btn-app btn-app-primary" title={p.addTitle} onClick={() => openAdd(k)}><i className="fa-solid fa-plus" /> Add</button>
                  <button type="button" className="btn-app btn-app-outline" title="Clear All" onClick={() => setDlg({ type: 'clear', kind: k })}><i className="fa-solid fa-trash-can" /> Clear all</button>
                </div>
              </div>
              <div className="restr-list">
                {shown.map((it) => (
                  <div key={`${k}-${it.index}`} className={`restr-item${it.status === 'unauthorized' ? ' blocked' : ''}`}>
                    <span className="restr-icon">{it.icon}</span>
                    <div className="grow">
                      <strong>{k === 'flight' ? r.flightDetails![it.index].flightNumber : k === 'partner' ? r.partners[it.index].name || it.name : it.name}</strong>
                      <div className="small text-muted restr-sub">{it.sub}</div>
                    </div>
                    {it.status && (
                      <button type="button" className={`status-switch ${it.status}`} title="Click to toggle" onClick={() => toggle(it)}>
                        <i className={`fa-solid ${it.status === 'authorized' ? 'fa-check' : 'fa-ban'} me-1`} />{it.status === 'authorized' ? 'Authorized' : 'Unauthorized'}
                      </button>
                    )}
                    <button type="button" className="action-btn action-btn-edit" title={`Edit ${META[k].label}`} aria-label={`Edit ${META[k].label}`} onClick={() => openEdit(it)}><i className="fa-solid fa-pencil" /></button>
                  </div>
                ))}
                {shown.length === 0 && <div className="table-empty"><i className="fa-regular fa-folder-open" />{empText(k)}</div>}
              </div>
            </div>
          )
        })()}
      </section>

      <Modal show={!!dlg && (dlg.type === 'add' || dlg.type === 'edit')} onHide={closeDlg} centered backdrop="static">
        {dlg && (dlg.type === 'add' || dlg.type === 'edit') && (
          <form onSubmit={(e) => { e.preventDefault(); submitForm() }}>
            <Modal.Header closeButton><Modal.Title as="h5">{dlg.type === 'add' ? `Add New ${META[dlg.kind].label}` : `Edit ${META[dlg.kind].label}`}</Modal.Title></Modal.Header>
            <Modal.Body>{formBody(dlg.kind, dlg.type === 'edit')}</Modal.Body>
            <Modal.Footer>
              <button type="button" className="btn-app btn-app-outline" onClick={closeDlg}>Cancel</button>
              <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>{dlg.type === 'add' ? 'Add Item' : 'Save Changes'}</button>
            </Modal.Footer>
          </form>
        )}
      </Modal>

      <ConfirmModal show={dlg?.type === 'clear'} title={dlg ? META[dlg.kind].clear : ''} confirmLabel="Delete" variant="danger" onCancel={closeDlg} onConfirm={() => dlg && clearAll(dlg.kind)}>
        {dlg && <p className="mb-0">Are you sure you want to delete all <strong>{lists[dlg.kind].length} {META[dlg.kind].plural}</strong>? This will remove all {META[dlg.kind].plural} from this template and cannot be undone.</p>}
      </ConfirmModal>

      <ConfirmModal show={confirmReset} title="Reset restrictions" confirmLabel="Reset" variant="danger" onCancel={() => setConfirmReset(false)} onConfirm={() => { setConfirmReset(false); resetPage() }}>
        <p className="mb-0">Are you sure you want to reset the page? This will reload the default data and all unsaved changes will be lost.</p>
      </ConfirmModal>

      <ConfirmModal
        show={dlg?.type === 'bulk'}
        title={dlg?.status === 'authorized' ? 'Authorize all shown items?' : 'Unauthorize all shown items?'}
        confirmLabel={dlg?.status === 'authorized' ? 'Yes, authorize' : 'Yes, unauthorize'}
        onCancel={closeDlg}
        onConfirm={() => dlg && bulk(dlg.kind, dlg.status!)}
      >
        {dlg?.type === 'bulk' && (() => {
          const good = dlg.status === 'authorized', k = dlg.kind
          const authNow = bulkAll.filter((c) => c.status === 'authorized').length
          const filt = [filter[k] !== 'all' ? `Status: ${filter[k] === 'authorized' ? 'Authorized' : 'Unauthorized'}` : '', search[k].trim() ? `Search: "${search[k].trim()}"` : ''].filter(Boolean).join(' · ') || 'None (all items)'
          const rows: [string, string][] = [['Section', META[k].tab], ['Template', `${name} (#${templateId})`], ['Active filters', filt], ['Items shown', `${visible(k).length} of ${bulkAll.length}`], ['Authorized now', `${authNow} of ${bulkAll.length}`], ['Will become', `${good ? authNow + bulkTargets.length : authNow - bulkTargets.length} authorized`]]
          return (
            <>
              <p><strong>{bulkTargets.length}</strong> item{bulkTargets.length === 1 ? '' : 's'} will be set to {good ? 'Authorized' : 'Unauthorized'}.</p>
              <dl className="restr-info">{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
              <div className="small text-muted mb-1">Items that will change</div>
              <div className="code-chips">{bulkTargets.slice(0, 8).map((t) => <span key={t.index} className="code-chip" style={{ paddingRight: 8 }}>{t.name}</span>)}{bulkTargets.length > 8 && <span className="code-chip" style={{ paddingRight: 8 }}>+ {bulkTargets.length - 8} more</span>}</div>
              <p className="small text-muted mt-3 mb-0"><i className="fa-solid fa-circle-info" /> The change is saved right away and added to the Restrictions Log. You can reverse it with the opposite action.</p>
            </>
          )
        })()}
      </ConfirmModal>
    </>
  )
}
