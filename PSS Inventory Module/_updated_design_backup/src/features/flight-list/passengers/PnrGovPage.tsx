import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { usePnrgov, usePnrgovMessage, useSendPnrgov, type PnrgovInfo, type PnrgovItem, type PnrgovMessageFull } from './api'
import './passengers.css'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')
const label = (flight: string) => flight.replace(/^([A-Z]{2})/, '$1 ')
const stamp = (iso: string) => {
  const d = new Date(iso)
  return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
}
/** "09/10/2026 07:00:00" -> locale string of that moment, as the result page shows it. */
const departUS = (s: string) => {
  const m = /(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+)/.exec(s)
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +m[6]).toLocaleString('en-US') : s
}

const ERROR_FACTS: [string, string][] = [
  ['Service type', 'EDIFACT.BLL.ITypeAMessageSender'], ['Key', 'idem'], ['Scope', 'Module'],
  ['Service key', 'TTI.GDS.Messaging.TypeAMessaging.TypeAMessagingServer'], ['Factory class', 'TTI.GDS.Messaging.TypeAMessaging.TypeAMessagingServer'],
  ['Factory assembly', 'TypeAMessaging'], ['Module', 'TypeAMessaging'], ['Compression', 'GZip'], ['Distributed', 'No (in container)'], ['Inner exceptions', '1'],
]

// ---- EDIFACT -> structured records ----
interface Pax { surname: string; given: string; type: string; id: string; contacts: { email: string[]; phone: string[]; other: string[] }; doc: Record<string, string>; ticket: string; fare: Record<string, string>; fop: string; agencyName: string }
interface Rec { raw: string[]; pax: Pax[]; agency: { office?: string; ids?: string; address?: string; phones?: string[] }; tail: { cls?: string; party?: string; status?: string; aircraft?: string }; locator: string; gds: string; created: string }
interface Parsed { header: string[]; flight: string[]; records: Rec[]; trailer: string[]; segments: number }

const segName = (l: string) => l.replace(/'$/, '').split('+')[0]
const el = (l: string | undefined, n: number) => ((l ?? '').replace(/'$/, '').split('+')[n] || '')

function parseMessage(raw: string): Parsed {
  const lines = raw.split('\n')
  const out: Parsed = { header: [], flight: [], records: [], trailer: [], segments: lines.length }
  let cur: Rec | null = null
  let pax: Pax | null = null
  let inRecords = false
  lines.forEach((l) => {
    const t = segName(l)
    if (t === 'SRC') { inRecords = true; cur = { raw: [l], pax: [], agency: {}, tail: {}, locator: '', gds: '', created: '' }; out.records.push(cur); pax = null; return }
    if (t === 'UNT' || t === 'UNE' || t === 'UNZ') { out.trailer.push(l); inRecords = false; cur = null; return }
    if (!inRecords || !cur) { (['UNB', 'UNG', 'UNH', 'MSG'].includes(t) ? out.header : out.flight).push(l); return }
    cur.raw.push(l)
    if (t === 'RCI') { const a = el(l, 1).split(':'), g = el(l, 2).split(':'); cur.locator = a[1] || ''; cur.gds = (g[0] ? g[0] + ': ' : '') + (g[1] || '') }
    else if (t === 'DAT' && !pax && !cur.created && /^700/.test(el(l, 1))) { const d = el(l, 1).split(':'); cur.created = d[1] + ' ' + (d[2] || '') }
    else if (t === 'ORG' && !pax) { const p = el(l, 1).split(':'); cur.agency.office = p[0] + (p[1] ? ' ' + p[1] : ''); const id = el(l, 2).split(':'); cur.agency.ids = id.filter(Boolean).join(' / ') }
    else if (t === 'ADD' && !pax) { const e1 = el(l, 2); if (/^700/.test(e1)) cur.agency.address = e1.replace(/^700:?/, '').split(':').filter(Boolean).join(', '); else if (e1) (cur.agency.phones = cur.agency.phones || []).push(e1.replace(/^\d+:+/, '')) }
    else if (t === 'TIF') { const n = el(l, 2).split(':'); pax = { surname: el(l, 1), given: n[0], type: n[1] || '', id: n[2] || '', contacts: { email: [], phone: [], other: [] }, doc: {}, ticket: '', fare: {}, fop: '', agencyName: '' }; cur.pax.push(pax) }
    else if (pax && t === 'IFT') { const k = el(l, 1).split(':')[1], v = el(l, 2); if (k === '39') pax.agencyName = v; else if (k === '61') pax.contacts.email.push(v); else if (k === '3' || k === '5' || k === '4') pax.contacts.phone.push(v); else pax.contacts.other.push(v) }
    else if (pax && t === 'SSR' && /^DOCS/.test(el(l, 1))) { const raw5 = l.split('+')[1].split(':').slice(5).join(':'); const x = raw5.split('/'); pax.doc = { issuing: x[2], number: x[3], nationality: x[4], dob: x[5], gender: x[6], expiry: x[7] } }
    else if (pax && t === 'TKT') pax.ticket = el(l, 1).split(':')[0]
    else if (pax && t === 'MON') { l.replace(/'$/, '').split('+').slice(1).forEach((s) => { const q = s.split(':'); pax!.fare[q[0]] = q[1] + ' ' + q[2] }) }
    else if (pax && t === 'FOP') pax.fop = el(l, 1).split(':').slice(0, 2).join(' ')
    else if (t === 'TVL') { const m = /\+BS\+\d+:(\w)/.exec(l); cur.tail.cls = m ? m[1] : '' }
    else if (t === 'RPI') { cur.tail.party = el(l, 1); cur.tail.status = el(l, 2) }
    else if (t === 'APD') cur.tail.aircraft = el(l, 1)
  })
  return out
}

const GEN: Record<string, string> = { M: 'Male', F: 'Female' }
const fmtD = (s?: string) => s || '—'

function RecordCard({ r, n }: { r: Rec; n: number }) {
  const p0 = r.pax[0]
  const emails = Array.from(new Set(r.pax.flatMap((p) => p.contacts.email)))
  const phones = Array.from(new Set(r.pax.flatMap((p) => p.contacts.phone)))
  const ag = r.agency || {}
  return (
    <div className="pg-rec">
      <div className="pg-rec-head">
        <span className="pg-rec-no">{n}</span>
        <div className="pg-rec-id"><b>{r.locator || '—'}</b><span>Record locator</span></div>
        {r.gds && <div className="pg-rec-id"><b>{r.gds}</b><span>GDS locator</span></div>}
        <div className="pg-rec-tags">
          {r.tail.cls && <span className="pg-tag">Class {r.tail.cls}</span>}
          {r.tail.status && <span className="pg-tag pg-tag-ok">{r.tail.status}</span>}
          <span className="pg-tag">{r.pax.length} pax</span>
          {r.created && <span className="pg-tag pg-tag-muted"><i className="fa-regular fa-calendar" /> {r.created}</span>}
        </div>
      </div>
      <div className="pg-rec-body">
        <div className="pg-scroll">
          <table className="pg-mini-table">
            <thead><tr><th>Passenger</th><th>Passport</th><th>Nationality</th><th>Date of birth</th><th>Gender</th><th>Ticket</th><th>Total fare</th></tr></thead>
            <tbody>
              {r.pax.map((p, i) => {
                const d = p.doc || {}
                return (
                  <tr key={i}>
                    <td><b>{p.surname}</b> {p.given}{p.type && <> <span className="pg-mini">{p.type}</span></>}</td>
                    <td>{fmtD(d.number)}<span className="pg-sub">issued {fmtD(d.issuing)} · exp {fmtD(d.expiry)}</span></td>
                    <td>{fmtD(d.nationality)}</td><td>{fmtD(d.dob)}</td><td>{GEN[d.gender] || '—'}</td>
                    <td>{fmtD(p.ticket)}</td>
                    <td className="pg-money">{p.fare.T ? <>{p.fare.T}<span className="pg-sub">base {p.fare.B || '—'} · fees {p.fare.F || '—'}</span></> : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="pg-rec-info">
          <div><h5><i className="fa-solid fa-building" /> Booked by</h5>{p0?.agencyName || '—'}<span className="pg-sub">{ag.office || ''}{ag.ids ? ' · ' + ag.ids : ''}</span>{ag.address && <span className="pg-sub">{ag.address}</span>}</div>
          <div>
            <h5><i className="fa-solid fa-address-book" /> Contact</h5>
            {phones.length > 0 && <span><i className="fa-solid fa-phone" /> {phones.join(', ')}</span>}
            {emails.length > 0 && <span><i className="fa-solid fa-envelope" /> {emails.join(', ')}</span>}
            {!phones.length && !emails.length && '—'}
          </div>
        </div>
        <details className="pg-raw-seg"><summary>View raw segments ({r.raw.length})</summary><pre>{r.raw.join('\n')}</pre></details>
      </div>
    </div>
  )
}

function ResultPage({ msg, flightNumber, onBack, toast }: { msg: PnrgovMessageFull; flightNumber: string; onBack: () => void; toast: (m: string) => void }) {
  const parsed = useMemo(() => parseMessage(msg.raw), [msg.raw])
  const [tab, setTab] = useState<'struct' | 'raw'>('raw')
  const [errOpen, setErrOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState(false)
  const paxCount = parsed.records.reduce((s, r) => s + r.pax.length, 0)
  const flightLabel = label(flightNumber)
  const s = search.trim().toLowerCase()
  const keys = useMemo(() => parsed.records.map((r) => (r.locator + ' ' + r.gds + ' ' + r.pax.map((p) => p.surname + ' ' + p.given + ' ' + (p.doc && p.doc.number) + ' ' + p.ticket).join(' ')).toLowerCase()), [parsed])
  const shown = parsed.records.filter((_, i) => !s || keys[i].includes(s)).length
  const lines = msg.raw.split('\n')
  const ddmmyy = msg.flightDate.slice(8, 10) + msg.flightDate.slice(5, 7) + msg.flightDate.slice(2, 4)

  const copy = () => {
    if (!navigator.clipboard) return toast('Copy is not available in this browser')
    navigator.clipboard.writeText(msg.raw).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600) }).catch(() => toast('Copy is not available in this browser'))
  }
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([msg.raw], { type: 'text/plain' }))
    a.download = 'PNRGOV_' + flightNumber + '_' + ddmmyy + '.txt'
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href)
  }

  return (
    <main className="pg-page pg-result" style={{ display: 'flex' }}>
      <div className="pg-res-bar">
        <button className="pg-btn pg-btn-back" onClick={onBack}><i className="fa-solid fa-arrow-left" /> Back</button>
        <div className="pg-res-title">PNRGOV <span>{flightLabel} · {msg.type}</span></div>
        <div className="pg-sum">
          <div className="pg-sum-item"><span><i className="fa-solid fa-plane" />Flight</span><b>{flightLabel}</b></div>
          <div className="pg-sum-item"><span><i className="fa-regular fa-clock" />Depart time</span><b>{departUS(msg.departsLocal)}</b></div>
          <div className="pg-sum-item"><span><i className="fa-solid fa-route" />City pair</span><b>{msg.origin} → {msg.destination}</b></div>
          <div className="pg-sum-item"><span><i className="fa-solid fa-envelope" />Message type</span><b>{msg.type}</b></div>
          <div className="pg-sum-item"><span><i className="fa-solid fa-circle-info" />Status</span><b className={msg.status === 'Sent' ? '' : 'pg-bad'}>{msg.status}</b></div>
        </div>
      </div>
      {msg.status !== 'Sent' && (
        <div className="pg-error">
          <div className="pg-error-icon"><i className="fa-solid fa-triangle-exclamation" /></div>
          <div className="pg-error-main">
            <h2>PNRGOV - Error during sending</h2>
            <p>An unexpected error has occured during service creation. The message was generated but could not be handed to the <b>TypeAMessaging</b> service.</p>
            <div className="pg-error-actions"><button className={'pg-link-btn' + (errOpen ? ' pg-open' : '')} onClick={() => setErrOpen(!errOpen)}><i className="fa-solid fa-chevron-down" /> Technical details</button></div>
            <div className="pg-error-details" style={{ display: errOpen ? 'block' : 'none' }}>
              <dl className="pg-facts">{ERROR_FACTS.map((f) => <div key={f[0]}><dt>{f[0]}</dt><dd>{f[1]}</dd></div>)}</dl>
              <details className="pg-raw-seg"><summary>Full error text</summary><pre>{msg.error}</pre></details>
            </div>
          </div>
        </div>
      )}
      <div className="pg-msg-card">
        <div className="pg-msg-head">
          <div className="pg-msg-title"><i className="fa-solid fa-envelope-open-text" /> EDIFACT MESSAGE
            <span className="pg-chip-s">{parsed.segments} segments</span><span className="pg-chip-s">{parsed.records.length} PNR records</span><span className="pg-chip-s">{paxCount} passengers</span>
          </div>
          <div className="pg-msg-tools">
            <div className="pg-tabs">
              <button className={'pg-tab' + (tab === 'struct' ? ' pg-tab-on' : '')} onClick={() => setTab('struct')}>Structured</button>
              <button className={'pg-tab' + (tab === 'raw' ? ' pg-tab-on' : '')} onClick={() => setTab('raw')}>Raw EDIFACT</button>
            </div>
            <button className="pg-btn pg-btn-ghost" onClick={copy}>{copied ? <><i className="fa-solid fa-check" /> Copied</> : <><i className="fa-regular fa-copy" /> Copy</>}</button>
            <button className="pg-btn pg-btn-ghost" onClick={download}><i className="fa-solid fa-download" /> Download</button>
          </div>
        </div>
        <div style={{ display: tab === 'struct' ? 'block' : 'none' }}>
          <div className="pg-env">
            <h4>Interchange &amp; flight</h4>
            <div className="pg-env-grid">
              <div><span>Sender</span><b>{el(parsed.header[0], 2)}</b></div><div><span>Recipient</span><b>{el(parsed.header[0], 3)}</b></div>
              <div><span>Message</span><b>{el(parsed.header[2], 2)}</b></div><div><span>Prepared</span><b>{el(parsed.header[0], 4).replace(':', ' · ')}</b></div>
              <div><span>Origin office</span><b>{el(parsed.flight[0], 1)}</b></div><div><span>Equipment</span><b>{el(parsed.flight[2], 1)} seats</b></div>
            </div>
          </div>
          <div className="pg-rec-tools">
            <div className="pg-field-s"><i className="fa-solid fa-magnifying-glass" /><input type="text" placeholder="Search passenger, locator, passport or ticket..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
            <span className="pg-rec-count">{shown} of {parsed.records.length} records</span>
          </div>
          <div>{parsed.records.map((r, i) => (!s || keys[i].includes(s)) && <RecordCard key={i} r={r} n={i + 1} />)}</div>
        </div>
        <div style={{ display: tab === 'raw' ? 'flex' : 'none' }}>
          <pre className="pg-raw">{lines.map((l, i) => <Fragment key={i}><span className="pg-ln">{i + 1}</span>{l}{i < lines.length - 1 ? '\n' : ''}</Fragment>)}</pre>
        </div>
        <div className="pg-msg-foot">
          <span><i className="fa-solid fa-hashtag" /> Interchange <b>0010711447442B</b></span>
          <span><i className="fa-solid fa-list-ol" /> <b>{parsed.segments}</b> lines</span>
          <span><i className="fa-solid fa-weight-hanging" /> <b>{(msg.raw.length / 1024).toFixed(1)}</b> KB</span>
          <span><i className="fa-regular fa-clock" /> Generated <b>{stamp(msg.createdAt)}</b></span>
          {msg.status !== 'Sent' && <span className="pg-foot-bad"><i className="fa-solid fa-circle-xmark" /> Not transmitted</span>}
        </div>
      </div>
    </main>
  )
}

export function PnrGovPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const info = usePnrgov(flightId)
  if (info.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading PNRGov…</div>
  if (info.error || !info.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{info.error?.message ?? 'Flight not found'}</div>
  return <PnrGov info={info.data} />
}

function PnrGov({ info }: { info: PnrgovInfo }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('')
  const [sending, setSending] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState('')
  const [toastOn, setToastOn] = useState(false)
  const [shown, setShown] = useState<PnrgovMessageFull | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const send = useSendPnrgov(info.flightId)
  const resultId = params.get('result') ? Number(params.get('result')) : null
  const fromUrl = usePnrgovMessage(info.flightId, resultId != null && !shown ? resultId : null)
  const msg = shown ?? (resultId != null ? fromUrl.data ?? null : null)

  const first = info.legs[0]
  const stops = [first?.origin, ...info.legs.map((l) => l.destination)]
  const dep = first ? first.flightDate.slice(8, 10) + '/' + first.flightDate.slice(5, 7) + '/' + first.flightDate.slice(0, 4) + ' ' + first.departureTime + ':00' : ''
  const titleDate = info.date.slice(8, 10) + MON[+info.date.slice(5, 7) - 1]
  const flightLabel = label(info.flightNumber)
  useEffect(() => { const t = document.title; document.title = 'PNRGov ' + flightLabel + ' | US-Bangla Inventory'; return () => { document.title = t } }, [flightLabel])

  const countries = Array.from(new Set(info.items.map((i) => i.country)))
  const text = search.trim().toLowerCase()
  const visible = info.items.filter((i: PnrgovItem) => (!country || i.country === country) && (!text || (i.type + ' ' + i.country + ' ' + i.origin + ' ' + i.destination).toLowerCase().includes(text)))

  const toast = (m: string) => { setToastMsg(m); setToastOn(true); clearTimeout(timer.current); timer.current = setTimeout(() => setToastOn(false), 2800) }
  const doSend = (item: PnrgovItem) => {
    if (sending) return
    setSending(item.id)
    // Short "sending" animation, then the result page.
    Promise.all([send.mutateAsync(item.id), new Promise((r) => setTimeout(r, 900))])
      .then(([m]) => { setShown(m); setParams((p) => { p.set('result', String(m.id)); return p }, { replace: true }) })
      .catch((e: Error) => toast(e.message))
      .finally(() => setSending(null))
  }
  const back = () => { setShown(null); setParams((p) => { p.delete('result'); return p }, { replace: true }) }

  return (
    <div id="pnrgovView">
      {msg ? (
        <ResultPage msg={msg} flightNumber={info.flightNumber} onBack={back} toast={toast} />
      ) : (
        <main className="pg-page">
          <h1 className="pg-title">PNRGov {flightLabel} {titleDate}</h1>
          <div className="pg-subtitle">Send passenger name record data to the authorities of each country on this flight</div>
          <div className="pg-chips">
            <span className="pg-chip"><i className="fa-solid fa-plane" /><b>{info.flightNumber}</b></span>
            <span className="pg-chip"><i className="fa-solid fa-route" />{stops.join(' → ')}</span>
            <span className="pg-chip"><i className="fa-regular fa-clock" />Departure <b>{dep}</b> LT</span>
          </div>
          <div className="pg-card">
            <div className="pg-toolbar">
              <div className="pg-tools-left">
                <div className="pg-field pg-search"><i className="fa-solid fa-magnifying-glass" /><input type="text" placeholder="Search type, country or city pair..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
                <select className="pg-field" value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="">All countries</option>
                  {countries.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <span className="pg-count">Showing <b>{visible.length}</b> of <b>{info.items.length}</b></span>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="pg-close-btn" title="Close this tab" onClick={() => navigate('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
              </div>
            </div>
            <div className="pg-table-wrap">
              <table className="pg-table">
                <thead><tr><th style={{ textAlign: 'left' }}>Type PNRGOV</th><th>Country</th><th>City Pair</th><th>Departure time LT</th><th /></tr></thead>
                <tbody>
                  {visible.map((i, n) => (
                    <tr key={i.id} style={{ animationDelay: Math.min(n, 10) * 0.03 + 's' }}>
                      <td className="pg-type-cell"><span className="pg-apis"><span className="pg-dot" />{i.type}</span></td>
                      <td><span className="pg-country">{i.countryCode}</span></td>
                      <td className="pg-pair">{i.origin} <i className="fa-solid fa-arrow-right" /> {i.destination}<span className="pg-leg">(Leg)</span></td>
                      <td className="pg-dep">{i.departsLocal}</td>
                      <td className="pg-act">
                        <button className="pg-btn pg-btn-send" disabled={sending === i.id} onClick={() => doSend(i)}>
                          {sending === i.id ? <><i className="fa-solid fa-circle-notch pg-spin" /> Sending...</> : <><i className="fa-solid fa-paper-plane" /> Send PNRGOV</>}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="pg-empty" style={{ display: visible.length ? 'none' : 'block' }}><i className="fa-solid fa-box-open" />No PNRGov messages match your search.</div>
            </div>
          </div>
        </main>
      )}
      <div className={'pg-toast' + (toastOn ? ' pg-show' : '')}><i className="fa-solid fa-circle-check" /><span>{toastMsg}</span></div>
    </div>
  )
}
