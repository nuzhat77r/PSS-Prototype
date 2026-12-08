import { useFaresCheck } from '@/api/ops'
import { useFareClassOptions, usePtcOptions } from '@/api/options'
import type { CheckIn } from '@/api/schema'
import { StatusBadge } from '@/components/Badges'
import { CodesInput } from '@/components/CodesInput'
import { Check, ErrorSummary, Field, NumberInput } from '@/components/forms'
import { StateBox } from '@/components/Notice'
import { PageHeader } from '@/components/PageHeader'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useForm } from '@/hooks/useForm'
import { AirportSelect } from './AirportSelect'
import { useSeasonChoices } from './fareUtils'

const DEFAULTS: CheckIn = { fareClassCodes: [], seasonCode: null, origin: null, destination: null, ptc: null, days: 30, onlyProblems: true }

const TILES = [
  { key: 'checked', label: 'Fares checked' },
  { key: 'pass', label: 'Pass' },
  { key: 'warning', label: 'Warnings' },
  { key: 'error', label: 'Errors' },
] as const

/** Fares Check (SRS 2.11): validates filed fares and lists the routes priced by the fallback recently. */
export function FaresCheckPage() {
  const f = useForm<CheckIn>(DEFAULTS)
  const { values: v, set, err } = f
  const check = useFaresCheck()
  const fareClasses = useFareClassOptions()
  const ptcs = usePtcOptions()
  const seasons = useSeasonChoices('Any season')
  const res = check.data

  const run = () => check.mutate(v, { onError: f.apiError, onSuccess: () => f.setErrors({}) })

  return (
    <>
      <PageHeader icon="fa-solid fa-clipboard-check" title="Fares Check" subtitle="Checks fare rows for overlaps, missing amounts, inactive classes/currencies/seasons, RT outside OW..2×OW, child fares without an adult fare and expiry." />

      <section className="panel panel-body mb-3">
        <h2 className="panel-title">
          <i className="fa-solid fa-filter" /> Check scope
        </h2>
        <ErrorSummary errors={f.errors} message={f.message} shown={Object.keys(DEFAULTS)} />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            run()
          }}
        >
          <div className="field-grid three">
            <Field label="Fare classes" error={err('fareClassCodes')} hint="Empty = all fare classes" className="span-2">
              <CodesInput value={v.fareClassCodes} onChange={(x) => set('fareClassCodes', x)} options={fareClasses} />
            </Field>
            <Field label="Season" error={err('seasonCode')}>
              <SearchableSelect options={seasons} value={v.seasonCode ?? ''} onChange={(x) => set('seasonCode', x || null)} />
            </Field>
            <Field label="Departure airport" error={err('origin')}>
              <AirportSelect value={v.origin ?? ''} onChange={(x) => set('origin', x || null)} allowEmpty="Any departure" placeholder="Any departure" />
            </Field>
            <Field label="Arrival airport" error={err('destination')}>
              <AirportSelect value={v.destination ?? ''} onChange={(x) => set('destination', x || null)} allowEmpty="Any arrival" placeholder="Any arrival" />
            </Field>
            <Field label="Passenger type" error={err('ptc')}>
              <SearchableSelect options={[{ value: '', label: 'Any passenger type' }, ...ptcs]} value={v.ptc ?? ''} onChange={(x) => set('ptc', x || null)} />
            </Field>
            <Field label="Fallback-priced in the last (days)" error={err('days')} hint="1 to 365">
              <NumberInput value={v.days} onChange={(x) => set('days', x ?? 30)} min={1} max={365} invalid={!!err('days')} />
            </Field>
            <Field label="Results">
              <Check checked={v.onlyProblems} onChange={(x) => set('onlyProblems', x)} label="Only show fares with problems" />
            </Field>
          </div>
          <div className="d-flex mt-3">
            <button type="submit" className="btn-app btn-app-primary ms-auto" disabled={check.isPending}>
              {check.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-play" />} Run Check
            </button>
          </div>
        </form>
      </section>

      {res && (
        <>
          <div className="kpi-grid">
            {TILES.map((t) => (
              <div className="kpi" key={t.key}>
                <div className="kpi-value">{res.counts[t.key] ?? 0}</div>
                <div className="kpi-label">{t.label}</div>
              </div>
            ))}
            <div className="kpi">
              <div className="kpi-value">{res.fallbackPriced.length}</div>
              <div className="kpi-label">Routes priced by fallback</div>
            </div>
          </div>

          <section className="panel panel-body mb-3">
            <h2 className="panel-title">
              <i className="fa-solid fa-list-check" /> Results
              <span className="panel-title-meta">{res.results.length} row(s)</span>
            </h2>
            {!res.results.length ? (
              <StateBox icon="fa-circle-check">{check.variables?.onlyProblems ? 'No problems found.' : 'No fares in scope.'}</StateBox>
            ) : (
              <div className="grid-wrap">
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>Fare #</th>
                      <th>Status</th>
                      <th>Fare basis</th>
                      <th>Route</th>
                      <th>Pax type</th>
                      <th>Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.results.map((r) => (
                      <tr key={r.fareId}>
                        <td>{r.fareId}</td>
                        <td>
                          <StatusBadge status={r.status} />
                        </td>
                        <td>
                          <strong>{r.fareBasis}</strong>
                        </td>
                        <td>{r.route}</td>
                        <td>{r.passengerType}</td>
                        <td>
                          {r.issues.length ? (
                            <ul className="mb-0 ps-3 small">
                              {r.issues.map((i, n) => (
                                <li key={n} className={i.severity === 'ERROR' ? 'text-danger' : 'text-warning-emphasis'}>
                                  <code>{i.ruleCode}</code> {i.message}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel panel-body">
            <h2 className="panel-title">
              <i className="fa-solid fa-life-ring" /> Fallback-priced in the last {check.variables?.days ?? v.days} days
            </h2>
            <p className="small text-muted">These routes / RBDs were quoted with the DUMMY_V1 fallback because no published fare passed: file fares for them in Fares Setup.</p>
            {!res.fallbackPriced.length ? (
              <StateBox icon="fa-circle-check">No fallback pricing in this period.</StateBox>
            ) : (
              <div className="grid-wrap">
                <table className="grid-table">
                  <thead>
                    <tr>
                      <th>Route</th>
                      <th>RBD</th>
                      <th className="text-end">Quotes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.fallbackPriced.map((r) => (
                      <tr key={`${r.route}|${r.rbd}`}>
                        <td>
                          <strong>{r.route}</strong>
                        </td>
                        <td>{r.rbd}</td>
                        <td className="text-end">{r.quotes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}
