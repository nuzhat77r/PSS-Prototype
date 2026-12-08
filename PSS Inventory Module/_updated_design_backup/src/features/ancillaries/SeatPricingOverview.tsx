import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { seatPricingApi } from '@/api/endpoints'
import { formatMoney } from '@/utils/seatPricing'

/** Seat-selection prices live on each seat map; this lists them from the Seat Selection category. */
export function SeatPricingOverview() {
  const q = useQuery({ queryKey: ['seat-pricing', 'summaries'], queryFn: seatPricingApi.summaries })
  return (
    <section className="panel mb-3" aria-labelledby="sp-overview">
      <div className="panel-body pb-2">
        <h2 id="sp-overview" className="h6 mb-1"><i className="fa-solid fa-tags me-2 text-muted" />Seat prices by layout</h2>
        <p className="small text-muted mb-0">The products below describe the seats; the prices are set per seat and zone on each seat map.</p>
      </div>
      {q.error && <div className="alert alert-danger m-3">{q.error.message}</div>}
      <div className="table-responsive">
        <table className="tl-table">
          <thead>
            <tr><th>Seat map</th><th>Tails</th><th className="text-end">Priced seats</th><th>Range</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {q.isLoading && <tr><td colSpan={6} className="text-muted"><i className="fa-solid fa-spinner fa-spin" /> Loading…</td></tr>}
            {q.data?.map((s) => (
              <tr key={s.seatMapId}>
                <td><strong>{s.seatMapName}</strong><div className="small text-muted">{s.aircraftCode}</div></td>
                <td className="small">{s.registrations.join(', ') || <span className="text-muted">None</span>}</td>
                <td className="text-end">{s.pricedSeats}</td>
                <td className="small text-nowrap">{s.minPrice === null ? '—' : s.minPrice === s.maxPrice ? formatMoney(s.minPrice, s.currency) : `${formatMoney(s.minPrice, s.currency)} – ${formatMoney(s.maxPrice!, s.currency)}`}</td>
                <td className="small">
                  {s.issues > 0 ? <span className="text-danger"><i className="fa-solid fa-triangle-exclamation" /> Needs fixing</span>
                    : s.publishedVersion === null ? (s.ruleCount ? <span className="text-warning-emphasis">Draft, not published</span> : <span className="text-muted">No prices</span>)
                    : s.unpublishedChanges ? <span className="text-warning-emphasis">v{s.publishedVersion} live, draft changed</span>
                    : <span className="text-success"><i className="fa-solid fa-circle-check" /> v{s.publishedVersion} live</span>}
                </td>
                <td className="text-end"><Link className="btn-app btn-app-outline" to={`/aircraft/seat-maps/${s.seatMapId}/pricing`}>{s.ruleCount ? 'Edit prices' : 'Set prices'}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
