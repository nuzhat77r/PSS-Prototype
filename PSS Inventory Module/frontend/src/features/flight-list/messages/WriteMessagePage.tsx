import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmModal } from '@/components/ConfirmModal'
import { PageHeader } from '@/components/PageHeader'
import { ApiError } from '@/api/client'
import { useOutbox, useOutboxMutations, type OutboxInput, type OutboxMsg } from './api'
import { DAY, FlightGate, FlightStrip, L, MultiCombo, PER_PAGE, Pager, SelectCombo, downloadText, fmtD, fmtT, iso, like, menuPath, peopleList, tms, useScreenToast, type FlightInfo } from './common'

const TYPES = ['AKA', 'ASC', 'ASM', 'AVA', 'AVN', 'AVR', 'AVS', 'DVD', 'ETE', 'ETK', 'MAS', 'NAC', 'NAR', 'NCO', 'NRL', 'PDM', 'RAS', 'RLR', 'RQR', 'RVR', 'SSM', 'TRL']
const PARTNERS = [['XD', 'Cirium'], ['1E', 'TravelSky 1E'], ['CR', 'OAG CR'], ['1G', 'Galileo 1G'], ['1S', 'Sabre 1S']]
const S_CLS: Record<string, string> = { Sent: 'sent', 'Not Sent': 'ns', 'Invalid Address': 'ia', 'Invalid Message': 'im' }

interface Form {
  cfD: string; cfT: string; ctD: string; ctT: string; types: string[]; status: string; al: string; fn: string; fd: string; partners: string[]
  hdr: string; content: string; err: string; assoc: string; mid: string; sfD: string; sfT: string; stD: string; stT: string
  cBy: string; mBy: string; mfD: string; mfT: string; mtD: string; mtT: string; prio: string; per: string
}

const defaults = (f: FlightInfo, now: number): Form => ({
  cfD: iso(now - 120 * DAY), cfT: '00:00:00', ctD: '', ctT: '', types: [], status: '', al: f.al, fn: f.num, fd: f.dateIso, partners: [],
  hdr: '', content: '', err: '', assoc: '', mid: '', sfD: '', sfT: '', stD: '', stT: '', cBy: '', mBy: '', mfD: '', mfT: '', mtD: '', mtT: '', prio: '', per: '20',
})

function ok(m: OutboxMsg, f: Form): boolean {
  const cFrom = tms(f.cfD, f.cfT, '00:00:00'), cTo = tms(f.ctD, f.ctT, '23:59:59'), sFrom = tms(f.sfD, f.sfT, '00:00:00'), sTo = tms(f.stD, f.stT, '23:59:59'), mFrom = tms(f.mfD, f.mfT, '00:00:00'), mTo = tms(f.mtD, f.mtT, '23:59:59')
  const fd = f.fd ? Date.parse(f.fd + 'T00:00:00Z') : null
  const hdr = like(f.hdr), content = like(f.content), err = like(f.err), al = f.al.trim().toUpperCase(), fn = f.fn.trim(), assoc = f.assoc.trim(), mid = f.mid.trim()
  if (cFrom != null && m.createdAt < cFrom) return false
  if (cTo != null && m.createdAt > cTo) return false
  if (f.types.length && !f.types.includes(m.type)) return false
  if (f.status && m.status !== f.status) return false
  if (al && m.al !== al) return false
  if (fn && parseInt(m.num, 10) !== parseInt(fn, 10)) return false
  if (fd != null && m.fday !== fd) return false
  if (f.partners.length && !f.partners.includes(m.partner)) return false
  if (hdr && !hdr.test(m.hdr)) return false
  if (content && !content.test(m.content)) return false
  if (err && !err.test(m.error || '')) return false
  if (assoc && !String(m.assoc).includes(assoc)) return false
  if (mid && !String(m.id).includes(mid)) return false
  if (sFrom != null && (m.sendAt == null || m.sendAt < sFrom)) return false
  if (sTo != null && (m.sendAt == null || m.sendAt > sTo)) return false
  if (f.cBy && m.createdBy !== f.cBy) return false
  if (f.mBy && m.modBy !== f.mBy) return false
  if (mFrom != null && m.modAt < mFrom) return false
  if (mTo != null && m.modAt > mTo) return false
  if (f.prio && m.prio !== f.prio) return false
  return true
}

export function WriteMessagePage() {
  return <FlightGate>{(flight, id) => <Write key={id} flight={flight} id={id} />}</FlightGate>
}

function Write({ flight, id }: { flight: FlightInfo; id: string }) {
  const nav = useNavigate()
  const q = useOutbox(id)
  const { add, modify, remove } = useOutboxMutations(id)
  const msgs = useMemo(() => q.data ?? [], [q.data])
  const [now] = useState(() => Date.now())
  const [form, setForm] = useState<Form>(() => defaults(flight, now))
  const [page, setPage] = useState(1)
  const [collapsed, setCollapsed] = useState(true)
  const [selId, setSelId] = useState<number | null>(null)
  const [newId, setNewId] = useState<number | null>(null)
  const [delId, setDelId] = useState<number | null>(null)
  const [, toast] = useScreenToast()
  const editor = useRef<HTMLElement>(null)
  // the editor
  const [edType, setEdType] = useState('')
  const [edHdr, setEdHdr] = useState('')
  const [edContent, setEdContent] = useState('')
  const [sendD, setSendD] = useState('')
  const [sendT, setSendT] = useState('')
  const [edMsg, setEdMsg] = useState('')
  useEffect(() => {
    document.title = 'Write a message | US-Bangla Inventory'
  }, [])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }))
    setPage(1)
  }
  const people = useMemo(() => peopleList(msgs.flatMap((m) => [m.createdBy, m.modBy])), [msgs])

  const matched = useMemo(() => msgs.filter((m) => ok(m, form)).sort((a, b) => b.createdAt - a.createdAt), [msgs, form])
  const per = +form.per || 20
  const pages = Math.max(1, Math.ceil(matched.length / per))
  const cur = Math.min(page, pages)
  const start = (cur - 1) * per
  const rows = matched.slice(start, start + per)

  const crit: string[] = []
  if (form.partners.length) crit.push('Partner: ' + form.partners.join(', '))
  ;([['hdr', 'Header'], ['content', 'Content'], ['err', 'Error'], ['assoc', 'GDS msg'], ['mid', 'Id']] as const).forEach(([k, t]) => form[k].trim() && crit.push(t + ': ' + form[k].trim()))
  if (form.sfD || form.stD) crit.push('Sent between')
  if (form.cBy) crit.push('Created by: ' + form.cBy)
  if (form.mBy) crit.push('Modified by: ' + form.mBy)
  if (form.mfD || form.mtD) crit.push('Modified between')
  if (form.prio) crit.push('Priority: ' + form.prio)

  const extract = () => {
    if (!matched.length) return toast('Nothing to extract for these criteria', { err: true })
    const txt = 'MESSAGES - ' + flight.code + ' - generated ' + fmtD(now) + ' ' + fmtT(now) + ' GMT - ' + matched.length + ' message(s)\n\n' + matched.map((m) => '==== MESSAGE #' + m.id + ' | ' + m.type + ' | ' + m.status + ' | created ' + fmtD(m.createdAt) + ' ' + fmtT(m.createdAt) + ' GMT by ' + m.createdBy + (m.sendAt ? ' | send at ' + fmtD(m.sendAt) + ' ' + fmtT(m.sendAt) : '') + (m.error ? ' | ' + m.error : '') + ' ====\n' + m.hdr + '\n' + m.content).join('\n\n') + '\n'
    downloadText('messages_' + flight.code + '.txt', txt)
    toast(matched.length + ' message(s) extracted')
  }

  // ---------- editor ----------
  const editorClear = () => {
    setSelId(null)
    setEdType('')
    setEdHdr('')
    setEdContent('')
    setSendD('')
    setSendT('')
    setEdMsg('')
  }
  const editorLoad = (m: OutboxMsg) => {
    setSelId(m.id)
    setEdType(m.type)
    setEdHdr(m.hdr)
    setEdContent(m.content)
    setEdMsg('')
    setSendD(m.sendAt ? iso(m.sendAt) : '')
    setSendT(m.sendAt ? fmtT(m.sendAt) : '')
    setTimeout(() => editor.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
  }
  const bad = (m: string) => {
    setEdMsg(m)
    toast(m, { err: true })
  }
  const collect = (): OutboxInput | string => {
    const hdr = edHdr.trim()
    const content = edContent.replace(/\s+$/, '')
    let sendAt: string | null = null
    if (sendD) {
      const t = tms(sendD, sendT, '00:00:00')
      if (t == null) return 'The send date is not valid.'
      sendAt = new Date(t).toISOString()
    }
    const msg = !edType ? 'Select a message type.' : !hdr ? 'The message header is required.' : !content ? 'The message content is required.' : ''
    return msg || { type: edType, hdr, content, sendAt }
  }
  const fail = (e: unknown) => bad(e instanceof ApiError ? Object.values(e.body?.errors ?? {})[0] ?? e.message : 'Could not save the message')
  const flash = (n: number) => {
    setNewId(n)
    setTimeout(() => setNewId(null), 2500)
  }
  const doAdd = () => {
    const d = collect()
    if (typeof d === 'string') return bad(d)
    add.mutate(d, {
      onSuccess: (m) => {
        setPage(1)
        editorClear()
        flash(m.id)
        toast('Message #' + m.id + ' added to the outbox')
      },
      onError: fail,
    })
  }
  const doModify = () => {
    if (selId == null) return
    const d = collect()
    if (typeof d === 'string') return bad(d)
    modify.mutate({ id: selId, body: d }, {
      onSuccess: (m) => {
        editorClear()
        flash(m.id)
        toast('Message #' + m.id + ' modified')
      },
      onError: fail,
    })
  }
  const doDelete = () => {
    if (delId == null) return
    const n = delId
    remove.mutate(n, {
      onSuccess: () => {
        setDelId(null)
        if (selId === n) editorClear()
        toast('Message #' + n + ' deleted')
      },
      onError: (e) => {
        setDelId(null)
        toast(e.message, { err: true })
      },
    })
  }

  const delMsg = delId != null ? msgs.find((m) => m.id === delId) : undefined
  const dt = (label: string, icon: string | null, d: keyof Form, t: keyof Form) => (
    <div className="field">
      <label>{icon && <i className={icon} />}{label}</label>
      <div className="msg-dt">
        <input type="date" className="input-app" value={form[d] as string} onChange={(e) => set(d, e.target.value as never)} />
        <input type="time" step="1" className="input-app" value={form[t] as string} onChange={(e) => set(t, e.target.value as never)} />
      </div>
    </div>
  )
  const area = (label: string, k: keyof Form, ph: string) => (
    <div className="field"><label>{label}</label><textarea className="input-app textarea-app" placeholder={ph} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} /></div>
  )

  return (
    <div>
      <PageHeader icon="fa-solid fa-envelope-open-text" title="Write a message" subtitle="Compose, schedule and modify messages for the GDS queue" actions={<button type="button" className="btn-app btn-app-outline" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>} />
      <FlightStrip flight={flight} />
        <section className={`panel msg-card${collapsed ? ' collapsed' : ''}`} onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && !(e.target as HTMLElement).classList.contains('msg-csearch')) setPage(1) }}>
          <div className="msg-body">
            <div className="msg-form">
              {dt('Created between the', 'fa-regular fa-calendar', 'cfD', 'cfT')}
              {dt('and the', 'fa-regular fa-calendar-check', 'ctD', 'ctT')}
              <div className="msg-pair">
                <div className="field"><label><i className="fa-solid fa-tag" />Type</label><div><MultiCombo p="wm" search options={L(TYPES)} placeholder="Nothing selected" value={form.types} onChange={(v) => set('types', v)} /></div></div>
                <div className="field"><label><i className="fa-solid fa-signal" />Status</label><div><SelectCombo p="wm" options={L(['Sent', 'Not Sent', 'Invalid Address', 'Invalid Message'])} blank="All" placeholder="All" value={form.status} onChange={(v) => set('status', v)} /></div></div>
              </div>
              <div className="field"><label><i className="fa-solid fa-plane" />Airline designator / Flight number</label><div className="msg-fl"><input className="input-app" maxLength={3} placeholder="BS" value={form.al} onChange={(e) => set('al', e.target.value)} /><input className="input-app" maxLength={5} placeholder="Flight no." value={form.fn} onChange={(e) => set('fn', e.target.value)} /></div></div>
              <div className="field"><label><i className="fa-regular fa-calendar-days" />Flight date</label><input type="date" className="input-app" value={form.fd} onChange={(e) => set('fd', e.target.value)} /></div>
              <div className="field"><label><i className="fa-solid fa-handshake" />Partner</label><div><MultiCombo p="wm" search options={PARTNERS.map((p) => ({ v: p[0], l: p[0] + ' - ' + p[1] }))} placeholder="Nothing selected" value={form.partners} onChange={(v) => set('partners', v)} /></div></div>
            </div>
            <div className="msg-more">
              <div className="msg-sec"><span>Message content</span></div>
              <div className="msg-form">
                {area('Message header', 'hdr', 'e.g. SWIRM1G')}
                {area('Message content', 'content', 'e.g. BS201%OCT26  ( % = wildcard )')}
                {area('Error message', 'err', 'e.g. syntax')}
                <div className="field"><label>Id associated GDS msg</label><input className="input-app" inputMode="numeric" placeholder="e.g. 7123456" value={form.assoc} onChange={(e) => set('assoc', e.target.value)} /></div>
                <div className="field"><label>Message Id</label><input className="input-app" inputMode="numeric" placeholder="e.g. 189302707" value={form.mid} onChange={(e) => set('mid', e.target.value)} /></div>
                <div className="msg-pair">
                  <div className="field"><label>Error priority</label><div><SelectCombo p="wm" options={L(['High', 'Medium', 'Low', 'None'])} blank="All" placeholder="All" value={form.prio} onChange={(v) => set('prio', v)} /></div></div>
                  <div className="field"><label>Number of results</label><div><SelectCombo p="wm" options={L(PER_PAGE)} placeholder="20" value={form.per} onChange={(v) => set('per', v || '20')} /></div></div>
                </div>
              </div>
              <div className="msg-sec"><span>Dates &amp; audit</span></div>
              <div className="msg-form">
                {dt('Sent between the', null, 'sfD', 'sfT')}
                {dt('and the', null, 'stD', 'stT')}
                <div className="field"><label>Created by</label><div><SelectCombo p="wm" search options={L(people)} blank="Anyone" placeholder="Anyone" value={form.cBy} onChange={(v) => set('cBy', v)} /></div></div>
                {dt('Modified between the', null, 'mfD', 'mfT')}
                {dt('and the', null, 'mtD', 'mtT')}
                <div className="field"><label>Modified by</label><div><SelectCombo p="wm" search options={L(people)} blank="Anyone" placeholder="Anyone" value={form.mBy} onChange={(v) => set('mBy', v)} /></div></div>
              </div>
            </div>
            <div className="msg-crit">{crit.map((t) => <span key={t}>{t}</span>)}</div>
          </div>
          <footer className="msg-foot">
            <button type="button" className="btn-app btn-app-outline" onClick={() => { setForm(defaults(flight, now)); setPage(1) }}><i className="fa-solid fa-rotate-left" /> Reset all</button>
            <button type="button" className="btn-app btn-app-outline" onClick={() => setCollapsed(!collapsed)}><i className={`fa-solid ${collapsed ? 'fa-eye' : 'fa-eye-slash'}`} /><span>Search criteria</span></button>
            <button type="button" className="btn-app btn-app-primary" onClick={() => setPage(1)}><i className="fa-solid fa-magnifying-glass" /> Search</button>
            <button type="button" className="btn-app btn-app-info" disabled={!matched.length} onClick={extract}><i className="fa-solid fa-download" /> Extract to text file</button>
            <button type="button" className="btn-app btn-app-outline" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>
          </footer>
        </section>

        <section className="panel wm-res">
          <div className="wm-res-h">
            <div className="wm-count">Messages: <b>{matched.length}</b><small>{matched.length ? `(showing ${start + 1}–${start + rows.length})` : ''}</small></div>
            <div className="wm-pager">{matched.length > per && <Pager page={cur} pages={pages} onPage={setPage} />}</div>
          </div>
          <div className="wm-scroll">
            <table className="wm-tab">
              <thead><tr><th style={{ width: 110 }}>Id</th><th style={{ width: 90 }}>Type</th><th className="l">Message</th><th style={{ width: 190 }}>Send this message at</th><th style={{ width: 130 }}>Status</th><th style={{ width: 120 }}>Actions</th></tr></thead>
              <tbody>
                {q.isLoading ? (
                  <tr><td colSpan={6}><div className="wm-empty"><i className="fa-solid fa-spinner fa-spin" />Loading messages…</div></td></tr>
                ) : q.error ? (
                  <tr><td colSpan={6}><div className="wm-empty"><i className="fa-solid fa-triangle-exclamation" />{q.error.message}</div></td></tr>
                ) : rows.length ? rows.map((m) => (
                  <tr key={m.id} className={`${m.id === selId ? 'sel ' : ''}${m.id === newId ? 'new' : ''}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('[data-a="del"]')) editorLoad(m) }}>
                    <td><span className="wm-id">#{m.id}</span></td>
                    <td><span className="wm-pill">{m.type}</span></td>
                    <td className="l">
                      <div className="wm-hdr">{m.hdr}</div><pre>{m.content}</pre>
                      {m.error && <div className="wm-err"><i className="fa-solid fa-circle-info" /><span>{m.error}</span></div>}
                    </td>
                    <td className="wm-send">{m.sendAt ? <>{fmtD(m.sendAt)}<small>{fmtT(m.sendAt)}</small></> : <span className="wm-imm">Immediately</span>}</td>
                    <td><span className={`wm-badge ${S_CLS[m.status]}`}>{m.status}</span></td>
                    <td>
                      <div className="wm-acts">
                        <button type="button" className="wm-ib" data-a="edit" title="Edit this message"><i className="fa-solid fa-pen" /></button>
                        <button type="button" className="wm-ib del" data-a="del" title="Delete" onClick={() => setDelId(m.id)}><i className="fa-regular fa-trash-can" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={6}><div className="wm-empty"><i className="fa-regular fa-envelope-open" />No messages match your search criteria.</div></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel msg-card wm-editor" ref={editor}>
          <div className="msg-card-h"><i className="fa-solid fa-pen-to-square" /><span>{selId != null ? 'Modify message #' + selId : 'New message'}</span><span className={`wm-edmode${selId != null ? ' mod' : ''}`}>{selId != null ? 'Modify' : 'Add'}</span></div>
          <div className="msg-body">
            <div className="wm-edgrid">
              <div className="field"><label><i className="fa-solid fa-hashtag" />Id</label><input className="input-app" disabled placeholder="Auto" value={selId ?? ''} readOnly /></div>
              <div className="field"><label><i className="fa-solid fa-tag" />Type <b className="req">*</b></label><div><SelectCombo p="wm" search cols options={L(TYPES)} blank="-- select a type --" placeholder="Nothing selected" value={edType} onChange={(v) => { setEdType(v); setEdMsg('') }} /></div></div>
              <div className="field">
                <label><i className="fa-regular fa-clock" />Send this message at <em>(GMT, optional)</em></label>
                <div className="msg-dt">
                  <input type="date" className="input-app" value={sendD} onChange={(e) => { setSendD(e.target.value); setEdMsg('') }} />
                  <input type="time" step="1" className="input-app" value={sendT} onChange={(e) => { setSendT(e.target.value); setEdMsg('') }} />
                </div>
              </div>
              <div className="field wide"><label><i className="fa-solid fa-heading" />Message header <b className="req">*</b></label><textarea className="input-app textarea-app big" rows={2} placeholder={'e.g. SWIRM1G\n.DACSCBS 051200'} value={edHdr} onChange={(e) => { setEdHdr(e.target.value); setEdMsg('') }} /></div>
              <div className="field wide"><label><i className="fa-regular fa-file-lines" />Message content <b className="req">*</b><span className="wm-cc">{edContent.length} character{edContent.length === 1 ? '' : 's'}</span></label><textarea className="input-app textarea-app big tall" rows={7} placeholder="Type the message text..." value={edContent} onChange={(e) => { setEdContent(e.target.value); setEdMsg('') }} /></div>
            </div>
            <div className={`wm-edmsg${edMsg ? ' show' : ''}`}>{edMsg && <><i className="fa-solid fa-triangle-exclamation" />{edMsg}</>}</div>
          </div>
          <footer className="msg-foot left">
            <button type="button" className="btn-app btn-app-primary" disabled={add.isPending} onClick={doAdd}><i className="fa-solid fa-plus" /> Add</button>
            <button type="button" className="btn-app btn-app-info" disabled={selId == null || modify.isPending} onClick={doModify}><i className="fa-solid fa-floppy-disk" /> Modify</button>
            <button type="button" className="btn-app btn-app-outline" onClick={editorClear}><i className="fa-solid fa-eraser" /> Clear</button>
          </footer>
        </section>
      <ConfirmModal show={delId != null} title="Delete message?" variant="danger" confirmLabel="Delete" busy={remove.isPending} onConfirm={doDelete} onCancel={() => setDelId(null)}>
        {delId != null && 'Delete message #' + delId + ' (' + (delMsg?.type ?? '') + ')? This cannot be undone.'}
      </ConfirmModal>
    </div>
  )
}
