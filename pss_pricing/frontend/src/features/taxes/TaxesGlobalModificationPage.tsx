import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { currentSectors, errorText, useAirports, useCurrencies, type Tax, type TaxSector } from './taxApi'

interface Page<T> {
  items: T[]
}

const EMPTY = { oldAmount: '', newAmount: '', oldCurrency: 'BDT', newCurrency: 'BDT', oldPct: '', newPct: '' }

/** Taxes Global Modification (TaxesGlobalModification.html): tax lookup with pre-fill, leg selection, value / percentage update as a background job. */
export function TaxesGlobalModificationPage() {
  const qc = useQueryClient()
  const airports = useAirports()
  const currencies = useCurrencies()
  const [code, setCode] = useState('')
  const [allLegs, setAllLegs] = useState(true)
  const [dep, setDep] = useState('')
  const [arr, setArr] = useState('')
  const [valuation, setValuation] = useState<'amount' | 'percentage'>('amount')
  const [v, setV] = useState(EMPTY)
  /** Taxes of the looked-up code (null until a successful search). */
  const [found, setFound] = useState<Tax[] | null>(null)

  const currencyCodes = useMemo(() => {
    const codes = (currencies.data ?? []).map((c) => c.code)
    const ordered = ['BDT', 'USD', 'EUR', 'THB', 'AED'].filter((c) => codes.includes(c))
    return [...ordered, ...codes.filter((c) => !ordered.includes(c)).sort()]
  }, [currencies.data])

  // AF-2: a tax applicable on all legs cannot be modified on a specific leg (the leg fields are disabled).
  const allLegsTax = !!found?.some((t) => t.taxForAllLegs)

  const toggleAirportSelection = (checked: boolean) => {
    setAllLegs(checked)
    setDep('')
    setArr('')
  }

  const lookup = async (taxCode: string): Promise<Tax[]> => {
    const page = await api.get<Page<Tax>>('/taxes', { taxCode, pageSize: 1000 })
    return page.items
  }

  const searchTax = async () => {
    const taxCode = code.trim()
    if (!taxCode) {
      window.alert('Please enter a tax code to search.')
      return
    }
    let taxes: Tax[]
    try {
      taxes = await lookup(taxCode)
    } catch (e) {
      window.alert(errorText(e))
      return
    }
    if (!taxes.length) {
      setFound(null)
      window.alert(`No tax found with code: ${taxCode}`)
      return
    }
    setFound(taxes)
    const sectors = taxes.flatMap((t) => currentSectors(t.sectors))
    const first = sectors[0]
    const pct = first && first.mode !== 'VALUE'
    window.alert(`Found tax: ${taxes[0].taxName}\nCode: ${taxes[0].taxCode}\n${!first ? 'No sector defined' : pct ? `Percentage: ${first.amount}%` : `Amount: ${first.amount} ${first.currency ?? ''}`}`)
    if (!first) return
    if (pct) {
      setValuation('percentage')
      setV((x) => ({ ...x, oldPct: String(first.amount) }))
    } else {
      setValuation('amount')
      setV((x) => ({ ...x, oldAmount: String(first.amount), oldCurrency: first.currency ?? x.oldCurrency }))
    }
  }

  const validateForm = () => {
    if (!code.trim()) {
      window.alert('Please enter a tax code.')
      document.getElementById('tax_code')?.focus()
      return false
    }
    if (!allLegs) {
      if (!dep) {
        window.alert('Please select a departure airport.')
        document.getElementById('departure_airport')?.focus()
        return false
      }
      if (!arr) {
        window.alert('Please select an arrival airport.')
        document.getElementById('arrival_airport')?.focus()
        return false
      }
    }
    if (valuation === 'amount') {
      if (!v.oldAmount || !v.newAmount) {
        window.alert('Please enter both old and new tax amounts.')
        return false
      }
      if (isNaN(Number(v.oldAmount)) || isNaN(Number(v.newAmount))) {
        window.alert('Tax amounts must be numeric values.')
        return false
      }
    } else {
      if (!v.oldPct || !v.newPct) {
        window.alert('Please enter both old and new tax percentages.')
        return false
      }
      if (isNaN(Number(v.oldPct)) || isNaN(Number(v.newPct))) {
        window.alert('Tax percentages must be numeric values.')
        return false
      }
    }
    return true
  }

  /** Current sector rows the modification targets (code, leg, valuation type) and those whose value equals the old value. */
  const targets = (taxes: Tax[]) => {
    const rows: TaxSector[] = taxes
      .flatMap((t) => currentSectors(t.sectors))
      .filter((s) => (allLegs || (s.departure === dep && s.arrival === arr)) && (valuation === 'amount' ? s.mode === 'VALUE' : s.mode === 'PERCENTAGE'))
    const matching = rows.filter((s) =>
      valuation === 'amount' ? Number(s.amount) === Number(v.oldAmount) && s.currency === v.oldCurrency : Number(s.amount) === Number(v.oldPct),
    )
    return { rows, matching }
  }
  const valueText = (s: TaxSector) => (s.mode === 'VALUE' ? `${s.amount} ${s.currency ?? ''}` : `${s.amount}%`)

  const preview = async () => {
    if (!validateForm()) return
    let taxes: Tax[]
    try {
      taxes = found ?? (await lookup(code.trim()))
    } catch (e) {
      window.alert(errorText(e))
      return
    }
    const departure = allLegs ? 'All' : dep
    const arrival = allLegs ? 'All' : arr
    const valuationType = valuation === 'amount' ? 'Amount' : 'Percentage'
    const oldValue = valuation === 'amount' ? `${v.oldAmount} ${v.oldCurrency}` : `${v.oldPct}%`
    const newValue = valuation === 'amount' ? `${v.newAmount} ${v.newCurrency}` : `${v.newPct}%`
    const { matching } = targets(taxes)
    const previewMessage = `
Tax Code: ${code}
Applicable on all legs: ${allLegs ? 'Yes' : 'No'}
${!allLegs ? `Departure Airport: ${departure}\nArrival Airport: ${arrival}` : ''}
Valuation Type: ${valuationType}
Old Value: ${oldValue}
New Value: ${newValue}
This modification will affect all applicable taxes with code "${code}".
Sector rows affected: ${matching.length}${matching.length ? '\n' + matching.map((s) => `  ${s.departure}-${s.arrival}: ${valueText(s)} → ${newValue}`).join('\n') : ''}
                `
    window.alert('Preview of Tax Modification:\n\n' + previewMessage)
  }

  const update = async () => {
    if (!validateForm()) return
    let taxes: Tax[]
    try {
      taxes = found ?? (await lookup(code.trim()))
    } catch (e) {
      window.alert(errorText(e))
      return
    }
    if (!taxes.length) {
      window.alert('Tax code not found')
      return
    }
    // AF-3: the old value differs from the current value → mismatch warning before the update.
    const { rows, matching } = targets(taxes)
    if (!matching.length) {
      const current = [...new Set(rows.map(valueText))].join(', ') || 'none'
      if (!window.confirm(`Warning: the old value does not match the current value of tax ${code.trim().toUpperCase()} (current: ${current}). No sector row will be updated. Continue?`))
        return
    }
    const confirmed = window.confirm('Are you sure you want to update this tax globally? This action cannot be undone.')
    if (!confirmed) return
    try {
      await api.post('/taxes/global-modification', {
        taxCode: code.trim(),
        applicableOnAllLegs: allLegs,
        departure: allLegs ? null : dep,
        arrival: allLegs ? null : arr,
        valuationType: valuation === 'amount' ? 'VALUE' : 'PERCENTAGE',
        oldAmount: valuation === 'amount' ? Number(v.oldAmount) : null,
        newAmount: valuation === 'amount' ? Number(v.newAmount) : null,
        oldCurrency: valuation === 'amount' ? v.oldCurrency : null,
        newCurrency: valuation === 'amount' ? v.newCurrency : null,
        oldPercentage: valuation === 'percentage' ? Number(v.oldPct) : null,
        newPercentage: valuation === 'percentage' ? Number(v.newPct) : null,
      })
    } catch (e) {
      window.alert(errorText(e))
      return
    }
    window.alert('Tax modification has been submitted. The update will be processed shortly.')
    setTimeout(() => void qc.invalidateQueries({ queryKey: ['taxes'] }), 2000)
    resetForm()
  }

  const resetForm = () => {
    setCode('')
    setFound(null)
    toggleAirportSelection(true)
    setValuation('amount')
    setV(EMPTY)
  }

  const airportOptions = airports.map((a) => (
    <option key={a.code} value={a.code}>
      {a.code} - {a.name}
    </option>
  ))
  const ccyOptions = currencyCodes.map((c) => (
    <option key={c} value={c}>
      {c}
    </option>
  ))

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Taxes Global Modification</h1>
      </div>
      <div className="form_card">
        <div className="form_section">
          <span className="section_title">Tax Information</span>
          <div className="form_row">
            <div className="form_group tax_code_group">
              <label className="form_label">
                Tax Code <span className="required_marker">*</span>
              </label>
              <input
                type="text"
                className="form_input tax_code_input"
                id="tax_code"
                placeholder="Enter tax code (e.g. BD, E5)"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value)
                  setFound(null)
                }}
                onKeyDown={(e) => e.key === 'Enter' && void searchTax()}
              />
              <button className="search_tax_button" id="search_tax_button" title="Search Tax" onClick={() => void searchTax()}>
                <span className="mdi mdi-magnify"></span>
              </button>
            </div>
          </div>
          <div className="checkbox_group">
            <input type="checkbox" id="applicable_all_legs" checked={allLegs} onChange={(e) => toggleAirportSelection(e.target.checked)} />
            <label className="checkbox_label" htmlFor="applicable_all_legs">
              Tax applicable on all legs
            </label>
          </div>
        </div>
        <div className="separator"></div>
        <div className="form_section">
          <div className="warning_section" id="leg_warning" style={{ display: allLegs ? 'none' : 'block' }}>
            <div className="warning_title">
              <span className="mdi mdi-alert"></span>
              Warning
            </div>
            <div className="warning_text">
              If the current amount is applicable on all legs, the update cannot be done on a specific leg, a new tax needs to be created for this leg.
            </div>
          </div>
          <div className="form_row">
            <div className="form_group">
              <label className="form_label">Departure Airport</label>
              <div className="airport_input" style={{ display: allLegs ? 'block' : 'none' }}>
                Nothing selected
              </div>
              <select
                className="form_select"
                id="departure_airport"
                style={{ display: allLegs ? 'none' : 'block' }}
                value={dep}
                disabled={!allLegs && allLegsTax}
                onChange={(e) => setDep(e.target.value)}
              >
                <option value="">Select Departure Airport</option>
                {airportOptions}
              </select>
            </div>
            <div className="form_group">
              <label className="form_label">Arrival Airport</label>
              <div className="airport_input" style={{ display: allLegs ? 'block' : 'none' }}>
                Nothing selected
              </div>
              <select
                className="form_select"
                id="arrival_airport"
                style={{ display: allLegs ? 'none' : 'block' }}
                value={arr}
                disabled={!allLegs && allLegsTax}
                onChange={(e) => setArr(e.target.value)}
              >
                <option value="">Select Arrival Airport</option>
                {airportOptions}
              </select>
            </div>
          </div>
        </div>
        <div className="separator"></div>
        <div className="form_section">
          <span className="section_title">Tax Valuation</span>
          <div className="radio_group">
            <div className="radio_option">
              <input type="radio" id="tax_amount_value" name="tax_valuation" value="amount" checked={valuation === 'amount'} onChange={() => setValuation('amount')} />
              <label className="radio_label" htmlFor="tax_amount_value">
                Tax amount in value
              </label>
            </div>
            <div className="radio_option">
              <input
                type="radio"
                id="tax_percentage_fare"
                name="tax_valuation"
                value="percentage"
                checked={valuation === 'percentage'}
                onChange={() => setValuation('percentage')}
              />
              <label className="radio_label" htmlFor="tax_percentage_fare">
                Tax in percentage of the fare
              </label>
            </div>
          </div>
          <div className="tax_valuation_section" id="amount_section" style={{ display: valuation === 'amount' ? 'block' : 'none' }}>
            <div className="tax_amount_row">
              <div className="amount_group">
                <span className="amount_label">Old tax amount in value</span>
                <div className="amount_input_container">
                  <input type="text" className="form_input amount_input" id="old_tax_amount" placeholder="0.00" value={v.oldAmount} onChange={(e) => setV({ ...v, oldAmount: e.target.value })} />
                  <select className="form_select currency_select" id="old_tax_currency" value={v.oldCurrency} onChange={(e) => setV({ ...v, oldCurrency: e.target.value })}>
                    {ccyOptions}
                  </select>
                </div>
              </div>
              <div className="amount_group">
                <span className="amount_label">New tax amount in value</span>
                <div className="amount_input_container">
                  <input type="text" className="form_input amount_input" id="new_tax_amount" placeholder="0.00" value={v.newAmount} onChange={(e) => setV({ ...v, newAmount: e.target.value })} />
                  <select className="form_select currency_select" id="new_tax_currency" value={v.newCurrency} onChange={(e) => setV({ ...v, newCurrency: e.target.value })}>
                    {ccyOptions}
                  </select>
                </div>
              </div>
            </div>
          </div>
          <div className="tax_valuation_section" id="percentage_section" style={{ display: valuation === 'percentage' ? 'block' : 'none' }}>
            <div className="tax_amount_row">
              <div className="amount_group">
                <span className="amount_label">Old tax in percentage of the fare</span>
                <div className="amount_input_container">
                  <input type="text" className="form_input amount_input" id="old_tax_percentage" placeholder="0.00" value={v.oldPct} onChange={(e) => setV({ ...v, oldPct: e.target.value })} />
                  <div className="form_input" style={{ flex: 0.5, textAlign: 'center', backgroundColor: '#f8fafc', color: '#64748b' }}>
                    %
                  </div>
                </div>
              </div>
              <div className="amount_group">
                <span className="amount_label">New tax in percentage of the fare</span>
                <div className="amount_input_container">
                  <input type="text" className="form_input amount_input" id="new_tax_percentage" placeholder="0.00" value={v.newPct} onChange={(e) => setV({ ...v, newPct: e.target.value })} />
                  <div className="form_input" style={{ flex: 0.5, textAlign: 'center', backgroundColor: '#f8fafc', color: '#64748b' }}>
                    %
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="action_buttons">
          <button className="preview_button" id="preview_button" onClick={() => void preview()}>
            <span className="mdi mdi-eye-outline"></span>
            Preview
          </button>
          <button className="update_button" id="update_button" onClick={() => void update()}>
            <span className="mdi mdi-check-circle-outline"></span>
            Update
          </button>
        </div>
      </div>
    </>
  )
}
