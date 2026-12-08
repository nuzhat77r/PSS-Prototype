import { useState } from 'react'
import type { QuoteResponse } from '@/api/schema'
import { FallbackBadge } from '@/components/Badges'
import { formatDateTime, formatMoney } from '@/utils/format'

interface PenaltyRow {
  whenValue: number | null
  timeUnit: string
  timing: string
  legScope: string
  unit: string
  amountAdt: number
  amountChd: number | null
  amountInf: number | null
}
interface PenaltySection {
  name: string | null
  currency: string
  firstChangeFree: string
  rows: PenaltyRow[]
}
interface QuotePenalty {
  compNo: number
  segNos: number[]
  fareBasis: string
  ptc: string
  filed: boolean
  noPenalty: boolean
  reissue?: PenaltySection | null
  refund?: PenaltySection | null
  void?: PenaltySection | null
}
interface TraceEntry {
  step: number
  category: string
  component: string
  fareId: number | null
  fareBasis: string | null
  result: string
  reason: string
}
interface Fallback {
  formula: string
  reason: { step: number; category: string; component: string; fareBasis: string | null; reason: string }[]
  components: number[]
}

const m = (n: number | null | undefined, c?: string | null) => <span className="money">{formatMoney(n, c ?? null)}</span>

/** POST /quote result: fare calc line, totals per PTC, per passenger and per coupon breakdowns, components, penalties, time limits, trace. */
export function QuoteResult({ q }: { q: QuoteResponse }) {
  const fb = q.fallback && typeof q.fallback === 'object' ? (q.fallback as Fallback) : null
  const cur = q.paymentCurrency
  const penalties = q.penalties as unknown as QuotePenalty[]
  const tl = q.timeLimits as Record<string, string | null>
  const rules = q.rules as Record<string, unknown>
  const wc = q.webClass as Record<string, unknown> | null
  const bag = q.baggage as Record<string, unknown> | null

  return (
    <>
      <section className="panel panel-body mb-3">
        <h2 className="panel-title">
          <i className="fa-solid fa-file-invoice-dollar" /> Quote {q.quoteId}
          {fb && <FallbackBadge />}
          <span className="panel-title-meta">
            data v{q.pricingDataVersion} · {q.journeyType}
            {q.jtSubtype ? ` (${q.jtSubtype})` : ''} · {q.saleIndicator} · {q.channel}/{q.pos} · expires {formatDateTime(q.expiresAt)}
          </span>
        </h2>
        {q.warnings.length > 0 && (
          <div className="alert alert-warning py-2 px-3 small">
            {q.warnings.map((w) => (
              <div key={w}>
                <i className="fa-solid fa-triangle-exclamation me-1" />
                {w}
              </div>
            ))}
          </div>
        )}
        {fb && (
          <div className="alert alert-warning py-2 px-3 small">
            <strong>Indicative fare ({fb.formula})</strong>: components {fb.components.join(', ')} have no applicable filed fare.
            <ul className="mb-0 mt-1">
              {fb.reason.map((r, i) => (
                <li key={i}>
                  step {r.step} {r.category} · {r.component} {r.fareBasis ? `· ${r.fareBasis}` : ''}: {r.reason}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="form-section-title mt-0">Fare calculation</div>
        <div className="fare-calc mb-3">{q.fareCalcLine}</div>
        <div className="kpi-grid">
          <div className="panel kpi">
            <div className="kpi-label">Grand total</div>
            <div className="kpi-value">{formatMoney(q.totals.grand, cur)}</div>
          </div>
          <div className="panel kpi">
            <div className="kpi-label">Fares ({q.pricingCurrency})</div>
            <div className="kpi-value">{formatMoney(q.totals.fareTotal, null)}</div>
          </div>
          <div className="panel kpi">
            <div className="kpi-label">Surcharges (YQ/YR/Q)</div>
            <div className="kpi-value">{formatMoney(q.totals.surcharges, null)}</div>
          </div>
          <div className="panel kpi">
            <div className="kpi-label">Taxes</div>
            <div className="kpi-value">{formatMoney(q.totals.taxes, null)}</div>
          </div>
          <div className="panel kpi">
            <div className="kpi-label">Discounts</div>
            <div className="kpi-value">{formatMoney(q.totals.discounts, null)}</div>
          </div>
          <div className="panel kpi">
            <div className="kpi-label">Ticketing time limit</div>
            <div className="kpi-value" style={{ fontSize: '1rem' }}>
              {formatDateTime(q.ticketingTimeLimit)}
            </div>
            {q.ttlExpired && <span className="status-badge status-inactive">expired</span>}
          </div>
        </div>
        {q.ratesUsed.length > 0 && <p className="small text-muted">Rates used (BDT per unit): {q.ratesUsed.map((r) => JSON.stringify(r)).join(' · ')}</p>}

        <div className="form-section-title">Totals per passenger type</div>
        <div className="grid-wrap">
          <table className="grid-table">
            <thead>
              <tr>
                <th>PTC</th>
                <th className="text-end">Count</th>
                <th className="text-end">Fare ({q.pricingCurrency})</th>
                <th className="text-end">Base ({cur})</th>
                <th className="text-end">Surcharges</th>
                <th className="text-end">Taxes</th>
                <th className="text-end">Per passenger</th>
                <th className="text-end">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(q.totals.byPtc).map(([ptc, t]) => (
                <tr key={ptc}>
                  <td>
                    <strong>{ptc}</strong>
                  </td>
                  <td className="text-end">{t.count}</td>
                  <td className="text-end">{m(t.fare)}</td>
                  <td className="text-end">{m(t.base)}</td>
                  <td className="text-end">{m(t.surcharges)}</td>
                  <td className="text-end">{m(t.taxes)}</td>
                  <td className="text-end">{m(t.unit)}</td>
                  <td className="text-end">{m(t.subtotal)}</td>
                </tr>
              ))}
              <tr className="total-row">
                <td colSpan={7}>Total</td>
                <td className="text-end">{m(q.totals.grand, cur)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel panel-body mb-3">
        <h2 className="panel-title">
          <i className="fa-solid fa-users" /> Per passenger
        </h2>
        <div className="grid-wrap">
          <table className="grid-table">
            <thead>
              <tr>
                <th>Pax</th>
                <th>PTC</th>
                <th className="text-end">Fare</th>
                <th className="text-end">Base ({cur})</th>
                <th>Surcharges</th>
                <th>Taxes</th>
                <th>Discounts</th>
                <th className="text-end">Total</th>
              </tr>
            </thead>
            <tbody>
              {q.perPassenger.map((p) => (
                <tr key={p.paxId}>
                  <td>
                    {p.paxId} {p.fallback && <FallbackBadge />}
                  </td>
                  <td>{p.ptc}</td>
                  <td className="text-end">{m(p.fare, p.fareCurrency)}</td>
                  <td className="text-end">
                    {m(p.baseFare)}
                    {p.equivalentFarePaid !== null && <div className="small text-muted">EQ {formatMoney(p.equivalentFarePaid, null)}</div>}
                  </td>
                  <td className="small">{p.surcharges.map((s) => `${s.code} ${formatMoney(s.amount, null)}`).join(', ') || '—'}</td>
                  <td className="small">
                    {p.taxes.map((t) => (
                      <div key={t.code} title={`${t.name}${t.refundable ? ' · refundable' : ''}${t.includedInBaseFare ? ' · in base fare' : ''}`}>
                        <strong>{t.code}</strong> {formatMoney(t.amount, null)} <span className="text-muted">({t.name}; seg {t.segNos.join(',')})</span>
                      </div>
                    ))}
                    {p.taxes.length === 0 && '—'}
                  </td>
                  <td className="small">{p.discounts.map((d) => `${d.type} ${d.code} −${formatMoney(d.amount, d.currency)}`).join(', ') || '—'}</td>
                  <td className="text-end">
                    <strong>{m(p.total, cur)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="form-section-title">Per coupon (segment)</div>
        <div className="grid-wrap">
          <table className="grid-table">
            <thead>
              <tr>
                <th>Seg</th>
                <th>Route</th>
                <th>Flight</th>
                <th>Date</th>
                <th>RBD</th>
                <th>Fare basis</th>
                <th>PTC</th>
                <th className="text-end">Base</th>
                <th className="text-end">Surcharges</th>
                <th className="text-end">Taxes</th>
                <th className="text-end">Total</th>
              </tr>
            </thead>
            <tbody>
              {q.perSegment.flatMap((s) =>
                Object.entries(s.byPtc).map(([ptc, b], i) => (
                  <tr key={`${s.segNo}-${ptc}`}>
                    <td>{i === 0 ? s.segNo : ''}</td>
                    <td>{i === 0 ? `${s.origin}-${s.destination}` : ''}</td>
                    <td>{i === 0 ? (s.flightNumber ?? '—') : ''}</td>
                    <td>{i === 0 ? s.departureDate : ''}</td>
                    <td>{i === 0 ? s.rbd : ''}</td>
                    <td>{i === 0 ? <>{s.fareBasis} {s.fallback && <FallbackBadge />}</> : ''}</td>
                    <td>{ptc}</td>
                    <td className="text-end">{m(b.base)}</td>
                    <td className="text-end">{m(b.surcharges)}</td>
                    <td className="text-end" title={b.taxLines?.map((t) => `${t.code} ${t.amount}`).join(', ')}>
                      {m(b.taxes)}
                    </td>
                    <td className="text-end">{m(b.total)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>

        <div className="form-section-title">Pricing units and fare components</div>
        <div className="grid-wrap">
          <table className="grid-table">
            <thead>
              <tr>
                <th>PU</th>
                <th>Comp</th>
                <th>Market</th>
                <th>Dir.</th>
                <th>Fare basis</th>
                <th>Rule</th>
                <th>Source</th>
                <th>Filed ccy</th>
                <th>½RT</th>
                <th>Per PTC (fare / YQ / YR / source)</th>
              </tr>
            </thead>
            <tbody>
              {q.pricingUnits.flatMap((pu) =>
                pu.components.map((c) => (
                  <tr key={`${pu.puNo}-${c.compNo}`}>
                    <td>
                      {pu.puNo} {pu.type}
                    </td>
                    <td>{c.compNo}</td>
                    <td>
                      {c.from}-{c.to}
                      {c.viaPoints.length > 0 && <div className="small text-muted">via {c.viaPoints.map((v) => JSON.stringify(v)).join(', ')}</div>}
                    </td>
                    <td>{c.direction}</td>
                    <td>
                      <strong>{c.fareBasis}</strong> {c.fallback && <FallbackBadge />}
                      {c.fareId && <div className="small text-muted">fare #{c.fareId}</div>}
                    </td>
                    <td>{c.ruleCode ?? '—'}</td>
                    <td>
                      {c.source}
                      {Object.keys(c.construction).length > 0 && <div className="small text-muted">{JSON.stringify(c.construction)}</div>}
                    </td>
                    <td>{c.filedCurrency}</td>
                    <td>{c.half ? 'yes' : 'no'}</td>
                    <td className="small">
                      {Object.entries(c.perPtc).map(([ptc, v]) => {
                        const x = v as { fare?: number; yq?: number; yr?: number; source?: string }
                        return (
                          <div key={ptc}>
                            <strong>{ptc}</strong> {formatMoney(x.fare, null)} / {formatMoney(x.yq, null)} / {formatMoney(x.yr, null)} <span className="text-muted">{x.source}</span>
                          </div>
                        )
                      })}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel panel-body mb-3">
        <h2 className="panel-title">
          <i className="fa-solid fa-gavel" /> Penalties, conditions and time limits
        </h2>
        <div className="field-grid">
          <div>
            <div className="form-section-title mt-0">Rules</div>
            <dl className="detail-list">
              {[
                ['Refundable', rules.refundable ? 'Yes' : 'No'],
                ['Changeable', rules.changeable ? 'Yes' : 'No'],
                ['Rule codes', ((rules.ruleCodes as string[]) ?? []).join(', ') || '—'],
                ['Min / max stay', `${rules.minStayDays ?? '—'} / ${rules.maxStayDays ?? '—'} days`],
                ['Ticket validity', `${rules.ticketValidityDays ?? '—'} days`],
                ['Endorsements', ((rules.endorsements as string[]) ?? []).join(' / ') || '—'],
                ['Tour code', String(rules.tourCode ?? '—')],
              ].map(([k, v]) => (
                <div className="detail-item" key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <div className="form-section-title mt-0">Web class, baggage, time limits</div>
            <dl className="detail-list">
              <div className="detail-item">
                <dt>Web class</dt>
                <dd>{wc ? `${wc.heading} (${wc.brandCode}) · ${wc.changeText} · ${wc.refundText}` : '—'}</dd>
              </div>
              <div className="detail-item">
                <dt>Baggage</dt>
                <dd>{bag ? `${bag.allowance ?? '—'} ${bag.unit}${bag.excessPerKg ? `, excess ${bag.excessPerKg}/kg` : ''}` : '—'}</dd>
              </div>
              {Object.entries(tl).map(([k, v]) => (
                <div className="detail-item" key={k}>
                  <dt>TL from {k}</dt>
                  <dd>{formatDateTime(v)}</dd>
                </div>
              ))}
              <div className="detail-item">
                <dt>Fare TTL</dt>
                <dd>{formatDateTime(q.fareTtl)}</dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="form-section-title">Penalties (per component × PTC)</div>
        <div className="grid-wrap">
          <table className="grid-table">
            <thead>
              <tr>
                <th>Comp</th>
                <th>Fare basis</th>
                <th>PTC</th>
                <th>Type</th>
                <th>Name / ccy</th>
                <th>When</th>
                <th>Leg</th>
                <th className="text-end">ADT</th>
                <th className="text-end">CHD</th>
                <th className="text-end">INF</th>
              </tr>
            </thead>
            <tbody>
              {penalties.flatMap((p) => {
                if (p.noPenalty)
                  return [
                    <tr key={`${p.compNo}-${p.ptc}`}>
                      <td>{p.compNo}</td>
                      <td>{p.fareBasis}</td>
                      <td>{p.ptc}</td>
                      <td colSpan={7}>No penalty (infant without seat)</td>
                    </tr>,
                  ]
                return (['reissue', 'refund', 'void'] as const).flatMap((kind) => {
                  const s = p[kind]
                  if (!s) return []
                  return s.rows.map((r, i) => (
                    <tr key={`${p.compNo}-${p.ptc}-${kind}-${i}`}>
                      <td>{p.compNo}</td>
                      <td>
                        {p.fareBasis}
                        {!p.filed && <span className="status-badge status-warning ms-1">not filed</span>}
                      </td>
                      <td>{p.ptc}</td>
                      <td>{kind}</td>
                      <td>
                        {s.name ?? '—'} {s.currency}
                        {s.firstChangeFree !== 'NA' && <div className="small text-muted">1st change free: {s.firstChangeFree}</div>}
                      </td>
                      <td>{r.timeUnit === 'NO_SHOW' ? 'No show' : `${r.whenValue} ${r.timeUnit.toLowerCase()} ${r.timing.replace('_', ' ').toLowerCase()}`}</td>
                      <td>{r.legScope}</td>
                      <td className="text-end">{r.unit === 'PERCENTAGE' ? `${r.amountAdt}%` : m(r.amountAdt)}</td>
                      <td className="text-end">{r.unit === 'PERCENTAGE' ? `${r.amountChd ?? '—'}%` : m(r.amountChd)}</td>
                      <td className="text-end">{r.unit === 'PERCENTAGE' ? `${r.amountInf ?? '—'}%` : m(r.amountInf)}</td>
                    </tr>
                  ))
                })
              })}
            </tbody>
          </table>
        </div>
      </section>

      {q.trace && <TraceTable trace={q.trace as unknown as TraceEntry[]} />}

      <details className="panel panel-body mb-3">
        <summary className="fw-semibold">Raw response JSON</summary>
        <pre className="json-box mt-2" style={{ maxHeight: 500 }}>
          {JSON.stringify(q, null, 2)}
        </pre>
      </details>
    </>
  )
}

function TraceTable({ trace }: { trace: TraceEntry[] }) {
  const [filter, setFilter] = useState('')
  const [onlyFail, setOnlyFail] = useState(false)
  const rows = trace.filter((t) => (!onlyFail || t.result === 'FAIL') && (!filter || `${t.category} ${t.component} ${t.fareBasis} ${t.reason}`.toLowerCase().includes(filter.toLowerCase())))
  return (
    <section className="panel panel-body mb-3">
      <h2 className="panel-title">
        <i className="fa-solid fa-route" /> Trace (SRS steps)
        <span className="panel-title-meta">
          {rows.length}/{trace.length} entries
        </span>
      </h2>
      <div className="toolbar mb-2">
        <input className="input-app" style={{ maxWidth: 320 }} placeholder="Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <label className="check-row mb-0">
          <input type="checkbox" checked={onlyFail} onChange={(e) => setOnlyFail(e.target.checked)} /> Only failures
        </label>
      </div>
      <div className="grid-wrap" style={{ maxHeight: 420, overflow: 'auto' }}>
        <table className="grid-table">
          <thead>
            <tr>
              <th>Step</th>
              <th>Category</th>
              <th>Component</th>
              <th>Fare</th>
              <th>Result</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={i}>
                <td>{t.step}</td>
                <td>{t.category}</td>
                <td>{t.component}</td>
                <td>
                  {t.fareBasis ?? '—'}
                  {t.fareId ? ` #${t.fareId}` : ''}
                </td>
                <td className={t.result === 'FAIL' ? 'trace-fail fw-semibold' : t.result === 'PASS' ? 'trace-pass' : ''}>{t.result}</td>
                <td className="small">{t.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
