/**
 * CreateNewFareClass.html (pricing_design_v3): "Create Multiple Fare Classes" (create-many table), plus the edit
 * (?fareClassId=&edit=true) and view (?fareClassId=&view=true) modes, ?ruleCode= preselect, the Applied Rules
 * Preview with its "Configure <Category>" modals, the error summary and the "N Fare Classes Created" modal.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, ApiError } from '@/api/client'
import { useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { CABIN_CODE, cabinLabel, isConfigured, useAllFareClasses, useAllRules, useInvalidateFareClasses, type FareClass, type FareClassInput } from './api'
import { useWebixMessages } from './notify'
import { CategoryForm } from './CategoryForms'
import { CATEGORIES, normalize, summarize, toPayload, usePosOptions, type Cfg } from './categoryData'

interface FcRow {
  id: string
  fareClassCode: string
  rbd: string
  classDescription: string
  classLevel: string
  cabin: string
  broadcastToGDS: boolean
  staffTravelClass: boolean
  upgradeClass: boolean
  directionalClass: boolean
  derivedFare: boolean
}
type TextField = 'fareClassCode' | 'rbd' | 'classDescription' | 'classLevel' | 'cabin'
type CheckField = 'broadcastToGDS' | 'staffTravelClass' | 'upgradeClass' | 'directionalClass' | 'derivedFare'

interface FormError {
  key: string
  fcId?: string
  field?: string
  row?: number
  label: string
  message: string
}

let nextId = 1
const newRow = (data?: Partial<FcRow>): FcRow => ({
  id: `fc_${nextId++}`,
  fareClassCode: data?.fareClassCode || '',
  rbd: data?.rbd || '',
  classDescription: data?.classDescription || '',
  classLevel: data?.classLevel || '',
  cabin: data?.cabin || 'Economy',
  broadcastToGDS: data?.broadcastToGDS !== undefined ? data.broadcastToGDS : true,
  staffTravelClass: data?.staffTravelClass || false,
  upgradeClass: data?.upgradeClass || false,
  directionalClass: data?.directionalClass || false,
  derivedFare: data?.derivedFare || false,
})
const isFilled = (fc: FcRow) => !!(fc.fareClassCode || fc.rbd || fc.classDescription || fc.classLevel)

const TH: CSSProperties = { padding: '10px 8px', color: 'white', fontWeight: 600, fontSize: 11, textAlign: 'left', whiteSpace: 'nowrap' }
const CELL_INPUT: CSSProperties = { width: '100%', padding: '5px 6px', border: '1px solid #e2e8f0', borderRadius: 4, fontSize: 12 }
const CELL_SELECT: CSSProperties = { ...CELL_INPUT, background: 'white' }
const SERVER_FIELD: Record<string, [keyof FcRow | null, string]> = {
  code: ['fareClassCode', 'Code (Fare Class)'],
  rbdCode: ['rbd', 'RBD'],
  name: ['classDescription', 'Class Description'],
  description: ['classDescription', 'Class Description'],
  level: ['classLevel', 'Level'],
  cabinCode: ['cabin', 'Cabin'],
}

/** The rest of a fare class the engine reads but this screen does not show: kept as stored, or defaulted for new rows. */
function engineFields(base: FareClass | null): Omit<FareClassInput, 'code' | 'name' | 'rbdCode' | 'cabinCode' | 'level' | 'ruleCode' | 'broadcastToGds' | 'staffTravel' | 'upgradeClass' | 'directional' | 'derived'> {
  return {
    carrierCode: base?.carrierCode ?? 'BS',
    description: base?.description ?? '',
    timeLimitCode: base?.timeLimitCode ?? null,
    derivedFromId: base?.derivedFromId ?? null,
    prbdCode: base?.prbdCode ?? null,
    iataTaxExempt: base?.iataTaxExempt ?? false,
    refundable: base?.refundable ?? true,
    changeable: base?.changeable ?? true,
    bookingFrom: base?.bookingFrom ?? null,
    bookingTo: base?.bookingTo ?? null,
    travelFrom: base?.travelFrom ?? null,
    travelTo: base?.travelTo ?? null,
    status: base?.status ?? 'ACTIVE',
    effectiveFrom: base?.effectiveFrom ?? null,
    effectiveTo: base?.effectiveTo ?? null,
  }
}

export function CreateFareClassPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fareClassId = params.get('fareClassId')
  const viewOnly = !!fareClassId && params.get('view') === 'true'
  const requestedRuleParam = params.get('ruleCode')

  const fcQ = useAllFareClasses()
  const rulesQ = useAllRules()
  const refQ = useReference()
  const invalidate = useInvalidateFareClasses()
  const [messages, notify] = useWebixMessages()
  const showError = (m: string) => notify(m, 'error')
  const showSuccess = (m: string) => notify(m, 'success')

  const [rows, setRows] = useState<FcRow[]>(() => Array.from({ length: 10 }, () => newRow()))
  const [addRowCount, setAddRowCount] = useState('1')
  const [ruleSelect, setRuleSelect] = useState('')
  const [ruleManual, setRuleManual] = useState('')
  const [appliedCode, setAppliedCode] = useState<string | null>(null)
  const [bannerCode, setBannerCode] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ text: string; active: boolean }>({ text: 'Fare classes created successfully!', active: false })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [summary, setSummary] = useState<FormError[]>([])
  const [ruleError, setRuleError] = useState<string | null>(null)
  const [hoverRow, setHoverRow] = useState<string | null>(null)
  const [editing, setEditing] = useState<FareClass | null>(null)
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState<{ list: FareClass[]; message: string; newRuleCode: string | null } | null>(null)
  const [modal, setModal] = useState<{ id: string; cfg: Cfg; seq: number } | null>(null)
  const [addPax, setAddPax] = useState<{ name: string; code: string; base: string; yq: string; rt: string } | null>(null)
  const successTimer = useRef<number | undefined>(undefined)
  const summaryRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const rules = useMemo(() => rulesQ.data ?? [], [rulesQ.data])
  const ruleByCode = (code: string) => rules.find((r) => r.code.trim().toUpperCase() === code.trim().toUpperCase())
  const ruleOptions = useMemo(
    () => rules.filter((r) => isConfigured(r) && r.status !== 'INACTIVE').sort((a, b) => a.code.localeCompare(b.code)),
    [rules],
  )
  const appliedRule = appliedCode ? ruleByCode(appliedCode) : undefined
  const appliedCategories = appliedRule ? CATEGORIES.filter((c) => c.id in (appliedRule.categories ?? {})) : []

  const rbdOptions = useMemo(() => {
    const opts = (refQ.data?.rbds ?? [])
      .filter((r) => r.status === 'active')
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((r) => ({ value: r.code, text: `${r.code} - ${r.name}` }))
    // Older fare classes may use an RBD that isn't in the list
    if (editing && editing.rbdCode && !opts.some((o) => o.value === editing.rbdCode)) opts.push({ value: editing.rbdCode, text: editing.rbdCode })
    return opts
  }, [refQ.data, editing])
  const cabinOptions = ['Economy', 'Business', 'First', ...(rows.some((r) => r.cabin === 'Premium Economy') ? ['Premium Economy'] : [])]
  const posOptions = usePosOptions(refQ.data?.airports ?? [])

  useEffect(() => () => window.clearTimeout(successTimer.current), [])
  const flashSuccess = (text: string, autoHide: boolean) => {
    window.clearTimeout(successTimer.current)
    setSuccess({ text, active: true })
    if (autoHide) successTimer.current = window.setTimeout(() => setSuccess((s) => ({ ...s, active: false })), 5000)
  }

  const applyRules = (code: string) => {
    const rule = ruleByCode(code)
    if (!rule || !isConfigured(rule)) {
      showError('Rule code not found in database')
      return
    }
    setAppliedCode(rule.code)
    flashSuccess(`Rules "${rule.name}" have been applied successfully!`, true)
  }
  const clearRules = () => {
    setAppliedCode(null)
    window.clearTimeout(successTimer.current)
    setSuccess((s) => ({ ...s, active: false }))
  }
  const clearRuleCodeError = () => {
    setRuleError(null)
    setSummary((s) => s.filter((e) => e.key !== 'ruleCode'))
  }
  const onRuleSelect = (code: string) => {
    clearRuleCodeError()
    setRuleSelect(code)
    setBannerCode(null)
    if (code) {
      setRuleManual('')
      applyRules(code)
    } else clearRules()
  }
  const onRuleManual = (value: string) => {
    clearRuleCodeError()
    setRuleManual(value)
    const code = value.trim()
    if (code && isConfigured(ruleByCode(code))) {
      // Typed a code that already exists on List of Rules: treat it as that rule
      setRuleSelect('')
      setBannerCode(null)
      applyRules(code)
    } else if (code) {
      setRuleSelect('')
      clearRules()
      setBannerCode(code)
    } else {
      setBannerCode(null)
      clearRules()
    }
  }

  // Page set-up once the fare classes and rules are loaded (DOMContentLoaded in the prototype).
  const initialised = useRef(false)
  useEffect(() => {
    if (initialised.current || !fcQ.data || !rulesQ.data) return
    initialised.current = true
    let fc: FareClass | null = null
    if (fareClassId) {
      fc = fcQ.data.find((f) => String(f.id) === fareClassId) ?? null
      if (!fc) showError('Fare class not found - it may have been deleted')
      else {
        setEditing(fc)
        setRows([
          newRow({
            fareClassCode: fc.code,
            rbd: fc.rbdCode,
            classDescription: fc.name,
            classLevel: String(fc.level),
            cabin: cabinLabel(fc.cabinCode),
            broadcastToGDS: fc.broadcastToGds,
            staffTravelClass: fc.staffTravel,
            upgradeClass: fc.upgradeClass,
            directionalClass: fc.directional,
            derivedFare: fc.derived,
          }),
        ])
      }
    }
    const options = rulesQ.data.filter((r) => isConfigured(r) && r.status !== 'INACTIVE')
    let select = options.some((r) => r.code === 'BD02') ? 'BD02' : ''
    const requested = requestedRuleParam || fc?.ruleCode || null
    if (requested && options.some((o) => o.code === requested)) select = requested
    else if (requested) {
      select = ''
      setRuleSelect('')
      onRuleManual(requested)
    }
    if (select) {
      setRuleSelect(select)
      applyRules(select)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fcQ.data, rulesQ.data])

  useEffect(() => {
    document.title = editing ? `${viewOnly ? 'View' : 'Edit'} Fare Class | US-Bangla Airlines PSS` : 'Create New Fare Class - US-Bangla Airlines PSS'
  }, [editing, viewOnly])

  // ---------------------------------------------------------------- rows
  const clearFieldError = (fcId: string, field: string) => {
    const key = `${fcId}.${field}`
    if (!fieldErrors[key]) return
    setFieldErrors(({ [key]: _gone, ...rest }) => rest)
    setSummary((s) => s.filter((e) => e.key !== key))
  }
  const updateField = (fcId: string, field: TextField, value: string) => {
    clearFieldError(fcId, field)
    setRows((list) =>
      list.map((fc) => {
        if (fc.id !== fcId) return fc
        const next = { ...fc, [field]: value }
        if (field === 'rbd') {
          // auto-fill code and description from RBD + rule
          const ruleCode = ruleSelect || ruleManual
          if (ruleCode && next.rbd) {
            if (!next.fareClassCode) next.fareClassCode = next.rbd + ruleCode + 'UO'
            if (!next.classDescription) {
              const opt = rbdOptions.find((o) => o.value === next.rbd)
              const rbdDesc = opt ? opt.text.split(' - ')[1] || opt.text : next.rbd
              next.classDescription = `${next.rbd} - ${rbdDesc} | ${ruleCode}`
            }
          }
        }
        return next
      }),
    )
  }
  const updateCheckbox = (fcId: string, field: CheckField, checked: boolean) => setRows((list) => list.map((fc) => (fc.id === fcId ? { ...fc, [field]: checked } : fc)))
  const addFareClass = () => {
    let count = parseInt(addRowCount, 10)
    if (isNaN(count) || count < 1) count = 1
    if (count > 100) count = 100
    setRows((list) => [...list, ...Array.from({ length: count }, () => newRow())])
    window.setTimeout(() => containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 0)
  }
  const removeFareClass = (fcId: string) => setRows((list) => list.filter((fc) => fc.id !== fcId))

  // ---------------------------------------------------------------- validation and save
  const validateAll = (): FormError[] => {
    const errors: FormError[] = []
    const filledRows = rows.filter(isFilled)
    if (filledRows.length === 0) {
      errors.push({ key: 'rows', label: 'Fare Classes', message: 'Fill in at least one fare class row' })
      return errors
    }
    const existingCodes = new Set((fcQ.data ?? []).filter((fc) => !editing || fc.id !== editing.id).map((fc) => fc.code.trim().toUpperCase()))
    const firstRowWithCode: Record<string, number> = {}
    rows.forEach((fc, index) => {
      if (!isFilled(fc)) return
      const row = index + 1
      const add = (field: string, label: string, message: string) => errors.push({ key: `${fc.id}.${field}`, fcId: fc.id, field, row, label, message })
      const code = fc.fareClassCode.trim().toUpperCase()
      if (!code) add('fareClassCode', 'Code (Fare Class)', 'Required')
      else if (!/^[A-Z0-9]{1,8}$/.test(code)) add('fareClassCode', 'Code (Fare Class)', 'Use letters and numbers only, up to 8 characters')
      else if (firstRowWithCode[code]) add('fareClassCode', 'Code (Fare Class)', `Same code as row ${firstRowWithCode[code]}`)
      else if (existingCodes.has(code)) add('fareClassCode', 'Code (Fare Class)', 'Already exists in List of Fare Class')
      if (code && !firstRowWithCode[code]) firstRowWithCode[code] = row
      if (!fc.rbd) add('rbd', 'RBD', 'Select an RBD')
      if (!fc.classDescription.trim()) add('classDescription', 'Class Description', 'Required')
      const level = fc.classLevel.trim()
      if (!level) add('classLevel', 'Level', 'Required')
      else if (!/^\d+$/.test(level) || Number(level) < 1 || Number(level) > 99) add('classLevel', 'Level', 'Enter a whole number from 1 to 99')
    })
    return errors
  }

  const showFormErrors = (errors: FormError[]) => {
    const fe: Record<string, string> = {}
    errors.forEach((e) => {
      if (e.fcId) fe[e.key] = e.message
    })
    setFieldErrors(fe)
    const re = errors.find((e) => e.key === 'ruleCode')
    setRuleError(re ? re.message : null)
    setSummary(errors)
    if (errors.length) window.setTimeout(() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
  }

  const toInput = (fc: FcRow, ruleCode: string, base: FareClass | null): FareClassInput => ({
    ...engineFields(base),
    description: base ? base.description : fc.classDescription.trim().slice(0, 500),
    code: fc.fareClassCode.trim().toUpperCase(),
    name: fc.classDescription.trim(),
    rbdCode: fc.rbd,
    cabinCode: CABIN_CODE[fc.cabin] ?? 'Y',
    level: Number(fc.classLevel),
    ruleCode: ruleCode.trim().toUpperCase(),
    broadcastToGds: fc.broadcastToGDS,
    staffTravel: fc.staffTravelClass,
    upgradeClass: fc.upgradeClass,
    directional: fc.directionalClass,
    derived: fc.derivedFare,
  })

  /** Server field errors (keys `items.<i>.<field>` or `<field>`) shown like the client-side ones. */
  const serverErrors = (err: ApiError, filled: FcRow[]): FormError[] => {
    const out: FormError[] = []
    Object.entries(err.body?.errors ?? {}).forEach(([key, message]) => {
      const m = /^items\.(\d+)\.(.+)$/.exec(key)
      const idx = m ? Number(m[1]) : 0
      const field = m ? m[2] : key
      const fc = filled[idx]
      if (field === 'ruleCode') {
        out.push({ key: 'ruleCode', label: 'Rule Code', message })
        return
      }
      const [rowField, label] = SERVER_FIELD[field] ?? [null, field]
      const row = fc ? rows.indexOf(fc) + 1 : undefined
      if (fc && rowField) out.push({ key: `${fc.id}.${rowField}`, fcId: fc.id, field: rowField, row, label, message })
      else out.push({ key: `server.${key}`, row, label, message })
    })
    return out
  }

  const saveAllFareClasses = async () => {
    if (saving) return
    const fromDropdown = ruleSelect
    const fromManual = ruleManual.trim()
    const ruleCode = fromDropdown || fromManual
    const errors: FormError[] = []
    if (!ruleCode) errors.push({ key: 'ruleCode', label: 'Rule Code', message: 'Select an existing rule or enter a new rule code' })
    else if (fromManual && !fromDropdown && !/^[A-Za-z0-9_-]{2,20}$/.test(fromManual)) errors.push({ key: 'ruleCode', label: 'Rule Code', message: 'Use 2-20 letters, numbers, "-" or "_"' })
    errors.push(...validateAll())
    showFormErrors(errors)
    if (errors.length > 0) {
      showError(`Please fix ${errors.length} field${errors.length > 1 ? 's' : ''} highlighted in red`)
      return
    }
    const isNewRule = !!(fromManual && !fromDropdown && !isConfigured(ruleByCode(fromManual)))
    const filled = rows.filter(isFilled)
    setSaving(true)
    try {
      if (editing) {
        const updated = await api.put<FareClass>(`/fare-classes/${editing.id}`, toInput(filled[0], ruleCode, editing))
        invalidate()
        const message = `Fare class ${updated.code || updated.name} updated.`
        showSuccess(message)
        flashSuccess(message, false)
        window.setTimeout(() => navigate(designHref('ListOfFareClass', { updated: String(updated.id) })), 1200)
        return
      }
      const list = await api.post<FareClass[]>('/fare-classes/bulk', { items: filled.map((fc) => toInput(fc, ruleCode, null)) })
      invalidate()
      const message = isNewRule
        ? `Fare class(es) created. Rule "${fromManual}" is new and has not been configured yet.`
        : `Successfully created ${list.length} fare class(es) with rule "${appliedRule?.name || ruleCode}".`
      flashSuccess(message, false)
      setCreated({ list, message, newRuleCode: isNewRule ? fromManual : null })
    } catch (e) {
      const err = e instanceof ApiError ? e : null
      const fromServer = err ? serverErrors(err, filled) : []
      if (fromServer.length) {
        showFormErrors(fromServer)
        showError(`Please fix ${fromServer.length} field${fromServer.length > 1 ? 's' : ''} highlighted in red`)
      } else showError(err ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const focusError = (e: FormError) => {
    const target = e.fcId
      ? document.querySelector<HTMLElement>(`[data-fc="${e.fcId}"][data-field="${e.field}"]`)
      : document.getElementById(e.key === 'rows' ? 'fareClassesContainer' : 'ruleCode')
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      target.focus?.()
    }
  }

  // ---------------------------------------------------------------- category modals
  const openCategory = (id: string) => {
    if (!appliedRule) return
    setModal({ id, cfg: normalize(id, appliedRule.categories?.[id] as Cfg), seq: Date.now() })
  }
  const closeRuleModal = () => setModal(null)
  const saveRuleConfiguration = async () => {
    if (!modal || !appliedRule) return
    const meta = CATEGORIES.find((c) => c.id === modal.id)
    try {
      await api.put(`/rules/${encodeURIComponent(appliedRule.code)}/categories/${modal.id}`, toPayload(modal.id, modal.cfg))
      invalidate()
      showSuccess(`${meta?.category} configuration saved successfully!`)
      window.setTimeout(() => closeRuleModal(), 1000)
    } catch (e) {
      const err = e instanceof ApiError ? e : null
      const first = Object.values(err?.body?.errors ?? {})[0]
      showError(first ? `${meta?.category}: ${first}` : err?.message || 'Save failed')
    }
  }
  const saveNewPassengerType = () => {
    if (!addPax || !modal) return
    const name = addPax.name.trim()
    const code = addPax.code.trim().toUpperCase()
    const base = parseInt(addPax.base) || 100
    const yq = parseInt(addPax.yq) || 100
    const rt = parseInt(addPax.rt) || 100
    if (!name || !code) {
      showError('Please fill in Passenger Type Name and Code')
      return
    }
    const pax = Array.isArray(modal.cfg.passengerTypes) ? modal.cfg.passengerTypes : []
    setModal({ ...modal, cfg: { ...modal.cfg, passengerTypes: [...pax, { ptc: code, name, selected: true, basePercent: base, yqyrPercent: yq, roundTripCoef: rt, effectiveDate: null, discontinueDate: null, _new: true }] } })
    showSuccess(`Passenger type "${name}" (${code}) added successfully!`)
    setAddPax(null)
  }

  // ---------------------------------------------------------------- render
  const label = editing ? editing.code || editing.name : ''
  const title = editing ? `${viewOnly ? 'View' : 'Edit'} Fare Class ${label}` : 'Create Multiple Fare Classes'
  const visibleSummary = summary
  const modalMeta = modal ? CATEGORIES.find((c) => c.id === modal.id) : undefined
  const createdIds = created?.list.map((f) => f.id).join(',') ?? ''

  return (
    <>
      <div className={`success_message${success.active ? ' active' : ''}`} id="successMessage">
        <span className="mdi mdi-check-circle"></span>
        <span id="successMessageText">{success.text}</span>
      </div>

      <div className="page_header">
        <h1 className="page_title">{title}</h1>
        <div className="header_actions">
          <button className="back_button" onClick={() => navigate(designHref('ListOfFareClass'))}>
            <span className="mdi mdi-arrow-left"></span>
            Back to List
          </button>
        </div>
      </div>

      <div className="form_container">
        <div className="rule_selection_section">
          <div className="section_title">
            <span className="mdi mdi-ruler"></span>
            Rule Selection
          </div>
          <div className="rule_selection_grid">
            <div className="form_field">
              <label className="form_label">Carrier</label>
              <input type="text" className="form_input" id="carrier" value={editing?.carrierCode ?? 'BS'} readOnly disabled={viewOnly} />
            </div>
            <div className="form_field">
              <label className="form_label">Rule Code *</label>
              <div className="rule-code-container">
                <select className={`form_select${ruleError ? ' fc_input_error' : ''}`} id="ruleCode" required value={ruleSelect} disabled={viewOnly} onChange={(e) => onRuleSelect(e.target.value)}>
                  <option value="">-- Select Existing Rule --</option>
                  {ruleOptions.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name && r.name !== r.code ? `${r.code} - ${r.name}` : r.code}
                    </option>
                  ))}
                </select>
                <span className="rule-code-divider">or</span>
                <input
                  type="text"
                  className={`form_input${ruleError ? ' fc_input_error' : ''}`}
                  id="ruleCodeManual"
                  placeholder="Enter new rule code"
                  value={ruleManual}
                  disabled={viewOnly}
                  onChange={(e) => onRuleManual(e.target.value)}
                />
                {!viewOnly && (
                  <button type="button" className="btn_secondary" id="createNewRuleBtn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}
                    title="Open Create Rules. Save the rule there with Save & Create Fare Class to come back here with it selected."
                    onClick={() => navigate(designHref('CreateRules', ruleManual.trim() ? { ruleCode: ruleManual.trim() } : {}))}>
                    <span className="mdi mdi-plus"></span>
                    Create New Rule
                  </button>
                )}
              </div>
              <span className="form_hint">Select an existing rule, enter a new rule code, or click Create New Rule to set one up first</span>
              <div className="fc_field_error" id="ruleCodeError" style={{ display: ruleError ? 'block' : 'none' }}>
                {ruleError}
              </div>
            </div>
          </div>
        </div>

        <div className="form_section">
          <div className="section_title">
            <span className="mdi mdi-format-list-bulleted"></span>
            <span id="fareClassesSectionTitle">{editing ? 'Fare Class' : 'Fare Classes'}</span>
          </div>

          <div className="fare-classes-container" id="fareClassesContainer" ref={containerRef}>
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 900 }}>
                <thead>
                  <tr style={{ background: 'linear-gradient(135deg,#2e9e6c 0%,#102758 100%)' }}>
                    <th style={{ ...TH, textAlign: 'center', width: 36 }}>#</th>
                    <th style={TH}>Code (Fare Class) *</th>
                    <th style={TH}>RBD *</th>
                    <th style={TH}>Class Description *</th>
                    <th style={{ ...TH, width: 80 }}>Level *</th>
                    <th style={{ ...TH, width: 110 }}>Cabin</th>
                    <th style={{ ...TH, textAlign: 'center' }}>GDS</th>
                    <th style={{ ...TH, textAlign: 'center' }}>Staff</th>
                    <th style={{ ...TH, textAlign: 'center' }}>Upgrade</th>
                    <th style={{ ...TH, textAlign: 'center' }}>Directional</th>
                    <th style={{ ...TH, textAlign: 'center' }}>Derived</th>
                    <th style={{ ...TH, textAlign: 'center', width: 36 }}></th>
                  </tr>
                </thead>
                <tbody id="fareClassTableBody">
                  {rows.map((fc, index) => {
                    const err = (f: string) => fieldErrors[`${fc.id}.${f}`]
                    const msg = (f: string) => (err(f) ? <div className="fc_field_error">{err(f)}</div> : null)
                    const rowBg = index % 2 === 0 ? '#ffffff' : '#fafafa'
                    const chk = (f: CheckField) => (
                      <input
                        type="checkbox"
                        style={{ width: 15, height: 15, cursor: 'pointer', accentColor: '#10b981' }}
                        checked={fc[f]}
                        disabled={viewOnly}
                        onChange={(e) => updateCheckbox(fc.id, f, e.target.checked)}
                      />
                    )
                    return (
                      <tr
                        key={fc.id}
                        style={{ background: hoverRow === fc.id ? '#f0fdf4' : rowBg, borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s' }}
                        onMouseEnter={() => setHoverRow(fc.id)}
                        onMouseLeave={() => setHoverRow(null)}
                      >
                        <td style={{ padding: '7px 8px', textAlign: 'center', color: '#64748b', fontSize: 11, fontWeight: 600 }}>{index + 1}</td>
                        <td style={{ padding: '7px 8px', verticalAlign: 'top' }}>
                          <input
                            type="text"
                            className={err('fareClassCode') ? 'fc_input_error' : undefined}
                            data-fc={fc.id}
                            data-field="fareClassCode"
                            style={CELL_INPUT}
                            value={fc.fareClassCode}
                            placeholder="e.g. BBD02UO"
                            disabled={viewOnly}
                            onChange={(e) => updateField(fc.id, 'fareClassCode', e.target.value)}
                          />
                          {msg('fareClassCode')}
                        </td>
                        <td style={{ padding: '7px 8px', minWidth: 130, verticalAlign: 'top' }}>
                          <select
                            id={`rbd_${fc.id}`}
                            className={err('rbd') ? 'fc_input_error' : undefined}
                            data-fc={fc.id}
                            data-field="rbd"
                            style={CELL_SELECT}
                            value={fc.rbd}
                            disabled={viewOnly}
                            onChange={(e) => updateField(fc.id, 'rbd', e.target.value)}
                          >
                            <option value="">-- RBD --</option>
                            {rbdOptions.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.text}
                              </option>
                            ))}
                          </select>
                          {msg('rbd')}
                        </td>
                        <td style={{ padding: '7px 8px', minWidth: 180, verticalAlign: 'top' }}>
                          <input
                            type="text"
                            className={err('classDescription') ? 'fc_input_error' : undefined}
                            data-fc={fc.id}
                            data-field="classDescription"
                            style={CELL_INPUT}
                            value={fc.classDescription}
                            placeholder="e.g. B - Economy Flex | BD02"
                            disabled={viewOnly}
                            onChange={(e) => updateField(fc.id, 'classDescription', e.target.value)}
                          />
                          {msg('classDescription')}
                        </td>
                        <td style={{ padding: '7px 8px', verticalAlign: 'top' }}>
                          <input
                            type="number"
                            className={err('classLevel') ? 'fc_input_error' : undefined}
                            data-fc={fc.id}
                            data-field="classLevel"
                            style={{ ...CELL_INPUT, width: 64 }}
                            value={fc.classLevel}
                            placeholder="1-99"
                            min={1}
                            max={99}
                            disabled={viewOnly}
                            onChange={(e) => updateField(fc.id, 'classLevel', e.target.value)}
                          />
                          {msg('classLevel')}
                        </td>
                        <td style={{ padding: '7px 8px' }}>
                          <select style={CELL_SELECT} value={fc.cabin} disabled={viewOnly} onChange={(e) => updateField(fc.id, 'cabin', e.target.value)}>
                            {cabinOptions.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>{chk('broadcastToGDS')}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>{chk('staffTravelClass')}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>{chk('upgradeClass')}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>{chk('directionalClass')}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>{chk('derivedFare')}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                          {!editing && (
                            <button
                              style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 3, borderRadius: 3, display: 'inline-flex', alignItems: 'center' }}
                              onClick={() => removeFareClass(fc.id)}
                              title="Remove row"
                            >
                              <span className="mdi mdi-delete" style={{ fontSize: 15 }}></span>
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {!editing && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <button className="add-row-btn" id="addFareClassBtn" onClick={addFareClass}>
                <span className="mdi mdi-plus-circle"></span>
                Add Rows
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6, padding: '4px 10px' }}>
                <label style={{ fontSize: 12, color: '#64748b', fontWeight: 600, whiteSpace: 'nowrap' }}>How many rows?</label>
                <input
                  type="number"
                  id="addRowCount"
                  value={addRowCount}
                  min={1}
                  max={100}
                  onChange={(e) => setAddRowCount(e.target.value)}
                  style={{ width: 64, padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 13, fontWeight: 600, color: '#1a5276', textAlign: 'center' }}
                  title="Enter number of rows to add (1–100)"
                />
              </div>
              <span style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>Enter a number then click Add Rows</span>
            </div>
          )}
        </div>
      </div>

      {bannerCode && (
        <div
          id="newRuleWarningBanner"
          style={{ display: 'flex', alignItems: 'flex-start', gap: 14, background: '#fffbeb', border: '1px solid #fbbf24', borderRadius: 8, padding: '16px 20px', marginTop: 20, boxShadow: '0 1px 4px rgba(251,191,36,0.15)' }}
        >
          <span className="mdi mdi-alert-circle" style={{ fontSize: 26, color: '#d97706', flexShrink: 0, marginTop: 2 }}></span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#92400e', marginBottom: 4 }}>New Rule Code — Not Yet Configured</div>
            <div style={{ fontSize: 13, color: '#78350f', lineHeight: 1.6 }}>
              Rule code{' '}
              <strong id="newRuleCodeDisplay" style={{ fontFamily: 'monospace', background: '#fef3c7', padding: '1px 6px', borderRadius: 3 }}>
                {bannerCode}
              </strong>{' '}
              does not exist yet and has no applied rules. The Applied Rules Preview is empty because this rule has not been set up.
            </div>
            <div style={{ marginTop: 10, fontSize: 12, color: '#92400e', background: '#fef9c3', borderRadius: 5, padding: '8px 12px', borderLeft: '3px solid #f59e0b' }}>
              <span className="mdi mdi-information-outline" style={{ marginRight: 4 }}></span>
              When you click <strong>Create All Fare Classes</strong>, the fare classes will be saved and you can go on to the <strong>Rule Setup</strong> page to configure this new rule.
            </div>
          </div>
        </div>
      )}

      <div className={`rules_preview_section${appliedRule ? ' active' : ''}`} id="rulesPreviewSection">
        <div className="rules_preview_header">
          <div className="rules_preview_title">
            <span className="mdi mdi-file-document-check"></span>
            Applied Rules Preview
          </div>
          <span id="rulesCount">{`${appliedCategories.length} rules configured`}</span>
        </div>
        <div className="rules_grid_container" id="rulesPreviewGrid">
          {appliedCategories.map((category) => {
            const data = summarize(category.id, appliedRule?.categories?.[category.id] as Cfg)
            return (
              <div
                key={category.id}
                className="rule_card clickable"
                style={{ backgroundColor: category.color, border: '2px solid #e2e8f0' }}
                data-category-id={category.id}
                onClick={() => openCategory(category.id)}
              >
                <span
                  className="edit_icon mdi mdi-pencil"
                  onClick={(e) => {
                    e.stopPropagation()
                    openCategory(category.id)
                  }}
                ></span>
                <div className="rule_header">
                  <div>
                    <div className="rule_category">{category.category}</div>
                    <div className="rule_category_description">{category.description}</div>
                  </div>
                  <span className="configured_badge">Configured</span>
                </div>
                <div className="rule_data_section" style={{ background: 'rgba(255,255,255,0.7)' }}>
                  <div className="rule_data_title">CONFIGURED SETTINGS</div>
                  {data.slice(0, 3).map((item, i) => (
                    <div className="rule_data_content" key={i}>
                      {item}
                    </div>
                  ))}
                  {data.length > 3 && (
                    <div className="rule_data_content" style={{ color: '#1a5276', fontWeight: 600, fontStyle: 'italic' }}>
                      +{data.length - 3} more settings...
                    </div>
                  )}
                </div>
                <div className="configured_tags">
                  <span className="configured_tag configured">Active</span>
                  <span className="configured_tag configured">Applied</span>
                  <span className="configured_tag">Click to preview</span>
                </div>
              </div>
            )
          })}
          {appliedCategories.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40 }}>
              <span className="mdi mdi-database-search" style={{ fontSize: 48, color: '#cbd5e1', marginBottom: 16, display: 'block' }}></span>
              <div style={{ color: '#64748b', fontSize: 14, fontWeight: 500 }}>No rules configured. Select a rule code to apply rules.</div>
            </div>
          )}
        </div>
      </div>

      <div className={`form_error_summary${visibleSummary.length ? ' active' : ''}`} id="formErrorSummary" role="alert" ref={summaryRef}>
        {visibleSummary.length > 0 && (
          <>
            <div className="form_error_summary_title">
              <span className="mdi mdi-alert-circle"></span>
              <span id="formErrorSummaryTitle">{`${visibleSummary.length} field${visibleSummary.length > 1 ? 's need' : ' needs'} fixing before the fare classes can be created:`}</span>
            </div>
            <ul>
              {visibleSummary.map((e) => (
                <li key={e.key} data-key={e.key}>
                  <a data-fc={e.fcId || ''} data-field={e.field || e.key} onClick={() => focusError(e)}>
                    {e.row ? `Row ${e.row} · ` : ''}
                    {e.label}
                  </a>
                  : {e.message}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="action_buttons">
        <button className="btn_secondary" onClick={() => navigate(designHref('ListOfFareClass'))}>
          Cancel
        </button>
        {viewOnly && editing ? (
          <button className="btn_primary" id="saveFareClassesBtn" onClick={() => navigate(designHref('CreateNewFareClass', { fareClassId: editing.id, edit: 'true' }))}>
            <span className="mdi mdi-pencil"></span> Edit Fare Class
          </button>
        ) : editing ? (
          <button className="btn_primary" id="saveFareClassesBtn" onClick={saveAllFareClasses} disabled={saving}>
            <span className="mdi mdi-content-save"></span> Save Changes
          </button>
        ) : (
          <button className="btn_primary" id="saveFareClassesBtn" onClick={saveAllFareClasses} disabled={saving}>
            <span className="mdi mdi-check"></span>
            Create All Fare Classes
          </button>
        )}
      </div>

      {/* Modal for Viewing/Editing Rule Details */}
      <div
        className={`modal_overlay${modal ? ' active' : ''}`}
        id="ruleDetailsModal"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeRuleModal()
        }}
      >
        <div className="modal_content">
          <div className="modal_header">
            <div className="modal_title" id="modalTitle">
              <span className={`mdi ${modalMeta?.icon ?? 'mdi-cog'}`}></span>
              {modalMeta ? `Configure ${modalMeta.category}` : 'Rule Details Preview'}
            </div>
            <button className="modal_close" id="closeModal" onClick={closeRuleModal}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal_body">
            <div id="ruleDetailsContent">
              {modal && (
                <CategoryForm
                  key={modal.seq}
                  id={modal.id}
                  cfg={modal.cfg}
                  set={(patch) => setModal((m) => (m ? { ...m, cfg: { ...m.cfg, ...patch } } : m))}
                  onAddPassenger={() => setAddPax({ name: '', code: '', base: '100', yq: '100', rt: '100' })}
                  posOptions={posOptions}
                  notifyError={showError}
                />
              )}
            </div>
          </div>
          <div className="modal_footer">
            {modal && (
              <>
                <button className="modal_button secondary" id="cancelRuleConfig" onClick={closeRuleModal}>
                  Cancel
                </button>
                <button className="modal_button" id="saveRuleConfig" onClick={saveRuleConfiguration}>
                  Save Rule
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modal shown after fare classes are created */}
      <div className={`modal_overlay${created ? ' active' : ''}`} id="fareClassCreatedModal">
        <div className="modal_content" style={{ maxWidth: 640 }}>
          <div className="modal_header">
            <div className="modal_title">
              <span className="mdi mdi-check-circle" style={{ color: '#10b981' }}></span>
              <span id="createdModalTitle">{created ? `${created.list.length} Fare Class${created.list.length > 1 ? 'es' : ''} Created` : 'Fare Classes Created'}</span>
            </div>
          </div>
          <div className="modal_body">
            <div id="createdModalMessage" style={{ fontSize: 13, color: '#334155', marginBottom: 14 }}>
              {created?.message}
            </div>
            <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: '#f1f5f9' }}>
                    {['CODE', 'RBD', 'DESCRIPTION', 'CABIN', 'FARE SETUP'].map((h) => (
                      <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, color: '#64748b' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody id="createdModalTableBody">
                  {created?.list.map((fc) => (
                    <tr key={fc.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, fontFamily: 'monospace' }}>{fc.code}</td>
                      <td style={{ padding: '8px 10px' }}>{fc.rbdCode}</td>
                      <td style={{ padding: '8px 10px' }}>{fc.name}</td>
                      <td style={{ padding: '8px 10px' }}>{cabinLabel(fc.cabinCode)}</td>
                      <td style={{ padding: '8px 10px' }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#92400e', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 4, padding: '2px 6px' }}>Pending</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div id="createdModalFooter" style={{ padding: '15px 20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap', background: '#f8fafc' }}>
            <button className="btn_secondary" id="goToFareClassListBtn" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => navigate(designHref('ListOfFareClass', { created: createdIds }))}>
              <span className="mdi mdi-format-list-bulleted"></span>
              Go to Fare Class List
            </button>
            {created?.newRuleCode && (
              <button
                className="btn_secondary"
                id="goToConfigureRuleBtn"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#92400e', borderColor: '#fcd34d', background: '#fef3c7' }}
                onClick={() => navigate(designHref('CreateRules', { ruleCode: created.newRuleCode }))}
              >
                <span className="mdi mdi-cog-outline"></span>
                Configure Rule
              </button>
            )}
            <button className="btn_primary" id="goToFareSetupBtn" onClick={() => navigate(designHref('FaresSetup', { fareClassIds: createdIds }))}>
              <span className="mdi mdi-cash-multiple"></span>
              Proceed to Fare Setup
            </button>
          </div>
        </div>
      </div>

      {/* Add Passenger Type Modal */}
      <div
        className={`modal_overlay${addPax ? ' active' : ''}`}
        id="addPassengerModal"
        onClick={(e) => {
          if (e.target === e.currentTarget) setAddPax(null)
        }}
      >
        <div className="modal_content" style={{ maxWidth: 500 }}>
          <div className="modal_header">
            <div className="modal_title">
              <span className="mdi mdi-account-plus"></span>
              Add New Passenger Type
            </div>
            <button className="modal_close" id="closeAddPassengerModal" onClick={() => setAddPax(null)}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="modal_body">
            {addPax && (
              <div className="modal_form">
                <div className="form_group">
                  <label className="modal_label">Passenger Type Name</label>
                  <input type="text" className="modal_input" id="passengerTypeName" placeholder="e.g., Senior Citizen, Student" value={addPax.name} onChange={(e) => setAddPax({ ...addPax, name: e.target.value })} />
                </div>
                <div className="form_group">
                  <label className="modal_label">Passenger Code</label>
                  <input type="text" className="modal_input" id="passengerCode" placeholder="e.g., SRC, STU" value={addPax.code} onChange={(e) => setAddPax({ ...addPax, code: e.target.value })} />
                </div>
                <div className="form_group">
                  <label className="modal_label">% of base price</label>
                  <input type="number" className="modal_input" id="basePricePercent" min={0} max={1000} value={addPax.base} onChange={(e) => setAddPax({ ...addPax, base: e.target.value })} />
                </div>
                <div className="form_group">
                  <label className="modal_label">% of YQ/YR</label>
                  <input type="number" className="modal_input" id="yqYrPercent" min={0} max={1000} value={addPax.yq} onChange={(e) => setAddPax({ ...addPax, yq: e.target.value })} />
                </div>
                <div className="form_group">
                  <label className="modal_label">Round trip coef. (% 2*one-way)</label>
                  <input type="number" className="modal_input" id="roundTripCoef" min={0} max={1000} value={addPax.rt} onChange={(e) => setAddPax({ ...addPax, rt: e.target.value })} />
                </div>
              </div>
            )}
          </div>
          <div className="modal_footer">
            <button className="modal_button secondary" id="cancelAddPassenger" onClick={() => setAddPax(null)}>
              Cancel
            </button>
            <button className="modal_button" id="savePassengerType" onClick={saveNewPassengerType}>
              Add Passenger Type
            </button>
          </div>
        </div>
      </div>

      {messages}
    </>
  )
}
