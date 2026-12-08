import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '@/api/client'
import { useQueue, useResend, type QueueMsg, type QueueKind } from './api'
import { DAY, FlightGate, L, MultiCombo, PER_PAGE, Pager, SelectCombo, copyText, downloadText, fmtD, fmtT, iso, like, menuPath, peopleList, tms, useScreenToast, type FlightInfo } from './common'

const PARTNERS = [['XD', 'Cirium'], ['1E', 'TravelSky 1E'], ['CR', 'OAG CR'], ['1G', 'Galileo 1G'], ['1S', 'Sabre 1S']]
const STATUSES = ['Sent', 'Not Sent', 'Invalid Address', 'Invalid Message'] as const
const STATUS_CLS: Record<string, string> = { Sent: 'sent', 'Not Sent': 'ns', 'Invalid Address': 'ia', 'Invalid Message': 'im' }
const STATUS_ICON: Record<string, string> = { Sent: 'fa-circle-check', 'Not Sent': 'fa-hourglass-half', 'Invalid Address': 'fa-location-crosshairs', 'Invalid Message': 'fa-triangle-exclamation' }
const STATUS_ORDER: Record<string, number> = { 'Not Sent': 0, 'Invalid Address': 1, 'Invalid Message': 2, Sent: 3 }
const canResend = (m: QueueMsg) => m.status === 'Not Sent' || m.status === 'Invalid Address'

interface Form {
  cfD: string; cfT: string; ctD: string; ctT: string; type: string; status: string; al: string; fn: string; fd: string; partners: string[]
  hdr: string; content: string; err: string; assoc: string; mid: string; sfD: string; sfT: string; stD: string; stT: string
  cBy: string; mBy: string; mfD: string; mfT: string; mtD: string; mtT: string; prio: string; per: string
}

const defaults = (mine: FlightInfo, defType: string, now: number): Form => ({
  cfD: iso(now - 180 * DAY), cfT: '00:00:01', ctD: iso(now), ctT: '23:59:59', type: defType, status: '', al: mine.al, fn: mine.num, fd: mine.dateIso, partners: [],
  hdr: '', content: '', err: '', assoc: '', mid: '', sfD: '', sfT: '', stD: '', stT: '', cBy: '', mBy: '', mfD: '', mfT: '', mtD: '', mtT: '', prio: '', per: '20',
})

function readFilters(f: Form) {
  return {
    cFrom: tms(f.cfD, f.cfT, '00:00:00'), cTo: tms(f.ctD, f.ctT, '23:59:59'), type: f.type, status: f.status, al: f.al.trim().toUpperCase(), fn: f.fn.trim(), fd: f.fd ? Date.parse(f.fd + 'T00:00:00Z') : null,
    partners: f.partners, hdr: like(f.hdr), content: like(f.content), err: like(f.err), assoc: f.assoc.trim(), mid: f.mid.trim(), sFrom: tms(f.sfD, f.sfT, '00:00:00'), sTo: tms(f.stD, f.stT, '23:59:59'),
    cBy: f.cBy, mBy: f.mBy, mFrom: tms(f.mfD, f.mfT, '00:00:00'), mTo: tms(f.mtD, f.mtT, '23:59:59'), prio: f.prio,
  }
}
type Flt = ReturnType<typeof readFilters>

function matches(m: QueueMsg, f: Flt, skipStatus = false): boolean {
  if (f.cFrom != null && m.createdAt < f.cFrom) return false
  if (f.cTo != null && m.createdAt > f.cTo) return false
  if (f.type && m.type !== f.type) return false
  if (!skipStatus && f.status && m.status !== f.status) return false
  if (f.al && m.al !== f.al) return false
  if (f.fn && parseInt(m.num, 10) !== parseInt(f.fn, 10)) return false
  if (f.fd != null && !(m.pS <= f.fd && f.fd <= m.pE)) return false
  if (f.partners.length && !f.partners.includes(m.partner)) return false
  if (f.hdr && !f.hdr.test(m.hdr)) return false
  if (f.content && !f.content.test(m.text)) return false
  if (f.err && !f.err.test(m.error || '')) return false
  if (f.assoc && !String(m.assoc).includes(f.assoc)) return false
  if (f.mid && !String(m.id).includes(f.mid)) return false
  if (f.sFrom != null && (m.sentAt == null || m.sentAt < f.sFrom)) return false
  if (f.sTo != null && (m.sentAt == null || m.sentAt > f.sTo)) return false
  if (f.cBy && m.createdBy !== f.cBy) return false
  if (f.mBy && m.modBy !== f.mBy) return false
  if (f.mFrom != null && m.modAt < f.mFrom) return false
  if (f.mTo != null && m.modAt > f.mTo) return false
  if (f.prio && m.prio !== f.prio) return false
  return true
}

export function SsmQueuePage() {
  return <FlightGate>{(flight, id) => <Queue key={id} flight={flight} id={id} />}</FlightGate>
}

function Queue({ flight, id }: { flight: FlightInfo; id: string }) {
  const nav = useNavigate()
  const [qs] = useSearchParams()
  const kind = qs.get('kind')
  const isAvs = kind === 'avs'
  const queue: QueueKind = isAvs ? 'avs' : 'ssm'
  const defType = isAvs ? 'AVS' : qs.get('type') === 'ASM' ? 'ASM' : 'SSM'
  const q = useQueue(id, queue)
  const resend = useResend(id, queue)
  const msgs = useMemo(() => q.data ?? [], [q.data])
  const [now] = useState(() => Date.now())
  const [form, setForm] = useState<Form>(() => defaults(flight, defType, now))
  const [flt, setFlt] = useState<Flt>(() => readFilters(defaults(flight, defType, now)))
  const [page, setPage] = useState(1)
  const [sortKey, setSortKey] = useState<'status' | 'createdAt' | 'sentAt'>('createdAt')
  const [sortDir, setSortDir] = useState(-1)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState<Set<number>>(new Set())
  const [collapsed, setCollapsed] = useState(true)
  const [toastEl, toast] = useScreenToast('sq')
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const per = +form.per || 20

  useEffect(() => {
    document.title = (isAvs ? 'AVS ' : kind === 'booking' ? 'Messages ' : 'SSM ') + flight.code + ' | US-Bangla Inventory'
  }, [isAvs, kind, flight.code])

  const search = (f: Form = form, keepPage = false) => {
    setFlt(readFilters(f))
    if (!keepPage) {
      setPage(1)
      setSelected(new Set())
    }
  }

  const filtered = useMemo(() => {
    const key = (m: QueueMsg) => (sortKey === 'status' ? STATUS_ORDER[m.status] : (m[sortKey] ?? -1))
    return msgs.filter((m) => matches(m, flt)).sort((a, b) => (key(a) - key(b)) * sortDir || b.createdAt - a.createdAt)
  }, [msgs, flt, sortKey, sortDir])
  const n = filtered.length
  const pages = Math.max(1, Math.ceil(n / per))
  const cur = Math.min(page, pages)
  const start = (cur - 1) * per
  const rows = filtered.slice(start, start + per)
  const base = useMemo(() => msgs.filter((m) => matches(m, flt, true)), [msgs, flt])
  const cnt = (s: string) => base.filter((m) => m.status === s).length
  const people = useMemo(() => peopleList(msgs.flatMap((m) => [m.createdBy, m.modBy])), [msgs])

  const crit: string[] = []
  if (form.partners.length) crit.push('Partner: ' + form.partners.join(', '))
  ;([['hdr', 'Header'], ['content', 'Content'], ['err', 'Error'], ['assoc', 'GDS msg'], ['mid', 'Id']] as const).forEach(([k, t]) => form[k].trim() && crit.push(t + ': ' + form[k].trim()))
  if (form.sfD || form.stD) crit.push('Sent between')
  if (form.cBy) crit.push('Created by: ' + form.cBy)
  if (form.mBy) crit.push('Modified by: ' + form.mBy)
  if (form.mfD || form.mtD) crit.push('Modified between')
  if (form.prio) crit.push('Priority: ' + form.prio)

  const doCopy = async (t: string, ok: string) => ((await copyText(t)) ? toast(ok) : toast('Copy failed', { icon: 'fa-triangle-exclamation' }))
  const doResend = (ids: number[]) => {
    const list = ids.map((i) => msgs.find((m) => m.id === i)).filter((m): m is QueueMsg => !!m && canResend(m) && !busy.has(m.id))
    if (!list.length) return toast('Nothing to resend', { icon: 'fa-circle-info' })
    setBusy(new Set(list.map((m) => m.id)))
    const t0 = Date.now()
    resend.mutate(list.map((m) => m.id), {
      onSuccess: (r) => setTimeout(() => {
        setBusy(new Set())
        setSelected(new Set())
        toast(r.resent + (r.resent === 1 ? ' message' : ' messages') + ' resent to GDS queue', {}, 2400)
      }, Math.max(0, 900 - (Date.now() - t0))),
      onError: (e) => {
        setBusy(new Set())
        toast(e instanceof ApiError ? e.message : 'Resend failed', { icon: 'fa-triangle-exclamation' })
      },
    })
  }
  const extract = () => {
    if (!filtered.length) return
    const txt = filtered.map((m) => '==== MESSAGE #' + m.id + ' | ' + m.type + ' ' + m.action + ' | ' + m.status + ' | ' + m.partner + ' | created ' + fmtD(m.createdAt) + ' ' + fmtT(m.createdAt) + ' GMT by ' + m.createdBy + (m.error ? ' | ' + m.error : '') + ' ====\n' + m.text).join('\n\n') + '\n'
    downloadText((isAvs ? 'avs_queue_' : 'ssm_queue_') + flight.code + '.txt', txt)
    toast(filtered.length + ' messages extracted', { icon: 'fa-download' }, 2400)
  }
  const sortBy = (k: 'status' | 'createdAt' | 'sentAt') => {
    if (sortKey === k) setSortDir(-sortDir)
    else {
      setSortKey(k)
      setSortDir(k === 'status' ? 1 : -1)
    }
    search(form, true)
  }
  const gotoPage = (p: number) => {
    setPage(p)
    if (root.current && card.current) root.current.scrollTop = Math.max(0, card.current.offsetTop + card.current.offsetHeight - 10)
  }
  const th = (k: 'status' | 'createdAt' | 'sentAt', label: string) => (
    <div className={`srt${sortKey === k ? ' on' : ''}`} onClick={() => sortBy(k)}>
      {label} <i className={'fa-solid ' + (sortKey === k ? (sortDir > 0 ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort')} />
    </div>
  )
  const pageAll = rows.length > 0 && rows.every((m) => selected.has(m.id))
  const title = isAvs
    ? { last: 'AVS', h: 'AVS – Check of Messages to GDS Queue', s: 'Availability messages sent to partners for the selected flight' }
    : kind === 'booking'
      ? { last: 'Booking messages', h: 'Check of Messages to GDS Queue', s: 'Messages sent to partners for the selected flight' }
      : { last: 'SSM', h: 'SSIM – Check of Messages to GDS Queue', s: 'Schedule messages sent to partners for the selected flight' }
  const typeOpts = isAvs ? [{ v: 'AVS', l: 'AVS' }, { v: 'AVS RECAP', l: 'AVS RECAP' }] : [{ v: 'SSM', l: 'SSM' }, { v: 'ASM', l: 'ASM' }]

  const dt = (label: string, icon: string | null, d: keyof Form, t: keyof Form) => (
    <div className="sq-f">
      <label>{icon && <i className={icon} />}{label}</label>
      <div className="sq-dt">
        <input type="date" className="sq-in" value={form[d] as string} onChange={(e) => set(d, e.target.value as never)} />
        <input type="time" step="1" className="sq-in" value={form[t] as string} onChange={(e) => set(t, e.target.value as never)} />
      </div>
    </div>
  )
  const area = (label: string, k: keyof Form, ph: string) => (
    <div className="sq-f"><label>{label}</label><textarea className="sq-ta" placeholder={ph} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} /></div>
  )

  return (
    <div id="ssmView" ref={root}>
      <main className="sq-page">
        <header className="sq-head">
          <div>
            <nav className="sq-crumbs">
              <i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><span>Flight List</span><i className="fa-solid fa-chevron-right" /><b>Communication</b><i className="fa-solid fa-chevron-right" /><b>{title.last}</b>
            </nav>
            <h1 className="sq-title"><i className="fa-solid fa-message" /><span>{title.h}<small>{title.s}</small></span></h1>
          </div>
          <button className="sq-btn sq-btn-ghost sq-btn-close" type="button" onClick={() => nav('/flights/list')}><i className="fa-solid fa-xmark" /> Close</button>
        </header>

        <section className="sq-flight">
          <div className="sq-fn"><b>{flight.code}</b><small>{flight.dayText}</small></div>
          <div className="sq-fitem"><label>Route</label><b>{flight.route}</b></div>
          <div className="sq-fitem"><label>Departure</label><b>{flight.time}</b></div>
          <div className="sq-fitem"><label>Aircraft</label><b>{flight.aircraft}</b></div>
          <div className="sq-fitem"><label>Seats</label><b>{flight.capacity} ({flight.used} used · {flight.available} free)</b></div>
          <span className="sq-sync"><i className="fa-solid fa-link" /> Synced with Flight List</span>
        </section>

        <section className={`sq-card${collapsed ? ' collapsed' : ''}`} ref={card} onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && !(e.target as HTMLElement).classList.contains('sq-csearch')) search() }}>
          <div className="sq-body">
            <div className="sq-form">
              {dt('Created between the', 'fa-regular fa-calendar', 'cfD', 'cfT')}
              {dt('and the', 'fa-regular fa-calendar-check', 'ctD', 'ctT')}
              <div className="sq-pair">
                <div className="sq-f"><label><i className="fa-solid fa-tag" />Type</label><div><SelectCombo p="sq" options={typeOpts} blank="All types" placeholder="All types" value={form.type} onChange={(v) => set('type', v)} /></div></div>
                <div className="sq-f"><label><i className="fa-solid fa-signal" />Status</label><div><SelectCombo p="sq" options={L([...STATUSES])} blank="All" placeholder="All" value={form.status} onChange={(v) => set('status', v)} /></div></div>
              </div>
              <div className="sq-f"><label><i className="fa-solid fa-plane" />Airline designator / Flight number</label><div className="sq-fl"><input className="sq-in" maxLength={3} placeholder="BS" value={form.al} onChange={(e) => set('al', e.target.value)} /><input className="sq-in" maxLength={5} placeholder="Flight no." value={form.fn} onChange={(e) => set('fn', e.target.value)} /></div></div>
              <div className="sq-f"><label><i className="fa-regular fa-calendar-days" />Flight date</label><input type="date" className="sq-in" value={form.fd} onChange={(e) => set('fd', e.target.value)} /></div>
              <div className="sq-f"><label><i className="fa-solid fa-handshake" />Partner</label><div><MultiCombo p="sq" search options={PARTNERS.map((p) => ({ v: p[0], l: p[0] + ' - ' + p[1] }))} placeholder="Nothing selected" value={form.partners} onChange={(v) => set('partners', v)} /></div></div>
            </div>
            <div className="sq-more">
              <div className="sq-sec"><span>Message content</span></div>
              <div className="sq-form">
                {area('Message header', 'hdr', 'e.g. SWIRM1G')}
                {area('Message content', 'content', 'e.g. BS201%OCT26  ( % = wildcard )')}
                {area('Error message', 'err', 'e.g. syntax')}
                <div className="sq-f"><label>Id associated GDS msg</label><input className="sq-in" inputMode="numeric" placeholder="e.g. 7123456" value={form.assoc} onChange={(e) => set('assoc', e.target.value)} /></div>
                <div className="sq-f"><label>Message Id</label><input className="sq-in" inputMode="numeric" placeholder="e.g. 189302707" value={form.mid} onChange={(e) => set('mid', e.target.value)} /></div>
                <div className="sq-pair">
                  <div className="sq-f"><label>Error priority</label><div><SelectCombo p="sq" options={L(['High', 'Medium', 'Low', 'None'])} blank="All" placeholder="All" value={form.prio} onChange={(v) => set('prio', v)} /></div></div>
                  <div className="sq-f"><label>Number of results</label><div><SelectCombo p="sq" options={L(PER_PAGE)} placeholder="20" value={form.per} onChange={(v) => { const f = { ...form, per: v || '20' }; setForm(f); search(f) }} /></div></div>
                </div>
              </div>
              <div className="sq-sec"><span>Dates &amp; audit</span></div>
              <div className="sq-form">
                {dt('Sent between the', null, 'sfD', 'sfT')}
                {dt('and the', null, 'stD', 'stT')}
                <div className="sq-f"><label>Created by</label><div><SelectCombo p="sq" search options={L(people)} blank="Anyone" placeholder="Anyone" value={form.cBy} onChange={(v) => set('cBy', v)} /></div></div>
                {dt('Modified between the', null, 'mfD', 'mfT')}
                {dt('and the', null, 'mtD', 'mtT')}
                <div className="sq-f"><label>Modified by</label><div><SelectCombo p="sq" search options={L(people)} blank="Anyone" placeholder="Anyone" value={form.mBy} onChange={(v) => set('mBy', v)} /></div></div>
              </div>
            </div>
            <div className="sq-crit">{crit.map((t) => <span key={t}>{t}</span>)}</div>
          </div>
          <footer className="sq-foot">
            <div className="sq-foot-btns">
              <button className="sq-btn sq-btn-ghost" type="button" onClick={() => { const f = defaults(flight, defType, now); setForm(f); search(f) }}><i className="fa-solid fa-rotate-left" /> Reset all</button>
              <button className="sq-btn sq-btn-crit" type="button" onClick={() => setCollapsed(!collapsed)}><i className={`fa-solid ${collapsed ? 'fa-eye' : 'fa-eye-slash'}`} /><span>Search criteria</span></button>
              <button className="sq-btn sq-btn-primary" type="button" onClick={() => search()}><i className="fa-solid fa-magnifying-glass" /> Search</button>
              <button className="sq-btn sq-btn-teal" type="button" disabled={!n} onClick={extract}><i className="fa-solid fa-download" /> Extract to text file</button>
              <button className="sq-btn sq-btn-back" type="button" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to the menu</button>
            </div>
          </footer>
        </section>

        <div className="sq-stats">
          {([['', 'All', base.length, 'fa-layer-group', ''], ['Sent', 'Sent', cnt('Sent'), 'fa-circle-check', 'c-sent'], ['Not Sent', 'Not Sent', cnt('Not Sent'), 'fa-hourglass-half', 'c-ns'], ['Invalid Address', 'Invalid Address', cnt('Invalid Address'), 'fa-location-crosshairs', 'c-ia'], ['Invalid Message', 'Invalid Message', cnt('Invalid Message'), 'fa-triangle-exclamation', 'c-im']] as const).map((c) => (
            <button key={c[1]} type="button" className={`sq-chip ${c[4]}${form.status === c[0] ? ' on' : ''}`} onClick={() => { const f = { ...form, status: c[0] }; setForm(f); search(f) }}>
              <i className={`fa-solid ${c[3]}`} />{c[1]} <b>{c[2]}</b>
            </button>
          ))}
        </div>
        <div className="sq-resbar">
          <div className="sq-count">Number of results: <b>{n}</b><small>{n ? `(showing ${start + 1}–${start + rows.length})` : ''}</small></div>
          <div className="sq-pager">{n > per && <Pager page={cur} pages={pages} onPage={gotoPage} />}</div>
        </div>
        <div className={`sq-bulk${selected.size > 0 ? ' show' : ''}`}>
          <span><b>{selected.size}</b> selected</span>
          <button className="sq-btn sq-btn-teal" type="button" onClick={() => doResend([...selected])}><i className="fa-solid fa-paper-plane" /> Resend</button>
          <button className="sq-btn sq-btn-ghost" type="button" onClick={() => doCopy([...selected].map((i) => msgs.find((m) => m.id === i)!).filter(Boolean).sort((a, b) => b.createdAt - a.createdAt).map((m) => m.text).join('\n\n'), selected.size + ' messages copied')}><i className="fa-regular fa-copy" /> Copy</button>
          <button className="sq-btn sq-btn-ghost" type="button" onClick={() => setSelected(new Set())}>Clear selection</button>
        </div>
        <div className="sq-twrap">
          <div className="sq-tab">
            <div className="sq-th">
              <div className="ctr"><input type="checkbox" title="Select page" checked={pageAll} onChange={(e) => setSelected((s) => { const x = new Set(s); rows.forEach((m) => (e.target.checked ? x.add(m.id) : x.delete(m.id))); return x })} /></div>
              <div>Message</div><div>Content</div><div>Partner</div>
              {th('status', 'Status')}{th('createdAt', 'Created (GMT)')}{th('sentAt', 'Sent (GMT)')}
              <div className="ctr">Actions</div>
            </div>
            <div>
              {q.isLoading ? (
                <div className="sq-empty"><i className="fa-solid fa-spinner fa-spin" />Loading messages…</div>
              ) : q.error ? (
                <div className="sq-empty"><i className="fa-solid fa-triangle-exclamation" />{q.error.message}</div>
              ) : rows.length ? (
                rows.map((m) => <Row key={m.id} m={m} sel={selected.has(m.id)} busy={busy.has(m.id)}
                  onPick={(on) => setSelected((s) => { const x = new Set(s); if (on) x.add(m.id); else x.delete(m.id); return x })}
                  onCopy={() => doCopy(m.text, 'Message #' + m.id + ' copied')} onResend={() => doResend([m.id])} />)
              ) : (
                <div className="sq-empty"><i className="fa-regular fa-envelope-open" />No messages match your search criteria.</div>
              )}
            </div>
          </div>
        </div>
        <div className="sq-resbar sq-bottom"><div /><div className="sq-pager">{n > per && <Pager page={cur} pages={pages} onPage={gotoPage} />}</div></div>
      </main>
      {toastEl}
    </div>
  )
}

function Row({ m, sel, busy, onPick, onCopy, onResend }: { m: QueueMsg; sel: boolean; busy: boolean; onPick: (on: boolean) => void; onCopy: () => void; onResend: () => void }) {
  const c = STATUS_CLS[m.status]
  const ai = 3 + m.lines.indexOf(m.action)
  const body = [m.hdr, m.orig, m.type, ...m.lines].map((l, i) => {
    const cls = i === 0 ? 'h' : i === 1 ? 'o' : i === 2 ? 't' : i === ai ? 'a' : ''
    return cls ? <span key={i} className={cls}>{l + (i < m.lines.length + 2 ? '\n' : '')}</span> : l + (i < m.lines.length + 2 ? '\n' : '')
  })
  return (
    <div className={`sq-row st-${c}${sel ? ' sel' : ''}`}>
      <div className="sq-c sq-chk"><input type="checkbox" className="sq-pick" checked={sel} onChange={(e) => onPick(e.target.checked)} /></div>
      <div className="sq-c sq-meta">
        <span className="sq-mid">#{m.id}</span>
        <span className="sq-pills"><span className={`sq-pill tp-${m.type.replace(' ', '')}`}>{m.type}</span><span className="sq-pill act">{m.action}</span></span>
        <span className="sq-trans"><i className="fa-solid fa-network-wired" />TypeB - {m.transport}</span>
        {m.scope && (
          <span className={`sq-scope ${m.type}`} title={m.type === 'ASM' ? 'ASM: one specific date, no frequency pattern' : 'SSM: period of operation with days-of-operation pattern'}>
            <i className={`fa-regular ${m.type === 'ASM' ? 'fa-calendar' : 'fa-calendar-days'}`} />{m.scope}
          </span>
        )}
      </div>
      <div className="sq-c sq-msg">
        <pre>{body}</pre>
        {m.error && <div className="sq-err"><i className="fa-solid fa-circle-info" /><span>{m.error}</span></div>}
      </div>
      <div className="sq-c sq-partner"><b>{m.partner}</b><small>{m.partnerName}</small></div>
      <div className="sq-c sq-stat"><span className={`sq-badge ${c}`}><i className={`fa-solid ${STATUS_ICON[m.status]}`} />{m.status}</span><small>GDS #{m.assoc} · {m.prio}</small></div>
      <div className="sq-c sq-created"><b>{m.createdBy}</b><small>{fmtD(m.createdAt)} {fmtT(m.createdAt)}</small></div>
      <div className="sq-c sq-sent">
        {m.sentAt ? <><b>{fmtD(m.sentAt)} {fmtT(m.sentAt)}</b><small>by {m.modBy}</small></> : <><b className="none">Not sent</b><small>Modified {fmtD(m.modAt)} {fmtT(m.modAt)}</small></>}
      </div>
      <div className="sq-c sq-act">
        <button type="button" className="sq-ib" onClick={onCopy}><i className="fa-regular fa-copy" /> Copy</button>
        {busy ? (
          <button type="button" className="sq-ib go" disabled><i className="fa-solid fa-circle-notch sq-spin" /> Sending</button>
        ) : canResend(m) ? (
          <button type="button" className="sq-ib go" onClick={onResend}><i className="fa-solid fa-paper-plane" /> Resend</button>
        ) : m.status === 'Invalid Message' ? (
          <button type="button" className="sq-ib" disabled title="Correct the message before resending"><i className="fa-solid fa-ban" /> Resend</button>
        ) : null}
      </div>
    </div>
  )
}
