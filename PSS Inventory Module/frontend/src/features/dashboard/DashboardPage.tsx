import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ActivityLogModal } from '@/components/ActivityLogModal'
import { PageHeader } from '@/components/PageHeader'
import { exportCsv } from '@/utils/exportCsv'
import { BookingDonut, LoadFactorChart, RevenueBookingChart } from './charts'
import { DataFilter, resolveFilter, type FilterState } from './DataFilter'
import { useDashboardOverview, useRangeRevenue, useRangeSales, useRangeTrend } from './queries'
import { LowerSections } from './LowerSections'
import type { DashAlert, DashFlight, DashboardOverview, FlightStatusKey } from './types'
import { CountUp, DashAction, fmtMoney, fmtN, lfTone } from './shared'
import './dashboard.css'

const STATUS: Record<FlightStatusKey, { cls: string; icon: string; label: (f: DashFlight) => string }> = {
  boarding: { cls: 'pill-boarding', icon: 'fa-door-open', label: () => 'Boarding' },
  ontime: { cls: 'pill-ontime', icon: 'fa-circle-check', label: () => 'On time' },
  delayed: { cls: 'pill-delayed', icon: 'fa-clock', label: (f) => `+${f.delayMinutes}m` },
  landed: { cls: 'pill-landed', icon: 'fa-plane-arrival', label: () => 'Landed' },
  approaching: { cls: 'pill-active', icon: 'fa-plane', label: () => 'Approaching' },
  departed: { cls: 'pill-landed', icon: 'fa-plane-departure', label: () => 'Departed' },
  cancelled: { cls: 'pill-critical', icon: 'fa-ban', label: () => 'Cancelled' },
}

function StatusPill({ f }: { f: DashFlight }) {
  const s = STATUS[f.status]
  return (
    <span className={`status-pill ${s.cls}`}>
      <i className={`fa-solid ${s.icon}`} style={{ fontSize: 9 }} />
      {s.label(f)}
    </span>
  )
}

function LoadBar({ pct }: { pct: number }) {
  const t = lfTone(pct)
  return (
    <div className="lf-bar">
      <div className="lf-track">
        <div className="lf-fill" style={{ width: `${Math.min(100, pct)}%`, background: t.bar }} />
      </div>
      <span className="lf-pct" style={t.text ? { color: t.text } : undefined}>{pct}%</span>
    </div>
  )
}

const pillStyle = (bg: string, color: string): CSSProperties => ({ background: bg, color, fontSize: 10 })

type TabId = 'all' | 'departing' | 'arriving' | 'international' | 'domestic'
const TABS: { id: TabId; label: string }[] = [
  { id: 'all', label: 'All Flights' },
  { id: 'departing', label: 'Departing' },
  { id: 'arriving', label: 'Arriving' },
  { id: 'international', label: 'International' },
  { id: 'domestic', label: 'Domestic' },
]

function FlightsCard({ data, syncTime }: { data: DashboardOverview; syncTime: string }) {
  const [tab, setTab] = useState<TabId>('all')
  const rows = data.flights.rows.filter((r) => (tab === 'all' ? true : tab === 'departing' ? r.direction === 'departing' : tab === 'arriving' ? r.direction === 'arriving' : tab === 'international' ? !r.domestic : r.domestic))
  const headers: Record<TabId, string[]> = {
    all: ['Flight', 'Route', 'STD/STA', 'Load Factor', 'Type', 'Status'],
    departing: ['Flight', 'Route', 'Dep STD', 'Load Factor', 'Avail', 'Status'],
    arriving: ['Flight', 'Route', 'Arr STA', 'Load Factor', 'Gate', 'Status'],
    international: ['Flight', 'Route', 'STD/STA', 'Load Factor', 'Sector', 'Status'],
    domestic: ['Flight', 'Route', 'STD', 'Load Factor', 'Avail', 'Status'],
  }
  const time = (f: DashFlight) => (tab === 'arriving' || (tab !== 'departing' && f.direction === 'arriving') ? f.sta : f.std)
  const fourth = (f: DashFlight): ReactNode => {
    if (tab === 'departing' || tab === 'domestic') return <td className="time-cell" style={f.availableSeats <= 10 ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{f.availableSeats}</td>
    if (tab === 'arriving') return <td className="time-cell">{f.gate ? `G${f.gate}` : '—'}</td>
    if (tab === 'international') return <td><span className="status-pill" style={pillStyle('rgba(6,182,212,0.1)', 'var(--cyan)')}>{f.sector}</span></td>
    if (!f.domestic) return <td><span className="status-pill" style={pillStyle('rgba(6,182,212,0.1)', 'var(--cyan)')}>{f.sector.split(' ')[0]} Intl</span></td>
    return f.direction === 'departing'
      ? <td><span className="status-pill" style={pillStyle('rgba(12,74,110,0.08)', 'var(--primary)')}>Departing</span></td>
      : <td><span className="status-pill" style={pillStyle('rgba(16,185,129,0.1)', 'var(--success)')}>Arriving</span></td>
  }
  return (
    <div className="dash-card" id="activeFlightsCard">
      <div className="dash-card-header">
        <span className="dash-card-title"><i className="fa-solid fa-plane-departure" />Active Flights Today</span>
        <DashAction to="/flights/list">Full list</DashAction>
      </div>
      <div className="tab-strip">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`tab-item${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}{' '}
            <span style={tab === t.id && t.id === 'all' ? { background: 'var(--primary)', color: '#fff', fontSize: 9, padding: '1px 5px', borderRadius: 8, marginLeft: 3 } : { background: 'var(--gray-200)', color: 'var(--gray-600)', fontSize: 9, padding: '1px 5px', borderRadius: 8, marginLeft: 3 }}>
              {data.flights.counts[t.id]}
            </span>
          </button>
        ))}
      </div>
      <div className="tab-panel active">
        <div className="tbl-scroll">
          <table className="flight-tbl">
            <thead><tr>{headers[tab].map((h) => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((f) => (
                <tr key={`${f.flightNumber}-${f.origin}-${f.std}`}>
                  <td><span className="flight-code">{f.flightNumber}</span></td>
                  <td><span className="route-cell"><strong>{f.origin}</strong> → {f.destination}</span></td>
                  <td className="time-cell">{time(f)}</td>
                  <td><LoadBar pct={f.loadFactorPct} /></td>
                  {fourth(f)}
                  <td><StatusPill f={f} /></td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="dash-empty">No flights</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flights-footer-bar">
        <span className="live-indicator"><span className="live-dot" />Live</span>
        <span className="fb-note">Flight positions and load factors refresh automatically</span>
        <span className="fb-sync">Last sync <span className="val">{syncTime}</span></span>
      </div>
    </div>
  )
}

const ALERT_ICO: Record<DashAlert['severity'], string> = { crit: 'ico-crit', warn: 'ico-warn', info: 'ico-info', ok: 'ico-ok' }

function AlertsCard({ alerts }: { alerts: DashAlert[] }) {
  const critical = alerts.filter((a) => a.severity === 'crit').length
  return (
    <div className="dash-card">
      <div className="dash-card-header">
        <span className="dash-card-title"><i className="fa-solid fa-bell" />System Alerts</span>
        <span style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 10 }}>{critical} critical</span>
      </div>
      <div className="dash-card-body" style={{ padding: '10px 14px' }}>
        <div className="alert-list">
          {alerts.map((a, i) => (
            <div className="alert-item" key={i}>
              <div className={`alert-ico ${ALERT_ICO[a.severity]}`}><i className={`fa-solid ${a.icon}`} /></div>
              <div className="alert-body">
                <div className="alert-title">{a.title}</div>
                <div className="alert-desc">{a.description}</div>
              </div>
              <div className="alert-time">{a.age}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Kpi({ cls, label, icon, iconStyle, value, suffix, prefix, text, badge, period, spark, sparkColor, small }: {
  cls: string; label: string; icon: string; iconStyle: CSSProperties; value: number; suffix?: string; prefix?: string; text?: string
  badge: ReactNode; period: string; spark?: string; sparkColor?: string; small?: boolean
}) {
  return (
    <div className={`kpi-card ${cls}`} style={small ? { padding: '15px 18px' } : undefined}>
      <div className="kpi-card-top">
        <span className="kpi-label">{label}</span>
        <div className="kpi-icon-wrap" style={small ? { ...iconStyle, width: 34, height: 34, fontSize: 14 } : iconStyle}><i className={`fa-solid ${icon}`} /></div>
      </div>
      <div className="kpi-value" style={small ? { fontSize: '1.7rem' } : undefined}>{text ?? <>{prefix}<CountUp value={value} />{suffix}</>}</div>
      <div className="kpi-footer">{badge}<span className="kpi-period">{period}</span></div>
      {spark && (
        <svg className="kpi-sparkline" width="80" height="30" viewBox="0 0 80 30">
          <polyline fill="none" stroke={sparkColor} strokeWidth="2" points={spark} />
        </svg>
      )}
    </div>
  )
}

/** ▲/▼ badge for a percentage change; flat when unknown or zero. */
function Delta({ pct, invert }: { pct: number | null; invert?: boolean }) {
  if (pct === null || pct === 0) return <span className="kpi-badge flat">No change</span>
  const up = pct > 0
  const good = invert ? !up : up
  return (
    <span className={`kpi-badge ${good ? 'up' : 'down'}`}>
      <i className={`fa-solid fa-arrow-${up ? 'up' : 'down'}`} style={{ fontSize: 9 }} />
      {Math.abs(pct)}%
    </span>
  )
}

export function DashboardPage() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<FilterState>({ preset: 'all' })
  const range = useMemo(() => resolveFilter(filter), [filter])
  const [spinning, setSpinning] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const overview = useDashboardOverview(range.to)
  const rangeRevenue = useRangeRevenue(range)
  const rangeTrend = useRangeTrend(range)
  const rangeSales = useRangeSales(range)
  const d = overview.data

  const refresh = () => {
    setSpinning(true)
    qc.invalidateQueries()
    setTimeout(() => setSpinning(false), 800)
  }
  const exportFlights = () => {
    if (!d) return
    exportCsv(`inventory-flights-${d.date}.csv`, [
      { header: 'Flight', value: (f: DashFlight) => f.flightNumber },
      { header: 'Origin', value: (f) => f.origin },
      { header: 'Destination', value: (f) => f.destination },
      { header: 'STD', value: (f) => f.std },
      { header: 'STA', value: (f) => f.sta },
      { header: 'Load Factor %', value: (f) => f.loadFactorPct },
      { header: 'Available Seats', value: (f) => f.availableSeats },
      { header: 'Status', value: (f) => STATUS[f.status].label(f) },
    ], d.flights.rows)
  }

  const t = (x: Date) => x.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const syncTime = overview.dataUpdatedAt ? t(new Date(overview.dataUpdatedAt)) : '--:--:--'
  const notif = d ? d.alerts.filter((a) => a.severity === 'crit' || a.severity === 'warn').length : 0

  const trendLabels = (rangeTrend.data ?? []).map((p) => {
    const dt = new Date(`${p.date}T00:00:00`)
    return (rangeTrend.data?.length ?? 0) <= 7 ? dt.toLocaleDateString('en-US', { weekday: 'short' }) : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  })
  const currency = d?.currency ?? 'BDT'

  return (
    <div className="dashboard">
      <PageHeader
        icon="fa-solid fa-gauge-high"
        title="Inventory Dashboard"
        subtitle={
          <>
            {now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            {' · '}
            <span className="live-indicator"><span className="live-dot" />Live</span>
          </>
        }
        actions={
          <>
            <DataFilter value={filter} onChange={setFilter} />
            <button className="btn-app btn-app-outline notif-btn" title="Notifications" type="button">
              <i className="fa-solid fa-bell" />
              {notif > 0 && <span className="notif-badge">{notif}</span>}
            </button>
            <button className="btn-app btn-app-outline" onClick={exportFlights} disabled={!d}><i className="fa-solid fa-download" /> Export</button>
            <button className="btn-app btn-app-primary" onClick={refresh} disabled={spinning}><i className={`fa-solid fa-rotate-right${spinning ? ' spinning' : ''}`} /> Refresh</button>
          </>
        }
      />

      {overview.error && !d && <div className="dash-error"><i className="fa-solid fa-triangle-exclamation" /> {overview.error.message}</div>}
      {!d && !overview.error && <div className="dash-card"><div className="dash-skeleton">Loading dashboard…</div></div>}

      {d && (
        <>
          {/* Real-time ticker */}
          <div className="realtime-bar">
            <i className="fa-solid fa-satellite-dish" style={{ fontSize: 14, opacity: 0.7 }} />
            <div className="realtime-bar-item"><i className="fa-solid fa-plane-departure" style={{ opacity: 0.7 }} /> <span>Departures Today</span> <span className="val">{fmtN(d.ticker.departuresToday)}</span></div>
            <div className="realtime-sep" />
            <div className="realtime-bar-item"><i className="fa-solid fa-plane-arrival" style={{ opacity: 0.7 }} /> <span>Arrivals Today</span> <span className="val">{fmtN(d.ticker.arrivalsToday)}</span></div>
            <div className="realtime-sep" />
            <div className="realtime-bar-item"><i className="fa-solid fa-chair" style={{ opacity: 0.7 }} /> <span>Seats Sold (today)</span> <span className="val">{fmtN(d.ticker.seatsSoldToday)}</span></div>
            <div className="realtime-sep" />
            <div className="realtime-bar-item"><i className="fa-solid fa-triangle-exclamation" style={{ opacity: 0.7, color: '#fbbf24' }} /> <span>Low Inventory Routes</span> <span className="val" style={{ color: '#fbbf24' }}>{d.ticker.lowInventoryRoutes}</span></div>
            <div className="realtime-sep" />
            <div className="realtime-bar-item"><i className="fa-solid fa-users" style={{ opacity: 0.7, color: '#6ee7b7' }} /> <span>Pax Checked-In</span> <span className="val" style={{ color: '#6ee7b7' }}>{fmtN(d.ticker.paxCheckedIn)}</span></div>
            <div className="realtime-sep" />
            <div className="realtime-bar-item"><i className="fa-solid fa-percent" style={{ opacity: 0.7, color: '#93c5fd' }} /> <span>Avg Load Factor</span> <span className="val" style={{ color: '#93c5fd' }}>{Math.round(d.ticker.avgLoadFactorPct)}%</span></div>
            <div className="realtime-sep" />
            <div className="realtime-bar-item"><i className="fa-solid fa-clock" style={{ opacity: 0.7 }} /> <span>Last sync</span> <span className="val">{syncTime}</span></div>
            <span className="realtime-badge"><i className="fa-solid fa-circle" style={{ fontSize: 7, marginRight: 3 }} /> Auto-refresh 60s</span>
          </div>

          {/* KPI cards */}
          <div className="kpi-grid">
            <Kpi cls="kpi-navy" label="Total Inventory" icon="fa-layer-group" iconStyle={{ background: 'rgba(12,74,110,0.08)', color: 'var(--primary)' }} value={d.kpis.totalInventory.value}
              badge={<Delta pct={d.kpis.totalInventory.changePct} />} period="vs last week" spark="0,25 15,18 30,22 45,12 60,16 75,8" sparkColor="var(--primary)" />
            <Kpi cls="kpi-green" label="Active Flights" icon="fa-plane-departure" iconStyle={{ background: 'rgba(16,185,129,0.1)', color: 'var(--success)' }} value={d.kpis.activeFlights.value}
              badge={<Delta pct={d.kpis.activeFlights.changePct} />} period="vs yesterday" spark="0,22 15,18 30,20 45,14 60,17 75,12" sparkColor="#10b981" />
            <Kpi cls="kpi-amber" label="Capacity Usage" icon="fa-chart-pie" iconStyle={{ background: 'rgba(245,158,11,0.1)', color: 'var(--warning)' }} value={Math.round(d.kpis.capacityUsagePct.value)} suffix="%"
              badge={<Delta pct={d.kpis.capacityUsagePct.changePct} />} period="vs last week" spark="0,10 15,14 30,12 45,18 60,15 75,20" sparkColor="#f59e0b" />
            <Kpi cls="kpi-blue" label="Aircraft Available" icon="fa-plane" iconStyle={{ background: 'rgba(59,130,246,0.1)', color: 'var(--info)' }} value={d.kpis.aircraftAvailable.value}
              badge={<span className="kpi-badge flat">No change</span>} period="fleet ready" spark="0,18 15,18 30,17 45,18 60,18 75,17" sparkColor="#3b82f6" />
            <Kpi cls="kpi-red" label="Low Inventory Alerts" icon="fa-triangle-exclamation" iconStyle={{ background: 'rgba(239,68,68,0.1)', color: 'var(--danger)' }} value={d.kpis.lowInventoryAlerts.value}
              badge={
                (d.kpis.lowInventoryAlerts.changeAbs ?? 0) === 0
                  ? <span className="kpi-badge flat">No change</span>
                  : <span className={`kpi-badge ${(d.kpis.lowInventoryAlerts.changeAbs ?? 0) > 0 ? 'down' : 'up'}`}><i className={`fa-solid fa-arrow-${(d.kpis.lowInventoryAlerts.changeAbs ?? 0) > 0 ? 'up' : 'down'}`} style={{ fontSize: 9 }} />{Math.abs(d.kpis.lowInventoryAlerts.changeAbs ?? 0)} {(d.kpis.lowInventoryAlerts.changeAbs ?? 0) > 0 ? 'new' : 'fewer'}</span>
              }
              period="since yesterday" spark="0,24 15,22 30,24 45,18 60,20 75,14" sparkColor="#ef4444" />
          </div>

          {/* Active flights + System alerts */}
          <div className="grid-two">
            <FlightsCard data={d} syncTime={syncTime} />
            <AlertsCard alerts={d.alerts} />
          </div>

          {/* Load factor by route */}
          <div className="dash-card">
            <div className="dash-card-header">
              <span className="dash-card-title"><i className="fa-solid fa-chart-column" />Load Factor by Route</span>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--gray-500)' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--primary)', display: 'inline-block' }} />Economy</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--gray-500)' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: '#f59e0b', display: 'inline-block' }} />Business</span>
                <DashAction to="/flights/availability">View all</DashAction>
              </div>
            </div>
            <LoadFactorMini d={d} />
          </div>

          {/* RBD classes + Booking status + Weekly availability */}
          <div className="grid-three">
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title"><i className="fa-solid fa-cube" />RBD Classes</span>
                <DashAction to="/aircraft/rbds" icon="fa-gear">Configure</DashAction>
              </div>
              <div className="dash-card-body" style={{ padding: '10px 14px' }}>
                <div className="rbd-list">
                  {d.rbds.map((r, i) => (
                    <div className="rbd-row" key={r.code}>
                      <div className="rbd-code" style={{ background: RBD_COLORS[i % RBD_COLORS.length] }}>{r.code}</div>
                      <div className="rbd-info"><div className="rbd-name">{r.name}</div><div className="rbd-meta">{r.meta}</div></div>
                      <div className="rbd-seats" style={{ color: r.seats <= 5 ? 'var(--danger)' : r.seats <= 20 ? 'var(--warning)' : 'var(--success)' }}>{r.seats}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="dash-card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="dash-card-header">
                <span className="dash-card-title"><i className="fa-solid fa-circle-half-stroke" />Booking Status</span>
                <span style={{ fontSize: 11, color: 'var(--gray-400)', fontFamily: "'JetBrains Mono',monospace" }}>Fleet-wide</span>
              </div>
              <BookingBody d={d} />
            </div>

            <div className="dash-card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="dash-card-header">
                <span className="dash-card-title"><i className="fa-solid fa-chart-line" />Weekly Availability</span>
                <DashAction to="/flights/availability">Tracking</DashAction>
              </div>
              <div className="dash-card-body" style={{ padding: '10px 14px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <Heatmap d={d} />
                <div className="hm-legend">
                  <span>Low</span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    {['#dbeafe', '#93c5fd', '#3b82f6', '#1d4ed8', '#1e3a8a'].map((c) => <div key={c} style={{ width: 14, height: 10, borderRadius: 2, background: c }} />)}
                  </div>
                  <span>High</span>
                </div>
              </div>
            </div>
          </div>

          {/* Extended KPIs */}
          <div className="grid-kpi4">
            <Kpi small cls="kpi-purple" label="Waitlist Requests" icon="fa-list-ol" iconStyle={{ background: 'rgba(139,92,246,0.1)', color: 'var(--purple)' }} value={d.extended.waitlistRequests}
              badge={<span className="kpi-badge" style={{ background: 'rgba(139,92,246,0.1)', color: 'var(--purple)' }}><i className="fa-solid fa-arrow-up" style={{ fontSize: 9 }} />{d.extended.waitlistNew} new</span>} period="pending" />
            <Kpi small cls="kpi-cyan" label="Revenue Today" icon="fa-dollar-sign" iconStyle={{ background: 'rgba(6,182,212,0.1)', color: 'var(--cyan)' }} value={d.extended.revenueToday} text={fmtMoney(d.extended.revenueToday, d.currency)}
              badge={<Delta pct={d.extended.revenueChangePct} />} period="vs yesterday" />
            <Kpi small cls="kpi-green" label="Check-in Rate" icon="fa-passport" iconStyle={{ background: 'rgba(16,185,129,0.1)', color: 'var(--success)' }} value={Math.round(d.extended.checkInRatePct)} suffix="%"
              badge={<Delta pct={d.extended.checkInChangePct} />} period="of departures" />
            <Kpi small cls="kpi-amber" label="On-Time Performance" icon="fa-clock" iconStyle={{ background: 'rgba(245,158,11,0.1)', color: 'var(--warning)' }} value={Math.round(d.extended.otpPct)} suffix="%"
              badge={<Delta pct={d.extended.otpChangePct} />} period="vs target 90%" />
          </div>

          {/* Revenue trend + recent activity */}
          <div className="grid-two">
            <div className="dash-card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="dash-card-header">
                <span className="dash-card-title"><i className="fa-solid fa-chart-area" />Revenue &amp; Booking Trend</span>
                <span className="dash-card-action">{range.label} <i className="fa-solid fa-chevron-right" style={{ fontSize: 10 }} /></span>
              </div>
              <div className="mini-stats">
                <div className="mini-stat"><span className="mini-stat-val">{rangeRevenue.data ? fmtMoney(rangeRevenue.data.totalRevenue, currency) : '—'}</span><span className="mini-stat-label">{range.days === 7 ? 'Weekly' : 'Period'} Revenue</span></div>
                <div className="mini-stat"><span className="mini-stat-val">{rangeSales.data ? fmtN(rangeSales.data.bookings) : '—'}</span><span className="mini-stat-label">{range.days === 7 ? 'Weekly' : 'Period'} Bookings</span></div>
                <div className="mini-stat">
                  <span className="mini-stat-val" style={{ color: (rangeRevenue.data?.totalRevenueChangePct ?? 0) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                    {rangeRevenue.data ? `${rangeRevenue.data.totalRevenueChangePct >= 0 ? '▲' : '▼'} ${Math.abs(rangeRevenue.data.totalRevenueChangePct)}%` : '—'}
                  </span>
                  <span className="mini-stat-label">vs Previous Period</span>
                </div>
              </div>
              <div className="dash-card-body" style={{ flex: 1, display: 'flex' }}>
                <div className="chart-wrap" style={{ flex: 1, minHeight: 180 }}>
                  {rangeTrend.data && <RevenueBookingChart labels={trendLabels} revenue={rangeTrend.data.map((p) => p.revenue)} bookings={rangeTrend.data.map((p) => p.bookings)} revenueLabel={`Revenue (${currency})`} />}
                </div>
              </div>
            </div>
            <div className="dash-card">
              <div className="dash-card-header">
                <span className="dash-card-title"><i className="fa-solid fa-clock-rotate-left" />Recent Activity</span>
                <DashAction onClick={() => setShowLog(true)}>View log</DashAction>
              </div>
              <div className="dash-card-body" style={{ padding: '10px 16px' }}>
                <div className="activity-list">
                  {d.activity.map((a, i) => (
                    <div className="act-item" key={i}>
                      <div className="act-dot" style={{ background: a.tone === 'success' ? 'var(--success)' : a.tone === 'danger' ? 'var(--danger)' : a.tone === 'warning' ? 'var(--warning)' : 'var(--primary)' }} />
                      <div><div className="act-text">{a.text}</div><div className="act-time">{a.age}</div></div>
                    </div>
                  ))}
                  {!d.activity.length && <div className="dash-empty">No recent activity</div>}
                </div>
              </div>
            </div>
          </div>

          <LowerSections d={d} />
          <ActivityLogModal show={showLog} onHide={() => setShowLog(false)} title="Inventory" entityType="" />

          <div className="dash-footer">
            <span>PSS Inventory Module &nbsp;·&nbsp; US-Bangla Airlines &nbsp;·&nbsp; Data refreshes every 60s · {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
            <span>Admin User &nbsp;·&nbsp; Inventory Manager &nbsp;·&nbsp; v2.4.1</span>
          </div>
        </>
      )}
    </div>
  )
}

const RBD_COLORS = ['var(--primary)', '#2e7d32', 'var(--module-pricing-text)', '#475569', '#b45309', '#6b7280']

function LoadFactorMini({ d }: { d: DashboardOverview }) {
  const r = d.loadFactorByRoute
  const total = r.map((x) => x.economyPct)
  const peak = r.length ? r.reduce((a, b) => (b.economyPct > a.economyPct ? b : a)) : null
  const low = r.length ? r.reduce((a, b) => (b.economyPct < a.economyPct ? b : a)) : null
  return (
    <>
      <div className="mini-stats">
        <div className="mini-stat"><span className="mini-stat-val" style={{ color: 'var(--success)' }}>{peak ? `${peak.economyPct}%` : '—'}</span><span className="mini-stat-label">Peak Route ({peak?.route ?? '—'})</span></div>
        <div className="mini-stat"><span className="mini-stat-val">{Math.round(d.ticker.avgLoadFactorPct)}%</span><span className="mini-stat-label">Avg Load Factor</span></div>
        <div className="mini-stat"><span className="mini-stat-val" style={{ color: 'var(--danger)' }}>{low ? `${low.economyPct}%` : '—'}</span><span className="mini-stat-label">Lowest ({low?.route ?? '—'})</span></div>
      </div>
      <div className="dash-card-body">
        <div className="chart-wrap" style={{ height: 175 }}>
          {total.length ? <LoadFactorChart routes={r.map((x) => x.route)} economy={r.map((x) => x.economyPct)} business={r.map((x) => x.businessPct)} /> : <div className="dash-empty">No flights on this day</div>}
        </div>
      </div>
    </>
  )
}

function BookingBody({ d }: { d: DashboardOverview }) {
  const b = d.bookingStatus
  const total = b.ticketed + b.notTicketed + b.available || 1
  const p = (n: number) => Math.round((n / total) * 100)
  const legend = [
    { label: 'Ticketed', n: b.ticketed, color: 'var(--primary)' },
    { label: 'Not Ticketed', n: b.notTicketed, color: '#f59e0b' },
    { label: 'Available', n: b.available, color: '#e2e8f0' },
  ]
  return (
    <>
      <div className="mini-stats">
        <div className="mini-stat"><span className="mini-stat-val" style={{ color: 'var(--primary)' }}>{p(b.ticketed)}%</span><span className="mini-stat-label">Ticketed</span></div>
        <div className="mini-stat"><span className="mini-stat-val" style={{ color: 'var(--warning)' }}>{p(b.notTicketed)}%</span><span className="mini-stat-label">Not Ticketed</span></div>
        <div className="mini-stat"><span className="mini-stat-val" style={{ color: 'var(--gray-400)' }}>{p(b.available)}%</span><span className="mini-stat-label">Available</span></div>
      </div>
      <div className="dash-card-body" style={{ display: 'flex', alignItems: 'center', gap: 20, flex: 1 }}>
        <div className="chart-wrap" style={{ height: 140, maxWidth: 140, flexShrink: 0 }}>
          <BookingDonut ticketed={b.ticketed} notTicketed={b.notTicketed} available={b.available} />
        </div>
        <div className="ring-legend" style={{ flex: 1 }}>
          {legend.map((l) => (
            <div className="ring-leg-row" key={l.label}>
              <span className="ring-leg-dot" style={{ background: l.color }} />
              <span className="ring-leg-label">{l.label}</span>
              <span className="ring-leg-val">{fmtN(l.n)}</span>
              <span className="ring-leg-pct">({p(l.n)}%)</span>
            </div>
          ))}
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Total Capacity</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, fontFamily: "'JetBrains Mono',monospace", color: 'var(--dark)' }}>{fmtN(b.capacity)} seats</div>
          </div>
        </div>
      </div>
    </>
  )
}

function hmColor(v: number): [string, string] {
  if (v >= 90) return ['#1e3a8a', '#fff']
  if (v >= 75) return ['#1d4ed8', '#fff']
  if (v >= 60) return ['#3b82f6', '#fff']
  if (v >= 45) return ['#93c5fd', '#1e3a8a']
  return ['#dbeafe', '#1e3a8a']
}

function Heatmap({ d }: { d: DashboardOverview }) {
  const { days, routes, values } = d.heatmap
  return (
    <div className="hm-wrap">
      <div style={{ display: 'grid', gridTemplateColumns: '60px repeat(7,1fr)', gap: 3, fontSize: 10 }}>
        <div />
        {days.map((x) => <div key={x} style={{ textAlign: 'center', color: '#94a3b8', fontWeight: 700, padding: '2px 0' }}>{x}</div>)}
        {routes.map((r, ri) => (
          <HeatRow key={r} route={r} cells={values[ri]} />
        ))}
      </div>
      {!routes.length && <div className="dash-empty">No flights this week</div>}
    </div>
  )
}

function HeatRow({ route, cells }: { route: string; cells: (number | null)[] }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', fontSize: 9.5, color: '#64748b', fontWeight: 700, fontFamily: "'JetBrains Mono',monospace" }}>{route}</div>
      {cells.map((v, i) => {
        if (v === null) return <div key={i} title={`${route}: no flights`} style={{ height: 26, borderRadius: 4, background: 'var(--gray-100)' }} />
        const [bg, fg] = hmColor(v)
        return (
          <div key={i} className="hm-cell" title={`${route}: ${v}%`} style={{ height: 26, borderRadius: 4, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: fg, fontWeight: 700, fontSize: 9, fontFamily: "'JetBrains Mono',monospace" }}>{v}%</div>
        )
      })}
    </>
  )
}
