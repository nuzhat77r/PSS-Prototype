import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { DcsFlight, DcsFlightStatus, RouteRevenue, SalesChannel } from '@/api/types'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { useLocalStorageState } from '@/hooks/useLocalStorageState'
import { RANGE_PRESETS, resolveRange, todayIsoLocal, type RangePreset } from '@/utils/dateRange'
import { formatCompact, formatCurrency, formatNumber, formatTime } from '@/utils/format'
import { HorizontalBarChart, RevenueTrendChart } from './charts'
import {
  useDcsFlights,
  useDcsSummary,
  useInventoryKpis,
  useRevenueByRoute,
  useRevenueSummary,
  useRevenueTrend,
  useSalesByChannel,
  useSalesSummary,
} from './queries'
import './dashboard.css'

const CHANNEL_LABEL: Record<SalesChannel, string> = { WEB: 'Website', AGENCY: 'Agency', GDS: 'GDS', MOBILE: 'Mobile App', FO: 'Front Office', BO: 'Back Office' }

const DCS_STATUS: Record<DcsFlightStatus, { label: string; icon: string; className: string }> = {
  SCHEDULED: { label: 'Scheduled', icon: 'fa-regular fa-clock', className: 'status-neutral' },
  CHECK_IN_OPEN: { label: 'Check-in Open', icon: 'fa-solid fa-door-open', className: 'status-info' },
  CHECK_IN_CLOSED: { label: 'Check-in Closed', icon: 'fa-solid fa-door-closed', className: 'status-neutral' },
  BOARDING: { label: 'Boarding', icon: 'fa-solid fa-person-walking-luggage', className: 'status-info' },
  DEPARTED: { label: 'Departed', icon: 'fa-solid fa-plane-departure', className: 'status-active' },
  DELAYED: { label: 'Delayed', icon: 'fa-solid fa-triangle-exclamation', className: 'status-warning' },
  CANCELLED: { label: 'Cancelled', icon: 'fa-solid fa-ban', className: 'status-inactive' },
}

export function DashboardPage() {
  const [preset, setPreset] = useLocalStorageState<RangePreset>('dashboard.range', 'last7')
  const range = resolveRange(preset)
  const today = todayIsoLocal()
  const qc = useQueryClient()
  const [refreshedAt, setRefreshedAt] = useState(() => new Date())

  const kpis = useInventoryKpis()
  const sales = useSalesSummary(range)
  const channels = useSalesByChannel(range)
  const revenue = useRevenueSummary(range)
  const trend = useRevenueTrend(range)
  const routes = useRevenueByRoute(range)
  const dcs = useDcsSummary(today)
  const dcsFlights = useDcsFlights(today)

  const currency = revenue.data?.currency ?? 'BDT'
  const rangeLabel = RANGE_PRESETS.find((p) => p.value === preset)?.label

  const refresh = () => {
    qc.invalidateQueries()
    setRefreshedAt(new Date())
  }

  const routeColumns: Column<RouteRevenue>[] = [
    { key: 'route', header: 'Route', render: (r) => <strong>{r.origin} → {r.destination}</strong> },
    { key: 'flights', header: 'Flights', align: 'right', render: (r) => formatNumber(r.flights) },
    { key: 'sold', header: 'Seats Sold', align: 'right', render: (r) => `${formatNumber(r.seatsSold)} / ${formatNumber(r.capacity)}` },
    { key: 'lf', header: 'Load Factor', align: 'right', render: (r) => <LoadFactor pct={r.loadFactorPct} /> },
    { key: 'rev', header: 'Revenue', align: 'right', render: (r) => formatCurrency(r.revenue, currency, true) },
  ]

  const flightColumns: Column<DcsFlight>[] = [
    { key: 'flight', header: 'Flight', render: (f) => <strong>{f.flightNumber}</strong> },
    { key: 'route', header: 'Route', render: (f) => `${f.origin} → ${f.destination}` },
    { key: 'std', header: 'STD', align: 'center', render: (f) => formatTime(f.std) },
    { key: 'reg', header: 'Aircraft', align: 'center', render: (f) => f.aircraftReg },
    { key: 'gate', header: 'Gate', align: 'center', render: (f) => f.gate ?? '—' },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (f) => {
        const s = DCS_STATUS[f.status]
        return (
          <span className={`status-badge ${s.className}`}>
            <i className={`${s.icon} me-1`} />
            {s.label}
          </span>
        )
      },
    },
    { key: 'checked', header: 'Checked-in', align: 'right', render: (f) => `${f.paxCheckedIn} / ${f.paxBooked}` },
    { key: 'boarded', header: 'Boarded', align: 'right', render: (f) => f.paxBoarded },
  ]

  return (
    <div className="dashboard">
      <PageHeader
        icon="fa-solid fa-gauge-high"
        title="Inventory Dashboard"
        subtitle={`Last refreshed ${refreshedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · auto-refreshes every minute`}
        actions={
          <>
            <label className="visually-hidden" htmlFor="range">Date range</label>
            <select id="range" className="input-app" style={{ width: 170 }} value={preset} onChange={(e) => setPreset(e.target.value as RangePreset)}>
              {RANGE_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
            <button className="btn-app btn-app-outline" onClick={refresh}>
              <i className="fa-solid fa-rotate" /> Refresh
            </button>
          </>
        }
      />

      <SectionTitle icon="fa-solid fa-boxes-stacked" title="Inventory" meta="Today" />
      <div className="stat-grid">
        <StatTile label="Total Inventory" value={kpis.data && formatNumber(kpis.data.totalInventorySeats)} unit="seats" loading={kpis.isLoading} />
        <StatTile label="Active Flights" value={kpis.data && formatNumber(kpis.data.activeFlights)} loading={kpis.isLoading} />
        <StatTile label="Capacity Usage" value={kpis.data && `${kpis.data.capacityUsagePct}%`} loading={kpis.isLoading} />
        <StatTile label="Aircraft Available" value={kpis.data && formatNumber(kpis.data.aircraftAvailable)} loading={kpis.isLoading} />
        <StatTile
          label="Low Inventory Alerts"
          value={kpis.data && formatNumber(kpis.data.lowInventoryAlerts)}
          note={kpis.data?.lowInventoryAlerts ? <span className="note-warn"><i className="fa-solid fa-triangle-exclamation" /> routes above 90% load</span> : 'No routes above 90% load'}
          loading={kpis.isLoading}
        />
      </div>

      <SectionTitle icon="fa-solid fa-sack-dollar" title="Sales & Revenue" meta={rangeLabel} />
      <div className="stat-grid">
        <StatTile label="Total Revenue" value={revenue.data && formatCurrency(revenue.data.totalRevenue, currency, true)} delta={revenue.data?.totalRevenueChangePct} loading={revenue.isLoading} />
        <StatTile label="Ancillary Revenue" value={revenue.data && formatCurrency(revenue.data.ancillaryRevenue, currency, true)} note={revenue.data && `${Math.round((revenue.data.ancillaryRevenue / revenue.data.totalRevenue) * 100)}% of total`} loading={revenue.isLoading} />
        <StatTile label="Seats Sold" value={sales.data && formatNumber(sales.data.seatsSold)} delta={sales.data?.seatsSoldChangePct} loading={sales.isLoading} />
        <StatTile label="Bookings (PNRs)" value={sales.data && formatNumber(sales.data.bookings)} note={sales.data && `${formatNumber(sales.data.cancellations)} cancelled`} loading={sales.isLoading} />
        <StatTile label="Tickets Issued" value={sales.data && formatNumber(sales.data.ticketsIssued)} loading={sales.isLoading} />
        <StatTile label="RASK" value={revenue.data && `${currency} ${revenue.data.rask.toFixed(2)}`} note="Revenue / available seat-km" loading={revenue.isLoading} />
      </div>

      <div className="dash-grid dash-grid-2-1">
        <ChartPanel icon="fa-solid fa-chart-line" title="Revenue Trend" meta={`Daily, ${currency}`} loading={trend.isLoading} error={trend.error}>
          {trend.data && <RevenueTrendChart points={trend.data} currency={currency} />}
        </ChartPanel>
        <ChartPanel icon="fa-solid fa-shop" title="Seats Sold by Channel" meta={rangeLabel} loading={channels.isLoading} error={channels.error}>
          {channels.data && (
            <HorizontalBarChart
              ariaLabel="Seats sold by sales channel"
              labels={channels.data.map((c) => CHANNEL_LABEL[c.channel])}
              values={channels.data.map((c) => c.seatsSold)}
              format={(v) => `${formatNumber(v)} seats`}
            />
          )}
        </ChartPanel>
      </div>

      <div className="dash-grid dash-grid-1-1">
        <ChartPanel icon="fa-solid fa-route" title="Load Factor by Route" meta={rangeLabel} loading={routes.isLoading} error={routes.error} tall>
          {routes.data && (
            <HorizontalBarChart
              ariaLabel="Load factor by route"
              labels={routes.data.map((r) => `${r.origin}-${r.destination}`)}
              values={routes.data.map((r) => r.loadFactorPct)}
              format={(v) => `${v}% load factor`}
              max={100}
            />
          )}
        </ChartPanel>
        <div className="dash-table">
          <SectionTitle icon="fa-solid fa-table" title="Route Performance" meta="Sorted by revenue" inline />
          <DataTable columns={routeColumns} rows={routes.data} rowKey={(r) => r.route} loading={routes.isFetching} error={routes.error} />
        </div>
      </div>

      <SectionTitle icon="fa-solid fa-id-card-clip" title="Departure Control (DCS)" meta="Today" />
      <div className="stat-grid">
        <StatTile label="Flights Scheduled" value={dcs.data && formatNumber(dcs.data.flightsScheduled)} loading={dcs.isLoading} />
        <StatTile label="Open for Check-in" value={dcs.data && formatNumber(dcs.data.flightsOpenForCheckIn)} loading={dcs.isLoading} />
        <StatTile label="Pax Checked-in" value={dcs.data && formatNumber(dcs.data.paxCheckedIn)} note={dcs.data && `of ${formatCompact(dcs.data.paxBooked)} booked`} loading={dcs.isLoading} />
        <StatTile label="Check-in Rate" value={dcs.data && `${dcs.data.checkInRatePct}%`} loading={dcs.isLoading} />
        <StatTile label="Pax Boarded" value={dcs.data && formatNumber(dcs.data.paxBoarded)} loading={dcs.isLoading} />
        <StatTile label="On-time Performance" value={dcs.data && `${dcs.data.onTimePerformancePct}%`} loading={dcs.isLoading} />
      </div>
      <DataTable columns={flightColumns} rows={dcsFlights.data} rowKey={(f) => f.flightNumber} loading={dcsFlights.isFetching} error={dcsFlights.error} emptyMessage="No flights today" />
    </div>
  )
}

// ---------- local building blocks ----------

function SectionTitle({ icon, title, meta, inline }: { icon: string; title: string; meta?: string; inline?: boolean }) {
  return (
    <h2 className={`dash-section-title${inline ? ' inline' : ''}`}>
      <i className={icon} />
      {title}
      {meta && <span className="dash-section-meta">{meta}</span>}
    </h2>
  )
}

interface StatTileProps {
  label: string
  value: ReactNode
  unit?: string
  delta?: number
  note?: ReactNode
  loading?: boolean
}

function StatTile({ label, value, unit, delta, note, loading }: StatTileProps) {
  return (
    <div className="panel stat-tile">
      <div className="stat-label">{label}</div>
      {loading || value === undefined ? (
        <div className="skeleton" style={{ height: 28, width: '70%', margin: '4px 0' }} />
      ) : (
        <div className="stat-value">
          {value}
          {unit && <span className="stat-unit">{unit}</span>}
        </div>
      )}
      {delta !== undefined && (
        <div className={`stat-delta ${delta >= 0 ? 'up' : 'down'}`}>
          <i className={`fa-solid ${delta >= 0 ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'}`} />
          {delta >= 0 ? '+' : ''}
          {delta}% vs previous period
        </div>
      )}
      {note && <div className="stat-note">{note}</div>}
    </div>
  )
}

function ChartPanel({ icon, title, meta, loading, error, tall, children }: { icon: string; title: string; meta?: string; loading: boolean; error: Error | null; tall?: boolean; children: ReactNode }) {
  return (
    <section className="panel panel-body chart-panel">
      <h3 className="panel-title">
        <i className={icon} /> {title}
        {meta && <span className="panel-title-meta">{meta}</span>}
      </h3>
      <div className={`chart-box${tall ? ' tall' : ''}`}>
        {error ? (
          <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{error.message}</div>
        ) : loading ? (
          <div className="skeleton" style={{ height: '100%' }} />
        ) : (
          children
        )}
      </div>
    </section>
  )
}

function LoadFactor({ pct }: { pct: number }) {
  // Status cue: high load = low inventory. Icon + text, never colour alone.
  if (pct >= 90) return <span className="lf lf-high" title="Low inventory"><i className="fa-solid fa-triangle-exclamation" /> {pct}%</span>
  return <span className="lf">{pct}%</span>
}
