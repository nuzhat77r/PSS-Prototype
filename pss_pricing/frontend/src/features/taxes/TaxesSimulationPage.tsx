import { useMemo, useState, type CSSProperties } from 'react'
import { api } from '@/api/client'
import { errorText, fareClassLabel, today, useAirports, useCurrencies, useFareClassExemptions } from './taxApi'

/** Design channel value → engine channel (Web/Mobile → WEB, Travel Agent → AGENCY, Airport Counter → BO). */
const CHANNEL: Record<string, string> = { WEB: 'WEB', GDS: 'GDS', MOBILE: 'WEB', AGENT: 'AGENCY', AIRPORT: 'BO' }

interface SimLine {
  code: string
  name: string
  rate: string
  amount: number
}
interface SimPart {
  lines: SimLine[]
  total: number
  currency: string
}
interface SimResult {
  ow: SimPart
  rt: SimPart
  grandTotal: number
  currency: string
}

type Field = 'departure_airport' | 'arrival_airport' | 'issuing_country' | 'passenger_type' | 'fare_basis' | 'trip_date' | 'currency'
const ERRORS: [Field, string, string][] = [
  ['departure_airport', 'departure_error', 'Please select departure airport'],
  ['arrival_airport', 'arrival_error', 'Please select arrival airport'],
  ['issuing_country', 'issuing_error', 'Please select issuing country'],
  ['passenger_type', 'passenger_error', 'Please select passenger type'],
  ['fare_basis', 'farebasis_error', 'Please select fare basis'],
  ['trip_date', 'date_error', 'Please select trip date'],
  ['currency', 'currency_error', 'Please select currency'],
]
const EMPTY_FORM = {
  departure_airport: '',
  arrival_airport: '',
  issuing_country: '',
  passenger_type: '',
  fare_basis: '',
  trip_date: today(),
  currency: '',
  distribution_channel: '',
  point_of_sales: '',
  international_legs: true,
  domestic_legs: false,
}
const NO_DATA = 'No data available. Please run a search.'

/** Tax Simulation (TaxesSimulation.html): required search parameters, OW / RT tax tables with Rate, Total Taxes = OW + RT. */
export function TaxesSimulationPage() {
  const airports = useAirports()
  const currencies = useCurrencies()
  const fareClasses = useFareClassExemptions()
  const [f, setF] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<Set<Field>>(new Set())
  const [shown, setShown] = useState(false)
  const [result, setResult] = useState<SimResult | null>(null)
  const [message, setMessage] = useState(NO_DATA)

  const countries = useMemo(() => {
    const m = new Map<string, string>()
    for (const a of airports) if (a.countryCode && !m.has(a.countryCode)) m.set(a.countryCode, a.country || a.countryCode)
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [airports])

  const err = (k: Field): CSSProperties | undefined => (errors.has(k) ? { borderColor: '#dc2626', boxShadow: '0 0 0 3px rgba(220, 38, 38, 0.1)' } : undefined)
  const set = <K extends keyof typeof EMPTY_FORM>(k: K, v: (typeof EMPTY_FORM)[K]) => setF((x) => ({ ...x, [k]: v }))

  const runTaxSimulation = async () => {
    const missing = new Set<Field>(ERRORS.filter(([k]) => !f[k]).map(([k]) => k))
    setErrors(missing)
    if (missing.size) return
    setShown(true)
    setResult(null)
    setMessage('Loading…')
    try {
      const r = await api.post<SimResult>('/taxes/simulate', {
        departure: f.departure_airport,
        arrival: f.arrival_airport,
        issuingCountry: f.issuing_country,
        paxType: f.passenger_type,
        fareBasis: f.fare_basis,
        tripDate: f.trip_date,
        currency: f.currency,
        channel: CHANNEL[f.distribution_channel] ?? 'WEB',
        pointOfSale: f.point_of_sales || null,
        internationalLegs: f.international_legs,
        domesticLegs: f.domestic_legs,
      })
      setResult(r)
      setMessage('No data available.')
      requestAnimationFrame(() => document.getElementById('resultsSection')?.scrollIntoView({ behavior: 'smooth' }))
    } catch (e) {
      setMessage(errorText(e))
    }
  }

  const clearSearchForm = () => {
    setF({ ...EMPTY_FORM, trip_date: '' })
    setErrors(new Set())
    setShown(false)
    setResult(null)
    setMessage(NO_DATA)
  }

  const ccy = result?.currency ?? 'USD'
  const money = (n: number | undefined) => `${(n ?? 0).toFixed(2)} ${ccy}`

  const table = (part: SimPart | undefined, kind: 'ow' | 'rt') => (
    <div className="tax_table_card">
      <div className={`tax_table_header ${kind}`}>
        <span>{kind === 'ow' ? 'OW Taxes (One Way)' : 'RT Taxes (Round Trip)'}</span>
        <span className="tax_amount" id={`${kind}Total`}>
          {money(part?.total)}
        </span>
      </div>
      <table className="tax_table">
        <thead>
          <tr>
            <th>Code Taxe</th>
            <th>Tax Name</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody id={`${kind}TaxesBody`}>
          {part && part.lines.length ? (
            part.lines.map((t) => (
              <tr key={t.code}>
                <td>
                  <span className="tax_code">{t.code}</span>
                </td>
                <td>{t.name}</td>
                <td>{t.rate || '--'}</td>
                <td>{money(t.amount)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4} style={{ textAlign: 'center', color: '#64748b', padding: 30, whiteSpace: 'pre-line' }}>
                {message}
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr className="total_row">
            <td colSpan={3} style={{ textAlign: 'right', fontWeight: 700 }}>
              {kind === 'ow' ? 'OW Total:' : 'RT Total:'}
            </td>
            <td style={{ fontWeight: 700 }} id={`${kind}TotalCell`}>
              {money(part?.total)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )

  const errorDiv = (k: Field) => {
    const e = ERRORS.find(([x]) => x === k)!
    return (
      <div className="error-message" id={e[1]} style={errors.has(k) ? { display: 'block' } : undefined}>
        {e[2]}
      </div>
    )
  }
  const airportOptions = airports.map((a) => (
    <option key={a.code} value={a.code}>
      {a.code} - {a.name}
    </option>
  ))
  const countryOptions = countries.map(([c, n]) => (
    <option key={c} value={c}>
      {c} - {n}
    </option>
  ))

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Tax Simulation</h1>
        <div>
          <button className="clear_button" id="clearButton" onClick={clearSearchForm} style={{ display: shown ? 'flex' : 'none' }}>
            <span className="mdi mdi-close"></span>
            Clear Search
          </button>
        </div>
      </div>
      <div className="search_card" id="searchForm">
        <span className="card_title">
          Search Parameters <span style={{ color: '#dc2626', fontSize: 12, marginLeft: 10 }}>* Required fields</span>
        </span>
        <div className="search_row">
          <div className="form_group">
            <label className="form_label required-field">Departure Airport</label>
            <select className="form_select" id="departure_airport" required style={err('departure_airport')} value={f.departure_airport} onChange={(e) => set('departure_airport', e.target.value)}>
              <option value="">-- Select --</option>
              {airportOptions}
            </select>
            {errorDiv('departure_airport')}
          </div>
          <div className="form_group">
            <label className="form_label required-field">Arrival Airport</label>
            <select className="form_select" id="arrival_airport" required style={err('arrival_airport')} value={f.arrival_airport} onChange={(e) => set('arrival_airport', e.target.value)}>
              <option value="">-- Select --</option>
              {airportOptions}
            </select>
            {errorDiv('arrival_airport')}
          </div>
          <div className="form_group">
            <label className="form_label required-field">Issuing Country</label>
            <select className="form_select" id="issuing_country" required style={err('issuing_country')} value={f.issuing_country} onChange={(e) => set('issuing_country', e.target.value)}>
              <option value="">-- Select --</option>
              {countryOptions}
            </select>
            {errorDiv('issuing_country')}
          </div>
          <div className="form_group">
            <label className="form_label required-field">Passenger Type</label>
            <select className="form_select" id="passenger_type" required style={err('passenger_type')} value={f.passenger_type} onChange={(e) => set('passenger_type', e.target.value)}>
              <option value="">-- Select --</option>
              <option value="ADT">ADT - Adult</option>
              <option value="CHD">CHD - Child</option>
              <option value="INF">INF - Infant</option>
            </select>
            {errorDiv('passenger_type')}
          </div>
        </div>
        <div className="search_row" style={{ marginTop: 15 }}>
          <div className="form_group">
            <label className="form_label required-field">Fare Basis</label>
            <select className="form_select" id="fare_basis" required style={err('fare_basis')} value={f.fare_basis} onChange={(e) => set('fare_basis', e.target.value)}>
              <option value="">-- Select --</option>
              {(fareClasses.data ?? []).map((c) => (
                <option key={c.fareClassCode} value={c.fareClassCode}>
                  {fareClassLabel(c)}
                </option>
              ))}
            </select>
            {errorDiv('fare_basis')}
          </div>
          <div className="form_group">
            <label className="form_label required-field">Trip Date</label>
            <input type="date" className="form_input" id="trip_date" required style={err('trip_date')} value={f.trip_date} onChange={(e) => set('trip_date', e.target.value)} />
            {errorDiv('trip_date')}
          </div>
          <div className="form_group">
            <label className="form_label required-field">Currency</label>
            <select className="form_select" id="currency" required style={err('currency')} value={f.currency} onChange={(e) => set('currency', e.target.value)}>
              <option value="">-- Select --</option>
              {(currencies.data ?? []).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} - {c.name}
                </option>
              ))}
            </select>
            {errorDiv('currency')}
          </div>
          <div className="form_group">
            <label className="form_label">Distribution Channel</label>
            <select className="form_select" id="distribution_channel" value={f.distribution_channel} onChange={(e) => set('distribution_channel', e.target.value)}>
              <option value="">-- Select --</option>
              <option value="WEB">Web</option>
              <option value="GDS">GDS</option>
              <option value="MOBILE">Mobile</option>
              <option value="AGENT">Travel Agent</option>
              <option value="AIRPORT">Airport Counter</option>
            </select>
          </div>
        </div>
        <div className="search_row" style={{ marginTop: 15 }}>
          <div className="form_group">
            <label className="form_label">Point of Sales</label>
            <select className="form_select" id="point_of_sales" value={f.point_of_sales} onChange={(e) => set('point_of_sales', e.target.value)}>
              <option value="">-- Select --</option>
              {countryOptions}
            </select>
          </div>
          <div className="form_group">
            <label className="form_label">Applicability</label>
            <div className="checkbox_group">
              <label className="checkbox_item">
                <input type="checkbox" id="international_legs" checked={f.international_legs} onChange={(e) => set('international_legs', e.target.checked)} />
                Applicable to international legs
              </label>
              <label className="checkbox_item">
                <input type="checkbox" id="domestic_legs" checked={f.domestic_legs} onChange={(e) => set('domestic_legs', e.target.checked)} />
                Applicable to domestic legs
              </label>
            </div>
          </div>
          <button className="search_button" onClick={() => void runTaxSimulation()}>
            Search
          </button>
        </div>
      </div>
      <div className="results_container" id="resultsSection" style={shown ? { display: 'block' } : undefined}>
        <div className="results_title">
          <span>Tax Simulation Results</span>
        </div>
        <div className="tax_tables_container">
          {table(result?.ow, 'ow')}
          {table(result?.rt, 'rt')}
          <div className="grand_total_section">
            <div className="grand_total_container">
              <div className="grand_total_label">Total Taxes:</div>
              <div className="grand_total_value" id="grandTotal">
                {money(result?.grandTotal)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
