import type { CSSProperties } from 'react'
import { exportCsv } from '@/utils/exportCsv'
import { DashAction, fmtMoney, fmtN, lfTone } from './shared'
import type { DashboardOverview } from './types'

const mono: CSSProperties = { fontFamily: "'JetBrains Mono',monospace" }
const th: CSSProperties = { padding: '8px 12px', borderBottom: '1px solid var(--border-color)', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--gray-500)' }
const subTitle: CSSProperties = { fontSize: 11, fontWeight: 700, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: 0.5 }
const rowBox: CSSProperties = { padding: '8px 10px', borderRadius: 8, background: 'var(--gray-50)', border: '1px solid var(--border-color)' }

const CLASS_COLOR: Record<string, string> = { F: 'var(--primary)', C: '#2e7d32', J: 'var(--module-pricing-text)', Y: '#475569', Q: '#b45309' }
const SSR_COLOR: Record<string, string> = { primary: 'var(--primary)', warning: 'var(--warning)', info: 'var(--info)', success: 'var(--success)' }
const CARRIER_COLOR = ['var(--primary)', 'var(--module-pricing-text)', '#b45309', '#6b7280']
const TEMPLATE_STYLE: Record<string, { bg: string; fg: string; icon: string }> = {
  active: { bg: 'rgba(16,185,129,0.12)', fg: 'var(--success)', icon: 'fa-sun' },
  inactive: { bg: 'rgba(245,158,11,0.12)', fg: 'var(--warning)', icon: 'fa-tag' },
}
const TEMPLATE_ICONS = [
  { bg: 'rgba(16,185,129,0.12)', fg: 'var(--success)', icon: 'fa-sun' },
  { bg: 'rgba(59,130,246,0.12)', fg: 'var(--info)', icon: 'fa-building' },
  { bg: 'rgba(139,92,246,0.12)', fg: 'var(--purple)', icon: 'fa-plane-departure' },
  { bg: 'rgba(245,158,11,0.12)', fg: 'var(--warning)', icon: 'fa-tag' },
]
const ANC_ICON_COLOR = ['var(--info)', 'var(--orange)', 'var(--purple)', 'var(--success)', 'var(--cyan)']
const SEASON_COLOR: Record<string, string> = { Active: 'var(--success)', Planning: 'var(--info)', Draft: 'var(--warning)' }

const availBar = (pct: number) => (pct >= 80 ? ['linear-gradient(90deg,#ef4444,#dc2626)', 'var(--danger)'] : pct >= 60 ? ['linear-gradient(90deg,#f59e0b,#d97706)', 'var(--warning)'] : ['linear-gradient(90deg,#10b981,#059669)', 'var(--success)'])

function Empty({ children }: { children: string }) {
  return <div className="dash-empty">{children}</div>
}

/** Everything below the trend/activity row of the home page (waitlist … monthly KPIs). */
export function LowerSections({ d }: { d: DashboardOverview }) {
  const cur = d.currency
  const m = d.monthly
  const exportMonthly = () => {
    const rows: [string, string | number][] = [
      ['Period', m.label], ['Flights Operated', m.flightsOperated], ['Avg Load Factor %', m.avgLoadFactorPct], [`Revenue MTD (${cur})`, m.revenueMtd],
      ['Pax Carried', m.paxCarried], ['OTP Rate %', m.otpPct], [`Ancillary Revenue (${cur})`, m.ancillaryRevenue], ['Cancellation Rate %', m.cancellationRatePct],
      ['Pax Satisfaction %', m.satisfactionPct], ['Best Route', `${m.bestRoute.route} (${m.bestRoute.loadFactorPct}%)`], ['Lowest Route', `${m.worstRoute.route} (${m.worstRoute.loadFactorPct}%)`],
      ['Fastest Growing', `${m.fastestGrowing.route} (${m.fastestGrowing.growthPct}%)`],
    ]
    exportCsv(`monthly-kpi-${m.label.replace(/\s+/g, '-')}.csv`, [{ header: 'KPI', value: (r: [string, string | number]) => r[0] }, { header: 'Value', value: (r) => r[1] }], rows)
  }
  return (
    <>
      {/* Waitlist + SSR */}
      <div className="grid-two">
        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-list-ol" />Waitlist Management</span>
            <span style={{ background: 'rgba(139,92,246,0.1)', color: 'var(--purple)', fontSize: 11, fontWeight: 700, padding: '2px 9px', borderRadius: 10 }}>{d.waitlistPending} pending</span>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'var(--gray-50)' }}>
                  {['PNR', 'Passenger', 'Flight', 'Class', 'Position', 'Since', 'Action'].map((h) => <th key={h} style={{ ...th, textAlign: 'left' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {d.waitlist.map((w, i) => {
                  const last = i === d.waitlist.length - 1
                  const td: CSSProperties = { padding: '6px 12px', borderBottom: last ? undefined : '1px solid var(--gray-100)' }
                  return (
                    <tr key={w.pnr}>
                      <td style={td}><span style={{ ...mono, fontSize: 11, fontWeight: 700, color: 'var(--primary)' }}>{w.pnr}</span></td>
                      <td style={{ ...td, fontSize: 12, color: 'var(--gray-700)' }}>{w.passenger}</td>
                      <td style={td}><span className="flight-code">{w.flight}</span></td>
                      <td style={td}><span style={{ background: CLASS_COLOR[w.cabinClass] ?? '#475569', color: '#fff', borderRadius: 4, padding: '2px 6px', fontSize: 10.5, fontWeight: 700 }}>{w.cabinClass}</span></td>
                      <td style={{ ...td, ...mono, fontSize: 12, fontWeight: 700, color: w.position === 1 ? 'var(--danger)' : 'var(--warning)' }}>#{w.position}</td>
                      <td style={{ ...td, fontSize: 11, color: 'var(--gray-400)' }}>{w.since}</td>
                      <td style={td}>
                        <button style={w.action === 'Confirm' ? { background: 'var(--primary)', color: '#fff', border: 'none', padding: '3px 10px', borderRadius: 5, fontSize: 10.5, fontWeight: 600, cursor: 'pointer' } : { background: 'var(--gray-200)', color: 'var(--gray-600)', border: 'none', padding: '3px 10px', borderRadius: 5, fontSize: 10.5, fontWeight: 600, cursor: 'pointer' }}>{w.action}</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-tag" />SSR &amp; Special Services</span>
            <DashAction to="/aircraft/ssr-groups">Manage</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              {d.ssr.counts.map((c) => (
                <div key={c.code} style={{ padding: 10, borderRadius: 8, background: 'var(--gray-50)', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, ...mono, color: SSR_COLOR[c.tone] ?? 'var(--primary)' }}>{c.count}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--gray-500)', fontWeight: 600 }}>{c.label}</div>
                </div>
              ))}
            </div>
            <div style={{ padding: '10px 12px', background: 'rgba(245,158,11,0.06)', borderRadius: 8, border: '1px solid rgba(245,158,11,0.15)' }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--warning)', marginBottom: 6 }}><i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 5 }} />Pending SSR Confirmations</div>
              {d.ssr.pending.map((p, i) => <div key={i} style={{ fontSize: 12, color: 'var(--gray-600)', marginTop: i ? 4 : 0 }}>{p}</div>)}
              <div style={{ marginTop: 8 }}>
                <button style={{ background: 'var(--warning)', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: 6, fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}><i className="fa-solid fa-check" style={{ marginRight: 4 }} />Review All</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ancillary revenue + Offer templates */}
      <div className="grid-two">
        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-suitcase-rolling" />Ancillary Revenue Today</span>
            <DashAction to="/aircraft/ancillaries">Full report</DashAction>
          </div>
          <div className="dash-card-body">
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {d.ancillary.map((a, i) => (
                <div key={a.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: i === d.ancillary.length - 1 ? undefined : '1px solid var(--gray-100)' }}>
                  <span style={{ fontSize: 12, color: 'var(--gray-600)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 7 }}><i className={`fa-solid ${a.icon}`} style={{ color: ANC_ICON_COLOR[i % ANC_ICON_COLOR.length] }} />{a.name}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ ...mono, fontSize: 13, fontWeight: 700, color: 'var(--dark)' }}>{fmtMoney(a.amount, cur)}</span>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '1px 6px', borderRadius: 8, background: a.changePct >= 0 ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', color: a.changePct >= 0 ? 'var(--success)' : 'var(--danger)' }}>{a.changePct >= 0 ? '+' : ''}{a.changePct}%</span>
                  </div>
                </div>
              ))}
              {!d.ancillary.length && <Empty>No ancillary sales for this day</Empty>}
            </div>
            <div style={{ marginTop: 10, padding: 10, background: 'rgba(12,74,110,0.04)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gray-600)' }}>Total Ancillary Today</span>
              <span style={{ ...mono, fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)' }}>{fmtMoney(d.ancillaryTotal, cur)}</span>
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-file-contract" />Active Offer Templates</span>
            <DashAction to="/aircraft/offer-templates" icon="fa-plus">New template</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {d.templates.map((t, i) => {
                const ic = TEMPLATE_ICONS[i % TEMPLATE_ICONS.length]
                const st = TEMPLATE_STYLE[t.status] ?? TEMPLATE_STYLE.inactive
                return (
                  <div key={t.id} className="tmpl-row" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 9, background: 'var(--gray-50)', border: '1px solid var(--border-color)', cursor: 'pointer' }}>
                    <div style={{ width: 34, height: 34, background: ic.bg, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><i className={`fa-solid ${ic.icon}`} style={{ color: ic.fg, fontSize: 14 }} /></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--dark)' }}>{t.name}</div>
                      <div style={{ fontSize: 10.5, color: 'var(--gray-400)' }}>{t.detail}</div>
                    </div>
                    <span style={{ background: st.bg, color: st.fg, fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 8 }}>{t.status === 'active' ? 'LIVE' : 'DRAFT'}</span>
                  </div>
                )
              })}
              {!d.templates.length && <Empty>No offer templates</Empty>}
            </div>
          </div>
        </div>
      </div>

      {/* Seat map status + Route availability */}
      <div className="grid-two">
        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-map" />Seat Map Status — Today&apos;s Key Flights</span>
            <DashAction to="/aircraft/seat-maps">Full seat map</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {d.seatMaps.map((s) => {
                const [grad, color] = availBar(s.loadFactorPct)
                const ecoPct = s.economySeats ? Math.round((s.economyOccupied / s.economySeats) * 100) : 0
                return (
                  <div key={s.flightNumber} style={{ border: '1px solid var(--border-color)', borderRadius: 9, overflow: 'hidden' }}>
                    <div style={{ background: 'var(--gray-50)', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
                      <span style={{ fontWeight: 700, fontSize: 12, color: 'var(--primary)' }}><span className="flight-code" style={{ marginRight: 6 }}>{s.flightNumber}</span>{s.origin} → {s.destination} · {s.aircraft}</span>
                      <span style={{ ...mono, fontSize: 11, color, fontWeight: 700 }}>{s.loadFactorPct}% full</span>
                    </div>
                    <div style={{ padding: '10px 12px', display: 'flex', gap: 10 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 10.5, color: 'var(--gray-500)', marginBottom: 4 }}>Business ({s.businessSeats} seats)</div>
                        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                          {Array.from({ length: s.businessSeats }, (_, i) => {
                            const occupied = i < s.businessOccupied
                            return <div key={i} title={occupied ? 'Occupied' : 'Available'} style={{ width: 18, height: 18, borderRadius: 3, background: occupied ? 'var(--primary)' : 'var(--gray-200)' }} />
                          })}
                        </div>
                      </div>
                      <div style={{ flex: 2 }}>
                        <div style={{ fontSize: 10.5, color: 'var(--gray-500)', marginBottom: 4 }}>Economy ({s.economySeats} seats)</div>
                        <div style={{ height: 8, background: 'var(--gray-100)', borderRadius: 4, overflow: 'hidden' }}><div style={{ height: 8, width: `${ecoPct}%`, background: grad, borderRadius: 4 }} /></div>
                        <div style={{ fontSize: 10, color: 'var(--gray-400)', marginTop: 3 }}>{s.economyOccupied} / {s.economySeats} occupied</div>
                      </div>
                    </div>
                  </div>
                )
              })}
              {!d.seatMaps.length && <Empty>No flights on this day</Empty>}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-chart-line" />Route Availability — Next 7 Days</span>
            <DashAction to="/flights/availability">Detailed</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div className="route-visual">
              {d.routeAvailability.map((r) => {
                const [grad, color] = availBar(r.loadFactorPct)
                return (
                  <div key={r.route} style={{ display: 'grid', gridTemplateColumns: '80px 1fr 45px', alignItems: 'center', gap: 8, marginBottom: 7 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--gray-600)', ...mono }}>{r.route}</span>
                    <div style={{ height: 14, background: 'var(--gray-100)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: 14, width: `${Math.min(100, r.loadFactorPct)}%`, background: grad, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff' }}>{r.loadFactorPct}%</div>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, ...mono, color }}>{fmtN(r.seatsLeft)} left</span>
                  </div>
                )
              })}
              {!d.routeAvailability.length && <Empty>No flights in the next 7 days</Empty>}
            </div>
            <div style={{ marginTop: 10, padding: '8px 12px', background: 'rgba(239,68,68,0.06)', borderRadius: 8, border: '1px solid rgba(239,68,68,0.15)' }}>
              <div style={{ fontSize: 11.5, color: 'var(--danger)', fontWeight: 600 }}><i className="fa-solid fa-triangle-exclamation" style={{ marginRight: 5 }} />{d.lowAvailabilityRoutes} routes below 10% availability threshold</div>
            </div>
          </div>
        </div>
      </div>

      {/* Weather */}
      <div className="dash-card">
        <div className="dash-card-header">
          <span className="dash-card-title"><i className="fa-solid fa-cloud-sun" />Airport Weather &amp; Operational Conditions</span>
        </div>
        <div className="dash-card-body">
          <div className="wx-strip">
            {d.weather.map((w) => (
              <div className="wx-card" key={w.airport}>
                <div className="wx-airport">{w.airport}</div>
                <div className="wx-info"><i className={`fa-solid ${w.icon}`} /> {w.condition}</div>
                <div className="wx-temp">{w.tempC}°C</div>
                <div className="wx-info">{w.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Schedule summary + City pairs + Metro */}
      <div className="grid-three">
        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-calendar-week" />Schedule Summary</span>
            <DashAction to="/flights/schedules" icon="fa-gear">Manage</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
              {[
                { v: d.schedules.total, l: 'Total Schedules', c: 'var(--primary)', bg: 'var(--gray-50)', bd: 'var(--border-color)' },
                { v: d.schedules.pending, l: 'Pending Review', c: 'var(--warning)', bg: 'rgba(245,158,11,0.06)', bd: 'rgba(245,158,11,0.15)' },
                { v: d.schedules.published, l: 'Published', c: 'var(--success)', bg: 'rgba(16,185,129,0.06)', bd: 'rgba(16,185,129,0.15)' },
                { v: d.schedules.cancelled, l: 'Cancelled/STPC', c: 'var(--danger)', bg: 'rgba(239,68,68,0.06)', bd: 'rgba(239,68,68,0.15)' },
              ].map((x) => (
                <div key={x.l} style={{ textAlign: 'center', padding: 10, background: x.bg, borderRadius: 8, border: `1px solid ${x.bd}` }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, ...mono, color: x.c }}>{x.v}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--gray-500)', fontWeight: 600 }}>{x.l}</div>
                </div>
              ))}
            </div>
            <div style={{ ...subTitle, marginBottom: 6 }}>Next Season Preview</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {d.schedules.seasons.map((s) => (
                <div key={s.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                  <span style={{ color: 'var(--gray-600)', fontWeight: 500 }}>{s.name}</span>
                  <span style={{ ...mono, fontWeight: 700, color: SEASON_COLOR[s.status] }}>{s.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-route" />City Pairs Status</span>
            <DashAction to="/airports/city-pairs" icon="fa-gear">Configure</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <div style={{ flex: 1, textAlign: 'center', padding: 12, background: 'rgba(12,74,110,0.05)', borderRadius: 10 }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, ...mono, color: 'var(--primary)' }}>{d.cityPairs.domestic}</div>
                <div style={{ fontSize: 10.5, color: 'var(--gray-500)', fontWeight: 600 }}>Domestic</div>
              </div>
              <div style={{ flex: 1, textAlign: 'center', padding: 12, background: 'rgba(6,182,212,0.06)', borderRadius: 10 }}>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, ...mono, color: 'var(--cyan)' }}>{d.cityPairs.international}</div>
                <div style={{ fontSize: 10.5, color: 'var(--gray-500)', fontWeight: 600 }}>International</div>
              </div>
            </div>
            <div style={{ ...subTitle, marginBottom: 6 }}>Top Routes by Volume</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {d.cityPairs.topRoutes.map((r) => {
                const t = lfTone(r.loadFactorPct)
                return (
                  <div key={r.route} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5 }}>
                    <span style={{ ...mono, fontWeight: 700, color: 'var(--primary)' }}>{r.route}</span>
                    <div style={{ height: 5, width: 90, background: 'var(--gray-100)', borderRadius: 3, overflow: 'hidden' }}><div style={{ height: 5, width: `${Math.min(100, r.loadFactorPct)}%`, background: t.bar, borderRadius: 3 }} /></div>
                    <span style={{ fontWeight: 700, color: t.text }}>{r.loadFactorPct}%</span>
                  </div>
                )
              })}
              {!d.cityPairs.topRoutes.length && <Empty>No route data</Empty>}
            </div>
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-city" />Metropolitan Cities</span>
            <DashAction to="/airports/metro-cities">Configure</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {d.metroCities.map((c) => (
                <div key={c.code} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', ...rowBox }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontSize: 13 }}>{c.flag}</span><span style={{ fontSize: 12, fontWeight: 700, color: 'var(--dark)' }}>{c.name}</span></div>
                  <div style={{ ...mono, fontSize: 12, fontWeight: 800, color: 'var(--primary)' }}>{c.airports.join(' · ')}</div>
                </div>
              ))}
              {!d.metroCities.length && <Empty>No metropolitan cities</Empty>}
            </div>
          </div>
        </div>
      </div>

      {/* Connecting flights + Interline */}
      <div className="grid-connect">
        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-link" />Connecting Flight Inventory</span>
            <DashAction to="/flights/connecting">View all</DashAction>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'var(--gray-50)' }}>
                  {['Connection', 'Leg 1', 'Leg 2', 'MCT', 'Pax', 'Risk'].map((h) => <th key={h} style={{ ...th, textAlign: 'left' }}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {d.connections.map((c, i) => {
                  const last = i === d.connections.length - 1
                  const td: CSSProperties = { padding: '8px 12px', borderBottom: last ? undefined : '1px solid var(--gray-100)' }
                  const risk = c.risk === 'low' ? { cls: 'pill-ontime', label: 'Low' } : c.risk === 'medium' ? { cls: 'pill-delayed', label: 'Medium' } : { cls: 'pill-critical', label: 'High' }
                  return (
                    <tr key={`${c.leg1Flight}-${c.leg2Flight}-${i}`}>
                      <td style={{ ...td, fontWeight: 700, fontSize: 12, color: 'var(--primary)' }}>{c.connection}</td>
                      <td style={td}><span className="flight-code">{c.leg1Flight}</span> {c.leg1Time}</td>
                      <td style={td}><span className="flight-code">{c.leg2Flight}</span> {c.leg2Time}</td>
                      <td style={{ ...td, ...mono, fontSize: 11 }}>{c.mct}</td>
                      <td style={{ ...td, ...mono, fontWeight: 700 }}>{c.pax}</td>
                      <td style={td}><span className={`status-pill ${risk.cls}`} style={{ fontSize: 10 }}>{risk.label}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!d.connections.length && <Empty>No published connections</Empty>}
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <span className="dash-card-title"><i className="fa-solid fa-network-wired" />Interline Summary</span>
          </div>
          <div className="dash-card-body" style={{ padding: '10px 14px' }}>
            <div style={{ ...subTitle, marginBottom: 8 }}>Active Interline Partners</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {d.interline.partners.map((p, i) => (
                <div key={p.code} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', ...rowBox }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ background: CARRIER_COLOR[i % CARRIER_COLOR.length], color: '#fff', fontWeight: 700, fontSize: 11, padding: '2px 8px', borderRadius: 4 }}>{p.code}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)' }}>{p.name}</span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ ...mono, fontSize: 13, fontWeight: 800, color: 'var(--dark)' }}>{p.paxToday}</div>
                    <div style={{ fontSize: 10, color: 'var(--gray-400)' }}>pax today</div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10, padding: '8px 10px', background: 'rgba(12,74,110,0.04)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--gray-600)' }}>Total Interline Pax Today</span>
              <span style={{ ...mono, fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary)' }}>{d.interline.totalPax}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly KPI summary */}
      <div className="dash-card">
        <div className="dash-card-header">
          <span className="dash-card-title"><i className="fa-solid fa-chart-pie" />Monthly KPI Summary — {m.label}</span>
          <DashAction icon="fa-download" onClick={exportMonthly}>Export CSV</DashAction>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', borderBottom: '1px solid var(--border-color)' }}>
          {[
            { v: fmtN(m.flightsOperated), l: 'Flights Operated', c: 'var(--primary)' },
            { v: `${m.avgLoadFactorPct}%`, l: 'Avg Load Factor', c: 'var(--success)' },
            { v: fmtMoney(m.revenueMtd, cur), l: 'Revenue MTD', c: 'var(--info)' },
            { v: new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(m.paxCarried), l: 'Pax Carried', c: 'var(--purple)' },
            { v: `${m.otpPct}%`, l: 'OTP Rate', c: 'var(--warning)' },
            { v: fmtMoney(m.ancillaryRevenue, cur), l: 'Ancillary Revenue', c: 'var(--cyan)' },
            { v: `${m.cancellationRatePct}%`, l: 'Cancellation Rate', c: 'var(--orange)' },
            { v: `${m.satisfactionPct}%`, l: 'Pax Satisfaction', c: 'var(--success)' },
          ].map((x, i, arr) => (
            <div key={x.l} style={{ textAlign: 'center', padding: '14px 8px', borderRight: i === arr.length - 1 ? undefined : '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '1.3rem', fontWeight: 800, ...mono, color: x.c }}>{x.v}</div>
              <div style={{ fontSize: 10, color: 'var(--gray-500)', fontWeight: 600, marginTop: 3 }}>{x.l}</div>
            </div>
          ))}
        </div>
        <div className="dash-card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
            <div style={{ padding: 12, background: 'rgba(12,74,110,0.04)', borderRadius: 9 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--gray-600)', marginBottom: 6 }}><i className="fa-solid fa-arrow-trend-up" style={{ color: 'var(--success)', marginRight: 5 }} />Best Performing Route</div>
              <div style={{ ...mono, fontWeight: 800, fontSize: '1.1rem', color: 'var(--primary)' }}>{m.bestRoute.route}</div>
              <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>{m.bestRoute.loadFactorPct}% avg load · {fmtMoney(m.bestRoute.revenue, cur)} revenue</div>
            </div>
            <div style={{ padding: 12, background: 'rgba(239,68,68,0.04)', borderRadius: 9 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--gray-600)', marginBottom: 6 }}><i className="fa-solid fa-arrow-trend-down" style={{ color: 'var(--danger)', marginRight: 5 }} />Lowest Performing</div>
              <div style={{ ...mono, fontWeight: 800, fontSize: '1.1rem', color: 'var(--danger)' }}>{m.worstRoute.route}</div>
              <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>{m.worstRoute.loadFactorPct}% avg load · {fmtMoney(m.worstRoute.revenue, cur)} revenue</div>
            </div>
            <div style={{ padding: 12, background: 'rgba(16,185,129,0.04)', borderRadius: 9 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--gray-600)', marginBottom: 6 }}><i className="fa-solid fa-rocket" style={{ color: 'var(--success)', marginRight: 5 }} />Fastest Growing</div>
              <div style={{ ...mono, fontWeight: 800, fontSize: '1.1rem', color: 'var(--success)' }}>{m.fastestGrowing.route}</div>
              <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>{m.fastestGrowing.growthPct >= 0 ? '+' : ''}{m.fastestGrowing.growthPct}% pax growth vs last month</div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
