import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { designHref } from '@/design/shell'
import { currentSectors, sectorValue, today, useAirports, useTaxes, useTaxHistory, type HistoryRow, type Tax, type TaxSector } from './taxApi'
import './taxes.css'

const PAGE = 10

interface Row {
  tax: Tax
  sector: TaxSector
}

interface Criteria {
  departure: string
  arrival: string
  travelDate: string
  taxCode: string
}

const matchesPair = (s: Pick<TaxSector, 'departure' | 'arrival'>, dep: string, arr: string) =>
  (s.departure === dep || s.departure === 'ALL') && (s.arrival === arr || s.arrival === 'ALL')

/** Taxes Setup (TaxesSetup.html): search panel, legend, one row per tax per city-pair sector, history views, Show More Data. */
export function TaxesSetupPage() {
  const navigate = useNavigate()
  const airports = useAirports()
  const taxes = useTaxes()
  const history = useTaxHistory()
  const [form, setForm] = useState<Criteria>({ departure: '', arrival: '', travelDate: today(), taxCode: '' })
  const [criteria, setCriteria] = useState<Criteria | null>(null)
  const [dateError, setDateError] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const [historyFor, setHistoryFor] = useState<Row | null>(null)
  const [deletedOpen, setDeletedOpen] = useState(false)

  // The design pre-selects DAC → BKK; fall back to the first Inventory airports.
  const dep = form.departure || (airports.some((a) => a.code === 'DAC') ? 'DAC' : (airports[0]?.code ?? ''))
  const arr = form.arrival || (airports.some((a) => a.code === 'BKK') ? 'BKK' : (airports[1]?.code ?? ''))
  const cityOf = (code: string) => (code === 'ALL' ? 'All' : (airports.find((a) => a.code === code)?.name ?? code))

  const rows: Row[] = useMemo(() => {
    const out: Row[] = []
    for (const tax of taxes.data ?? []) {
      if (criteria?.taxCode) {
        const q = criteria.taxCode.toLowerCase()
        if (!tax.taxCode.toLowerCase().includes(q) && !tax.taxName.toLowerCase().includes(q)) continue
      }
      for (const sector of currentSectors(tax.sectors, criteria?.travelDate ?? today())) {
        if (criteria && !matchesPair(sector, criteria.departure, criteria.arrival)) continue
        out.push({ tax, sector })
      }
    }
    return out
  }, [taxes.data, criteria])


  const searchTaxes = () => {
    if (!form.travelDate || !dep || !arr) {
      setDateError(!form.travelDate)
      return
    }
    setDateError(false)
    setCriteria({ departure: dep, arrival: arr, travelDate: form.travelDate, taxCode: form.taxCode.trim() })
    setShown(PAGE)
  }

  const visible = rows.slice(0, shown)

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Taxes Setup</h1>
        <button className="create_button" onClick={() => navigate(designHref('CreateNewTax'))}>
          <span className="mdi mdi-plus"></span>
          Create New Tax
        </button>
      </div>
      <div className="search_card">
        <span className="card_title">Search Taxes</span>
        <div className="search_row">
          <div className="form_group">
            <label className="form_label">Departure Airport</label>
            <select className="form_select" id="departure_airport" value={dep} onChange={(e) => setForm({ ...form, departure: e.target.value })}>
              {airports.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} - {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form_group">
            <label className="form_label">Arrival Airport</label>
            <select className="form_select" id="arrival_airport" value={arr} onChange={(e) => setForm({ ...form, arrival: e.target.value })}>
              {airports.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} - {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form_group">
            <label className="form_label">First Travel Date</label>
            <input
              type="date"
              className={`form_input${dateError ? ' field_error' : ''}`}
              id="travel_date"
              value={form.travelDate}
              onChange={(e) => setForm({ ...form, travelDate: e.target.value })}
            />
          </div>
          <div className="form_group">
            <label className="form_label">Tax Code</label>
            <input
              type="text"
              className="form_input"
              id="tax_code"
              placeholder="e.g. BD, E5"
              value={form.taxCode}
              onChange={(e) => setForm({ ...form, taxCode: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && searchTaxes()}
            />
          </div>
          <button className="search_button" onClick={searchTaxes}>
            Search
          </button>
        </div>
      </div>
      <div className="legend_card">
        <div className="legend_title">Legend</div>
        <div className="legend_items">
          <div className="legend_item">
            <span className="status_badge not_applicable">Not Applicable</span>
          </div>
          <div className="legend_item">
            <span className="status_badge applicable">Applicable</span>
          </div>
        </div>
      </div>
      <div className="table_card">
        <div className="table_container">
          <table className="data_table">
            <thead className="table_header">
              <tr>
                <th>Tax Name</th>
                <th>Tax Code</th>
                <th>Departure Airport</th>
                <th>Arrival Airport</th>
                <th>Value</th>
                <th>International</th>
                <th>Domestic</th>
                <th>History</th>
              </tr>
            </thead>
            <tbody className="table_body" id="tax_table_body">
              {taxes.isLoading && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: '#64748b' }}>
                    Loading…
                  </td>
                </tr>
              )}
              {taxes.isError && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: '#dc2626' }}>
                    {(taxes.error as Error).message}
                  </td>
                </tr>
              )}
              {!taxes.isLoading && !taxes.isError && rows.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: '#64748b' }}>
                    No records found.
                  </td>
                </tr>
              )}
              {visible.map((r) => (
                <tr key={`${r.tax.id}-${r.sector.departure}-${r.sector.arrival}`}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Link to={designHref('EditTaxSetup', { index: r.tax.id })} className="tax-name-link">
                        {r.tax.taxName}
                      </Link>
                      <span className={`status_badge ${r.tax.applicable ? 'applicable' : 'not_applicable'}`}>{r.tax.applicable ? 'Applicable' : 'Not Applicable'}</span>
                    </div>
                  </td>
                  <td>{r.tax.taxCode}</td>
                  <td>{cityOf(r.sector.departure)}</td>
                  <td>{cityOf(r.sector.arrival)}</td>
                  <td>{sectorValue(r.sector)}</td>
                  <td>{r.tax.international ? <span className="checkmark">✓</span> : ''}</td>
                  <td>{r.tax.domestic ? <span className="checkmark">✓</span> : ''}</td>
                  <td>
                    <span className="history_link" onClick={() => setHistoryFor(r)}>
                      History
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="deleted_taxes_section">
        <div className="deleted_taxes_title">History of taxes deleted on this city pair</div>
        <a
          href="#"
          className="deleted_taxes_link"
          onClick={(e) => {
            e.preventDefault()
            setDeletedOpen(true)
          }}
        >
          <span className="mdi mdi-history"></span>
          View Deleted Taxes History
        </a>
      </div>
      <div className="pagination_card">
        <div className="counter_text" id="counter_label">
          Showing {visible.length} taxes
        </div>
        <button className="load_more_btn" onClick={() => setShown((n) => n + PAGE)} disabled={visible.length >= rows.length}>
          Show More Data
        </button>
      </div>

      {historyFor && (
        <HistoryModal
          title={`Tax History - ${historyFor.tax.taxName} (${historyFor.tax.taxCode}) ${historyFor.sector.departure}-${historyFor.sector.arrival}`}
          rows={historyRows(taxVersions(history.data ?? [], historyFor.tax), historyFor.sector.departure, historyFor.sector.arrival, true)}
          onClose={() => setHistoryFor(null)}
        />
      )}
      {deletedOpen && (
        <HistoryModal
          title={criteria ? `Deleted Taxes - ${criteria.departure}-${criteria.arrival}` : 'Deleted Taxes'}
          rows={historyRows(
            (history.data ?? []).filter((h) => h.action === 'delete'),
            criteria?.departure ?? null,
            criteria?.arrival ?? null,
            false,
          )}
          onClose={() => setDeletedOpen(false)}
        />
      )}
    </>
  )
}

/** The tax's audit rows; a record with none (e.g. seeded) shows its current state as one version. */
function taxVersions(all: HistoryRow[], tax: Tax): HistoryRow[] {
  const own = all.filter((h) => h.entityId === String(tax.id))
  if (own.length) return own
  return [{ id: 0, entity: 'tax', entityId: String(tax.id), label: tax.taxCode, action: 'create', details: '', before: null, after: tax, user: tax.updatedBy, at: tax.updatedAt }]
}

interface HistoryLine {
  key: string
  validFrom: string
  validTo: string
  user: string
  at: string
  code: string
  pair: string
  amount: string
  currency: string
  effectiveDate: string
}

/** SRS 2.12 history columns from the audit snapshots: one line per version × sector row of the pair (exact pair when `exact`). */
function historyRows(entries: HistoryRow[], dep: string | null, arr: string | null, exact: boolean): HistoryLine[] {
  const byTax = new Map<string, HistoryRow[]>()
  for (const h of entries) byTax.set(h.entityId, [...(byTax.get(h.entityId) ?? []), h])
  const lines: HistoryLine[] = []
  for (const versions of byTax.values()) {
    const asc = [...versions].sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id)
    asc.forEach((h, n) => {
      const snap = h.action === 'delete' ? h.before : (h.after ?? h.before)
      if (!snap) return
      const next = asc[n + 1]
      const validTo = h.action === 'delete' ? h.at.slice(0, 10) : next ? next.at.slice(0, 10) : 'Current'
      for (const s of snap.sectors ?? []) {
        if (dep && arr && (exact ? s.departure !== dep || s.arrival !== arr : !matchesPair(s, dep, arr))) continue
        lines.push({
          key: `${h.id}-${s.departure}-${s.arrival}-${s.effectiveDate}`,
          validFrom: h.action === 'delete' ? s.effectiveDate : h.at.slice(0, 10),
          validTo,
          user: h.user,
          at: h.at.replace('T', ' ').slice(0, 16),
          code: snap.taxCode,
          pair: `${s.departure}-${s.arrival}`,
          amount: s.mode === 'VALUE' ? String(s.amount) : `${s.amount} %${s.mode === 'FORMULA' ? ' (Formula)' : ''}`,
          currency: s.mode === 'VALUE' ? (s.currency ?? '') : '',
          effectiveDate: s.effectiveDate,
        })
      }
    })
  }
  return lines.sort((a, b) => b.at.localeCompare(a.at))
}

function HistoryModal({ title, rows, onClose }: { title: string; rows: HistoryLine[]; onClose: () => void }) {
  return (
    <div className="tax_history_overlay" onClick={onClose}>
      <div className="tax_history_modal" onClick={(e) => e.stopPropagation()}>
        <div className="tax_history_head">
          <span>
            <span className="mdi mdi-history"></span> {title}
          </span>
          <button className="tax_history_close" onClick={onClose} title="Close">
            <span className="mdi mdi-close"></span>
          </button>
        </div>
        <div className="tax_history_body">
          <table className="data_table">
            <thead className="table_header">
              <tr>
                <th>Valid From</th>
                <th>Valid To</th>
                <th>Modified By</th>
                <th>Modification Date</th>
                <th>Tax Code</th>
                <th>Airport Pair</th>
                <th>Amount</th>
                <th>Currency</th>
                <th>Effective Date</th>
              </tr>
            </thead>
            <tbody className="table_body">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td>{r.validFrom}</td>
                  <td>{r.validTo}</td>
                  <td>{r.user}</td>
                  <td>{r.at}</td>
                  <td>{r.code}</td>
                  <td>{r.pair}</td>
                  <td>{r.amount}</td>
                  <td>{r.currency}</td>
                  <td>{r.effectiveDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <div className="tax_history_empty">No records found.</div>}
        </div>
      </div>
    </div>
  )
}
