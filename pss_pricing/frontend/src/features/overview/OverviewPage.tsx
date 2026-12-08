import { Link } from 'react-router-dom'
import { PRICING_API_URL } from '@/api/client'
import { INVENTORY_API_URL, useReference } from '@/api/inventory'
import { useHealth, useJobs } from '@/api/ops'
import { ancillaries, exchangeRates, fareClasses, fares, penalties, rules, taxes, tourCodes } from '@/api/resources'
import { StatusBadge } from '@/components/Badges'
import { HistoryList } from '@/components/HistoryView'
import { PageHeader } from '@/components/PageHeader'

function Kpi({ to, label, value, icon }: { to: string; label: string; value: number | undefined; icon: string }) {
  return (
    <Link to={to} className="panel kpi">
      <div className="kpi-label">
        <i className={`${icon} me-1`} />
        {label}
      </div>
      <div className="kpi-value">{value ?? '…'}</div>
    </Link>
  )
}

/** Landing page: service health, master-data counts, recent jobs and changes. */
export function OverviewPage() {
  const health = useHealth()
  const { data: ref } = useReference()
  const count = { pageSize: 1 }
  const active = { pageSize: 1, status: 'ACTIVE' }
  const fc = fareClasses.useList(active)
  const fa = fares.useList(active)
  const ru = rules.useList(active)
  const tx = taxes.useList(active)
  const pe = penalties.useList(active)
  const ex = exchangeRates.useList(count)
  const an = ancillaries.useList(active)
  const tc = tourCodes.useList(active)
  const jobs = useJobs({ page: 1, pageSize: 5 })

  return (
    <>
      <PageHeader
        icon="fa-solid fa-gauge-high"
        title="Pricing Overview"
        subtitle="Fares, rules, taxes, penalties and exchange rates of the PSS, and the engine that prices Sales searches and bookings."
        actions={
          <Link className="btn-app btn-app-primary" to="/simulator">
            <i className="fa-solid fa-calculator" /> Open the pricing simulator
          </Link>
        }
      />
      <section className="panel panel-body mb-3">
        <h2 className="panel-title">
          <i className="fa-solid fa-heart-pulse" /> Services
        </h2>
        <div className="d-flex flex-wrap gap-4 small">
          <div>
            Pricing API <code>{PRICING_API_URL}</code>{' '}
            {health.isError ? <StatusBadge status="ERROR" /> : health.data ? <StatusBadge status="ACTIVE" /> : '…'}
            {health.isError && <div className="text-danger">{health.error.message}</div>}
            {health.data && <div className="text-muted">pricingDataVersion {health.data.pricingDataVersion}</div>}
          </div>
          {health.data && (
            <div>
              Inventory as seen by Pricing: <strong>{health.data.inventory.status}</strong> (reference data: {health.data.inventory.referenceSource})
              {health.data.inventory.message && <div className="text-muted">{health.data.inventory.message}</div>}
            </div>
          )}
          {ref && (
            <div>
              Inventory for this UI <code>{INVENTORY_API_URL}</code>: <strong>{ref.source === 'inventory' ? 'live' : 'bundled snapshot'}</strong>
              <div className="text-muted">
                {ref.rbds.length} RBDs · {ref.airports.length} airports · {ref.cityPairs.length} city pairs · {ref.ancillaries.length} ancillaries · {ref.ssrCodes.length} SSR codes
              </div>
            </div>
          )}
        </div>
      </section>
      <div className="kpi-grid">
        <Kpi to="/classes/fare-classes" label="Active fare classes" value={fc.data?.total} icon="fa-solid fa-layer-group" />
        <Kpi to="/fares/view" label="Active fares" value={fa.data?.total} icon="fa-solid fa-money-bill-wave" />
        <Kpi to="/classes/rules" label="Active rules" value={ru.data?.total} icon="fa-solid fa-list-check" />
        <Kpi to="/taxes" label="Active taxes" value={tx.data?.total} icon="fa-solid fa-receipt" />
        <Kpi to="/penalties" label="Active penalties" value={pe.data?.total} icon="fa-solid fa-gavel" />
        <Kpi to="/settings/exchange-rates" label="Currencies" value={ex.data?.total} icon="fa-solid fa-money-bill-transfer" />
        <Kpi to="/settings/ancillaries" label="Ancillary prices" value={an.data?.total} icon="fa-solid fa-suitcase-rolling" />
        <Kpi to="/settings/tour-codes" label="Active tour codes" value={tc.data?.total} icon="fa-solid fa-route" />
      </div>
      <div className="field-grid">
        <section className="panel panel-body">
          <h2 className="panel-title">
            <i className="fa-solid fa-gears" /> Recent jobs <Link className="panel-title-meta" to="/jobs">All jobs</Link>
          </h2>
          {jobs.data?.items.length === 0 && <p className="small text-muted mb-0">No background jobs yet.</p>}
          {jobs.data?.items.map((j) => (
            <div key={j.id} className="d-flex gap-2 align-items-center small mb-1">
              <StatusBadge status={j.status} /> #{j.id} {j.description}
            </div>
          ))}
        </section>
        <section className="panel panel-body">
          <h2 className="panel-title">
            <i className="fa-solid fa-clock-rotate-left" /> Latest changes <Link className="panel-title-meta" to="/history">All history</Link>
          </h2>
          <HistoryList pageSize={5} />
        </section>
      </div>
    </>
  )
}
