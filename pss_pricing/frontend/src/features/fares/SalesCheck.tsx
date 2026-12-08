/**
 * "Where to find it in Sales": after fares are saved, GET /fares/{id}/sales-check for each one and say which flight, date and
 * class to search in Sales (New Booking), or why Sales won't show the fare (no Inventory flight, a rule, a cheaper fare…).
 */
import { useQueries } from '@tanstack/react-query'
import { api } from '@/api/client'
import './salesCheck.css'

interface SalesMatch { date: string; flightNumber: string; departureTime: string | null; rbd: string; total: number; currency: string }
interface DirectionCheck { origin: string; destination: string; visible: boolean; match: SalesMatch | null; flightsChecked: number; reasons: string[] }
export interface SalesCheckOut {
  fareId: number
  fareBasis: string
  rbd: string
  visible: boolean
  windowFrom: string | null
  windowTo: string | null
  directions: DirectionCheck[]
  reasons: string[]
}

const fmtDay = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
const fmtMoney = (n: number, ccy: string) => `${ccy} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`

export function SalesCheckModal({ fareIds, onClose }: { fareIds: number[]; onClose: () => void }) {
  const results = useQueries({
    queries: fareIds.map((id) => ({ queryKey: ['/fares', 'sales-check', id], queryFn: () => api.get<SalesCheckOut>(`/fares/${id}/sales-check`), staleTime: 0 })),
  })
  const done = results.filter((r) => r.data)
  const shown = done.filter((r) => r.data!.visible).length
  return (
    <div className="modal_overlay pss-salescheck" style={{ display: 'flex' }} onClick={onClose}>
      <div className="sc-dialog" role="dialog" aria-labelledby="scTitle" onClick={(e) => e.stopPropagation()}>
        <div className="sc-header">
          <div>
            <h3 id="scTitle"><span className="mdi mdi-magnify" /> Where to find these fares in Sales</h3>
            <p>Sales staff New Booking, 1 adult, BDT. {done.length === fareIds.length && `${shown} of ${fareIds.length} fare(s) will show.`}</p>
          </div>
          <button className="sc-close" onClick={onClose} aria-label="Close"><span className="mdi mdi-close" /></button>
        </div>
        <div className="sc-body">
          {results.map((r, i) => (
            <div key={fareIds[i]} className="sc-fare">
              {!r.data ? (
                <div className="sc-loading">{r.error ? `Check failed: ${(r.error as Error).message}` : 'Checking Inventory flights and rules…'}</div>
              ) : (
                <FareResult c={r.data} />
              )}
            </div>
          ))}
        </div>
        <div className="sc-footer">
          <button className="sc-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

function FareResult({ c }: { c: SalesCheckOut }) {
  return (
    <>
      <div className="sc-fare-head">
        <strong>{c.fareBasis}</strong>
        <span className="sc-rbd">RBD {c.rbd}</span>
        <span className={`sc-status ${c.visible ? 'ok' : 'no'}`}>
          <span className={`mdi ${c.visible ? 'mdi-check-circle' : 'mdi-alert-circle'}`} /> {c.visible ? 'Shows in Sales' : 'Not shown in Sales'}
        </span>
      </div>
      {c.reasons.map((r) => <div key={r} className="sc-reason"><span className="mdi mdi-alert-outline" /> {r}</div>)}
      {c.directions.map((d) => (
        <div key={`${d.origin}-${d.destination}`} className="sc-dir">
          <div className="sc-route">{d.origin} → {d.destination}</div>
          {d.visible && d.match ? (
            <div className="sc-match">
              Search <strong>{d.origin} → {d.destination}</strong> on <strong>{fmtDay(d.match.date)}</strong>, flight{' '}
              <strong>{d.match.flightNumber}</strong>{d.match.departureTime ? ` ${d.match.departureTime}` : ''}, class <strong>{d.match.rbd}</strong>:{' '}
              <strong>{fmtMoney(d.match.total, d.match.currency)}</strong> total incl. taxes.
            </div>
          ) : (
            d.reasons.map((r) => <div key={r} className="sc-reason"><span className="mdi mdi-alert-outline" /> {r}</div>)
          )}
        </div>
      ))}
    </>
  )
}
