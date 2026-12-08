import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useImports, type ImportMsg } from './api'
import { DAY, FlightGate, L, MultiCombo, PER_PAGE, SelectCombo, downloadText, fmtD, fmtT, iso, like, menuPath, peopleList, tms, useScreenToast, type FlightInfo } from './common'

const PARTNERS = [['1U', 'Google (ITA Software)'], ['1G', 'Galileo 1G'], ['1S', 'Sabre 1S'], ['1E', 'TravelSky 1E']]
const S_CLS: Record<string, string> = { Imported: 'ok', Pending: 'pe', 'Invalid Address': 'ia', 'Invalid Message': 'im' }

interface Form {
  cfD: string; cfT: string; ctD: string; ctT: string; types: string[]; status: string; al: string; fn: string; fd: string; partners: string[]
  hdr: string; content: string; err: string; mid: string; rfD: string; rfT: string; rtD: string; rtT: string; cBy: string; mBy: string; mfD: string; mfT: string; mtD: string; mtT: string; prio: string; per: string
}

const defaults = (f: FlightInfo, now: number): Form => ({
  cfD: iso(now - 30 * DAY), cfT: '00:00:00', ctD: '', ctT: '', types: [], status: '', al: f.al, fn: f.num, fd: f.dateIso, partners: [],
  hdr: '', content: '', err: '', mid: '', rfD: '', rfT: '', rtD: '', rtT: '', cBy: '', mBy: '', mfD: '', mfT: '', mtD: '', mtT: '', prio: '', per: '20',
})

function ok(m: ImportMsg, f: Form): boolean {
  const cFrom = tms(f.cfD, f.cfT, '00:00:00'), cTo = tms(f.ctD, f.ctT, '23:59:59'), rFrom = tms(f.rfD, f.rfT, '00:00:00'), rTo = tms(f.rtD, f.rtT, '23:59:59'), mFrom = tms(f.mfD, f.mfT, '00:00:00'), mTo = tms(f.mtD, f.mtT, '23:59:59')
  const fd = f.fd ? Date.parse(f.fd + 'T00:00:00Z') : null
  const hdr = like(f.hdr), content = like(f.content), err = like(f.err), al = f.al.trim().toUpperCase(), fn = f.fn.trim(), mid = f.mid.trim()
  if (cFrom != null && m.createdAt < cFrom) return false
  if (cTo != null && m.createdAt > cTo) return false
  if (f.types.length && !f.types.includes(m.type)) return false
  if (f.status && m.status !== f.status) return false
  if (al && m.al !== al) return false
  if (fn && parseInt(m.num, 10) !== parseInt(fn, 10)) return false
  if (fd != null && m.fday !== fd) return false
  if (f.partners.length && !f.partners.includes(m.partner)) return false
  if (hdr && !hdr.test(m.hdr)) return false
  if (content && !content.test(m.text)) return false
  if (err && !err.test(m.error || '')) return false
  if (mid && !String(m.id).includes(mid)) return false
  if (rFrom != null && m.recvAt < rFrom) return false
  if (rTo != null && m.recvAt > rTo) return false
  if (f.cBy && m.createdBy !== f.cBy) return false
  if (f.mBy && m.modBy !== f.mBy) return false
  if (mFrom != null && m.modAt < mFrom) return false
  if (mTo != null && m.modAt > mTo) return false
  if (f.prio && m.prio !== f.prio) return false
  return true
}

/** Extract AVS import / Extract SSIM import report. */
export function ImportReportPage({ kind }: { kind: 'avs' | 'ssim' }) {
  return <FlightGate>{(flight, id) => <Report key={id + kind} flight={flight} id={id} kind={kind} />}</FlightGate>
}
export const AvsImportPage = () => <ImportReportPage kind="avs" />
export const SsimImportPage = () => <ImportReportPage kind="ssim" />

function Report({ flight, id, kind }: { flight: FlightInfo; id: string; kind: 'avs' | 'ssim' }) {
  const nav = useNavigate()
  const isSsim = kind === 'ssim'
  const q = useImports(id, kind)
  const msgs = useMemo(() => q.data ?? [], [q.data])
  const [now] = useState(() => Date.now())
  const [form, setForm] = useState<Form>(() => defaults(flight, now))
  const [collapsed, setCollapsed] = useState(true)
  const [toastEl, toast] = useScreenToast('ax')
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const people = useMemo(() => peopleList(msgs.flatMap((m) => [m.createdBy, m.modBy])), [msgs])
  useEffect(() => {
    document.title = 'Extract ' + (isSsim ? 'SSIM' : 'AVS') + ' import | US-Bangla Inventory'
  }, [isSsim])

  const matched = useMemo(() => msgs.filter((m) => ok(m, form)).sort((a, b) => b.createdAt - a.createdAt), [msgs, form])
  const per = +form.per || 20
  const rows = matched.slice(0, per)

  const crit: string[] = []
  if (form.partners.length) crit.push('Partner: ' + form.partners.join(', '))
  ;([['hdr', 'Header'], ['content', 'Content'], ['err', 'Error'], ['mid', 'Id']] as const).forEach(([k, t]) => form[k].trim() && crit.push(t + ': ' + form[k].trim()))
  if (form.rfD || form.rtD) crit.push('Received between')
  if (form.cBy) crit.push('Created by: ' + form.cBy)
  if (form.mBy) crit.push('Modified by: ' + form.mBy)
  if (form.mfD || form.mtD) crit.push('Modified between')
  if (form.prio) crit.push('Priority: ' + form.prio)

  const extract = () => {
    if (!matched.length) return toast('Nothing to extract for these criteria', { icon: 'fa-triangle-exclamation' })
    const head = (isSsim ? 'SSIM' : 'AVS') + ' IMPORT REPORT - ' + flight.code + ' - generated ' + fmtD(now) + ' ' + fmtT(now) + ' GMT - ' + matched.length + ' message(s)\n\n'
    const txt = head + matched.map((m) => '==== MESSAGE #' + m.id + ' | ' + m.type + ' | ' + m.status + ' | ' + m.partner + ' | received ' + fmtD(m.recvAt) + ' ' + fmtT(m.recvAt) + ' GMT' + (m.error ? ' | ' + m.error : '') + ' ====\n' + m.text).join('\n\n') + '\n'
    downloadText((isSsim ? 'ssim_import_' : 'avs_import_') + flight.code + '.txt', txt)
    toast(matched.length + ' message(s) extracted to text file', { icon: 'fa-download' })
  }

  const dt = (label: string, icon: string | null, d: keyof Form, t: keyof Form) => (
    <div className="ax-f">
      <label>{icon && <i className={icon} />}{label}</label>
      <div className="ax-dt">
        <input type="date" className="ax-in" value={form[d] as string} onChange={(e) => set(d, e.target.value as never)} />
        <input type="time" step="1" className="ax-in" value={form[t] as string} onChange={(e) => set(t, e.target.value as never)} />
      </div>
    </div>
  )
  const area = (label: string, k: keyof Form, ph: string) => (
    <div className="ax-f"><label>{label}</label><textarea className="ax-ta" placeholder={ph} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} /></div>
  )

  return (
    <div id="axView">
      <main className="ax-page">
        <nav className="ax-crumbs"><i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><span>Flight List</span><i className="fa-solid fa-chevron-right" /><span>Message exchange</span><i className="fa-solid fa-chevron-right" /><b>{isSsim ? 'Extract SSIM import' : 'Extract AVS import'}</b></nav>
        <h1 className="ax-title">
          <i className="fa-solid fa-file-export" />
          <span>{isSsim ? 'Extract SSIM import report' : 'Extract AVS import report'}<small>{isSsim ? 'Export the flight schedule messages imported from your partners' : 'Export the availability messages imported from your partners'}</small></span>
        </h1>
        <section className="ax-flight">
          <span className="ax-fn">{flight.code}</span>
          <div className="ax-fi"><label>Date</label><b>{flight.dayText}</b></div>
          <div className="ax-fi"><label>Route</label><b>{flight.route}</b></div>
          <div className="ax-fi"><label>Departure</label><b>{flight.time}</b></div>
          <div className="ax-fi"><label>Aircraft</label><b>{flight.aircraft}</b></div>
          <span className="ax-sync">Synced with Flight List</span>
        </section>
        <section className={`ax-card${collapsed ? ' collapsed' : ''}`}>
          <div className="ax-body">
            <div className="ax-form">
              {dt('Created between the', 'fa-regular fa-calendar', 'cfD', 'cfT')}
              {dt('and the', 'fa-regular fa-calendar-check', 'ctD', 'ctT')}
              <div className="ax-pair">
                <div className="ax-f"><label><i className="fa-solid fa-tag" />Type</label><div><MultiCombo p="ax" options={L(isSsim ? ['SSM', 'ASM'] : ['AVS', 'AVS RECAP'])} placeholder="Nothing selected" value={form.types} onChange={(v) => set('types', v)} /></div></div>
                <div className="ax-f"><label><i className="fa-solid fa-signal" />Status</label><div><SelectCombo p="ax" options={L(['Imported', 'Pending', 'Invalid Address', 'Invalid Message'])} blank="-- All --" placeholder="-- All --" value={form.status} onChange={(v) => set('status', v)} /></div></div>
              </div>
              <div className="ax-f"><label><i className="fa-solid fa-plane" />Airline designator / Flight number</label><div className="ax-fl"><input className="ax-in" maxLength={3} placeholder="BS" value={form.al} onChange={(e) => set('al', e.target.value)} /><input className="ax-in" maxLength={5} placeholder="Flight no." value={form.fn} onChange={(e) => set('fn', e.target.value)} /></div></div>
              <div className="ax-f"><label><i className="fa-regular fa-calendar-days" />Flight date</label><input type="date" className="ax-in" value={form.fd} onChange={(e) => set('fd', e.target.value)} /></div>
              <div className="ax-f"><label><i className="fa-solid fa-handshake" />Partner</label><div><MultiCombo p="ax" search options={PARTNERS.map((p) => ({ v: p[0], l: p[0] + ' - ' + p[1] }))} placeholder="Nothing selected" value={form.partners} onChange={(v) => set('partners', v)} /></div></div>
            </div>
            <div className="ax-more">
              <div className="ax-sec"><span>Message content</span></div>
              <div className="ax-form">
                {area('Message header', 'hdr', 'e.g. HDQSC1S')}
                {area('Message content', 'content', 'e.g. BS201%OCT26  ( % = wildcard )')}
                {area('Error message', 'err', 'e.g. syntax')}
                <div className="ax-f"><label>Message Id</label><input className="ax-in" inputMode="numeric" placeholder="e.g. 189402707" value={form.mid} onChange={(e) => set('mid', e.target.value)} /></div>
                <div className="ax-f"><label>Error priority</label><div><SelectCombo p="ax" options={L(['High', 'Medium', 'Low', 'None'])} blank="All" placeholder="All" value={form.prio} onChange={(v) => set('prio', v)} /></div></div>
                <div className="ax-f"><label>Number of results</label><div><SelectCombo p="ax" options={L(PER_PAGE)} placeholder="20" value={form.per} onChange={(v) => set('per', v || '20')} /></div></div>
              </div>
              <div className="ax-sec"><span>Dates &amp; audit</span></div>
              <div className="ax-form">
                {dt('Received between the', null, 'rfD', 'rfT')}
                {dt('and the', null, 'rtD', 'rtT')}
                <div className="ax-f"><label>Created by</label><div><SelectCombo p="ax" search options={L(people)} blank="Anyone" placeholder="Anyone" value={form.cBy} onChange={(v) => set('cBy', v)} /></div></div>
                {dt('Modified between the', null, 'mfD', 'mfT')}
                {dt('and the', null, 'mtD', 'mtT')}
                <div className="ax-f"><label>Modified by</label><div><SelectCombo p="ax" search options={L(people)} blank="Anyone" placeholder="Anyone" value={form.mBy} onChange={(v) => set('mBy', v)} /></div></div>
              </div>
            </div>
            <div className="ax-crit">{crit.map((t) => <span key={t}>{t}</span>)}</div>
          </div>
          <footer className="ax-foot">
            <button type="button" className="ax-btn ghost" onClick={() => setForm(defaults(flight, now))}><i className="fa-solid fa-rotate-left" /> Reset all</button>
            <button type="button" className="ax-btn crit" onClick={() => setCollapsed(!collapsed)}><i className={`fa-solid ${collapsed ? 'fa-eye' : 'fa-eye-slash'}`} /><span>Search criteria</span></button>
            <button type="button" className="ax-btn ext" disabled={!matched.length} onClick={extract}><i className="fa-solid fa-download" /> Extract to text file</button>
            <button type="button" className="ax-btn back" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>
          </footer>
        </section>
        <section className="ax-res">
          <div className="ax-res-h">
            <div className="ax-count">Messages matching your criteria: <b>{matched.length}</b><small>{matched.length > per ? `(showing first ${per})` : ''}</small></div>
            <span className="ax-note"><i className="fa-regular fa-clock" /> All times are GMT &middot; the report contains every matching message</span>
          </div>
          <div className="ax-scroll">
            <table className="ax-tab">
              <thead><tr><th>Message</th><th>Type</th><th>Flight</th><th>Partner</th><th>Status</th><th>Received (GMT)</th><th>Created by</th></tr></thead>
              <tbody>
                {q.isLoading ? (
                  <tr><td colSpan={7}><div className="ax-empty"><i className="fa-solid fa-spinner fa-spin" />Loading messages…</div></td></tr>
                ) : q.error ? (
                  <tr><td colSpan={7}><div className="ax-empty"><i className="fa-solid fa-triangle-exclamation" />{q.error.message}</div></td></tr>
                ) : rows.length ? (
                  rows.map((m) => (
                    <tr key={m.id}>
                      <td><span className="ax-id">#{m.id}</span><div className="ax-mono">{m.hdr}</div></td>
                      <td><span className={`ax-pill${m.type === 'AVS' || m.type === 'SSM' ? ' rc' : ''}`}>{m.type}</span></td>
                      <td><b>{m.flight}</b><div className="ax-mono">{fmtD(m.fday)}</div></td>
                      <td><b>{m.partner}</b><div className="ax-mono">{m.partnerName}</div></td>
                      <td><span className={`ax-badge ${S_CLS[m.status]}`}>{m.status}</span></td>
                      <td>{fmtD(m.recvAt)}<div className="ax-mono">{fmtT(m.recvAt)}</div></td>
                      <td>{m.createdBy}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={7}><div className="ax-empty"><i className="fa-regular fa-envelope-open" />No imported AVS messages match your search criteria.</div></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      {toastEl}
    </div>
  )
}
