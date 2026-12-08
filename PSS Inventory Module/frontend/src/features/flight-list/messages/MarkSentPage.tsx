import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmModal } from '@/components/ConfirmModal'
import { PageHeader } from '@/components/PageHeader'
import { useOutbox, useOutboxMutations } from './api'
import { FlightGate, FlightStrip, fmtD, fmtT, menuPath, screenPath, useScreenToast, type FlightInfo } from './common'

export function MarkSentPage() {
  return <FlightGate>{(flight, id) => <Mark flight={flight} id={id} />}</FlightGate>
}

function Mark({ flight, id }: { flight: FlightInfo; id: string }) {
  const nav = useNavigate()
  const root = useRef<HTMLDivElement>(null)
  const q = useOutbox(id)
  const { markSent } = useOutboxMutations(id)
  const [, toast] = useScreenToast()
  const [test, setTest] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  useEffect(() => {
    document.title = 'Mark outbox as sent | US-Bangla Inventory'
  }, [])

  // "scheduled" is judged against the time the outbox was last loaded (kept out of render: Date.now is impure)
  const now = q.dataUpdatedAt
  const pend = (q.data ?? []).filter((m) => m.status === 'Not Sent')
  const sched = pend.filter((m) => m.sendAt && m.sendAt > now).length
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
            root.current?.scrollIntoView({ block: 'start' })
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
    <div ref={root}>
      <PageHeader icon="fa-solid fa-check-double" title="Mark the messages in outbox as “sent to GDS”" subtitle="Clear the outbox by marking every waiting message as sent" actions={<button type="button" className="btn-app btn-app-outline" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>} />
      <FlightStrip flight={flight} />
        <section className="panel mk-card">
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
            <button type="button" className="btn-app btn-app-primary" disabled={!n} onClick={() => n && setConfirm(true)}><i className="fa-solid fa-paper-plane" /> Send messages to the GDS</button>
            <button type="button" className="btn-app btn-app-outline" onClick={() => nav(menuPath(id))}><i className="fa-solid fa-arrow-left" /> Back to menu</button>
          </div>
        </section>
      <ConfirmModal show={confirm} title="Send messages to the GDS?" confirmLabel={sending ? 'Sending...' : 'Send'} busy={sending} onConfirm={send} onCancel={() => setConfirm(false)}>
        Mark <b>{n}</b> message{n === 1 ? '' : 's'} in the outbox as sent to the GDS, using the <b>{test ? 'test' : 'live'} addresses</b>?
        {!test && <><br /><span className="text-danger fw-bold">Live addresses are selected.</span></>}
      </ConfirmModal>
    </div>
  )
}
