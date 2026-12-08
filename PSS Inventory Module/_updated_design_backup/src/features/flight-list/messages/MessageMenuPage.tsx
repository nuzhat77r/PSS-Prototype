import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Crumbs, FlightGate, screenPath, useScreenToast, type FlightInfo } from './common'

interface Tile {
  icon: string
  title: string
  sub: string
  cls?: string
  /** Opens a screen. */
  go?: string
  /** Not available yet: shows a toast. */
  t?: string
}

interface Card {
  ic: string
  icon: string
  h: string
  p: string
  tiles: Tile[]
}

const CARDS: Card[] = [
  { ic: 'avsr', icon: 'fa-paper-plane', h: 'Update availability', p: 'AVS Recap', tiles: [{ icon: 'fa-paper-plane', title: 'AVS RECAP', sub: 'Re-send the full availability status', cls: 'out live', go: 'avs-recap' }] },
  {
    ic: 'book', icon: 'fa-ticket', h: 'Booking messages', p: 'AirImp',
    tiles: [
      { icon: 'fa-inbox', title: 'Messages received', sub: 'Incoming booking messages', t: 'Booking messages received' },
      { icon: 'fa-paper-plane', title: 'Messages sent', sub: 'Outgoing booking messages', cls: 'out', t: 'Booking messages sent' },
    ],
  },
  {
    ic: 'avs', icon: 'fa-chart-simple', h: 'Availability messages', p: 'AVS',
    tiles: [
      { icon: 'fa-inbox', title: 'Messages received', sub: 'Incoming availability messages', t: 'AVS messages received' },
      { icon: 'fa-paper-plane', title: 'Messages sent', sub: 'Outgoing availability messages', cls: 'out', t: 'AVS messages sent' },
      { icon: 'fa-file-export', title: 'Extract AVS import', sub: 'Export the AVS import file', cls: 'live', go: 'avs-import' },
    ],
  },
  {
    ic: 'ssim', icon: 'fa-calendar-days', h: 'Flight publication messages', p: 'SSIM',
    tiles: [
      { icon: 'fa-inbox', title: 'Messages received', sub: 'Incoming schedule messages', t: 'SSIM messages received' },
      { icon: 'fa-paper-plane', title: 'Messages sent', sub: 'Check messages sent to the GDS queue', cls: 'out live', go: 'ssm' },
      { icon: 'fa-file-export', title: 'Extract SSIM import', sub: 'Export the SSIM import file', cls: 'live', go: 'ssim-import' },
    ],
  },
  { ic: 'oag', icon: 'fa-globe', h: 'OAG', p: 'Schedule distribution', tiles: [{ icon: 'fa-pen', title: 'Generate OAG file', sub: 'Create the OAG schedule file', cls: 'live', go: 'oag' }] },
  {
    ic: 'oth', icon: 'fa-ellipsis', h: 'Other actions', p: 'Manual message handling',
    tiles: [
      { icon: 'fa-regular fa-envelope', title: 'Write or modify a message', sub: 'Compose or edit a message manually', cls: 'out live', go: 'write' },
      { icon: 'fa-check-double', title: 'Mark the messages in the outbox as “Sent”', sub: 'Clear the outbox without transmitting', cls: 'live', go: 'mark-sent' },
    ],
  },
]

export function MessageMenuPage() {
  return <FlightGate>{(flight, id) => <Menu flight={flight} id={id} />}</FlightGate>
}

function Menu({ flight, id }: { flight: FlightInfo; id: string }) {
  const nav = useNavigate()
  const [toastEl, toast] = useScreenToast('mx', 'fa-circle-info')
  useEffect(() => {
    document.title = 'Message exchange | US-Bangla Inventory'
  }, [])

  const open = (t: Tile) => {
    if (t.go) return nav(screenPath(id, t.go))
    const name = t.t ?? ''
    // "... messages received / sent" tiles open the queue screen, in the booking / AVS flavour
    if (/messages (received|sent)$/i.test(name)) return nav(screenPath(id, 'ssm') + (/^AVS /.test(name) ? '?kind=avs' : /^Booking /.test(name) ? '?kind=booking' : ''))
    toast(name + ' is not available yet')
  }

  return (
    <div id="mxView">
      <main className="mx-page">
        <header className="mx-head">
          <div>
            <Crumbs p="mx" items={[{ t: 'Inventory' }, { t: 'Flight List' }, { t: 'Message exchange', b: true }]} />
            <h1 className="mx-title">
              <i className="fa-solid fa-envelopes-bulk" />
              <span>Message Exchange<small>Send, receive and review availability, booking and schedule messages</small></span>
            </h1>
          </div>
          <button className="mx-btn" type="button" onClick={() => nav('/flights/list')}><i className="fa-solid fa-arrow-left" /> Back to Flight List</button>
        </header>
        <section className="mx-flight">
          <span className="mx-fn">{flight.code}</span>
          <div className="mx-fi"><label>Date</label><b>{flight.dayText}</b></div>
          <div className="mx-fi"><label>Route</label><b>{flight.route}</b></div>
          <div className="mx-fi"><label>Departure</label><b>{flight.time}</b></div>
          <div className="mx-fi"><label>Aircraft</label><b>{flight.aircraft}</b></div>
        </section>
        <div className="mx-grid">
          {CARDS.map((c) => (
            <section className="mx-card" key={c.h}>
              <div className="mx-card-h">
                <span className={`mx-ic ${c.ic}`}><i className={`fa-solid ${c.icon}`} /></span>
                <div><h2>{c.h}</h2><p>{c.p}</p></div>
              </div>
              <div className="mx-tiles">
                {c.tiles.map((t) => (
                  <button key={t.sub} type="button" className={`mx-tile${t.cls ? ' ' + t.cls : ''}`} onClick={() => open(t)}>
                    <span className="mx-ti"><i className={t.icon.includes(' ') ? t.icon : `fa-solid ${t.icon}`} /></span>
                    <span className="mx-tt"><b>{t.title}</b><small>{t.sub}</small></span>
                    <i className="fa-solid fa-chevron-right mx-go" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      {toastEl}
    </div>
  )
}
