import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { referenceApi } from '@/api/endpoints'
import type { RestrictionLogEntry, RestrictionStatus, Restrictions } from '@/api/types'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { CITY_PAIR_WILDCARD } from '@/utils/allocation'
import { useSaveRestrictions, useTemplate } from './hooks'
import { cityPairName, lc, pad2, partnerName } from './otUtils'
import './ot-common.css'
import './ot-restrictions.css'
import './ot-overrides.css'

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
  const [note, setNote] = useState('')
  const [savedAt, setSavedAt] = useState('')

  const modelName = useMemo(() => new Map((models.data ?? []).map((m) => [m.code, m.description])), [models.data])
  const airportName = (code: string) => { const a = airports.byCode.get(code); return a ? a.name?.replace(/ International Airport$/, ' Intl').replace(/ Airport$/, '') ?? code : code }
  const toast = (m: string) => { setNote(m); setTimeout(() => setNote(''), 3000) }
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
    if (!window.confirm('Are you sure you want to reset the page? This will reload the default data and all unsaved changes will be lost.')) return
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
    <select className="form-select" value={value} onChange={(e) => { onChange(e.target.value); setErr('') }}>
      <option value="">{none ?? placeholder}</option>
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
  const formBody = (kind: Kind, edit: boolean) => (
    <>
      <div className="form-group">
        <label className="form-label">{kind === 'aircraft' ? 'Aircraft Type' : kind === 'city' ? 'City Pair' : kind === 'flight' ? 'Flight Number Details' : kind === 'partner' ? (edit ? 'Name' : 'Partner Name') : edit ? 'Name' : 'CodeShare Type'}</label>
        {kind === 'aircraft' && (
          <select className="form-select" value={form.aircraft} onChange={(e) => { setForm({ ...form, aircraft: e.target.value }); setErr('') }}>
            <option value="">Select Aircraft Type</option>
            {AIRCRAFT_CHOICES.map(([n, c]) => { const code = (models.data ?? []).find((m) => m.description === n)?.code ?? c; const taken = r.aircraftTypes.some((a, i) => a.aircraftCode === code && !(edit && dlg?.item?.index === i)); return !taken && <option key={n} value={code}>{n}</option> })}
          </select>
        )}
        {kind === 'city' && (
          <div>
            <div className="form-group"><label className="form-label">Departure Airport</label>{airportSelect(form.dep, (v) => setForm({ ...form, dep: v }), 'Select Departure Airport')}</div>
            <div className="form-group"><label className="form-label">Arrival Airport</label>{airportSelect(form.arr, (v) => setForm({ ...form, arr: v }), 'Select Arrival Airport')}</div>
          </div>
        )}
        {kind === 'flight' && (
          <div>
            <div className="form-group"><label className="form-label">Flight Number</label><input type="text" className="form-input" placeholder="Enter flight number (e.g., BS321)" value={form.fn} onChange={(e) => { setForm({ ...form, fn: e.target.value }); setErr('') }} /></div>
            <div className="form-group"><label className="form-label">Departure Airport</label>{airportSelect(form.fdep, (v) => setForm({ ...form, fdep: v }), 'Select Departure Airport', plainAirports)}</div>
            <div className="form-group"><label className="form-label">Connecting Airport (Optional)</label>{airportSelect(form.fcon, (v) => setForm({ ...form, fcon: v }), '', plainAirports, 'None (Direct Flight)')}</div>
            <div className="form-group"><label className="form-label">Arrival Airport</label>{airportSelect(form.farr, (v) => setForm({ ...form, farr: v }), 'Select Arrival Airport', plainAirports)}</div>
          </div>
        )}
        {(kind === 'partner' || kind === 'codeshare') && (
          <input type="text" className="form-input" placeholder={kind === 'partner' ? 'Enter partner name (e.g., QR - Qatar Airways)' : 'Enter codeshare type name'} value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setErr('') }} />
        )}
      </div>
      {META[kind].hasStatus && (
        <div className="form-group">
          <label className="form-label">Status</label>
          <div className="radio-group">
            {(['authorized', 'unauthorized'] as const).map((s) => (
              <div key={s} className={`status-radio ${s}`}>
                <input type="radio" id={`st-${edit ? 'e' : 'a'}-${s}`} name={`itemStatus${edit ? 'E' : 'A'}`} checked={form.status === s} onChange={() => setForm({ ...form, status: s })} />
                <label className="radio-label" htmlFor={`st-${edit ? 'e' : 'a'}-${s}`}>{s === 'authorized' ? 'Authorized' : 'Unauthorized'}</label>
              </div>
            ))}
          </div>
        </div>
      )}
      {(kind === 'partner' || kind === 'codeshare') && (
        <div className="form-group"><label className="form-label">Description (Optional)</label><textarea className="form-textarea" placeholder="Enter description" value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} /></div>
      )}
      {err && <div className="form-error shake"><i className="fa-solid fa-circle-exclamation" /><span>{err}</span></div>}
    </>
  )

  const bulkTargets = dlg?.type === 'bulk' ? targetsOf(dlg.kind, dlg.status!) : []
  const bulkAll = dlg?.type === 'bulk' ? lists[dlg.kind] : []
  void emptyText

  return (
    <div className="ot-page ot-restrictions">
      <div className="ot-inner">
        <div className="rs-page">
          <section className="rs-hero">
            <div className="rs-hero-left">
              <div className="rs-hero-icon"><i className="fa-solid fa-file-contract" /></div>
              <div>
                <div className="rs-eyebrow">Offer Template Restrictions</div>
                <h1 className="rs-title">{name} Restrictions</h1>
                <div className="rs-meta">
                  <span className="rs-chip"><i className="fa-solid fa-hashtag" /> Template {templateId}</span>
                  <span className="rs-save-state"><i className="fa-solid fa-circle-check" /> All changes saved{savedAt ? ` · ${savedAt}` : ''}</span>
                </div>
              </div>
            </div>
            <div className="rs-actions action-buttons">
              <button className="rs-btn rs-btn-ghost" onClick={() => navigate('/aircraft/offer-templates')}><i className="fa-solid fa-arrow-left" />Back to Template</button>
              <button className="rs-btn rs-btn-warn" onClick={resetPage}><i className="fa-solid fa-rotate-left" />Reset</button>
              <button className="rs-btn rs-btn-save" disabled={save.isPending} onClick={() => persist(r, 'MODIFIED', 'Restrictions saved', 'All changes have been saved successfully!')}><i className="fa-solid fa-floppy-disk" />Save Changes</button>
            </div>
          </section>

          <section className="rs-overview quick-stats">
            {KINDS.map((k) => (
              <button key={k} type="button" className={`rs-stat${k === 'flight' ? ' no-status' : ''}${tab === k ? ' active' : ''}`} title={META[k].hasStatus ? `${counts(k).auth} authorized, ${counts(k).un} unauthorized` : `${counts(k).all} allowed flights`} onClick={() => showTab(k)}>
                <div className="rs-stat-top"><div className="rs-stat-icon" style={{ backgroundColor: STAT[k].bg, color: STAT[k].color }}><i className={`fa-solid ${META[k].icon}`} /></div><div><div className="rs-stat-label">{STAT[k].label}</div><div className="rs-stat-value">{counts(k).all}</div></div></div>
              </button>
            ))}
          </section>

          <section className="rs-workspace">
            <div className="rs-tabs" role="tablist">
              {KINDS.map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`rs-tab${tab === k ? ' active' : ''}`} onClick={() => showTab(k)}>{META[k].tab}</button>)}
            </div>
            {KINDS.map((k) => {
              const p = PANEL[k], shown = visible(k), c = counts(k)
              return (
                <div key={k} className={`rs-panel${tab === k ? ' active' : ''}`} role="tabpanel">
                  <div className="rs-panel-head"><div><h2 className="rs-panel-title"><i className={`fa-solid ${p.icon}`} />{p.title}</h2><p className="rs-panel-desc">{p.desc}</p></div></div>
                  <div className="rs-toolbar">
                    <div className="rs-search"><i className="fa-solid fa-magnifying-glass" /><input type="text" className="search-box" placeholder={p.search} value={search[k]} onChange={(e) => setSearch({ ...search, [k]: e.target.value })} /></div>
                    {META[k].hasStatus && (
                      <div className="rs-seg">
                        {([['authorized', 'fa-circle-check', 'Authorized', c.auth], ['unauthorized', 'fa-circle-xmark', 'Unauthorized', c.un], ['all', '', 'All', c.all]] as const).map(([v, ic, lab, n]) => (
                          <button key={v} type="button" className={`rs-seg-btn${filter[k] === v ? ' active' : ''}`} onClick={() => setFilter({ ...filter, [k]: v })}>{ic && <i className={`fa-solid ${ic}`} />}{lab}<span className="cnt">{n}</span></button>
                        ))}
                      </div>
                    )}
                    <div className="rs-toolbar-spacer" />
                    {META[k].hasStatus && (
                      <>
                        <button type="button" className="rs-tool good" title="Authorize every item currently shown" onClick={() => startBulk(k, 'authorized')}><i className="fa-solid fa-check-double" />Authorize all</button>
                        <button type="button" className="rs-tool bad" title="Unauthorize every item currently shown" onClick={() => startBulk(k, 'unauthorized')}><i className="fa-solid fa-ban" />Unauthorize all</button>
                      </>
                    )}
                    <button type="button" className="rs-tool add" title={p.addTitle} onClick={() => openAdd(k)}><i className="fa-solid fa-plus" />Add</button>
                    <button type="button" className="rs-tool clear" title="Clear All" onClick={() => setDlg({ type: 'clear', kind: k })}><i className="fa-solid fa-trash-can" />Clear all</button>
                  </div>
                  <div className="items-container">
                    {shown.map((it) => (
                      <div key={`${k}-${it.index}`} className={`item-card type-${k}${k === 'flight' ? ' flight-number' : ''}${it.status === 'unauthorized' ? ' unauthorized' : ''}`} onClick={(e) => { if (META[k].hasStatus && !(e.target as HTMLElement).closest('.item-edit')) toggle(it) }}>
                        <div className="item-icon">{it.icon}</div>
                        <div className="item-main"><div className="item-name">{k === 'flight' ? r.flightDetails![it.index].flightNumber : k === 'partner' ? r.partners[it.index].name || it.name : it.name}</div><div className="item-sub">{it.sub}</div></div>
                        <div className="item-actions">
                          {it.status && <div className={`item-status ${it.status === 'authorized' ? 'status-authorized' : 'status-unauthorized'}`}>{it.status === 'authorized' ? 'Authorized' : 'Unauthorized'}</div>}
                          <button type="button" className="item-edit" title={`Edit ${META[k].label}`} aria-label={`Edit ${META[k].label}`} onClick={(e) => { e.stopPropagation(); openEdit(it) }}><i className="fa-solid fa-pen" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={`rs-empty${shown.length === 0 ? ' show' : ''}`}><i className="fa-regular fa-folder-open" /><p>{empText(k)}</p></div>
                </div>
              )
            })}
          </section>
        </div>
      </div>

      {dlg && (dlg.type === 'add' || dlg.type === 'edit') && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && closeDlg()}>
          <div className="add-modal">
            <div className="modal-header"><i className={`fa-solid ${dlg.type === 'add' ? 'fa-plus' : 'fa-pen'}`} /><h3>{dlg.type === 'add' ? `Add New ${META[dlg.kind].label}` : `Edit ${META[dlg.kind].label}`}</h3></div>
            <div className="modal-body"><form onSubmit={(e) => { e.preventDefault(); submitForm() }}>{formBody(dlg.kind, dlg.type === 'edit')}</form></div>
            <div className="modal-footer"><button className="modal-btn modal-btn-cancel" onClick={closeDlg}>Cancel</button><button className="modal-btn modal-btn-submit" disabled={save.isPending} onClick={submitForm}>{dlg.type === 'add' ? 'Add Item' : 'Save Changes'}</button></div>
          </div>
        </div>
      )}

      {dlg?.type === 'clear' && (
        <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && closeDlg()}>
          <div className="delete-modal">
            <div className="modal-header"><i className="fa-solid fa-triangle-exclamation" /><h3>{META[dlg.kind].clear}</h3></div>
            <div className="modal-body"><p>Are you sure you want to delete all <strong>{lists[dlg.kind].length} {META[dlg.kind].plural}</strong>? This will remove all {META[dlg.kind].plural} from this template and cannot be undone.</p></div>
            <div className="modal-footer"><button className="modal-btn modal-btn-cancel" onClick={closeDlg}>Cancel</button><button className="modal-btn modal-btn-delete" onClick={() => clearAll(dlg.kind)}>Delete</button></div>
          </div>
        </div>
      )}

      {dlg?.type === 'bulk' && (() => {
        const good = dlg.status === 'authorized', k = dlg.kind
        const authNow = bulkAll.filter((c) => c.status === 'authorized').length
        const filt = [filter[k] !== 'all' ? `Status: ${filter[k] === 'authorized' ? 'Authorized' : 'Unauthorized'}` : '', search[k].trim() ? `Search: "${search[k].trim()}"` : ''].filter(Boolean).join(' · ') || 'None (all items)'
        const rows: [string, string][] = [['Section', META[k].tab], ['Template', `${name} (#${templateId})`], ['Active filters', filt], ['Items shown', `${visible(k).length} of ${bulkAll.length}`], ['Authorized now', `${authNow} of ${bulkAll.length}`], ['Will become', `${good ? authNow + bulkTargets.length : authNow - bulkTargets.length} authorized`]]
        return (
          <div className="modal-overlay active" onClick={(e) => e.target === e.currentTarget && closeDlg()}>
            <div className="bulk-modal" role="dialog" aria-modal="true">
              <div className={`bulk-head ${good ? 'good' : 'bad'}`}>
                <div className="bulk-icon"><i className={`fa-solid ${good ? 'fa-check-double' : 'fa-ban'}`} /></div>
                <div><h3 className="bulk-title">{good ? 'Authorize all shown items?' : 'Unauthorize all shown items?'}</h3><p className="bulk-subtitle">{META[k].tab} · {name} (#{templateId})</p></div>
              </div>
              <div className="bulk-body">
                <div className="bulk-count"><b>{bulkTargets.length}</b><span>item{bulkTargets.length === 1 ? '' : 's'} will be set to {good ? 'Authorized' : 'Unauthorized'}</span></div>
                <dl className="bulk-info">{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
                <div className="bulk-preview-title">Items that will change</div>
                <div className="bulk-preview">{bulkTargets.slice(0, 8).map((t) => <span key={t.index} className="bulk-chip">{t.name}</span>)}{bulkTargets.length > 8 && <span className="bulk-chip more">+ {bulkTargets.length - 8} more</span>}</div>
                <div className="bulk-note"><i className="fa-solid fa-circle-info" /><span>The change is saved right away and added to the Restrictions Log. You can reverse it with the opposite action.</span></div>
              </div>
              <div className="bulk-foot">
                <button type="button" className="bulk-btn cancel" onClick={closeDlg}>Cancel</button>
                <button type="button" className={`bulk-btn ${good ? 'confirm-good' : 'confirm-bad'}`} onClick={() => bulk(k, dlg.status!)}><i className={`fa-solid ${good ? 'fa-check' : 'fa-ban'}`} /><span>{good ? 'Yes, authorize' : 'Yes, unauthorize'}</span></button>
              </div>
            </div>
          </div>
        )
      })()}

      {note && <div className="notification"><i className="fa-solid fa-circle-check" />{note}</div>}
    </div>
  )
}
