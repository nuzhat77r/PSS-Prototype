import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { flightOfferApi } from '@/api/endpoints'
import { PageHeader } from '@/components/PageHeader'
import { dayLabel, routeText, useDatedFlight } from './hooks'
import './flight-list.css'

/** Per-flight RBD availability: the applied template's allocation against this flight's bookings. */
export function RbdOfferPage() {
  const { id } = useParams()
  const flightId = id ? decodeURIComponent(id) : undefined
  const flight = useDatedFlight(flightId)
  const offer = useQuery({ queryKey: ['dated-flight', 'offer', flightId], queryFn: () => flightOfferApi.get(flightId!), enabled: !!flightId })

  if (flight.isLoading || offer.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>
  if (flight.error || !flight.data || !offer.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{flight.error?.message ?? offer.error?.message ?? 'Flight not found'} <Link to="/flights/list">Back to Flight Lists</Link></div>
  const f = flight.data
  const o = offer.data
  const cabins = [...new Set(o.rbds.map((r) => r.cabinCode))]
  // `held` (seats on active holds) is reported by the backend; show the column whenever it's present.
  const showHeld = o.rbds.some((r) => r.held !== undefined) || o.cabins.some((c) => c.held !== undefined)
  const closedCount = o.rbds.filter((r) => r.closed).length

  return (
    <>
      <PageHeader
        icon="fa-solid fa-cubes"
        title="RBD Offer"
        subtitle={<><Link to="/flights/list">Flight Lists</Link> / {f.flightNumber} {routeText(f)} · {dayLabel(f.date)} · {f.aircraftRegistration}</>}
        actions={o.template && <Link className="btn-app btn-app-outline text-decoration-none" to={`/aircraft/offer-templates/${o.template.id}/settings`}><i className="fa-solid fa-sliders" /> Template {o.template.id} settings</Link>}
      />
      <section className="panel panel-body mb-3">
        <div className="d-flex flex-wrap gap-3 align-items-center">
          <div><div className="small text-muted">Offer template</div><strong>{o.template ? `${o.template.id} ${o.template.name}` : 'None applied'}</strong></div>
          {o.cabins.map((c) => (
            <div key={c.cabinCode} className="flight-card">
              <div className="small text-muted">Cabin {c.cabinCode}</div>
              <strong>{c.booked}</strong> / {c.capacity} booked{showHeld && <> · {c.held ?? 0} held</>} · <span className={c.available < 0 ? 'text-danger fw-bold' : ''}>{c.available} free</span>
            </div>
          ))}
        </div>
        {/* Backend notes, e.g. "This flight still uses template X" or why no template applies. */}
        {o.notes.map((n) => <div key={n} className="alert alert-info py-2 small mt-3 mb-0"><i className="fa-solid fa-circle-info me-2" />{n}</div>)}
        {closedCount > 0 && <div className="small text-muted mt-2"><i className="fa-solid fa-lock me-1" />{closedCount} RBD{closedCount > 1 ? 's are' : ' is'} closed (deactivated in RBDs Setup or force-closed in the template) and can’t be sold.</div>}
      </section>

      {cabins.map((cabin) => (
        <section key={cabin} className="panel panel-body mb-3 rbd-offer">
          <h2 className="panel-title"><i className="fa-solid fa-couch" /> Cabin {cabin}</h2>
          <table className="tl-table">
            <thead><tr><th>RBD</th><th>Group</th><th>Nesting</th><th className="text-end">Authorized</th><th className="text-end">Booked</th>{showHeld && <th className="text-end" title="Seats on active seat holds">Held</th>}<th className="text-end">Available</th><th>Status</th></tr></thead>
            <tbody>
              {o.rbds.filter((r) => r.cabinCode === cabin).map((r) => (
                <tr key={r.rbdCode} className={r.closed ? 'rbd-closed' : undefined}>
                  <td><span className="rbd-letter">{r.rbdCode}</span></td>
                  <td>{r.groupName}</td>
                  <td>{r.nestingLevel}</td>
                  <td className="text-end">{r.authorized}</td>
                  <td className="text-end">{r.booked}</td>
                  {showHeld && <td className="text-end">{r.held ?? 0}</td>}
                  <td className="text-end fw-bold" title={r.closed ? `Closed: ${r.available} seat(s) would otherwise be available` : undefined}>{r.closed ? <span className="text-muted">0</span> : r.available}</td>
                  <td>{r.closed ? <span className="status-badge status-inactive"><i className="fa-solid fa-lock me-1" />Closed</span> : <span className="status-badge status-active">Open</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <p className="field-hint">
        Available = the smallest of the RBD’s remaining authorisation (authorized − booked{showHeld ? ' − held' : ''}), its group’s remaining seats and its cabin’s remaining seats (each including overbooking). Closed RBDs can’t be sold.
      </p>
    </>
  )
}
