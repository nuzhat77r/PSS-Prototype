import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAncillaryCatalogue, useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { ancillaryPrices, useAncillaryHistory, useFareClassCodes } from './api'
import { cityPairOptions } from './model'

const UNIT_TEXT: Record<string, string> = { PER_SEGMENT: 'Per Segment', PER_JOURNEY: 'Per Journey', PER_PASSENGER: 'Per Person', PER_KG: 'Per Kilogram', PER_ITEM: 'Per Item' }
const CHANNEL_TEXT: Record<string, string> = { BO: 'Back Office', WEB: 'Front Office', AGENCY: 'Extranet', GDS: 'GDS' }

function formatCurrency(value: number) {
  if (value === 0) return '0'
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function DualList({ title, header, tab, authorized, unauthorized }: { title: string; header: string; tab: string; authorized: string[]; unauthorized: string[] }) {
  const [active, setActive] = useState<'auth' | 'unauth'>('auth')
  const list = (rows: string[]) =>
    rows.map((r) => (
      <div key={r} className="list_item">
        <input type="checkbox" disabled />
        <label className="list_label">{r}</label>
      </div>
    ))
  return (
    <div className="dual_list_container">
      <div className="dual_list_header">
        <div className={`dual_list_tab${active === 'auth' ? ' active' : ''}`} data-tab={`authorized${tab}`} onClick={() => setActive('auth')}>
          Authorized
        </div>
        <div className={`dual_list_tab${active === 'unauth' ? ' active' : ''}`} data-tab={`unauthorized${tab}`} onClick={() => setActive('unauth')}>
          Unauthorized
        </div>
      </div>
      {(['auth', 'unauth'] as const).map((k) => (
        <div key={k} className={`dual_list_content${active === k ? ' active' : ''}`} aria-label={title}>
          <div className="dual_list_columns">
            <div className="list_column">
              <div className="column_header">{header}</div>
              <div className="column_content">{list(k === 'auth' ? authorized : unauthorized)}</div>
            </div>
          </div>
          <div className="list_actions">
            <button type="button" className="action_button primary" disabled>
              {k === 'auth' ? 'Authorize Selected' : 'Unauthorize Selected'}
            </button>
            <button type="button" className="action_button" disabled>
              Clear
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

/** CreateNewAncillary.html: read-only "View Ancillary" of one Pricing ancillary price (?id=<price id>). */
export function ViewAncillaryScreen() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const idParam = params.get('id')
  const id = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null
  const { data: a, error, isLoading } = ancillaryPrices.useItem(id)
  const { data: catalogue } = useAncillaryCatalogue()
  const { data: ref } = useReference()
  const { data: fareClasses } = useFareClassCodes()
  const { data: history } = useAncillaryHistory(id)

  useEffect(() => {
    if (!idParam) {
      alert('Ancillary ID not specified.')
      navigate(designHref('Ancillaries'), { replace: true })
    } else if (id === null || (error && !isLoading)) {
      alert('Ancillary not found.')
      navigate(designHref('Ancillaries'), { replace: true })
    }
  }, [idParam, id, error, isLoading, navigate])

  const inv = catalogue?.items.find((i) => i.code === a?.code)
  const category = catalogue?.categories.find((c) => c.id === inv?.categoryId)
  const name = inv?.name || a?.name || a?.code || ''

  useEffect(() => {
    if (name) document.title = `View Ancillary - ${name}`
  }, [name])

  const statusText = a ? (a.status === 'ACTIVE' ? 'Active' : 'Inactive') : ''
  const price = a?.basePrices.ADT ?? 0
  const pct = (a?.taxPercent ?? 0) / 100
  const tax = !a || a.taxHandling === 'EXEMPT' ? 0 : a.taxHandling === 'EXCLUSIVE' ? price * pct : price - price / (1 + pct)
  const totalFare = a?.taxHandling === 'EXCLUSIVE' ? price + tax : price
  const ccy = a?.currency ?? ''
  const ch = a?.channels ?? []
  const has = (c: string) => ch.length === 0 || ch.includes(c)

  const pairs = cityPairOptions(ref?.cityPairs ?? [], ref?.airports ?? [])
  const pairText = (p: { name: string }) => p.name.replace(' – ', ' -> ')
  const authPairs = !a?.cityPairs.length ? pairs : pairs.filter((p) => a.cityPairs.includes(p.id) || a.cityPairs.includes(p.id.split('-').reverse().join('-')))
  const unauthPairs = pairs.filter((p) => !authPairs.includes(p))
  const fcs = (fareClasses ?? []).map((f) => f.code).sort()
  const authFc = a?.fareClasses.length ? a.fareClasses : fcs
  const unauthFc = fcs.filter((c) => !authFc.includes(c))
  const rows = history?.items ?? []

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">
          <Link to={designHref('Ancillaries')} className="back_button">
            <span className="mdi mdi-arrow-left" />
            Back
          </Link>
          <span>View Ancillary</span>
          <span id="ancillary_status" className={`status_display ${statusText === 'Active' ? 'status_active' : 'status_inactive'}`}>
            {statusText || 'N/A'}
          </span>
        </h1>
        <div>
          <Link to={designHref('Ancillaries', { editId: id })} id="editButton" className="edit_button">
            <span className="mdi mdi-pencil" />
            Edit Ancillary
          </Link>
        </div>
      </div>

      <div className="form_container view_mode">
        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-monitor" />
            Display
          </div>
          <div className="form_grid">
            <div className="form_group">
              <label className="form_label">Language</label>
              <div className="info_display" id="language_display">
                English
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Designation</label>
              <div className="info_display" id="designation_display">
                {name || 'N/A'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Status</label>
              <div className="info_display" id="status_display">
                {statusText || 'N/A'}
              </div>
            </div>
          </div>
          <div className="form_group">
            <label className="form_label">Description</label>
            <div className="info_display" id="description_display">
              {inv?.description || a?.notes || 'No description provided.'}
            </div>
          </div>
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-currency-usd" />
            Pricing
          </div>
          <div className="form_grid">
            <div className="form_group">
              <label className="form_label">Mode</label>
              <div className="info_display" id="pricing_mode_display">
                Value
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Price</label>
              <div className="info_display" id="price_display">
                {a ? `${formatCurrency(price)} ${ccy}` : ''}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Taxes</label>
              <div className="info_display" id="taxes_display">
                {a ? `${formatCurrency(Math.round(tax * 100) / 100)} ${ccy}` : ''}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Total Fare (incl. Tax)</label>
              <div className="info_display" id="total_fare_display">
                {a ? `${formatCurrency(Math.round(totalFare * 100) / 100)} ${ccy}` : ''}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">FFP Miles</label>
              <div className="info_display" id="ffp_miles_display">
                0
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Commission mode</label>
              <div className="info_display" id="commission_mode_display">
                No Commission
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Refundable</label>
              <div className="info_display" id="refundable_display">
                {a?.refundable ? 'Yes' : 'No'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Exchangeable</label>
              <div className="info_display" id="exchangeable_display">
                {a?.exchangeable ? 'Exchangeable' : 'Not Exchangeable'}
              </div>
            </div>
          </div>
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-information" />
            Basic Information
          </div>
          <div className="form_grid">
            <div className="form_group">
              <label className="form_label">Type</label>
              <div className="info_display" id="type_display">
                {a?.kind === 'SSR' ? 'SSR' : category?.name || 'N/A'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">SubCode - EmdType</label>
              <div className="info_display" id="subcode_display">
                {a?.emdSubcode ? `${a.emdSubcode} - ${a.emdType}` : 'N/A'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Channel</label>
              <div className="info_display" id="channel_display">
                {a ? (ch.length ? ch.map((c) => CHANNEL_TEXT[c] ?? c).join(', ') : 'All') : 'N/A'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Linked SSR</label>
              <div className="info_display" id="ssr_display">
                {a?.kind === 'SSR' ? a.code : 'No SSR linked'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Unit of service</label>
              <div className="info_display" id="unit_of_service_display">
                {(a && UNIT_TEXT[a.pricingUnit]) || 'Per Person'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Service unit</label>
              <div className="info_display" id="service_unit_display">
                {a ? `Max ${a.maxQtyPerBooking} per booking` : 'N/A'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Time limit (minutes)</label>
              <div className="info_display" id="time_limit_display">
                {inv?.bookingCutoffHours ? String(inv.bookingCutoffHours * 60) : 'No limit'}
              </div>
            </div>
            <div className="form_group">
              <label className="form_label">Display in e-ticket</label>
              <div className="info_display" id="display_eticket_display">
                {a?.emdSubcode ? 'Yes' : 'No'}
              </div>
            </div>
          </div>
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-cog" />
            Display Configuration
          </div>
          <div className="display_grid">
            {(
              [
                ['display_internet', 'Internet display (FO)', has('WEB')],
                ['mandatory_internet', 'Mandatory on the Internet (FO)', false],
                ['display_backoffice', 'Back office display (BO)', has('BO')],
                ['mandatory_backoffice', 'Mandatory in the Back Office (BO)', false],
                ['display_extranet', 'Extranet display', has('AGENCY')],
                ['mandatory_extranet', 'Mandatory in the Extranet', false],
                ['display_webcheckin', 'Web check-in display', false],
                ['display_qdcs', 'QDCS display', has('BO')],
              ] as const
            ).map(([cid, label, on]) => (
              <div key={cid} className="display_item">
                <span className="display_label">{label}</span>
                <div className="checkbox_item">
                  <input type="checkbox" id={cid} disabled checked={!!a && on} readOnly />
                  <label className="checkbox_label" htmlFor={cid} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-airplane" />
            City pairs
          </div>
          <DualList title="City pairs" header="Abstract" tab="" authorized={authPairs.map(pairText)} unauthorized={unauthPairs.map(pairText)} />
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-ticket" />
            Fare Basis
          </div>
          <DualList title="Fare basis" header="Q" tab="_fare" authorized={authFc} unauthorized={unauthFc} />
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-store" />
            Point of sale
          </div>
          <DualList title="Point of sale" header="Points of Sale" tab="_pos" authorized={[]} unauthorized={[]} />
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-account-group" />
            Customers
          </div>
          <div className="form_group">
            <div className="checkbox_item">
              <input type="checkbox" id="available_all_agencies" disabled checked readOnly />
              <label className="checkbox_label" htmlFor="available_all_agencies">
                Available for selected agencies as well as front office and back office
              </label>
            </div>
          </div>
          <DualList title="Customers" header="Customers" tab="_customers" authorized={[]} unauthorized={[]} />
        </div>

        <div className="form_section">
          <div className="section_header">
            <span className="mdi mdi-history" />
            Change History
          </div>
          <div className="form_group">
            <div className="info_display" id="history_display">
              {!history ? (
                <div>Loading history...</div>
              ) : rows.length === 0 ? (
                <div>No history available for this ancillary.</div>
              ) : (
                <>
                  {rows.slice(0, 5).map((r) => (
                    <div key={r.id} style={{ marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid #e2e8f0' }}>
                      <div style={{ fontWeight: 600, color: '#1a5276' }}>{r.action.charAt(0).toUpperCase() + r.action.slice(1)}</div>
                      <div style={{ fontSize: 11, color: '#64748b', margin: '2px 0' }}>
                        <span className="mdi mdi-calendar" style={{ fontSize: 10 }} /> {new Date(r.at).toLocaleString()} <span style={{ margin: '0 5px' }}>•</span>
                        <span className="mdi mdi-account" style={{ fontSize: 10 }} /> {r.user}
                      </div>
                      <div style={{ fontSize: 12, color: '#334155' }}>{r.details || '-'}</div>
                    </div>
                  ))}
                  {rows.length > 5 && (
                    <div style={{ marginTop: 10, textAlign: 'center' }}>
                      <a href="#" style={{ color: '#1a5276', fontSize: 12, textDecoration: 'none' }} onClick={(e) => e.preventDefault()}>
                        Show all {rows.length} history entries
                      </a>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="form_actions">
          <Link to={designHref('Ancillaries')} className="back_button">
            <span className="mdi mdi-arrow-left" />
            Back to List
          </Link>
          <Link to={designHref('Ancillaries', { editId: id })} id="editButton2" className="edit_button">
            <span className="mdi mdi-pencil" />
            Edit Ancillary
          </Link>
        </div>
      </div>
    </>
  )
}
