import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOutbox, useOutboxMutations } from './api'
import { FlightGate, fmtD, fmtT, menuPath, screenPath, useScreenToast, type FlightInfo } from './common'

export function MarkSentPage() {
  return <FlightGate>{(flight, id) => <Mark flight={flight} id={id} />}</FlightGate>
}

function Mark({ flight, id }: { flight: FlightInfo; id: string }) {
  const nav = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const q = useOutbox(id)
  const { markSent } = useOutboxMutations(id)
  const [toastEl, toast] = useScreenToast('mk')
  const [test, setTest] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  useEffect(() => {
    document.title = 'Mark outbox as sent | US-Bangla Inventory'
  }, [])

  const pend = (q.data ?? []).filter((m) => m.status === 'Not Sent')
  const sched = pend.filter((m) => m.sendAt && m.sendAt > Date.now()).length
  const n = pend.length

  const send = () => {
    const list = pend.length
    setSending(true)
    setTimeout(
      () =>
        markSent.mutate(test, {
          onSuccess: () => {
            setSending(false)
            setConfirm(false)
            setResult(list + ' message' + (list === 1 ? '' : 's') + ' marked as sent to the GDS (' + (test ? 'test' : 'live') + ' addresses).')
            if (root.current) root.current.scrollTop = 0
            toast('Outbox cleared')
          },
          onError: (e) => {
            setSending(false)
            setConfirm(false)
            toast(e.message, { err: true })
          },
        }),
      1000,
    )
  }

  return (
    <div id="mkView" ref={root}>
      <main className="mk-page">
        <nav className="mk-crumbs"><i className="fa-solid fa-house" /><span>Inventory</span><i className="fa-solid fa-chevron-right" /><span>Flight List</span><i className="fa-solid fa-chevron-right" /><span>Message exchange</span><i className="fa-solid fa-chevron-right" /><b>Mark outbox as sent</b></nav>
        <h1 className="mk-title"><i className="fa-solid fa-check-double" /><span>Mark the messages in outbox as &ldquo;sent to GDS&rdquo;<small>Clear the outbox by marking every waiting message as sent</small></span></h1>
        <div className="mk-flight">
          <b className="fn">{flight.code}</b><span><b>{flight.dayText}</b></span><span>Route <b>{flight.route}</b></span><span>Departure <b>{flight.time}</b></span>
        </div>
        <section className="mk-card">
          <div className={`mk-res${result ? ' show' : ''}`}>
            <i className="fa-solid fa-circle-check" /><span>{result}</span>
            <a onClick={() => nav(screenPath(id, 'write'))}>View messages <i className="fa-solid fa-arrow-right" /></a>
          </div>
          <div className="mk-body">
            <div className="mk-stats">
              <div className="mk-stat"><i className="fa-solid fa-inbox" /><div><b>{n}</b><span>Messages waiting in the outbox</span></div></div>
              <div className="mk-stat sch"><i className="fa-regular fa-clock" /><div><b>{sched}</b><span>Scheduled for later</span></div></div>
            </div>
            <div className="mk-lt">Waiting to be sent</div>
            <div className="mk-list">
              {n ? (
                <>
                  {pend.slice(0, 6).map((m) => (
                    <div className="mk-it" key={m.id}>
                      <span className="mk-pill">{m.type}</span><b>#{m.id}</b><span className="mk-h">{m.hdr}</span>
                      <small>{m.sendAt ? fmtD(m.sendAt) + ' ' + fmtT(m.sendAt) : 'Immediately'}</small>
                    </div>
                  ))}
                  {n > 6 && <div className="mk-more">+ {n - 6} more waiting</div>}
                </>
              ) : (
                <div className="mk-none"><i className="fa-regular fa-circle-check" />The outbox is empty &mdash; nothing waiting to be sent</div>
              )}
            </div>
            <label className="mk-check">
              <span>Use test adresses<small>{test ? 'Messages go to the GDS test addresses only — no live partner receives them' : 'Messages go to the live GDS addresses'}</small></span>
              <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} /><i className="bx" />
            </label>
            <div className={`mk-warn${test ? '' : ' show'}`}><i className="fa-solid fa-triangle-exclamation" />Test addresses are off: the messages will be marked as sent to the live GDS addresses.</div>
          </div>
          <div className="mk-actions">
            <button type="button" className="mk-btn go" disabled={!n} onClick={() => n && setConfirm(true)}><i className="fa-solid fa-paper-plane" /> Send messages to the GDS</button>
            <button type="button" className="mk-btn back" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>
          </div>
        </section>
      </main>
      <div className={`mk-modal${confirm ? ' show' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) setConfirm(false) }}>
        <div className="mk-dlg">
          <div className="mk-dlg-h"><i className="fa-solid fa-paper-plane" />Send messages to the GDS?</div>
          <div className="mk-dlg-b">
            Mark <b>{n}</b> message{n === 1 ? '' : 's'} in the outbox as sent to the GDS, using the <b>{test ? 'test' : 'live'} addresses</b>?
            {!test && <><br /><span style={{ color: '#b4411a', fontWeight: 700 }}>Live addresses are selected.</span></>}
          </div>
          <div className="mk-dlg-f">
            <button type="button" onClick={() => setConfirm(false)}>Cancel</button>
            <button type="button" className="ok" disabled={sending} onClick={send}>
              {sending ? <><i className="fa-solid fa-circle-notch fa-spin" /> Sending...</> : <><i className="fa-solid fa-paper-plane" /> Send</>}
            </button>
          </div>
        </div>
      </div>
      {toastEl}
    </div>
  )
}
