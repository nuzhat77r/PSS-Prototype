import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useReference } from '@/api/inventory'
import { dmy, errorText, fareApi, fromDesignPax, paxLabel, toDesignPax, useCurrencies, useFareClasses, usePassengerTypes, useSeasons, waitForJob } from './api'

type Tab = 'tab_farebasis' | 'tab_season' | 'tab_legs' | 'tab_passenger'
type Section = 'baggageSection' | 'fareSection' | 'ffpSection' | 'yqyrSection'
const ALL_YEAR = 'ALL-YEAR'

interface Form {
  currency: string
  baggageAllowance: string
  excessBaggageFee: string
  modifyBaseFare: string
  incDecBaseFare: string
  owFare: string
  rtFare: string
  gdsOwFare: string
  gdsRtFare: string
  ffpOw: string
  ffpRt: string
  modifyTaxAmount: string
  incDecTaxValue: string
  yqTax: string
  yrTax: string
  gdsYqTax: string
  gdsYrTax: string
}
const INITIAL: Form = {
  currency: 'US Dollar', baggageAllowance: '', excessBaggageFee: '', modifyBaseFare: '', incDecBaseFare: '', owFare: '', rtFare: '', gdsOwFare: '', gdsRtFare: '',
  ffpOw: '', ffpRt: '', modifyTaxAmount: '', incDecTaxValue: '', yqTax: '', yrTax: '', gdsYqTax: '', gdsYrTax: '',
}

const blank = (v: string) => (v.trim() === '' ? null : v.trim())
const int = (v: string) => (v.trim() === '' ? null : Math.round(Number(v)))
const toggleIn = (s: Set<string>, v: string) => {
  const n = new Set(s)
  if (n.has(v)) n.delete(v)
  else n.add(v)
  return n
}

/** FaresGlobalModification.html: new values for every selected fare basis × season × leg × passenger type, applied as a background job. */
export function FaresGlobalModificationScreen() {
  const qc = useQueryClient()
  const fcs = useFareClasses()
  const seasons = useSeasons()
  const pts = usePassengerTypes()
  const ccys = useCurrencies()
  const reference = useReference()
  const fareLegs = useQuery({ queryKey: ['/fares', 'legs'], queryFn: fareApi.legs, staleTime: 60_000 })

  const [form, setForm] = useState<Form>(INITIAL)
  const [createIfNotExist, setCreateIfNotExist] = useState(true)
  const [updateDerived, setUpdateDerived] = useState(true)
  const [collapsed, setCollapsed] = useState<Record<Section, boolean>>({ baggageSection: true, fareSection: true, ffpSection: true, yqyrSection: true })
  const [tab, setTab] = useState<Tab>('tab_farebasis')
  const [selectedFarebasis, setSelectedFarebasis] = useState<Set<string>>(new Set())
  const [selectedSeasons, setSelectedSeasons] = useState<Set<string>>(new Set())
  const [selectedLegs, setSelectedLegs] = useState<Set<string>>(new Set())
  const [selectedPassengers, setSelectedPassengers] = useState<Set<string>>(new Set())
  const [allFlags, setAllFlags] = useState({ fb: false, season: false, legs: false, pax: false })
  const [toast, setToast] = useState<{ id: number; msg: string; type: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const showToast = (msg: string, type: string) => {
    const id = Date.now()
    setToast({ id, msg, type })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 3000)
  }

  const farebasisList = useMemo(() => (fcs.data ?? []).map((fc) => fc.code).sort(), [fcs.data])
  const seasonsData = useMemo(
    () => [...(seasons.data ?? []).map((s) => ({ code: s.code, name: s.name, period: `${dmy(s.startDate)} TO ${dmy(s.endDate)}` })), { code: ALL_YEAR, name: 'ALL YEAR (NO SEASON)', period: '–' }],
    [seasons.data],
  )
  const legsList = useMemo(() => {
    const set = new Set<string>()
    for (const l of fareLegs.data ?? []) set.add(`${l.origin} - ${l.destination}`)
    for (const c of reference.data?.cityPairs ?? []) if (!c.connection && c.status === 'active') set.add(`${c.origin} - ${c.destination}`)
    return [...set].sort()
  }, [fareLegs.data, reference.data])
  const passengerTypesList = useMemo(
    () => (pts.data ?? []).filter((p) => p.status === 'ACTIVE').map((p) => ({ code: toDesignPax(p.code), desc: paxLabel(p).toUpperCase() })),
    [pts.data],
  )

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const toggleSection = (s: Section) => setCollapsed((c) => ({ ...c, [s]: !c[s] }))

  const currencyCode = () => {
    const t = form.currency.trim().toLowerCase()
    const c = (ccys.data ?? []).find((x) => x.code.toLowerCase() === t || x.name.toLowerCase() === t)
    return c?.code ?? (/^[a-z]{3}$/.test(t) ? t.toUpperCase() : null)
  }

  const body = () => ({
    currency: currencyCode(),
    baseFare: blank(form.modifyBaseFare), baseFareChange: blank(form.incDecBaseFare),
    owFare: blank(form.owFare), rtFare: blank(form.rtFare), gdsOwFare: blank(form.gdsOwFare), gdsRtFare: blank(form.gdsRtFare),
    taxAmount: blank(form.modifyTaxAmount), taxChange: blank(form.incDecTaxValue),
    yq: blank(form.yqTax), yr: blank(form.yrTax), gdsYq: blank(form.gdsYqTax), gdsYr: blank(form.gdsYrTax),
    baggage: blank(form.baggageAllowance), excessPerKg: blank(form.excessBaggageFee) === null ? null : Number(form.excessBaggageFee),
    ffpMilesOw: int(form.ffpOw), ffpMilesRt: int(form.ffpRt),
    createIfNotExist, updateDerivedFares: updateDerived,
    fareClassCodes: [...selectedFarebasis],
    seasonCodes: [...selectedSeasons].map((c) => (c === ALL_YEAR ? null : c)),
    legs: [...selectedLegs].map((l) => ({ origin: l.split(' - ')[0], destination: l.split(' - ')[1] })),
    passengerTypes: [...selectedPassengers].map(fromDesignPax),
  })

  const resetAllSelections = () => {
    setSelectedFarebasis(new Set())
    setSelectedSeasons(new Set())
    setSelectedLegs(new Set())
    setSelectedPassengers(new Set())
    showToast('All selections reset', 'info')
  }

  const previewSelections = async () => {
    let text = `Selected: Farebasis:${selectedFarebasis.size}, Seasons:${selectedSeasons.size}, Legs:${selectedLegs.size}, Passengers:${selectedPassengers.size}`
    if (selectedFarebasis.size + selectedSeasons.size + selectedLegs.size + selectedPassengers.size > 0) {
      try {
        const p = await fareApi.globalPreview(body())
        text += `\nMatching fares: ${p.matched}, fares to create: ${p.toCreate}, combinations skipped: ${p.skipped.length}`
        console.log('Fares global modification preview', p)
      } catch (e) {
        text += `\n${errorText(e)}`
      }
    }
    window.alert(text)
    showToast('Preview logged to console', 'info')
  }

  const applyModification = async () => {
    if (selectedFarebasis.size + selectedSeasons.size + selectedLegs.size + selectedPassengers.size === 0) {
      showToast('Please select at least one item', 'error')
      return
    }
    if (!currencyCode()) {
      showToast(`Unknown currency "${form.currency}"`, 'error')
      return
    }
    setBusy(true)
    try {
      const job = await fareApi.globalMod(body())
      const done = await waitForJob(job.id)
      qc.invalidateQueries({ queryKey: ['/fares'] })
      if (done.status === 'FAILED') {
        showToast(`Global modification failed: ${done.error ?? ''}`, 'error')
      } else {
        const r = done.result as { modified: number; created: number; skipped: unknown[] }
        showToast(`Global modification applied successfully! ${r.modified} modified, ${r.created} created, ${r.skipped.length} skipped`, 'success')
      }
    } catch (e) {
      showToast(errorText(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  const selectAll = (flag: keyof typeof allFlags, checked: boolean, all: string[], setter: (s: Set<string>) => void) => {
    setAllFlags((f) => ({ ...f, [flag]: checked }))
    setter(checked ? new Set(all) : new Set())
  }

  const row = (key: string, checked: boolean, onToggle: () => void, cells: string[]) => (
    <tr key={key} onClick={(e) => { if ((e.target as HTMLElement).tagName !== 'INPUT') onToggle() }}>
      <td><input type="checkbox" checked={checked} onChange={onToggle} /></td>
      {cells.map((c, i) => <td key={i}>{c}</td>)}
    </tr>
  )

  const field = (id: keyof Form, label: string, type: 'text' | 'number', placeholder: string) => (
    <div className="form_field">
      <label className="form_label">{label}</label>
      <input type={type} className="form_input" id={id} placeholder={placeholder} value={form[id]} onChange={set(id)} />
    </div>
  )
  const collapsible = (id: Section, icon: string, title: string, children: React.ReactNode) => (
    <div className="collapsible_section">
      <div className="collapsible_header" onClick={() => toggleSection(id)}>
        <span className={`mdi ${collapsed[id] ? 'mdi-chevron-right' : 'mdi-chevron-down'}`} id={icon} />
        <span>{title}</span>
      </div>
      <div className={`collapsible_content${collapsed[id] ? ' collapsed' : ''}`} id={id}>{children}</div>
    </div>
  )
  const tabBtn = (id: Tab, icon: string, label: string) => (
    <button className={`tab_btn${tab === id ? ' active' : ''}`} data-tab={id} onClick={() => setTab(id)}><span className={`mdi ${icon}`} /> {label}</button>
  )

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Fare Global Modification</h1>
        <button className="secondary_btn" id="resetAllBtn" onClick={resetAllSelections}><span className="mdi mdi-refresh" /> Reset All Selections</button>
      </div>

      <div className="modification_card">
        <div className="card_header"><span className="mdi mdi-pencil-circle" /> Fare Global Modification</div>
        <div className="card_body">
          <div className="info_note">
            <span className="mdi mdi-information-outline" />
            Please enter the new values. If you do not wish to update all the info, leave the fields empty.
          </div>

          <div className="form_section">
            <div className="form_section_title"><span className="mdi mdi-currency-usd" /> Currency</div>
            <div className="form_field" style={{ maxWidth: 300 }}>
              <input type="text" className="form_input" id="currencyField" placeholder="Currency" list="gmCurrencyList" value={form.currency} onChange={set('currency')} />
              <datalist id="gmCurrencyList">
                {(ccys.data ?? []).map((c) => <option key={c.code} value={c.name}>{c.code}</option>)}
              </datalist>
            </div>
          </div>

          {collapsible('baggageSection', 'baggageIcon', 'Show/Hide baggage information', (
            <div className="form_grid">
              {field('baggageAllowance', 'Baggage allowance:', 'text', 'e.g., 2 pieces / 30kg')}
              {field('excessBaggageFee', 'Excess baggage weight fee per Kg:', 'number', 'Fee per Kg')}
            </div>
          ))}

          {collapsible('fareSection', 'fareIcon', 'Show/Hide fare information', (
            <>
              <div className="form_grid">
                {field('modifyBaseFare', 'Modify base fare', 'text', 'Amount')}
                {field('incDecBaseFare', 'Increase/Decrease over base fare', 'text', '+/- amount or %')}
              </div>
              <div className="inline_row">
                {field('owFare', 'OW fare:', 'number', 'One-way fare')}
                {field('rtFare', 'RT fare:', 'number', 'Round-trip fare')}
              </div>
              <div className="inline_row">
                {field('gdsOwFare', 'GDS OW fare:', 'number', 'GDS OW fare')}
                {field('gdsRtFare', 'GDS RT fare:', 'number', 'GDS RT fare')}
              </div>
            </>
          ))}

          {collapsible('ffpSection', 'ffpIcon', 'Show/Hide FFP', (
            <div className="inline_row">
              {field('ffpOw', 'FFP miles one-way', 'number', 'Miles OW')}
              {field('ffpRt', 'FFP miles round trip', 'number', 'Miles RT')}
            </div>
          ))}

          {collapsible('yqyrSection', 'yqyrIcon', 'Show/Hide YQ/YR information', (
            <>
              <div className="form_grid">
                {field('modifyTaxAmount', 'Modify tax amount', 'text', 'Amount')}
                {field('incDecTaxValue', 'Increase/Decrease over tax value', 'text', '+/- amount or %')}
              </div>
              <div className="inline_row">
                {field('yqTax', 'YQ:', 'number', 'YQ amount')}
                {field('yrTax', 'YR:', 'number', 'YR amount')}
              </div>
              <div className="inline_row">
                {field('gdsYqTax', 'GDS YQ tax:', 'number', 'GDS YQ')}
                {field('gdsYrTax', 'GDS YR tax:', 'number', 'GDS YR')}
              </div>
            </>
          ))}

          <div className="checkbox_row" style={{ marginTop: 20 }}>
            <label className="checkbox_label"><input type="checkbox" id="createIfNotExist" checked={createIfNotExist} onChange={(e) => setCreateIfNotExist(e.target.checked)} /> Create the fares if they do not exist</label>
            <label className="checkbox_label"><input type="checkbox" id="updateDerived" checked={updateDerived} onChange={(e) => setUpdateDerived(e.target.checked)} /> Update derived fares</label>
          </div>
        </div>
      </div>

      <div className="modification_card">
        <div className="card_header"><span className="mdi mdi-filter-variant" /> Select Fare Components</div>
        <div className="card_body">
          <div className="tabs_container">
            <div className="tabs_header">
              {tabBtn('tab_farebasis', 'mdi-tag', 'FAREBASIS')}
              {tabBtn('tab_season', 'mdi-calendar-range', 'SEASON')}
              {tabBtn('tab_legs', 'mdi-airplane-takeoff', 'LEGS')}
              {tabBtn('tab_passenger', 'mdi-account-multiple', 'PASSENGER TYPES')}
            </div>

            <div className={`tab_pane${tab === 'tab_farebasis' ? ' active' : ''}`} id="tab_farebasis">
              <div className="selection_header">
                <div className="selection_title"><span className="mdi mdi-format-list-bulleted" /> Fare Basis Codes <span className="badge_count" id="farebasisCount">{selectedFarebasis.size}</span></div>
                <label className="checkbox_label"><input type="checkbox" id="selectAllFarebasis" checked={allFlags.fb} onChange={(e) => selectAll('fb', e.target.checked, farebasisList, setSelectedFarebasis)} /> Select All</label>
              </div>
              <div className="data_table_container">
                <table className="data_table" id="farebasisTable">
                  <thead><tr><th style={{ width: 40 }} /><th>FAREBASIS</th></tr></thead>
                  <tbody id="farebasisBody">{farebasisList.map((code) => row(code, selectedFarebasis.has(code), () => setSelectedFarebasis((s) => toggleIn(s, code)), [code]))}</tbody>
                </table>
              </div>
            </div>

            <div className={`tab_pane${tab === 'tab_season' ? ' active' : ''}`} id="tab_season">
              <div className="selection_header">
                <div className="selection_title"><span className="mdi mdi-calendar" /> Seasons <span className="badge_count" id="seasonCount">{selectedSeasons.size}</span></div>
                <label className="checkbox_label"><input type="checkbox" id="selectAllSeasons" checked={allFlags.season} onChange={(e) => selectAll('season', e.target.checked, seasonsData.map((s) => s.code), setSelectedSeasons)} /> Select All</label>
              </div>
              <div className="data_table_container">
                <table className="data_table" id="seasonTable">
                  <thead><tr><th style={{ width: 40 }} /><th>SEASON</th><th>PERIOD</th></tr></thead>
                  <tbody id="seasonBody">{seasonsData.map((s) => row(s.code, selectedSeasons.has(s.code), () => setSelectedSeasons((x) => toggleIn(x, s.code)), [s.name, s.period]))}</tbody>
                </table>
              </div>
            </div>

            <div className={`tab_pane${tab === 'tab_legs' ? ' active' : ''}`} id="tab_legs">
              <div className="selection_header">
                <div className="selection_title"><span className="mdi mdi-routes" /> Legs (City Pairs) <span className="badge_count" id="legsCount">{selectedLegs.size}</span></div>
                <label className="checkbox_label"><input type="checkbox" id="selectAllLegs" checked={allFlags.legs} onChange={(e) => selectAll('legs', e.target.checked, legsList, setSelectedLegs)} /> Select All</label>
              </div>
              <div className="data_table_container">
                <table className="data_table" id="legsTable">
                  <thead><tr><th style={{ width: 40 }} /><th>LEGS</th></tr></thead>
                  <tbody id="legsBody">{legsList.map((l) => row(l, selectedLegs.has(l), () => setSelectedLegs((s) => toggleIn(s, l)), [l]))}</tbody>
                </table>
              </div>
            </div>

            <div className={`tab_pane${tab === 'tab_passenger' ? ' active' : ''}`} id="tab_passenger">
              <div className="selection_header">
                <div className="selection_title"><span className="mdi mdi-account-group" /> Passenger Types <span className="badge_count" id="passengerCount">{selectedPassengers.size}</span></div>
                <label className="checkbox_label"><input type="checkbox" id="selectAllPassengers" checked={allFlags.pax} onChange={(e) => selectAll('pax', e.target.checked, passengerTypesList.map((p) => p.code), setSelectedPassengers)} /> Select All</label>
              </div>
              <div className="data_table_container">
                <table className="data_table" id="passengerTable">
                  <thead><tr><th style={{ width: 40 }} /><th>PASSENGER TYPES</th><th>DESCRIPTION</th></tr></thead>
                  <tbody id="passengerBody">{passengerTypesList.map((p) => row(p.code, selectedPassengers.has(p.code), () => setSelectedPassengers((s) => toggleIn(s, p.code)), [p.code, p.desc]))}</tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="action_buttons_bar">
        <button className="secondary_btn" id="previewBtn" onClick={previewSelections}><span className="mdi mdi-eye" /> Preview Selections</button>
        <button className="primary_btn" id="applyModificationBtn" onClick={applyModification} disabled={busy}><span className={`mdi ${busy ? 'mdi-loading mdi-spin' : 'mdi-check-decagram'}`} /> Apply Global Modification</button>
      </div>

      {toast && (
        <div className="status_toast"><span className={`mdi ${toast.type === 'success' ? 'mdi-check-circle' : 'mdi-information'}`} /> {toast.msg}</div>
      )}
    </>
  )
}
