import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { useReference } from '@/api/inventory'
import { Select2, type Select2Option } from './Select2'
import { errorText, useCurrencies, useFareClasses, usePaxTypes, type PenaltyApi, type PenaltyInput, type PenaltyRowApi, type PenaltySectionApi } from './penaltyApi'

type Table = 'reissue' | 'refund' | 'void'
interface Row {
  when: string
  time: string
  condition: string
  unit: string
  adt: string
  chd: string
  inf: string
  /** Not on the design's screen: kept as loaded (BOTH_LEGS for new rows). */
  legScope?: PenaltyRowApi['legScope']
}
interface Data {
  basicDetails: { origin: string; destination: string; fareClasses: string[]; passengerTypes: string[]; effectiveDate: string; expirationDate: string }
  reissue: { name: string; currency: string; rows: Row[]; firstChangeFree: string }
  refund: { currency: string; rows: Row[] }
  void: { currency: string; rows: Row[] }
}

// Time options
const timeOptions = ['Days', 'Hours', 'Minutes', 'No SHOW']
// Condition options for Re-issue and Refund
const standardConditions = ['Before Flight', 'After Flight', 'Same Day By 23:59']
// Enhanced condition options for Void
const voidConditions = ['> 24 Hours Before Departure', '> 12 Hours Before Departure', '> 6 Hours Before Departure', '> 3 Hours Before Departure', '< 3 Hours Before Departure', 'No Show']
// Unit options
const unitOptions = ['Amount', 'Percentage']

const TIME_API: Record<string, PenaltyRowApi['timeUnit']> = { Days: 'DAYS', Hours: 'HOURS', Minutes: 'MINUTES', 'No SHOW': 'NO_SHOW' }
const TIME_UI = Object.fromEntries(Object.entries(TIME_API).map(([k, v]) => [v, k])) as Record<string, string>
const FCF_API: Record<string, NonNullable<PenaltySectionApi['firstChangeFree']>> = { NA: 'NA', 'First Leg': 'FIRST_LEG', 'Return Leg': 'RETURN_LEG', 'Both Leg': 'BOTH_LEGS' }
const FCF_UI = Object.fromEntries(Object.entries(FCF_API).map(([k, v]) => [v, k])) as Record<string, string>
const HOURS: Record<string, number> = { DAYS: 24, HOURS: 1, MINUTES: 1 / 60 }

const isoDay = (d: Date) => d.toISOString().split('T')[0]
const blankRow = (t: Table): Row => ({ when: '', time: 'Hours', condition: t === 'void' ? '> 24 Hours Before Departure' : 'Before Flight', unit: 'Amount', adt: '', chd: '', inf: '' })

/** The prototype's initial data (penaltyData); dates are today / +1 year as its Clear sets them. */
function initialData(): Data {
  const nextYear = new Date()
  nextYear.setFullYear(nextYear.getFullYear() + 1)
  const r = (when: string, time: string, condition: string, unit: string, adt: string, chd: string, inf: string): Row => ({ when, time, condition, unit, adt, chd, inf })
  return {
    basicDetails: { origin: 'DAC', destination: 'CGP', fareClasses: [], passengerTypes: ['ADT', 'CHD'], effectiveDate: isoDay(new Date()), expirationDate: isoDay(nextYear) },
    reissue: {
      name: 'BDT_DOM_Penalty-1',
      currency: 'BDT',
      rows: [
        r('> 3', 'Days', 'Before Flight', 'Amount', '1500', '1125', '0'),
        r('> 24', 'Hours', 'Before Flight', 'Amount', '2000', '1500', '0'),
        r('> 6', 'Hours', 'Before Flight', 'Amount', '2500', '1875', '0'),
        r('0', 'Minutes', 'Before Flight', 'Percentage', '25', '19', '0'),
        r('-1', 'Minutes', 'After Flight', 'Percentage', '50', '38', '0'),
      ],
      firstChangeFree: 'NA',
    },
    refund: {
      currency: 'BDT',
      rows: [
        r('> 3', 'Days', 'Before Flight', 'Amount', '1800', '1350', '0'),
        r('> 24', 'Hours', 'Before Flight', 'Amount', '2200', '1650', '0'),
        r('> 6', 'Hours', 'Before Flight', 'Amount', '2500', '1875', '0'),
        r('0', 'Minutes', 'Before Flight', 'Percentage', '25', '19', '0'),
        r('-1', 'Minutes', 'After Flight', 'Percentage', '50', '38', '0'),
      ],
    },
    void: { currency: 'BDT', rows: [r('', 'Hours', '> 24 Hours Before Departure', 'Amount', '0', '0', '0')] },
  }
}

/** The prototype's clearPenalties() state. */
function clearedData(): Data {
  const nextYear = new Date()
  nextYear.setFullYear(nextYear.getFullYear() + 1)
  return {
    basicDetails: { origin: 'DAC', destination: 'CGP', fareClasses: [], passengerTypes: [], effectiveDate: isoDay(new Date()), expirationDate: isoDay(nextYear) },
    reissue: { name: '', currency: 'BDT', rows: [blankRow('reissue')], firstChangeFree: 'NA' },
    refund: { currency: 'BDT', rows: [blankRow('refund')] },
    void: { currency: 'BDT', rows: [blankRow('void')] },
  }
}

const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n))

/** A stored row as the screen shows it. Old Void rows (no Void condition) get the Void condition of their band. */
function toRow(r: PenaltyRowApi, t: Table): Row {
  let condition = r.condition ?? (r.timing === 'AFTER_FLIGHT' ? 'After Flight' : 'Before Flight')
  if (t === 'void' && !voidConditions.includes(condition)) {
    const h = r.timeUnit === 'NO_SHOW' ? -1 : (r.whenValue ?? 0) * (HOURS[r.timeUnit] ?? 1) * (r.timing === 'AFTER_FLIGHT' ? -1 : 1)
    condition = h >= 24 ? voidConditions[0] : h >= 12 ? voidConditions[1] : h >= 6 ? voidConditions[2] : h >= 3 ? voidConditions[3] : h >= 0 ? voidConditions[4] : voidConditions[5]
  }
  return {
    when: r.when ?? str(r.whenValue),
    time: TIME_UI[r.timeUnit] ?? 'Hours',
    condition,
    unit: r.unit === 'PERCENTAGE' ? 'Percentage' : 'Amount',
    adt: str(r.amountAdt),
    chd: str(r.amountChd),
    inf: str(r.amountInf),
    legScope: r.legScope,
  }
}

function fromPenalty(p: PenaltyApi): Data {
  const rows = (s: PenaltySectionApi | null, t: Table) => (s?.rows.length ? s.rows.map((r) => toRow(r, t)) : [blankRow(t)])
  return {
    basicDetails: {
      origin: p.origin,
      destination: p.destination,
      fareClasses: p.fareClasses,
      passengerTypes: p.paxTypes,
      effectiveDate: p.effectiveFrom ?? '',
      expirationDate: p.effectiveTo ?? '',
    },
    reissue: { name: p.reissue?.name ?? '', currency: p.reissue?.currency ?? 'BDT', rows: rows(p.reissue, 'reissue'), firstChangeFree: FCF_UI[p.reissue?.firstChangeFree ?? 'NA'] ?? 'NA' },
    refund: { currency: p.refund?.currency ?? 'BDT', rows: rows(p.refund, 'refund') },
    void: { currency: p.void?.currency ?? 'BDT', rows: rows(p.void, 'void') },
  }
}

const num = (v: string) => (v.trim() === '' ? null : Number(v))
const isBlank = (r: Row, t: Table) => r.adt.trim() === '' && r.chd.trim() === '' && r.inf.trim() === '' && (t === 'void' || r.when.trim() === '')

/** A section for the API: blank rows are left out, a section with no rows at all is not filed (null). */
function toSection(t: Table, currency: string, rows: Row[], extra: Partial<PenaltySectionApi> = {}): PenaltySectionApi | null {
  const filled = rows.filter((r) => !isBlank(r, t))
  if (!filled.length) return null
  return {
    ...extra,
    currency,
    rows: filled.map((r) => ({
      when: r.when,
      timeUnit: TIME_API[r.time] ?? 'HOURS',
      condition: r.condition,
      unit: r.unit === 'Percentage' ? 'PERCENTAGE' : 'AMOUNT',
      amountAdt: num(r.adt) ?? 0,
      amountChd: num(r.chd),
      amountInf: num(r.inf),
      legScope: r.legScope ?? 'BOTH_LEGS',
    })),
  }
}

/** PenaltySetup.html: the penalty form (no list page, as in the prototype). `?id=` opens a saved penalty for editing. */
export function PenaltySetupPage() {
  const [params, setParams] = useSearchParams()
  const id = params.get('id') ? Number(params.get('id')) : null
  const qc = useQueryClient()
  const ref = useReference()
  const fareClasses = useFareClasses()
  const paxTypes = usePaxTypes()
  const currencies = useCurrencies()

  const [penaltyData, setPenaltyData] = useState<Data>(initialData)
  const [loaded, setLoaded] = useState<PenaltyApi | null>(null)
  const [saving, setSaving] = useState(false)
  // Current editing state
  const [edit, setEdit] = useState<{ table: Table; index: number; row: Row } | null>(null)

  useEffect(() => {
    if (id === null || loaded?.id === id) return
    api
      .get<PenaltyApi>(`/penalties/${id}`)
      .then((p) => {
        setLoaded(p)
        setPenaltyData(fromPenalty(p))
      })
      .catch((e) => window.alert(errorText(e)))
  }, [id, loaded?.id])

  const airportOptions = useMemo<Select2Option[]>(() => {
    const list = (ref.data?.airports ?? []).filter((a) => a.status === 'active').sort((a, b) => a.iataCode.localeCompare(b.iataCode))
    const opts = list.map((a) => ({ value: a.iataCode, label: `${a.iataCode} - ${a.city || a.name}` }))
    for (const c of [penaltyData.basicDetails.origin, penaltyData.basicDetails.destination, 'ALL'])
      if (c && !opts.some((o) => o.value === c)) opts.push({ value: c, label: c === 'ALL' ? 'ALL - Any airport' : c })
    return opts
  }, [ref.data, penaltyData.basicDetails.origin, penaltyData.basicDetails.destination])

  const fareClassOptions = useMemo<Select2Option[]>(
    () => (fareClasses.data ?? []).slice().sort((a, b) => a.code.localeCompare(b.code)).map((f) => ({ value: f.code, label: `${f.code} - ${f.name}` })),
    [fareClasses.data],
  )

  const paxOptions = useMemo<Select2Option[]>(() => {
    const label: Record<string, string> = { INF: 'Infant with Seat', INS: 'Infant without Seat' }
    const order = ['ADT', 'CHD', 'INF', 'INS']
    const list = (paxTypes.data ?? []).filter((p) => p.status === 'ACTIVE' || penaltyData.basicDetails.passengerTypes.includes(p.code))
    const opts = list.map((p) => ({ value: p.code, label: `${p.code} - ${label[p.code] ?? p.designation}` }))
    if (!opts.some((o) => o.value === 'INS')) opts.push({ value: 'INS', label: 'INS - Infant without Seat' })
    const rank = (c: string) => (order.includes(c) ? order.indexOf(c) : 99)
    return opts.sort((a, b) => rank(a.value) - rank(b.value) || a.value.localeCompare(b.value))
  }, [paxTypes.data, penaltyData.basicDetails.passengerTypes])

  const currencyOptions = (selected: string) => {
    const list = (currencies.data ?? []).filter((c) => c.status === 'ACTIVE' || c.code === selected)
    const first = ['BDT', 'USD', 'INR', 'EUR', 'GBP', 'AED', 'SAR']
    const rank = (c: string) => (first.includes(c) ? first.indexOf(c) : 99)
    const opts = list.sort((a, b) => rank(a.code) - rank(b.code) || a.code.localeCompare(b.code)).map((c) => ({ value: c.code, label: `${c.code} - ${c.name}` }))
    if (selected && !opts.some((o) => o.value === selected)) opts.unshift({ value: selected, label: selected })
    return opts
  }

  const bd = penaltyData.basicDetails
  const setBasic = (p: Partial<Data['basicDetails']>) => setPenaltyData((d) => ({ ...d, basicDetails: { ...d.basicDetails, ...p } }))

  // applyDiscounts(): on a passenger type change, CHD = 75 % of ADT (else = ADT) and INF = 50 % of ADT (else 0) on every row.
  const changePassengerTypes = (passengerTypes: string[]) =>
    setPenaltyData((d) => {
      const disc = (rows: Row[]) =>
        rows.map((row) => {
          if (!row.adt) return row
          const adt = parseFloat(row.adt) || 0
          return { ...row, chd: passengerTypes.includes('CHD') ? Math.round(adt * 0.75).toString() : adt.toString(), inf: passengerTypes.includes('INF') ? Math.round(adt * 0.5).toString() : '0' }
        })
      return {
        ...d,
        basicDetails: { ...d.basicDetails, passengerTypes },
        reissue: { ...d.reissue, rows: disc(d.reissue.rows) },
        refund: { ...d.refund, rows: disc(d.refund.rows) },
        void: { ...d.void, rows: disc(d.void.rows) },
      }
    })

  const setRows = (t: Table, f: (rows: Row[]) => Row[]) => setPenaltyData((d) => ({ ...d, [t]: { ...d[t], rows: f(d[t].rows) } }))

  // updatePenaltyData(): if ADT changes, CHD / INF follow when CHD / INF are selected.
  const updatePenaltyData = (t: Table, index: number, field: keyof Row, value: string) =>
    setRows(t, (rows) =>
      rows.map((row, i) => {
        if (i !== index) return row
        const next = { ...row, [field]: value }
        if (field === 'adt') {
          const adt = parseFloat(value) || 0
          if (bd.passengerTypes.includes('CHD')) next.chd = Math.round(adt * 0.75).toString()
          if (bd.passengerTypes.includes('INF')) next.inf = Math.round(adt * 0.5).toString()
        }
        return next
      }),
    )

  const addPenaltyRow = (t: Table) => setRows(t, (rows) => [...rows, blankRow(t)])

  const deletePenaltyRow = (t: Table, index: number) => {
    if (penaltyData[t].rows.length > 1) setRows(t, (rows) => rows.filter((_, i) => i !== index))
    else window.alert('Cannot delete the last row.')
  }

  const saveEditedRow = () => {
    if (!edit) return
    setRows(edit.table, (rows) => rows.map((r, i) => (i === edit.index ? { ...r, ...edit.row } : r)))
    setEdit(null)
  }

  const savePenalties = async () => {
    // Validation
    if (!bd.origin || !bd.destination) return window.alert('Please select Origin and Destination')
    if (bd.fareClasses.length === 0) return window.alert('Please select at least one Fare Class')
    if (bd.passengerTypes.length === 0) return window.alert('Please select at least one Passenger Type')
    if (!bd.effectiveDate) return window.alert('Please select Effective Date')
    if (!penaltyData.reissue.name) return window.alert('Please enter a name for Re-Issue penalty')

    const reissue = toSection('reissue', penaltyData.reissue.currency, penaltyData.reissue.rows, {
      name: penaltyData.reissue.name.trim(),
      firstChangeFree: FCF_API[penaltyData.reissue.firstChangeFree] ?? 'NA',
    })
    const input: PenaltyInput = {
      origin: bd.origin,
      destination: bd.destination,
      fareClasses: bd.fareClasses,
      paxTypes: bd.passengerTypes,
      atpcoReference: loaded?.atpcoReference ?? '',
      reissue,
      refund: toSection('refund', penaltyData.refund.currency, penaltyData.refund.rows),
      void: toSection('void', penaltyData.void.currency, penaltyData.void.rows),
      status: loaded && loaded.status !== 'DRAFT' ? loaded.status : 'ACTIVE',
      effectiveFrom: bd.effectiveDate,
      effectiveTo: bd.expirationDate || null,
    }
    setSaving(true)
    try {
      const saved = loaded ? await api.put<PenaltyApi>(`/penalties/${loaded.id}`, input) : await api.post<PenaltyApi>('/penalties', input)
      setLoaded(saved)
      qc.invalidateQueries({ queryKey: ['/penalties'] })
      qc.invalidateQueries({ queryKey: ['version'] })
      if (!loaded) setParams({ id: String(saved.id) }, { replace: true })
      const warnings = (saved.warnings ?? []).filter((w) => !w.startsWith('Inventory unreachable'))
      window.alert(
        'Penalties saved successfully!\n\n' +
          'Origin: ' + bd.origin + '\n' +
          'Destination: ' + bd.destination + '\n' +
          'Fare Classes: ' + bd.fareClasses.join(', ') + '\n' +
          'Passenger Types: ' + bd.passengerTypes.join(', ') +
          (warnings.length ? '\n\nWarning:\n' + warnings.join('\n') : ''),
      )
    } catch (e) {
      window.alert(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const clearPenalties = () => {
    if (window.confirm('Are you sure you want to clear all penalty data?')) {
      setPenaltyData(clearedData())
      window.alert('All penalty data cleared!')
    }
  }

  const renderPenaltyTable = (t: Table) =>
    penaltyData[t].rows.map((row, index) => (
      <tr key={index}>
        <td>
          <input type="text" value={row.when} placeholder="e.g. > 3, 0, -1" onChange={(e) => updatePenaltyData(t, index, 'when', e.target.value)} />
        </td>
        <td>
          <select value={row.time} onChange={(e) => updatePenaltyData(t, index, 'time', e.target.value)}>
            {timeOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </td>
        <td>
          <select value={row.condition} onChange={(e) => updatePenaltyData(t, index, 'condition', e.target.value)}>
            {(t === 'void' ? voidConditions : standardConditions).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </td>
        <td>
          <select value={row.unit} onChange={(e) => updatePenaltyData(t, index, 'unit', e.target.value)}>
            {unitOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </td>
        {(['adt', 'chd', 'inf'] as const).map((f) => (
          <td key={f}>
            <input type="number" value={row[f]} min="0" step="1" onChange={(e) => updatePenaltyData(t, index, f, e.target.value)} />
          </td>
        ))}
        <td>
          <div style={{ display: 'flex', gap: '5px' }}>
            {index > 0 && (
              <button className="delete_btn" onClick={() => deletePenaltyRow(t, index)}>
                <span className="mdi mdi-delete" />
              </button>
            )}
            <button className="delete_btn" style={{ background: 'rgba(var(--pss-body-rgb), 0.1)', color: 'var(--pss-body-primary)' }} onClick={() => setEdit({ table: t, index, row: { ...row } })}>
              <span className="mdi mdi-pencil" />
            </button>
          </div>
        </td>
      </tr>
    ))

  const tableHead = (
    <thead>
      <tr>
        <th>When</th>
        <th>Time</th>
        <th>Flight Condition</th>
        <th>Unit</th>
        <th>Amount ADT</th>
        <th>Amount CHD</th>
        <th>Amount INF</th>
        <th>Actions</th>
      </tr>
    </thead>
  )

  const currencySelect = (t: Table) => (
    <select className="form_control" id={`currency_${t}`} value={penaltyData[t].currency} onChange={(e) => setPenaltyData((d) => ({ ...d, [t]: { ...d[t], currency: e.target.value } }))}>
      {currencyOptions(penaltyData[t].currency).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )

  const setEditField = (f: keyof Row, v: string) => setEdit((e) => (e ? { ...e, row: { ...e.row, [f]: v } } : e))

  return (
    <>
      <div className="penalties_content">
        <div className="page_header">
          <h1 className="page_title">Penalties Setup</h1>
          <div className="page_subtitle">Configure penalty rules for Re-Issue, Refund, and Void transactions</div>
        </div>

        <div className="scrollable_content">
          <div className="main_container">
            {/* ATPCo Reference Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '15px' }}>
              <button onClick={() => window.open('https://faremanager.atpco.net', '_blank')} className="atpco_button">
                <span className="mdi mdi-open-in-new" /> ATPCo Reference
              </button>
            </div>

            {/* Basic Details Card with Origin/Destination Dropdowns */}
            <div className="penalty_card">
              <div className="card_header">
                <h3 className="card_title">
                  <span className="mdi mdi-file-document-outline" />
                  Basic Details
                </h3>
              </div>
              <div className="card_body">
                <div className="form_row">
                  <div className="form_group">
                    <label className="form_label">Origin *</label>
                    <Select2 id="origin" options={airportOptions} value={bd.origin} onChange={(v) => setBasic({ origin: v })} minimumResultsForSearch={5} />
                  </div>
                  <div className="form_group">
                    <label className="form_label">Destination *</label>
                    <Select2 id="destination" options={airportOptions} value={bd.destination} onChange={(v) => setBasic({ destination: v })} minimumResultsForSearch={5} />
                  </div>
                </div>

                <div className="form_row">
                  <div className="form_group">
                    <label className="form_label">Fare Class *</label>
                    <Select2 id="fareClass" multiple allowClear placeholder="Select fare classes..." options={fareClassOptions} value={bd.fareClasses} onChange={(v) => setBasic({ fareClasses: v })} />
                    <small style={{ color: '#64748b', fontSize: '11px', marginTop: '8px', display: 'block' }}>
                      <span className="mdi mdi-information-outline" /> Search and select multiple fare classes
                    </small>
                  </div>
                  <div className="form_group">
                    <label className="form_label">Passenger Type *</label>
                    <Select2 id="passengerType" multiple allowClear placeholder="Select passenger types..." options={paxOptions} value={bd.passengerTypes} onChange={changePassengerTypes} />
                    <small style={{ color: '#64748b', fontSize: '11px', marginTop: '8px', display: 'block' }}>
                      <span className="mdi mdi-information-outline" /> Select passenger types (CHD and INF with seat get discounts)
                    </small>
                  </div>
                </div>

                <div className="form_row">
                  <div className="form_group">
                    <label className="form_label">Effective Date *</label>
                    <input type="date" className="form_control" id="effectiveDate" value={bd.effectiveDate} onChange={(e) => setBasic({ effectiveDate: e.target.value })} />
                  </div>
                  <div className="form_group">
                    <label className="form_label">Expiration Date</label>
                    <input type="date" className="form_control" id="expirationDate" value={bd.expirationDate} onChange={(e) => setBasic({ expirationDate: e.target.value })} />
                  </div>
                </div>

                {/* Infant without seat note (no discount) */}
                <div className="infant_note" id="infantNote" style={{ display: bd.passengerTypes.includes('INS') ? 'flex' : 'none' }}>
                  <span className="mdi mdi-information-outline" />
                  <p>
                    <strong>Infant without seat (INS):</strong> No penalty charge applies regardless of settings
                  </p>
                </div>
              </div>
            </div>

            {/* RE-ISSUE Penalty Card */}
            <div className="penalty_card">
              <div className="card_header">
                <h3 className="card_title">
                  <span className="mdi mdi-autorenew" />
                  Re-Issue Penalty Rules
                </h3>
              </div>
              <div className="card_body">
                <div className="form_row">
                  <div className="form_group">
                    <label className="form_label">Name</label>
                    <input
                      type="text"
                      className="form_control"
                      id="penaltyName"
                      placeholder="e.g. BDT_DOM_Penalty-1"
                      value={penaltyData.reissue.name}
                      onChange={(e) => setPenaltyData((d) => ({ ...d, reissue: { ...d.reissue, name: e.target.value } }))}
                    />
                  </div>
                  <div className="form_group">
                    <label className="form_label">Currency</label>
                    {currencySelect('reissue')}
                  </div>
                </div>

                <button className="add_row_btn" onClick={() => addPenaltyRow('reissue')}>
                  <span className="mdi mdi-plus" /> Add Penalty Row
                </button>

                <table className="penalty_table" id="table_reissue">
                  {tableHead}
                  <tbody id="reissue_body">{renderPenaltyTable('reissue')}</tbody>
                </table>

                <div className="first_change_free">
                  <span className="form_label" style={{ margin: 0 }}>
                    First Change Free:
                  </span>
                  <div className="radio_group">
                    {['NA', 'First Leg', 'Return Leg', 'Both Leg'].map((v) => (
                      <label className="radio_label" key={v}>
                        <input
                          type="radio"
                          name="firstChangeFree"
                          value={v}
                          checked={penaltyData.reissue.firstChangeFree === v}
                          onChange={() => setPenaltyData((d) => ({ ...d, reissue: { ...d.reissue, firstChangeFree: v } }))}
                        />{' '}
                        {v}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* REFUND Penalty Card */}
            <div className="penalty_card">
              <div className="card_header">
                <h3 className="card_title">
                  <span className="mdi mdi-cash-refund" />
                  Refund Penalty Rules
                </h3>
              </div>
              <div className="card_body">
                <div className="form_row">
                  <div className="form_group">
                    <label className="form_label">Currency</label>
                    {currencySelect('refund')}
                  </div>
                </div>

                <button className="add_row_btn" onClick={() => addPenaltyRow('refund')}>
                  <span className="mdi mdi-plus" /> Add Penalty Row
                </button>

                <table className="penalty_table" id="table_refund">
                  {tableHead}
                  <tbody id="refund_body">{renderPenaltyTable('refund')}</tbody>
                </table>
              </div>
            </div>

            {/* VOID Penalty Card */}
            <div className="penalty_card">
              <div className="card_header">
                <h3 className="card_title">
                  <span className="mdi mdi-cancel" />
                  Void Penalty Rules
                </h3>
              </div>
              <div className="card_body">
                <div className="form_row">
                  <div className="form_group">
                    <label className="form_label">Currency</label>
                    {currencySelect('void')}
                  </div>
                </div>

                <button className="add_row_btn" onClick={() => addPenaltyRow('void')}>
                  <span className="mdi mdi-plus" /> Add Penalty Row
                </button>

                <table className="penalty_table" id="table_void">
                  {tableHead}
                  <tbody id="void_body">{renderPenaltyTable('void')}</tbody>
                </table>
              </div>
            </div>

            {/* Warning message */}
            <div className="warning_message">
              <span className="mdi mdi-alert-circle-outline" />
              <p>
                <strong>Important:</strong> Penalty rules will be applied based on the timing relative to flight departure. Negative values in &apos;When&apos; field indicate
                penalties after flight departure. Ensure all amounts are in the selected currency.
              </p>
            </div>

            {/* Action buttons */}
            <div className="action_buttons">
              <button className="btn btn_cancel" onClick={clearPenalties}>
                <span className="mdi mdi-close" /> Clear
              </button>
              <button className="btn btn_save" onClick={savePenalties} disabled={saving}>
                <span className="mdi mdi-content-save" /> Save Penalties
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Row Modal */}
      <div className={`modal-overlay${edit ? ' active' : ''}`} id="editRowModal" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
        <div className="modal-content">
          <div className="modal-header">
            <div className="modal-title">
              <span className="mdi mdi-pencil" />
              Edit Penalty Row
            </div>
            <button className="modal-close" id="closeEditRowModal" onClick={() => setEdit(null)}>
              <span className="mdi mdi-close" />
            </button>
          </div>
          <div className="modal-body">
            <form className="modal-form" id="editRowForm" onSubmit={(e) => e.preventDefault()}>
              <div className="form-group">
                <label className="modal-label">When *</label>
                <input type="text" className="modal-input" id="editWhen" placeholder="e.g. > 3, 0, -1" value={edit?.row.when ?? ''} onChange={(e) => setEditField('when', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="modal-label">Time Unit *</label>
                <select className="modal-input" id="editTime" value={edit?.row.time ?? 'Hours'} onChange={(e) => setEditField('time', e.target.value)}>
                  {timeOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="modal-label">Flight Condition *</label>
                <select className="modal-input" id="editCondition" value={edit?.row.condition ?? ''} onChange={(e) => setEditField('condition', e.target.value)}>
                  {(edit?.table === 'void' ? voidConditions : standardConditions).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="modal-label">Unit *</label>
                <select className="modal-input" id="editUnit" value={edit?.row.unit ?? 'Amount'} onChange={(e) => setEditField('unit', e.target.value)}>
                  {unitOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
              {(
                [
                  ['adt', 'editAdt', 'Amount ADT *'],
                  ['chd', 'editChd', 'Amount CHD *'],
                  ['inf', 'editInf', 'Amount INF *'],
                ] as const
              ).map(([f, fid, label]) => (
                <div className="form-group" key={f}>
                  <label className="modal-label">{label}</label>
                  <input type="number" className="modal-input" id={fid} min="0" step="1" value={edit?.row[f] ?? ''} onChange={(e) => setEditField(f, e.target.value)} />
                </div>
              ))}
            </form>
          </div>
          <div className="modal-footer">
            <button className="modal-button secondary" id="cancelEditRow" onClick={() => setEdit(null)}>
              Cancel
            </button>
            <button className="modal-button" id="saveEditRow" onClick={saveEditedRow}>
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
