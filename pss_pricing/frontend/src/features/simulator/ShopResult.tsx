import type { ShopResponse } from '@/api/schema'
import { FallbackBadge } from '@/components/Badges'
import { formatMoney } from '@/utils/format'

/** POST /shop result: lowest fare per RBD per journey, as the Sales search shows it. */
export function ShopResult({ r, pax }: { r: ShopResponse; pax: { ADT: number; CHD: number; INF: number } }) {
  return (
    <section className="panel panel-body mb-3">
      <h2 className="panel-title">
        <i className="fa-solid fa-magnifying-glass-dollar" /> Shop result
        <span className="panel-title-meta">
          {r.currency} · data v{r.pricingDataVersion} · {r.elapsedMs} ms · {pax.ADT} ADT {pax.CHD} CHD {pax.INF} INF
        </span>
      </h2>
      {r.journeys.map((j) => {
        const prices = Object.values(j.prices).sort((a, b) => (a.available === b.available ? (a.total ?? 0) - (b.total ?? 0) : a.available ? -1 : 1))
        const cheapest = prices.find((p) => p.available)
        return (
          <div key={j.journeyId ?? ''} className="mb-3">
            <div className="form-section-title">{j.journeyId}</div>
            <div className="grid-wrap">
              <table className="grid-table">
                <thead>
                  <tr>
                    <th>RBD</th>
                    <th>Fare basis</th>
                    <th>Journey</th>
                    <th className="text-end">Adult</th>
                    <th className="text-end">Child</th>
                    <th className="text-end">Infant</th>
                    <th className="text-end">Tax / pax (ADT)</th>
                    <th className="text-end">ADT total</th>
                    <th className="text-end">Total (all pax)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {prices.map((p) =>
                    p.available ? (
                      <tr key={p.rbd} style={p === cheapest ? { background: '#ecfdf5' } : undefined}>
                        <td>
                          <span className="rbd-letter">{p.rbd}</span>
                        </td>
                        <td>
                          <strong>{p.fareBasis}</strong>
                        </td>
                        <td>{p.journeyType}</td>
                        <td className="text-end money">{formatMoney(p.adult, null)}</td>
                        <td className="text-end money">{formatMoney(p.child, null)}</td>
                        <td className="text-end money">{formatMoney(p.infant, null)}</td>
                        <td className="text-end money">{formatMoney(p.taxPerPax, null)}</td>
                        <td className="text-end money">{formatMoney(p.perPax?.ADT?.total, null)}</td>
                        <td className="text-end money">
                          <strong>{formatMoney(p.total, p.currency)}</strong>
                        </td>
                        <td>{p.fallback ? <FallbackBadge /> : p === cheapest ? <span className="status-badge status-active">Lowest</span> : null}</td>
                      </tr>
                    ) : (
                      <tr key={p.rbd} className="text-muted">
                        <td>
                          <span className="rbd-letter">{p.rbd}</span>
                        </td>
                        <td colSpan={9}>
                          <span className="status-badge status-inactive me-2">{String((p.error as { code?: string } | null)?.code ?? 'Not available')}</span>
                          {String((p.error as { message?: string } | null)?.message ?? '')}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )
      })}
    </section>
  )
}
