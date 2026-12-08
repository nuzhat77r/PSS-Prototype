/**
 * Pricing Dashboard: the module's landing page, laid out like the Inventory and Sales dashboards — stat tiles per
 * section, two bar charts, fares ending soon and the latest changes. Everything is read from the Pricing API.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/api/client'
import { ancillaries, exchangeRates, fareClasses, fares, penalties, rules, taxes } from '@/api/resources'
import type * as S from '@/api/schema'
import { designHref } from '@/design/shell'
import { ColumnChart, Donut, RangeChart, compact } from './charts'
import './dashboard.css'

/** The API also returns the season of each fare (not in the generated schema). */
type FareRow = S.FareOut & { seasonName?: string | null; seasonEnd?: string | null; effectiveTo?: string | null }

const DAY = 86_400_000
const ENDING_WITHIN_DAYS = 60
const AUTO_REFRESH_SECONDS = 60
const fmt = (n: number) => n.toLocaleString('en-US')
const isoToday = () => new Date().toISOString().slice(0, 10)
const daysUntil = (iso: string) => Math.round((Date.parse(iso) - Date.parse(isoToday())) / DAY)
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const fmtWhen = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

const ENTITY: Record<string, string> = {
  'fare-class': 'Fare Class', rule: 'Rule', fare: 'Fare', tax: 'Tax', penalty: 'Penalty', 'exchange-rate': 'Exchange Rate',
  ancillary: 'Ancillary', 'tour-code': 'Tour Code', 'passenger-type': 'Passenger Type', 'web-class': 'Web Class',
}

function countBy<T>(rows: T[], key: (r: T) => string): { label: string; value: number }[] {
  const m = new Map<string, number>()
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1)
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}

export function DashboardPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [refreshedAt, setRefreshedAt] = useState(() => new Date())
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [now, setNow] = useState(() => new Date())
  // Cross-filters for the analytics: picked from the header or by clicking a chart.
  // Initial values may come from the address (?route=DAC-JED&family=Saver&rbd=Y), so a filtered view can be shared.
  const [params] = useSearchParams()
  const [routeF, setRouteF] = useState<string | null>(() => params.get('route'))
  const [familyF, setFamilyF] = useState<string | null>(() => params.get('family'))
  const [rbdF, setRbdF] = useState<string | null>(() => params.get('rbd'))
  const [endingTab, setEndingTab] = useState<'all' | 'ended' | 'soon' | 'later'>('all')
  const [changeTab, setChangeTab] = useState('All')
  const fetching = useIsFetching() > 0

  const fareList = fares.useAll()
  const classList = fareClasses.useAll()
  const ruleList = rules.useAll()
  const ancList = ancillaries.useAll()
  const rateList = exchangeRates.useAll()
  const taxCount = taxes.useList({ pageSize: 1 })
  const penaltyCount = penalties.useList({ pageSize: 1 })
  const history = useQuery({ queryKey: ['history', 'dashboard'], queryFn: () => api.get<S.PaginatedHistoryOut>('/history', { pageSize: 8 }) })
  const activityLog = useQuery({ queryKey: ['history', 'dashboard-activity'], queryFn: () => api.get<S.PaginatedHistoryOut>('/history', { pageSize: 500 }) })

  const allFares = (fareList.data?.items ?? []) as FareRow[]
  const activeFares = allFares.filter((f) => f.status === 'ACTIVE')
  const routes = countBy(activeFares, (f) => `${f.origin}-${f.destination}`)
  const seasons = countBy(activeFares, (f) => f.seasonName || f.seasonCode || 'No season')
  const classes = classList.data?.items ?? []
  const ruleItems = ruleList.data?.items ?? []
  const configuredRules = ruleItems.filter((r) => Object.keys(r.categories ?? {}).length > 0).length
  const ancItems = ancList.data?.items ?? []
  const activeAnc = ancItems.filter((a) => a.status === 'ACTIVE')
  const pricedAnc = activeAnc.filter((a) => Object.keys(a.basePrices ?? {}).length > 0).length
  const rates = rateList.data?.items ?? []
  const baseCurrency = rates.find((r) => r.isBase)?.code

  // Active fares whose season / validity has ended or ends within ENDING_WITHIN_DAYS (earliest first).
  const ending = activeFares
    .map((f) => ({ f, end: f.effectiveTo || f.seasonEnd || null }))
    .filter((x): x is { f: FareRow; end: string } => !!x.end && daysUntil(x.end) <= ENDING_WITHIN_DAYS)
    .sort((a, b) => a.end.localeCompare(b.end) || a.f.fareClassCode.localeCompare(b.f.fareClassCode))

  const ended = ending.filter((x) => daysUntil(x.end) < 0).length

  // ── Fare analytics: active adult one-way fares, converted to the base currency with the exchange rates ──
  const base = baseCurrency ?? 'BDT'
  const rateOf = new Map(rates.map((r) => [r.code, r.isBase ? 1 : r.rate]))
  const toBase = (amount: number | null, cur: string) => {
    const rate = cur === base ? 1 : rateOf.get(cur)
    return amount == null || rate == null ? null : amount * rate
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0)
  const median = (xs: number[]) => {
    if (!xs.length) return 0
    const s = [...xs].sort((a, b) => a - b), m = s.length >> 1
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }
  const priced = activeFares
    .filter((f) => f.ptc === 'ADT')
    .map((f) => ({ f, ow: toBase(f.owAmount, f.currency), rt: toBase(f.rtAmount, f.currency) }))
    .filter((x): x is { f: FareRow; ow: number; rt: number | null } => x.ow != null && x.ow > 0)
  // Test or mistyped fares (more than 10× above or below their route's median) would distort every chart:
  // they are left out of the analytics and listed under the section title.
  const routeMedian = new Map<string, number>()
  for (const key of new Set(priced.map((x) => `${x.f.origin}-${x.f.destination}`)))
    routeMedian.set(key, median(priced.filter((x) => `${x.f.origin}-${x.f.destination}` === key).map((x) => x.ow)))
  const isOutlier = (x: (typeof priced)[number]) => {
    const m = routeMedian.get(`${x.f.origin}-${x.f.destination}`) ?? x.ow
    return x.ow > m * 10 || x.ow < m / 10
  }
  const outliers = priced.filter(isOutlier)
  // Fare family from the fare class code (e.g. KSAVER → Saver, HSTD → Standard, BFLEX → Flex).
  const familyOf = (code: string, rbd: string) => {
    const c = code.toUpperCase(), rest = c.startsWith(rbd.toUpperCase()) ? c.slice(rbd.length) : c
    if (rest.includes('SAVER') || rest.includes('PROMO') || rest.includes('LITE')) return 'Saver'
    if (rest.includes('FLEX')) return 'Flex'
    if (rest.includes('STD') || rest.includes('STANDARD')) return 'Standard'
    return 'Other'
  }
  const clean = priced.filter((x) => !isOutlier(x))
  const routeKey = (x: (typeof clean)[number]) => `${x.f.origin}-${x.f.destination}`
  // Each chart is filtered by the *other* filters, so its own selection stays visible next to the alternatives.
  const pick = (skip?: 'route' | 'family' | 'rbd') => clean.filter((x) =>
    (skip === 'route' || !routeF || routeKey(x) === routeF) &&
    (skip === 'family' || !familyF || familyOf(x.f.fareClassCode, x.f.rbdCode) === familyF) &&
    (skip === 'rbd' || !rbdF || x.f.rbdCode === rbdF))
  const adult = pick()
  const filtered = !!(routeF || familyF || rbdF)
  const allRoutes = [...new Set(clean.map(routeKey))].sort()
  const allRbds = [...new Set(clean.map((x) => x.f.rbdCode))].sort()
  const money = (n: number) => `${base} ${compact(n)}`
  const avgOw = median(adult.map((x) => x.ow))
  const surchargeShare = avg(
    adult.filter((x) => x.f.owAmount).map((x) => ((x.f.yq ?? 0) + (x.f.yr ?? 0)) / (x.f.owAmount as number)),
  ) * 100
  const cheapest = adult.reduce<(typeof adult)[number] | null>((m, x) => (!m || x.ow < m.ow ? x : m), null)
  const dearest = adult.reduce<(typeof adult)[number] | null>((m, x) => (!m || x.ow > m.ow ? x : m), null)
  const rtPairs = adult.filter((x) => x.rt != null && x.rt > 0)
  const rtSaving = rtPairs.length ? avg(rtPairs.map((x) => 1 - (x.rt as number) / (2 * x.ow))) * 100 : null

  // Average one-way fare per RBD, cheapest first: the fare ladder.
  const rbdGroups = new Map<string, number[]>()
  for (const x of pick('rbd')) rbdGroups.set(x.f.rbdCode, [...(rbdGroups.get(x.f.rbdCode) ?? []), x.ow])
  const ladder = [...rbdGroups].map(([label, v]) => ({ label, value: avg(v), count: v.length })).sort((a, b) => a.value - b.value)

  // Lowest / average / highest one-way fare on the busiest routes.
  const routeGroups = new Map<string, number[]>()
  for (const x of pick('route')) routeGroups.set(routeKey(x), [...(routeGroups.get(routeKey(x)) ?? []), x.ow])
  const ranges = [...routeGroups]
    .map(([label, v]) => ({ label, min: Math.min(...v), max: Math.max(...v), avg: avg(v), count: v.length }))
    .sort((a, b) => b.count - a.count || b.max - a.max)
    .filter((r, i) => i < 8 || r.label === routeF) // a picked route stays on the chart
    .sort((a, b) => b.avg - a.avg)

  const familyBase = pick('family')
  const familyRows = countBy(familyBase, (x) => familyOf(x.f.fareClassCode, x.f.rbdCode))
  const FAMILY_ORDER = ['Saver', 'Standard', 'Flex', 'Other']
  const families = familyRows.sort((a, b) => FAMILY_ORDER.indexOf(a.label) - FAMILY_ORDER.indexOf(b.label))
  const familyMedian = (label: string) => median(familyBase.filter((x) => familyOf(x.f.fareClassCode, x.f.rbdCode) === label).map((x) => x.ow))

  // Pricing changes per day, last 30 days (from the change history).
  const perDay = new Map<string, number>()
  for (const h of activityLog.data?.items ?? []) perDay.set(h.at.slice(0, 10), (perDay.get(h.at.slice(0, 10)) ?? 0) + 1)
  const activity = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.parse(isoToday()) - (29 - i) * DAY)
    const iso = d.toISOString().slice(0, 10)
    return { label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }), value: perDay.get(iso) ?? 0 }
  })
  const changes30 = activity.reduce((s, d) => s + d.value, 0)
  const since30 = Date.parse(isoToday()) - 29 * DAY
  const changesByType = countBy(
    (activityLog.data?.items ?? []).filter((h) => Date.parse(h.at.slice(0, 10)) >= since30),
    (h) => ENTITY[h.entity] ?? h.entity,
  )
  const busiestDay = activity.reduce((m, d) => (d.value > m.value ? d : m), activity[0])
  const activeDays = activity.filter((d) => d.value > 0).length
  const saverMed = familyMedian('Saver'), flexMed = familyMedian('Flex')
  const analyticsLoading = fareList.isLoading || rateList.isLoading

  const refresh = useCallback(() => {
    qc.invalidateQueries()
    setRefreshedAt(new Date())
  }, [qc])

  // Live clock for the ticker, and a refresh of every query each AUTO_REFRESH_SECONDS while switched on.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!autoRefresh) return
    const t = setInterval(refresh, AUTO_REFRESH_SECONDS * 1000)
    return () => clearInterval(t)
  }, [autoRefresh, refresh])
  const nextIn = Math.max(0, AUTO_REFRESH_SECONDS - Math.floor((now.getTime() - refreshedAt.getTime()) / 1000))

  const toggle = (set: (v: string | null) => void, cur: string | null) => (v: string) => set(cur === v ? null : v)
  const clearFilters = () => { setRouteF(null); setFamilyF(null); setRbdF(null) }

  const todayIso = isoToday()
  const logItems = activityLog.data?.items ?? []
  const changesToday = logItems.filter((h) => h.at.slice(0, 10) === todayIso).length
  const endingSoon14 = ending.filter((x) => { const d = daysUntil(x.end); return d >= 0 && d <= 14 }).length
  const endingRows = ending.filter((x) => {
    const d = daysUntil(x.end)
    return endingTab === 'all' || (endingTab === 'ended' ? d < 0 : endingTab === 'soon' ? d >= 0 && d <= 14 : d > 14)
  })
  const endingTabs = [
    { key: 'all', label: 'All', n: ending.length },
    { key: 'ended', label: 'Ended', n: ended },
    { key: 'soon', label: '≤ 14 days', n: endingSoon14 },
    { key: 'later', label: `15–${ENDING_WITHIN_DAYS} days`, n: ending.length - ended - endingSoon14 },
  ]
  const entityLabel = (e: string) => ENTITY[e] ?? e
  const changeTabs = [{ key: 'All', label: 'All', n: logItems.length },
    ...countBy(logItems, (h) => entityLabel(h.entity)).slice(0, 4).map((r) => ({ key: r.label, label: r.label, n: r.value }))]
  const changeRows = (changeTab === 'All' ? logItems : logItems.filter((h) => entityLabel(h.entity) === changeTab)).slice(0, 8)

  // CSV of the fares behind the analytics, with the current filters applied.
  const exportCsv = () => {
    const head = ['Fare class', 'RBD', 'Family', 'Route', 'Season', 'Currency', 'One-way', 'Round-trip', `One-way (${base})`]
    const esc = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }
    const lines = adult.map((x) => [x.f.fareClassCode, x.f.rbdCode, familyOf(x.f.fareClassCode, x.f.rbdCode), routeKey(x),
      x.f.seasonName || x.f.seasonCode || '', x.f.currency, x.f.owAmount ?? '', x.f.rtAmount ?? '', Math.round(x.ow)].map(esc).join(','))
    const blob = new Blob([[head.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `pricing-fares-${todayIso}${routeF ? '-' + routeF : ''}${rbdF ? '-' + rbdF : ''}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const updated = refreshedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const saverShare = Math.round(((families.find((f) => f.label === 'Saver')?.value ?? 0) / Math.max(1, familyBase.length)) * 100)
  const widest = ranges.length ? ranges.reduce((m, r) => (r.max / r.min > m.max / m.min ? r : m), ranges[0]) : null
  const priciest = ranges.length ? ranges.reduce((m, r) => (r.avg > m.avg ? r : m), ranges[0]) : null

  return (
    <div className="pss-dashboard">
      <header className="db-head">
        <div>
          <h1 className="db-title">Pricing overview</h1>
          <p className="db-sub">{today} · Updated {updated}</p>
        </div>
        <div className="db-head-actions">
          <label className="db-filter">
            <span className="mdi mdi-filter-variant" />
            <select id="dbRouteFilter" value={routeF ?? ''} onChange={(e) => setRouteF(e.target.value || null)} aria-label="Filter by route">
              <option value="">All routes</option>
              {allRoutes.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label className="db-filter">
            <span className="mdi mdi-seat-passenger" />
            <select id="dbRbdFilter" value={rbdF ?? ''} onChange={(e) => setRbdF(e.target.value || null)} aria-label="Filter by booking class">
              <option value="">All classes</option>
              {allRbds.map((r) => <option key={r} value={r}>Class {r}</option>)}
            </select>
          </label>
          <button className="db-btn" onClick={exportCsv} disabled={!adult.length} title="Download the fares behind the analytics as CSV">
            <span className="mdi mdi-download" /> Export
          </button>
          <button className="db-btn" onClick={refresh}><span className={`mdi mdi-refresh${fetching ? ' db-spin' : ''}`} /> Refresh</button>
          <Link className="db-btn db-btn-primary" to="/fares/view">View fares</Link>
        </div>
      </header>

      <div className="db-ticker" role="status">
        <Link to="/fares/view" className="db-tick"><span className="mdi mdi-tag-multiple" />Active fares <b>{fareList.data ? fmt(activeFares.length) : '…'}</b></Link>
        <Link to="/fares/view" className="db-tick"><span className="mdi mdi-map-marker-path" />Routes <b>{fareList.data ? fmt(routes.length) : '…'}</b></Link>
        <span className="db-tick"><span className="mdi mdi-history" />Changes today <b>{activityLog.data ? fmt(changesToday) : '…'}</b></span>
        <button className="db-tick" onClick={() => { setEndingTab('soon'); document.getElementById('db-attention')?.scrollIntoView({ behavior: 'smooth' }) }}>
          <span className="mdi mdi-calendar-alert" />Ending ≤ 14 days <b className={endingSoon14 ? 'warn' : ''}>{fareList.data ? fmt(endingSoon14) : '…'}</b>
        </button>
        <span className="db-tick"><span className="mdi mdi-flask-outline" />Test fares excluded <b className={outliers.length ? 'warn' : ''}>{fmt(outliers.length)}</b></span>
        <span className="db-tick"><span className="mdi mdi-clock-outline" />Last sync <b className="db-mono">{refreshedAt.toLocaleTimeString('en-GB')}</b></span>
        <button className={`db-live${autoRefresh ? ' on' : ''}`} onClick={() => setAutoRefresh((v) => !v)} title="Switch automatic refresh on or off">
          <span className="db-live-dot" />{autoRefresh ? `Auto-refresh ${nextIn}s` : 'Auto-refresh off'}
        </button>
      </div>

      <Section title="Fares and classes">
        <div className="db-kpis">
          <Kpi to="/fares/view" icon="tag-multiple" label="Active fares" value={fareList.data && fmt(activeFares.length)} note={fareList.data && `${fmt(allFares.length)} filed in total`} />
          <Kpi to="/fares/view" icon="map-marker-path" label="Routes priced" value={fareList.data && fmt(routes.length)} note={fareList.data && `${fmt(seasons.length)} season${seasons.length === 1 ? '' : 's'}`} />
          <Kpi to="/classes/fare-classes" icon="shape-outline" label="Fare classes" value={classList.data && fmt(classes.filter((c) => c.status === 'ACTIVE').length)} note={classList.data && `${fmt(classes.length)} in total`} />
          <Kpi
            to="/classes/rules"
            icon="book-open-variant" label="Fare rules"
            value={ruleList.data && fmt(configuredRules)}
            note={ruleList.data && (ruleItems.length - configuredRules > 0 ? `${ruleItems.length - configuredRules} not configured` : 'All rules configured')}
            warn={ruleList.data && ruleItems.length - configuredRules > 0}
          />
          <Kpi
            to="/fares/view"
            icon="calendar-alert" label="Ended or ending soon"
            value={fareList.data && fmt(ending.length)}
            note={fareList.data && (ending.length ? `${fmt(ended)} ended · ${fmt(ending.length - ended)} within ${ENDING_WITHIN_DAYS} days` : 'None in the next 60 days')}
            warn={!!(fareList.data && ending.length)}
          />
        </div>
      </Section>

      <Section title="Taxes, penalties and settings">
        <div className="db-kpis">
          <Kpi to="/taxes" icon="percent-outline" label="Taxes" value={taxCount.data && fmt(taxCount.data.total)} note="Taxes and fees filed" />
          <Kpi to="/penalties" icon="gavel" label="Penalty rules" value={penaltyCount.data && fmt(penaltyCount.data.total)} note="Change and refund rules" />
          <Kpi to="/settings/ancillaries" icon="bag-checked" label="Ancillaries" value={ancList.data && fmt(activeAnc.length)} note={ancList.data && `${fmt(pricedAnc)} priced`} />
          <Kpi to="/settings/exchange-rates" icon="currency-usd" label="Currencies" value={rateList.data && fmt(rates.filter((r) => r.status === 'ACTIVE').length)} note={baseCurrency && `Base currency ${baseCurrency}`} />
        </div>
      </Section>

      <Section
        title="Fare analytics"
        aside={`Active adult one-way fares, converted to ${base} · click a chart to filter`}
      >
        {filtered && (
          <div className="db-chips">
            <span className="db-chips-label">Filtered by</span>
            {routeF && <button className="db-chip" onClick={() => setRouteF(null)}>Route {routeF}<span className="mdi mdi-close" /></button>}
            {familyF && <button className="db-chip" onClick={() => setFamilyF(null)}>{familyF} family<span className="mdi mdi-close" /></button>}
            {rbdF && <button className="db-chip" onClick={() => setRbdF(null)}>Class {rbdF}<span className="mdi mdi-close" /></button>}
            <span className="db-muted">{fmt(adult.length)} of {fmt(clean.length)} fares</span>
            <button className="db-link" onClick={clearFilters}>Clear all</button>
          </div>
        )}
        {!analyticsLoading && outliers.length > 0 && (
          <div className="db-notice">
            <span className="db-dot warn" />
            <span>
              {outliers.length} fare{outliers.length === 1 ? ' is' : 's are'} excluded as likely test data (more than 10× from the route's median):{' '}
              {outliers.slice(0, 4).map((x, i) => (
                <span key={x.f.id}>{i > 0 && ', '}<strong>{x.f.fareClassCode}</strong> {x.f.origin}–{x.f.destination} {money(x.ow)}</span>
              ))}
              {outliers.length > 4 && `, +${outliers.length - 4} more`}
            </span>
            <Link to="/fares/view">Review</Link>
          </div>
        )}
        <div className="db-kpis">
          <Kpi icon="chart-bell-curve" label="Median fare" value={!analyticsLoading ? money(avgOw) : undefined} note={`${fmt(adult.length)} fares`} />
          <Kpi icon="arrow-down-bold-circle-outline" label="Lowest fare" value={!analyticsLoading ? (cheapest ? money(cheapest.ow) : '—') : undefined}
            note={cheapest && `${cheapest.f.origin}–${cheapest.f.destination} · ${cheapest.f.fareClassCode}`} />
          <Kpi icon="arrow-up-bold-circle-outline" label="Highest fare" value={!analyticsLoading ? (dearest ? money(dearest.ow) : '—') : undefined}
            note={dearest && `${dearest.f.origin}–${dearest.f.destination} · ${dearest.f.fareClassCode}`} />
          <Kpi icon="swap-horizontal" label="Round-trip saving" value={!analyticsLoading ? (rtSaving == null ? '—' : `${rtSaving.toFixed(1)}%`) : undefined}
            note="vs two one-way fares" />
          <Kpi icon="gas-station-outline" label="Surcharge share" value={!analyticsLoading ? `${surchargeShare.toFixed(1)}%` : undefined}
            note="YQ/YR of one-way fare" />
        </div>

        <div className="db-grid db-grid-3-2">
          <Panel title="Fare ladder" meta={`Average one-way fare by booking class, ${base}`} loading={analyticsLoading}>
            {ladder.length ? (
              <ColumnChart
                data={ladder}
                height={260}
                format={compact}
                onSelect={toggle(setRbdF, rbdF)}
                selected={rbdF}
                tip={(d) => {
                  const row = ladder.find((l) => l.label === d.label)
                  return <><strong>Class {d.label}</strong><span>Average {money(d.value)}</span><span className="ch-tip-muted">{row?.count} fares · click to {rbdF === d.label ? 'clear' : 'filter'}</span></>
                }}
              />
            ) : <div className="db-empty">No fares with an amount</div>}
          </Panel>
          <Panel title="Fare families" meta={`${fmt(familyBase.length)} fares`} loading={analyticsLoading}>
            <Donut data={families} centerLabel="fares" detail={(label) => `Median ${money(familyMedian(label))}`} onSelect={toggle(setFamilyF, familyF)} selected={familyF} />
            {saverMed > 0 && flexMed > 0 && (
              <p className="db-insight">
                Flex costs <strong>{(flexMed / saverMed).toFixed(1)}×</strong> Saver at the median ({money(flexMed)} vs {money(saverMed)}).
                Saver is {saverShare}% of filed fares.
              </p>
            )}
          </Panel>
        </div>

        <div className="db-grid db-grid-3-2">
          <Panel title="Fare range by route" meta={`Busiest ${ranges.length} routes, ${base}`} loading={analyticsLoading}>
            <RangeChart rows={ranges} unit={base} onSelect={toggle(setRouteF, routeF)} selected={routeF} />
            {widest && priciest && (
              <p className="db-insight">
                <strong>{widest.label}</strong> has the widest spread ({(widest.max / widest.min).toFixed(1)}×, {money(widest.min)}–{money(widest.max)}).
                {' '}<strong>{priciest.label}</strong> has the highest average ({money(priciest.avg)}).
              </p>
            )}
          </Panel>
          <Panel title="Pricing activity" meta="Last 30 days" loading={activityLog.isLoading}>
            <div className="db-figures">
              <div><span>Changes</span><strong>{fmt(changes30)}</strong></div>
              <div><span>Active days</span><strong>{activeDays}</strong></div>
              <div><span>Busiest day</span><strong>{busiestDay.value ? busiestDay.label : '—'}</strong></div>
            </div>
            <ColumnChart
              data={activity}
              width={400}
              height={150}
              labelEvery={7}
              highlightLast
              format={(n) => `${Math.round(n)}`}
              tip={(d) => <><strong>{d.label}</strong><span>{fmt(d.value)} change{d.value === 1 ? '' : 's'}</span></>}
            />
            <div className="db-subhead">By item type</div>
            <BarList rows={changesByType.slice(0, 5)} unit="changes" empty="No changes in the last 30 days" total={changes30} />
          </Panel>
        </div>

        <div className="db-grid db-grid-2-1">
          <Panel title="Active fares by route" meta={routes.length > 10 ? 'Top 10' : undefined} loading={fareList.isLoading}>
            <BarList rows={routes.slice(0, 10)} unit="fares" empty="No active fares" twoColumn total={activeFares.length} />
          </Panel>
          <Panel title="Active fares by season" loading={fareList.isLoading}>
            <BarList rows={seasons} unit="fares" empty="No active fares" />
          </Panel>
        </div>
      </Section>

      <div id="db-attention" />
      <Section title="Needs attention">
        <div className="db-grid db-grid-1-1 db-grid-flush">
          <Panel
            title="Fares ended or ending soon"
            meta={`Within ${ENDING_WITHIN_DAYS} days`}
            loading={fareList.isLoading}
            flush
            footer={endingRows.length > 8 ? <><span>{endingRows.length - 8} more</span><Link to="/fares/view">View all fares</Link></> : undefined}
          >
            <Tabs tabs={endingTabs} value={endingTab} onChange={(k) => setEndingTab(k as typeof endingTab)} />
            <table className="db-table">
              <thead>
                <tr><th>Fare class</th><th>Route</th><th>Season</th><th>Ends</th><th aria-label="Actions" /></tr>
              </thead>
              <tbody>
                {endingRows.slice(0, 8).map(({ f, end }) => {
                  const days = daysUntil(end)
                  return (
                    <tr key={f.id}>
                      <td className="db-strong">{f.fareClassCode}</td>
                      <td className="db-nowrap">{f.origin}–{f.destination}</td>
                      <td className="db-nowrap db-muted">{f.seasonName || f.seasonCode || '—'}</td>
                      <td className="db-nowrap">
                        <span className={`db-status ${days < 0 ? 'bad' : days <= 14 ? 'warn' : ''}`}>
                          <span className="db-dot" />{days < 0 ? `Ended ${-days}d ago` : days === 0 ? 'Ends today' : `In ${days}d`}
                        </span>
                        <span className="db-muted"> · {fmtDate(end)}</span>
                      </td>
                      <td className="db-right">
                        <button className="db-link" onClick={() => navigate(designHref('FaresSetup', { fareClassIds: f.fareClassId }))}>Edit</button>
                      </td>
                    </tr>
                  )
                })}
                {endingRows.length === 0 && (
                  <tr><td colSpan={5} className="db-empty">{ending.length ? 'No fares in this group' : `Nothing ends in the next ${ENDING_WITHIN_DAYS} days`}</td></tr>
                )}
              </tbody>
            </table>
          </Panel>

          <Panel title="Recent changes" meta={history.data && `${fmt(history.data.total)} total`} loading={activityLog.isLoading} flush>
            <Tabs tabs={changeTabs} value={changeTab} onChange={setChangeTab} />
            <table className="db-table">
              <thead>
                <tr><th>When</th><th>Item</th><th>Change</th><th>By</th></tr>
              </thead>
              <tbody>
                {changeRows.map((h) => (
                  <tr key={h.id}>
                    <td className="db-nowrap db-muted">{fmtWhen(h.at)}</td>
                    <td className="db-nowrap"><span className="db-tag">{ENTITY[h.entity] ?? h.entity}</span> <span className="db-strong">{h.label}</span></td>
                    <td className="db-muted db-clip">{h.details}</td>
                    <td className="db-nowrap db-muted">{h.user}</td>
                  </tr>
                ))}
                {activityLog.data && changeRows.length === 0 && (
                  <tr><td colSpan={4} className="db-empty">No changes recorded yet</td></tr>
                )}
              </tbody>
            </table>
          </Panel>
        </div>
      </Section>
    </div>
  )
}

// ---------- local building blocks ----------

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="db-section">
      <div className="db-section-head">
        <h2>{title}</h2>
        {aside && <span>{aside}</span>}
      </div>
      {children}
    </section>
  )
}

/** One cell of a KPI strip; a link when `to` is given. */
function Kpi({ to, icon, label, value, note, warn }: { to?: string; icon?: string; label: string; value: ReactNode; note?: ReactNode; warn?: boolean }) {
  const body = (
    <>
      {icon && <span className={`db-kpi-icon mdi mdi-${icon}${warn ? ' warn' : ''}`} aria-hidden />}
      <div className="db-kpi-label">{label}</div>
      {value === undefined ? <div className="db-skeleton" style={{ height: 26, width: '55%', margin: '6px 0 4px' }} /> : <div className="db-kpi-value">{value}</div>}
      {note && <div className={`db-kpi-note${warn ? ' warn' : ''}`}>{warn && <span className="db-dot warn" />}{note}</div>}
      {to && <span className="db-kpi-go mdi mdi-arrow-right" aria-hidden />}
    </>
  )
  return to ? <Link to={to} className="db-kpi">{body}</Link> : <div className="db-kpi">{body}</div>
}

function Panel({ title, meta, loading, children, flush, footer }: {
  title: string; meta?: string; loading: boolean; children: ReactNode
  /** content runs edge to edge (tables) */
  flush?: boolean
  footer?: ReactNode
}) {
  return (
    <section className={`db-panel${flush ? ' flush' : ''}`}>
      <header className="db-panel-head">
        <h3>{title}</h3>
        {meta && <span>{meta}</span>}
      </header>
      <div className="db-panel-body">{loading ? <div className="db-skeleton" style={{ height: 160, margin: flush ? 16 : 0 }} /> : children}</div>
      {footer && <footer className="db-panel-foot">{footer}</footer>}
    </section>
  )
}

/** Ranked list: a light bar behind each row (length = value), label on top, value and share of total at the end. */
function BarList({ rows, unit, empty, twoColumn, total }: {
  rows: { label: string; value: number }[]; unit: string; empty: string; twoColumn?: boolean
  /** what the share is "of" (defaults to the sum of the rows) */
  total?: number
}) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const sum = total ?? rows.reduce((s, r) => s + r.value, 0)
  if (rows.length === 0) return <div className="db-empty">{empty}</div>
  return (
    <ul className={`db-bars${twoColumn ? ' db-bars-2col' : ''}`} role="list" style={twoColumn ? { gridTemplateRows: `repeat(${Math.ceil(rows.length / 2)}, auto)` } : undefined}>
      {rows.map((r) => (
        <li key={r.label} className="db-bar-row" title={`${r.label}: ${fmt(r.value)} ${unit}`}>
          <span className="db-bar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
          <span className="db-bar-label">{r.label}</span>
          <span className="db-bar-value">{fmt(r.value)}</span>
          <span className="db-bar-share">{sum ? `${Math.round((r.value / sum) * 100)}%` : ''}</span>
        </li>
      ))}
    </ul>
  )
}

/** Underlined tab strip with a count per tab (like Inventory's Active Flights tabs). */
function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string; n: number }[]; value: string; onChange: (key: string) => void }) {
  return (
    <div className="db-tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={value === t.key} className={`db-tab${value === t.key ? ' on' : ''}`} onClick={() => onChange(t.key)}>
          {t.label}<span className="db-tab-n">{t.n}</span>
        </button>
      ))}
    </div>
  )
}
