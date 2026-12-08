import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { datedFlightsApi } from '@/api/endpoints'
import type { DatedFlight } from '@/api/types'
import { ApiError } from '@/api/client'
import { useOagFiles, useOagMutations, type OagFile } from './api'
import { DAY, FlightGate, downloadBlob, fmtD, fmtT, iso, menuPath, pad, screenPath, useScreenToast } from './common'

/** The OAG request-form workbook (SpreadsheetML), from the PublishOAG sample: public/oag-template.json. */
interface OagTemplate {
  pre: string
  post: string
  blank: string
  rowOpen: string
  styles: string[]
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const UTC_OFF: Record<string, number> = { DAC: 6, CGP: 6, CXB: 6, JSR: 6, ZYL: 6, BZL: 6, RJH: 6, SPD: 6, IRD: 6, CLA: 6, CCU: 5.5, MAA: 5.5, DEL: 5.5, KTM: 5.75, KUL: 8, SIN: 8, BKK: 7, DXB: 4, MCT: 4, JED: 3, DOH: 3, CAN: 8 }
const TMNL: Record<string, string> = { DAC: 'IN', CGP: 'IN', CXB: 'IN', JSR: 'IN', ZYL: 'IN', MCT: 'IN', CCU: 'T1', DOH: 'T1', MAA: '4', DEL: '3', SIN: '3', KUL: 'M', CAN: '1', DXB: '2' }
const CLS_FULL = 'J C D Y B W H M R U N V X T O I K S'
const CLS_TURBO = 'Y B W H M R U N V X T O I K'
const MAX_FILES = 2 // once the table holds this many files, Create shows "No schedule to publish"

const acftCode = (m: string) => (/A330|333/i.test(m) ? '333' : /MAX|7M8/i.test(m) ? '7M8' : /737|73\d/.test(m) ? '73H' : /ATR|AT7/i.test(m) ? 'AT7' : '73H')
const dmy = (d: string) => {
  const x = new Date(d + 'T00:00:00Z')
  return pad(x.getUTCDate()) + '-' + MON[x.getUTCMonth()] + '-' + x.getUTCFullYear()
}
const dd = (d: string) => d.split('-').reverse().join('/')
const xmlEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

type Spec = { from: string; to: string; programs: boolean; classes: boolean }

/** One row of the request form per flight: programs open for sale, or every publishable program. */
function rowsFor(spec: Spec, flights: DatedFlight[]): string[][] {
  const seen = new Set<string>()
  const list = flights.filter((x) => {
    if (seen.has(x.flightNumber)) return false
    seen.add(x.flightNumber)
    return spec.programs || (x.salesOpen && !x.locked && x.status === 'scheduled')
  })
  return list.map((x) => {
    const first = x.legs[0]
    const last = x.legs[x.legs.length - 1]
    const dep = first?.origin ?? ''
    const arr = last?.destination ?? ''
    const mins = (s: string) => +s.split(':')[0] * 60 + +s.split(':')[1]
    const t0 = first?.departureTime ?? '00:00'
    const t1 = last?.arrivalTime ?? t0
    const block = (((mins(t1) - mins(t0)) % 1440) + 1440) % 1440
    const du = (((mins(t0) - Math.round((UTC_OFF[dep] || 0) * 60)) % 1440) + 1440) % 1440
    const au = (du + block) % 1440
    const hm = (v: number) => pad(Math.floor(v / 60)) + ':' + pad(v % 60)
    const turbo = /ATR|AT7/i.test(x.aircraftType)
    return [x.flightNumber.replace(/^([A-Z0-9]{2})(\d+)$/, '$1 $2'), dmy(spec.from), dmy(spec.to), '1234567', dep, TMNL[dep] || '', hm(du), arr, TMNL[arr] || '', hm(au), acftCode(x.aircraftType), spec.classes ? CLS_FULL : turbo ? CLS_TURBO : CLS_FULL, '', '', 'J', '', '', '']
  })
}

function buildXml(T: OagTemplate, rows: string[][]): string {
  const n = rows.length
  const total = Math.max(254, 13 + n)
  const now = new Date()
  const longDate = WEEKDAY[now.getDay()] + ', ' + MON_LONG[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear()
  const pre = T.pre
    .replace('ss:ExpandedRowCount="254"', 'ss:ExpandedRowCount="' + total + '"')
    .replace('R1C1:R253C18', 'R1C1:R' + (total - 1) + 'C18')
    .replace('R13C1:R53C18', 'R13C1:R' + (13 + n) + 'C18')
    .replace('Friday, April 23, 2021', longDate)
  let body = ''
  rows.forEach((r) => {
    body += T.rowOpen
    for (let c = 0; c < 18; c++) {
      const v = r[c]
      body += '<Cell ss:StyleID="' + T.styles[c] + '">' + (v !== '' && v != null ? '<Data ss:Type="String">' + xmlEsc(v) + '</Data>' : '') + '<NamedCell ss:Name="TableOfFlightSchdl"/><NamedCell ss:Name="Print_Area"/></Cell>'
    }
    body += '</Row>\n'
  })
  for (let i = 13 + n; i < total; i++) body += T.blank + '\n'
  return pre + body + T.post
}
const xlsBlob = (T: OagTemplate, rows: string[][]) => new Blob([buildXml(T, rows)], { type: 'application/vnd.ms-excel' })

const loadTemplate = async (): Promise<OagTemplate> => {
  const res = await fetch(import.meta.env.BASE_URL + 'oag-template.json')
  if (!res.ok) throw new Error('OAG template missing')
  return res.json()
}

/** Flights the form is built from: those in the period (the Flight List window is at most 92 days). */
async function flightsIn(from: string, to: string): Promise<DatedFlight[]> {
  const end = Math.min(Date.parse(to), Date.parse(from) + 91 * DAY)
  const r = await datedFlightsApi.list({ from, to: iso(end), pageSize: 200 })
  return r.items
}

export function OagPage() {
  return <FlightGate>{(_, id) => <Oag id={id} />}</FlightGate>
}

type SortKey = 'name' | 'created' | 'size'

function Oag({ id }: { id: string }) {
  const nav = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const filesQ = useOagFiles()
  const { create, remove } = useOagMutations()
  const files = useMemo(() => filesQ.data ?? [], [filesQ.data])
  const [toastEl, toast] = useScreenToast('oa')
  const [start, setStart] = useState(() => iso(Date.now()))
  const [end, setEnd] = useState(() => {
    const e = new Date()
    e.setUTCMonth(e.getUTCMonth() + 6)
    return iso(e.getTime())
  })
  const [programs, setPrograms] = useState(false)
  const [classes, setClasses] = useState(false)
  const [alert, setAlert] = useState(false)
  const [creating, setCreating] = useState(false)
  const [term, setTerm] = useState('')
  const [sort, setSort] = useState<{ k: SortKey; d: number }>({ k: 'created', d: -1 })
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [newId, setNewId] = useState<number | null>(null)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    document.title = 'OAG schedule publication | US-Bangla Inventory'
  }, [])

  const bad = !start || !end || start > end
  const days = bad ? 0 : Math.round((Date.parse(end) - Date.parse(start)) / DAY) + 1
  const view = useMemo(() => {
    const t = term.trim().toLowerCase()
    return files.filter((f) => !t || f.name.toLowerCase().includes(t)).sort((a, b) => (a[sort.k] < b[sort.k] ? -1 : a[sort.k] > b[sort.k] ? 1 : 0) * sort.d)
  }, [files, term, sort])
  const sel = useMemo(() => new Set([...selected].filter((i) => files.some((f) => f.id === i))), [selected, files])
  const allOn = view.length > 0 && view.every((f) => sel.has(f.id))

  const createFile = async () => {
    if (!start || !end) return toast('Enter the period start and end dates', { err: true })
    if (start > end) return toast('The period start must be on or before the period end', { err: true })
    const spec = { from: start, to: end, programs, classes }
    setCreating(true)
    try {
      const rows = rowsFor(spec, await flightsIn(start, end))
      if (files.length >= MAX_FILES || !rows.length) {
        setAlert(true)
        if (root.current) root.current.scrollTop = 0
        return
      }
      setAlert(false)
      let size = 0
      try {
        size = xlsBlob(await loadTemplate(), rows).size
      } catch {
        size = 0
      }
      await new Promise((r) => setTimeout(r, 700))
      const f = await create.mutateAsync({ ...spec, size })
      setNewId(f.id)
      setSelected(new Set())
      setSort({ k: 'created', d: -1 })
      toast('OAG file generated: ' + f.name)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setAlert(true)
        if (root.current) root.current.scrollTop = 0
      } else toast(e instanceof Error ? e.message : 'Could not create the file', { err: true })
    } finally {
      setCreating(false)
    }
  }

  /** The OAG request form (4 sheets) with the Flight List data filled in. */
  const download = async (f: OagFile) => {
    try {
      const T = await loadTemplate()
      const rows = rowsFor(f, await flightsIn(f.from, f.to))
      downloadBlob(f.name, xlsBlob(T, rows))
      toast('Downloading ' + f.name)
    } catch {
      toast('The OAG template could not be loaded', { err: true })
    }
  }

  const sortBtn = (k: SortKey, d: number, label: string) => (
    <button type="button" className={sort.k === k && sort.d === d ? 'on' : undefined} onClick={() => setSort({ k, d })}>{label}</button>
  )

  return (
    <div id="oaView" ref={root}>
      <main className="oa-page">
        <div className={`oa-alert${alert ? ' show' : ''}`} role="alert">
          <i className="fa-solid fa-circle-exclamation" /><span>No schedule to publish</span>
          <button type="button" aria-label="Close" onClick={() => setAlert(false)}><i className="fa-solid fa-xmark" /></button>
        </div>
        <header className="oa-head">
          <div>
            <nav className="oa-crumbs"><i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><span>Flight List</span><i className="fa-solid fa-chevron-right" /><span>Message exchange</span><i className="fa-solid fa-chevron-right" /><b>OAG</b></nav>
            <h1 className="oa-title"><i className="fa-solid fa-globe" /><span>Flight schedule publication to GDS through the OAG<small>Generate the schedule file for the period you choose</small></span></h1>
          </div>
          <button className="oa-btn ghost" type="button" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>
        </header>

        <section className="oa-card oa-period">
          <div className="oa-card-h"><i className="fa-regular fa-calendar" />Please enter a period ! <em>(DD/MM/YYYY)</em></div>
          <div className="oa-body">
            <div className="oa-grid">
              <div className="oa-f"><label><i className="fa-regular fa-calendar" />Period start</label><input type="date" className={`oa-in${start && end && start > end ? ' bad' : ''}`} value={start} onChange={(e) => setStart(e.target.value)} /></div>
              <div className="oa-f"><label><i className="fa-regular fa-calendar-check" />Period end</label><input type="date" className={`oa-in${start && end && start > end ? ' bad' : ''}`} value={end} onChange={(e) => setEnd(e.target.value)} /></div>
            </div>
            <div className="oa-switches">
              <label className="oa-switch"><span>Publish all the publishable programs</span><input type="checkbox" checked={programs} onChange={(e) => setPrograms(e.target.checked)} /><i className="sw" /></label>
              <label className="oa-switch"><span>Publish all the publishable classes including classes not opened on a program</span><input type="checkbox" checked={classes} onChange={(e) => setClasses(e.target.checked)} /><i className="sw" /></label>
            </div>
            <div className="oa-summary">
              <i className="fa-solid fa-circle-info" />
              <span>
                {bad ? (
                  'Choose a valid period: the start date must be on or before the end date.'
                ) : (
                  <>
                    Period <b>{dd(start)}</b> &rarr; <b>{dd(end)}</b> &middot; <b>{days}</b> day{days === 1 ? '' : 's'} &middot; {programs ? 'all publishable programs' : 'programs open for sale'} &middot; {classes ? 'including classes not opened on a program' : 'opened classes only'}
                  </>
                )}
              </span>
            </div>
          </div>
          <div className="oa-foot">
            <button className="oa-btn create" type="button" disabled={creating} onClick={createFile}>
              {creating ? <><i className="fa-solid fa-circle-notch fa-spin" /> Creating...</> : <><i className="fa-solid fa-magnifying-glass" /> Create</>}
            </button>
          </div>
        </section>

        <section className="oa-card oa-files">
          <div className="oa-card-h">
            <i className="fa-regular fa-file-excel" />Below are the generated file(s)<span className="oa-cnt">{files.length}</span>
            <div className="oa-tools"><label className="oa-search"><i className="fa-solid fa-magnifying-glass" /><input placeholder="Search file name..." value={term} onChange={(e) => setTerm(e.target.value)} /></label></div>
          </div>
          <div className="oa-scroll">
            <table className="oa-tab">
              <thead>
                <tr>
                  <th className="l">Filename<span className="oa-sort">{sortBtn('name', 1, '▲')}{sortBtn('name', -1, '▼')}</span></th>
                  <th>Creation date<span className="oa-sort">{sortBtn('created', 1, '▲')}{sortBtn('created', -1, '▼')}</span></th>
                  <th>Size (byte)<span className="oa-sort">{sortBtn('size', 1, '▲')}{sortBtn('size', -1, '▼')}</span></th>
                  <th>Download</th><th>Action</th>
                  <th>
                    <span className="oa-dh">Delete
                      <label className="oa-selall">
                        <input type="checkbox" checked={allOn} ref={(el) => { if (el) el.indeterminate = sel.size > 0 && !allOn }} onChange={(e) => setSelected((s) => { const x = new Set(s); view.forEach((f) => (e.target.checked ? x.add(f.id) : x.delete(f.id))); return x })} /> Select all
                      </label>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.length ? view.map((f) => (
                  <tr key={f.id} className={`${sel.has(f.id) ? 'sel ' : ''}${f.id === newId ? 'new' : ''}`}>
                    <td className="l"><div className="oa-fn"><i className="fa-regular fa-file-excel" /><span>{f.name}<small>{dd(f.from)} &rarr; {dd(f.to)}{f.programs ? ' · all programs' : ''}{f.classes ? ' · all classes' : ''}</small></span></div></td>
                    <td className="oa-mono">{fmtD(f.created)}<small>{fmtT(f.created)}</small></td>
                    <td className="oa-mono">{f.size}</td>
                    <td><button type="button" className="oa-act dl" onClick={() => download(f)}><i className="fa-solid fa-download" /> Download</button></td>
                    <td><button type="button" className="oa-act op" onClick={() => nav(screenPath(id, 'avs-recap') + '?from=' + f.from + '&to=' + f.to)}><i className="fa-solid fa-eye" /> Open flights</button></td>
                    <td><input type="checkbox" className="oa-pick" checked={sel.has(f.id)} onChange={(e) => setSelected((s) => { const x = new Set(s); if (e.target.checked) x.add(f.id); else x.delete(f.id); return x })} /></td>
                  </tr>
                )) : (
                  <tr><td colSpan={6}><div className="oa-empty"><i className="fa-regular fa-folder-open" />{files.length ? 'No file matches your search.' : 'No file generated yet. Choose a period and click Create.'}</div></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="oa-tfoot">
            <span>{view.length} of {files.length} file(s)</span>
            <button type="button" className="oa-del" disabled={!sel.size} onClick={() => setConfirm(true)}><i className="fa-solid fa-trash-can" /> Delete selected <b>{sel.size}</b></button>
          </div>
        </section>
      </main>
      <div className={`oa-modal${confirm ? ' show' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) setConfirm(false) }}>
        <div className="oa-dlg">
          <div className="oa-dlg-h"><i className="fa-solid fa-trash-can" />Delete file(s)?</div>
          <div className="oa-dlg-b">Permanently delete {sel.size} selected file(s)? This cannot be undone.</div>
          <div className="oa-dlg-f">
            <button type="button" onClick={() => setConfirm(false)}>Cancel</button>
            <button type="button" className="ok" onClick={() => {
              const ids = [...sel]
              remove.mutate(ids, { onSuccess: () => { setSelected(new Set()); setConfirm(false); toast(ids.length + ' file(s) deleted') }, onError: (e) => toast(e.message, { err: true }) })
            }}>Delete</button>
          </div>
        </div>
      </div>
      {toastEl}
    </div>
  )
}
