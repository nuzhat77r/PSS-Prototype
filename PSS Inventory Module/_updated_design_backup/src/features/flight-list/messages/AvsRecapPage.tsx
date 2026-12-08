import { Fragment, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FlightGate, menuPath, screenPath, useScreenToast, type FlightInfo } from './common'

interface ListOpt {
  v?: string
  l?: string
  sep?: boolean
  head?: boolean
}

const PARTNERS: ListOpt[] = [{ v: 'All', l: 'All' }, { v: '1U', l: '1U - Google (ITA Software)' }, { v: '1G', l: '1G - Galileo 1G' }, { v: '1S', l: '1S - Sabre 1S' }, { v: '1E', l: '1E - TravelSky 1E' }]
const STATUS: ListOpt[] = [
  { head: true, l: 'Status' }, { sep: true }, { v: 'CR', l: 'CR-FC:Request Only' }, { v: 'AS', l: 'AS-Flight open' }, { v: 'CN', l: 'CN-Flight not operating' }, { v: 'CS', l: 'CS-Segment not operating' },
  { v: 'CL', l: 'CL-FC:WL open' }, { v: 'CC', l: 'CC-FC:WL closed' }, { v: 'LR', l: 'LR-LC:Request Only' }, { v: 'LN', l: 'LN-Landing Cancel' },
]
const ONLY_ALL: ListOpt[] = [{ v: 'All', l: 'All' }]

/** Multi-select list: click rows to toggle; "All" is exclusive. */
function PickList({ opts, value, onChange, all, none, summary }: { opts: ListOpt[]; value: string[]; onChange: (v: string[]) => void; all?: boolean; none?: string; summary?: boolean }) {
  const click = (v: string) => {
    if (v === 'All') return onChange(['All'])
    let s = value.filter((x) => x !== 'All')
    s = s.includes(v) ? s.filter((x) => x !== v) : [...s, v]
    if (all && !s.length) s = ['All']
    onChange(s)
  }
  return (
    <>
      <div className="av-list">
        {opts.map((x, i) =>
          x.sep ? <div key={i} className="av-opt sep" /> : x.head ? <div key={i} className="av-opt head">{x.l}</div> : (
            <div key={x.v} className={`av-opt${value.includes(x.v!) ? ' on' : ''}`} onClick={() => click(x.v!)}>
              <span className="bx">{value.includes(x.v!) && <i className="fa-solid fa-check" />}</span>
              <span>{x.l}</span>
            </div>
          ),
        )}
      </div>
      {summary && <div className="av-sel">{value.length && !value.includes('All') ? <><b>{value.length}</b> selected</> : all ? 'All selected' : none}</div>}
    </>
  )
}

const fmt = (d: string) => (d ? d.split('-').reverse().join('/') : '—')

interface Criteria {
  open: boolean; above9: boolean; partners: string[]; status: string[]; pubFrom: string; pubTo: string; opFrom: string; opTo: string; fn: string; cls: string; dep: string; arr: string
}

function estimate(c: Criteria) {
  const partners = c.partners.includes('All') ? 4 : c.partners.length
  const days = c.opFrom && c.opTo ? Math.max(1, Math.round((Date.parse(c.opTo) - Date.parse(c.opFrom)) / 864e5) + 1) : 1
  const flights = c.fn ? 1 : 20
  const classes = c.cls ? 1 : 10
  const st = c.status.length || 8
  return partners * days * flights * ((c.open ? 1 : 0) + (c.above9 ? Math.ceil(classes * 0.6) : classes)) * (c.status.length ? Math.max(1, Math.ceil(st / 4)) : 1)
}

export function AvsRecapPage() {
  return <FlightGate>{(flight, id) => <Recap flight={flight} id={id} />}</FlightGate>
}

function Recap({ flight, id }: { flight: FlightInfo; id: string }) {
  const nav = useNavigate()
  const [qs] = useSearchParams()
  const root = useRef<HTMLDivElement>(null)
  const [toastEl, toast] = useScreenToast('av', 'fa-circle-info')
  const [c, setC] = useState<Criteria>(() => ({
    open: false, above9: false, partners: ['All'], status: [], pubFrom: '', pubTo: '', opFrom: qs.get('from') || flight.dateIso, opTo: qs.get('to') || flight.dateIso,
    fn: /^\d+$/.test(flight.num) ? flight.num : '', cls: '', dep: flight.dep, arr: flight.arr,
  }))
  const [csOp, setCsOp] = useState(['All'])
  const [csMk, setCsMk] = useState(['All'])
  const [pending, setPending] = useState<Criteria | null>(null)
  const [launching, setLaunching] = useState(false)
  const [result, setResult] = useState<{ time: string; first: string; second: string } | null>(null)
  const set = <K extends keyof Criteria>(k: K, v: Criteria[K]) => setC((x) => ({ ...x, [k]: v }))
  useEffect(() => {
    document.title = 'AVS Recap | US-Bangla Inventory'
  }, [])

  const read = (): Criteria => ({ ...c, fn: c.fn.trim(), cls: c.cls.trim().toUpperCase(), dep: c.dep.trim().toUpperCase(), arr: c.arr.trim().toUpperCase() })
  const go = () => {
    const x = read()
    const warn = (t: string) => toast(t, { icon: 'fa-triangle-exclamation' })
    if (!x.fn && !(x.opFrom && x.opTo) && !(x.pubFrom && x.pubTo)) return warn('Select a flight or a period before launching an AVS recap')
    if (x.opFrom && x.opTo && x.opFrom > x.opTo) return warn('"Flights operating between" start date is after its end date')
    if (x.pubFrom && x.pubTo && x.pubFrom > x.pubTo) return warn('"Schedules published between" start date is after its end date')
    setPending(x)
  }
  const launch = () => {
    if (!pending) return
    const x = pending
    const n = estimate(x)
    const t0 = performance.now()
    setLaunching(true)
    setTimeout(() => {
      setLaunching(false)
      setPending(null)
      setResult({ time: ((performance.now() - t0) / 1000).toFixed(2), first: 'Message(s) saved successfully.' + (x.open ? '(Flights published)' : '(RBDs published)'), second: n.toLocaleString() + ' Message(s) sent' })
      if (root.current) root.current.scrollTop = 0
    }, Math.min(3600, 700 + Math.round(n / 4)))
  }
  const rows: [string, string][] = pending
    ? [
        ['Type', pending.open ? 'Full AVS recap (flight opening + RBDs)' : 'AVS recap on RBD opening'],
        ['Per-class messages', pending.above9 ? 'Only classes with availability above 9' : 'All classes'],
        ['Partners', pending.partners.join(', ')],
        ['Flight status', pending.status.length ? pending.status.join(', ') : 'All'],
        ['Operating', fmt(pending.opFrom) + ' → ' + fmt(pending.opTo)],
        ['Published', pending.pubFrom || pending.pubTo ? fmt(pending.pubFrom) + ' → ' + fmt(pending.pubTo) : 'Any'],
        ['Flight / class', (pending.fn || 'All flights') + ' / ' + (pending.cls || 'All classes')],
        ['Airports', (pending.dep || 'Any') + ' → ' + (pending.arr || 'Any')],
      ]
    : []

  return (
    <div id="avView" ref={root}>
      <main className="av-page">
        <header className="av-head">
          <nav className="av-crumbs"><i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><span>Flight List</span><i className="fa-solid fa-chevron-right" /><span>Message exchange</span><i className="fa-solid fa-chevron-right" /><b>AVS Recap</b></nav>
          <h1 className="av-title"><i className="fa-solid fa-paper-plane" /><span>AVS RECAP ON FLIGHTS or FULL AVS RECAP (Flights &amp; booking classes)<small>Re-publish availability to your distribution partners</small></span></h1>
        </header>
        <section className="av-warn">
          <i className="fa-solid fa-triangle-exclamation" />
          <div>
            <h3>Be careful these actions generate many messages</h3>
            <p>You have to select flights or periods before launching an AVS recap</p>
            <p style={{ marginBottom: 2 }}>This interface allows you to do :</p>
            <ol><li>An AVS recap on the status of the opening of the RBDs (GDS/CRS)</li><li>A full AVS recap by publishing the flights opening status in addition to the opening of the RBDs.</li></ol>
          </div>
        </section>
        <div className={`av-resultwrap${result ? ' show' : ''}`}>
          <div className="av-ptime"><b>Process Time :</b> <span>{result?.time ?? '0.00'}</span> seconde(s)</div>
          <div className="av-success">
            <i className="fa-solid fa-circle-check" />
            <div>
              <div>{result?.first ?? 'Message(s) saved successfully.'}</div>
              <div>{result?.second}</div>
              <a onClick={() => nav(screenPath(id, 'ssm'))}>View sent messages <i className="fa-solid fa-arrow-right" /></a>
            </div>
          </div>
        </div>

        <section className="av-card">
          <div className="av-card-h"><i className="fa-solid fa-sliders" />Message options</div>
          <div className="av-card-b">
            <div className="av-opts">
              <label className="av-switch"><span>Send flight opening messages</span><input type="checkbox" checked={c.open} onChange={(e) => set('open', e.target.checked)} /><i className="sw" /></label>
              <label className="av-switch"><span>Send the messages per RBD class with an availability above 9</span><input type="checkbox" checked={c.above9} onChange={(e) => set('above9', e.target.checked)} /><i className="sw" /></label>
            </div>
          </div>
        </section>

        <section className="av-card">
          <div className="av-card-h"><i className="fa-solid fa-magnifying-glass" />Filter on flight publication</div>
          <div className="av-card-b">
            <div className="av-grid">
              <div className="av-f"><label><i className="fa-solid fa-handshake" />Partners</label><PickList opts={PARTNERS} value={c.partners} onChange={(v) => set('partners', v)} all summary /></div>
              <div className="av-f"><label><i className="fa-solid fa-signal" />Flight Status</label><PickList opts={STATUS} value={c.status} onChange={(v) => set('status', v)} none="None selected = all statuses" summary /></div>
              <div className="av-f"><label><i className="fa-regular fa-calendar" />For the flights schedules published between <em>(GMT)</em></label><input type="date" className="av-in" value={c.pubFrom} onChange={(e) => set('pubFrom', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-regular fa-calendar-check" />and <em>(GMT)</em></label><input type="date" className="av-in" value={c.pubTo} onChange={(e) => set('pubTo', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-regular fa-calendar-days" />Flights operating between <em>(GMT)</em></label><input type="date" className="av-in" value={c.opFrom} onChange={(e) => set('opFrom', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-regular fa-calendar-check" />and <em>(GMT)</em></label><input type="date" className="av-in" value={c.opTo} onChange={(e) => set('opTo', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-solid fa-plane" />Flight Number</label><input className="av-in sm" maxLength={6} placeholder="e.g. 201" value={c.fn} onChange={(e) => set('fn', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-solid fa-layer-group" />Booking class</label><input className="av-in sm" maxLength={2} placeholder="e.g. Y" value={c.cls} onChange={(e) => set('cls', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-solid fa-code-branch" />Codeshare operating airline</label><PickList opts={ONLY_ALL} value={csOp} onChange={setCsOp} all /></div>
              <div className="av-f"><label><i className="fa-solid fa-bullhorn" />Codeshare marketing airline</label><PickList opts={ONLY_ALL} value={csMk} onChange={setCsMk} all /></div>
              <div className="av-f"><label><i className="fa-solid fa-plane-departure" />IATA Departure Airport code</label><input className="av-in sm" maxLength={3} placeholder="e.g. DAC" style={{ textTransform: 'uppercase' }} value={c.dep} onChange={(e) => set('dep', e.target.value)} /></div>
              <div className="av-f"><label><i className="fa-solid fa-plane-arrival" />IATA Arrival Airport code</label><input className="av-in sm" maxLength={3} placeholder="e.g. CCU" style={{ textTransform: 'uppercase' }} value={c.arr} onChange={(e) => set('arr', e.target.value)} /></div>
            </div>
          </div>
        </section>

        <div className="av-actions">
          <button type="button" className="av-btn go" onClick={go}><i className="fa-solid fa-paper-plane" /> AVS RECAP</button>
          <button type="button" className="av-btn back" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>
        </div>
      </main>
      <div className={`av-modal${pending ? ' show' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) setPending(null) }}>
        <div className="av-dlg">
          <div className="av-dlg-h"><i className="fa-solid fa-triangle-exclamation" />Launch AVS recap?</div>
          <div className="av-dlg-b">
            <dl className="av-sum">{rows.map((r) => <Fragment key={r[0]}><dt>{r[0]}</dt><dd>{r[1]}</dd></Fragment>)}</dl>
            <div className="av-est"><i className="fa-solid fa-envelopes-bulk" /><span>About <b>{pending ? estimate(pending).toLocaleString() : 0}</b> messages will be generated</span></div>
          </div>
          <div className="av-dlg-f">
            <button type="button" onClick={() => setPending(null)}>Cancel</button>
            <button type="button" className="ok" disabled={launching} onClick={launch}>
              {launching ? <><i className="fa-solid fa-circle-notch fa-spin" /> Launching...</> : <><i className="fa-solid fa-paper-plane" /> Launch</>}
            </button>
          </div>
        </div>
      </div>
      {toastEl}
    </div>
  )
}
