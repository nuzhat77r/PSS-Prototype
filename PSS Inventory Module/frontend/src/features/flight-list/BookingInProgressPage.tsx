import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { formatDateTime } from '@/utils/format'
import { dayLabel, routeText, useBookingsInProgress, useDatedFlight } from './hooks'
import './flight-list.css'

/** Booking in Progress: the seats Sales has set aside on this flight (open seat holds) and bookings not yet ticketed. */
export function BookingInProgressPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const flight = useDatedFlight(flightId)
  const progress = useBookingsInProgress(flightId)

  if (flight.isLoading || progress.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>
  if (flight.error || !flight.data || progress.error || !progress.data) {
    return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{flight.error?.message ?? progress.error?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  }
  const f = flight.data
  const p = progress.data

  return (
    <>
      <PageHeader
        icon="fa-solid fa-spinner"
        title="Booking in Progress"
        subtitle={<><Link to="/flights/list">Flight Lists</Link> / {f.flightNumber} {routeText(f)} · {dayLabel(f.date)} · {f.aircraftRegistration}</>}
        actions={<button type="button" className="btn-app btn-app-outline" onClick={() => progress.refetch()} disabled={progress.isFetching}><i className={`fa-solid fa-rotate${progress.isFetching ? ' fa-spin' : ''}`} /> Refresh</button>}
      />

      <section className="panel panel-body mb-3">
        <div className="d-flex flex-wrap gap-3 align-items-center">
          <div className="flight-card"><div className="small text-muted">Seats on hold</div><strong>{p.heldSeats}</strong></div>
          <div className="flight-card"><div className="small text-muted">Awaiting ticketing</div><strong>{p.awaitingTicketingSeats}</strong></div>
          <div className="flight-card"><div className="small text-muted">Seats available</div><strong className={f.available < 0 ? 'text-danger' : ''}>{f.available}</strong> / {f.capacity}</div>
          {p.cabins.map((c) => (
            <div key={c.cabinCode} className="flight-card"><div className="small text-muted">Cabin {c.cabinCode}</div>{c.held} held · {c.awaitingTicketing} awaiting ticketing</div>
          ))}
        </div>
      </section>

      <section className="panel panel-body">
        <h2 className="panel-title"><i className="fa-solid fa-hourglass-half" /> In progress <span className="panel-title-meta">{p.items.length}</span></h2>
        {p.items.length === 0 ? (
          <div className="state-box"><i className="fa-solid fa-inbox" />No booking is in progress on this flight. Seat holds appear here while Sales completes a booking, and bookings until they are ticketed.</div>
        ) : (
          <table className="tl-table tl-left">
            <thead><tr><th>Reference</th><th>Type</th><th>Channel</th><th>Segment</th><th>Cabin / RBD</th><th className="text-end">Seats</th><th>Passengers</th><th>Started</th><th>Expires / ticketing limit</th></tr></thead>
            <tbody>
              {p.items.map((i) => (
                <tr key={`${i.kind}-${i.reference}`}>
                  <td><strong>{i.reference}</strong></td>
                  <td><span className={`status-badge ${i.kind === 'hold' ? 'status-inactive' : 'status-active'}`}>{i.status}</span></td>
                  <td>{i.channelLabel}{i.createdBy && <div className="small text-muted">{i.createdBy}</div>}</td>
                  <td>{i.origin} → {i.destination}</td>
                  <td>{i.cabinCode} / {i.rbd}</td>
                  <td className="text-end">{i.seats}</td>
                  <td>{i.passengers.length ? i.passengers.join(', ') : <span className="text-muted">Not entered yet</span>}</td>
                  <td>{formatDateTime(i.createdAt)}</td>
                  <td>{i.expiresAt ? formatDateTime(i.expiresAt) : <span className="text-muted">No limit set</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="field-hint mt-2">Held seats count against availability until the hold expires, is released or becomes a booking. Refreshes every 15 seconds.</p>
      </section>
    </>
  )
}
