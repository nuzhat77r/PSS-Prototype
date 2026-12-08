/**
 * CreateRules.html (pricing_design_v3): basic information, the 18 category cards (Required badges, configured summary,
 * Filter = required only, Select All), the "Configure <Category>" modal, required-categories warning, error summary,
 * and create / edit / view modes via ?ruleId= / ?ruleCode= / &view=true / &edit=true. Saving redirects to
 * List of Rules with ?created= / ?updated= (NEW / UPDATED highlight).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError, api } from '@/api/client'
import type { Paginated } from '@/api/crud'
import { useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { CategoryForm, fromDraft, summaryItems, toDraft, type PosOptions } from './CategoryForms'
import { FARE_TYPES, ICON_COLORS, RULE_CATEGORIES, RULE_TYPES_FORM, rulesApi, type CategoryId, type Cfg, type Rule, type RuleInput } from './model'
import './rules.css'

let noteSeq = 0
type NoteType = 'success' | 'error' | 'info'
interface FormError { field: string; label?: string; message: string }

const BASIC_FIELDS: Record<string, { errorId: string; label: string }> = {
  carrier: { errorId: 'carrier-error', label: 'Carrier' },
  rule_code: { errorId: 'rule-code-error', label: 'Rule Code' },
  rule_name: { errorId: 'rule-name-error', label: 'Rule Name' },
}
const API_FIELD: Record<string, string> = { carrier: 'carrier', code: 'rule_code', name: 'rule_name' }

const DESIGN_POS: PosOptions = {
  country: ['BD - Bangladesh', 'US - United States', 'GB - United Kingdom', 'AE - UAE', 'SG - Singapore', 'MY - Malaysia', 'IN - India', 'CN - China', 'TH - Thailand', 'QA - Qatar', 'SA - Saudi Arabia', 'OM - Oman', 'KW - Kuwait', 'BH - Bahrain', 'JP - Japan'],
  city: ['DAC - Dhaka', 'CGP - Chittagong', 'NYC - New York', 'LHR - London', 'DXB - Dubai', 'SIN - Singapore', 'KUL - Kuala Lumpur', 'BKK - Bangkok', 'DOH - Doha', 'DEL - Delhi', 'BOM - Mumbai', 'RUH - Riyadh', 'MCT - Muscat', 'KWI - Kuwait City', 'TYO - Tokyo'],
  airport: ['DAC - Hazrat Shahjalal Intl', 'CGP - Shah Amanat Intl', 'JFK - John F Kennedy', 'LHR - Heathrow', 'DXB - Dubai Intl', 'SIN - Changi', 'KUL - KLIA', 'BKK - Suvarnabhumi', 'DOH - Hamad Intl', 'DEL - Indira Gandhi', 'BOM - Chhatrapati Shivaji', 'RUH - King Khalid', 'MCT - Muscat Intl', 'KWI - Kuwait Intl', 'NRT - Narita'],
  zone: ['Zone 1 - South Asia', 'Zone 2 - Southeast Asia', 'Zone 3 - Middle East', 'Zone 4 - Europe', 'Zone 5 - Americas', 'Zone 6 - Far East', 'Zone 7 - Africa', 'Zone 8 - Oceania'],
}

const catName = (id: string) => RULE_CATEGORIES.find((c) => c.id === id)?.name ?? id

export function CreateRulesPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const ruleIdParam = params.get('ruleId')
  const ruleCodeParam = params.get('ruleCode')
  const viewOnly = params.get('view') === 'true'

  const ruleQ = useQuery({
    queryKey: ['/rules', 'design-edit', ruleIdParam, ruleCodeParam],
    queryFn: () => (ruleIdParam ? rulesApi.get(Number(ruleIdParam)) : ruleCodeParam ? rulesApi.byCode(ruleCodeParam) : Promise.resolve(null)),
    enabled: !!(ruleIdParam || ruleCodeParam),
    staleTime: Infinity,
  })
  const ccyQ = useQuery({
    queryKey: ['/exchange-rates', 'codes'],
    queryFn: () => api.get<Paginated<{ code: string; status: string }>>('/exchange-rates', { pageSize: 1000 }).then((p) => p.items.filter((x) => x.status === 'ACTIVE').map((x) => x.code).sort()),
    staleTime: 60_000,
  })
  const ref = useReference()
  const posOptions: PosOptions = useMemo(() => {
    const airports = (ref.data?.airports ?? []).filter((a) => a.status === 'active')
    if (!airports.length) return DESIGN_POS
    const uniq = (xs: string[]) => [...new Set(xs)].sort()
    return {
      country: uniq(airports.filter((a) => a.countryCode).map((a) => `${a.countryCode} - ${a.country}`)),
      city: uniq(airports.filter((a) => a.city).map((a) => `${a.iataCode} - ${a.city}`)),
      airport: uniq(airports.map((a) => `${a.iataCode} - ${a.name}`)),
      zone: DESIGN_POS.zone,
    }
  }, [ref.data])

  const [editingRule, setEditingRule] = useState<Rule | null>(null)
  const [carrier, setCarrier] = useState('BS')
  const [ruleCode, setRuleCode] = useState('')
  const [description, setDescription] = useState('')
  const [name, setName] = useState('')
  const [fareType, setFareType] = useState('Economy')
  const [ruleType, setRuleType] = useState('Booking')
  const [priority, setPriority] = useState('medium')
  const [status, setStatus] = useState<'active' | 'inactive'>('active')
  const [selected, setSelected] = useState<CategoryId[]>([])
  const [configs, setConfigs] = useState<Partial<Record<CategoryId, Cfg>>>({})
  const [search, setSearch] = useState('')
  const [requiredOnly, setRequiredOnly] = useState(false)
  const [modalCat, setModalCat] = useState<CategoryId | null>(null)
  const [draft, setDraft] = useState<Cfg>({})
  const [errors, setErrors] = useState<FormError[]>([])
  const [note, setNote] = useState<{ message: string; type: NoteType; key: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  const selectAllRef = useRef<HTMLInputElement>(null)

  const notify = (message: string, type: NoteType) => setNote({ message, type, key: ++noteSeq })
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 3000)
    return () => clearTimeout(t)
  }, [note])

  // Opened from List of Rules / Configure Rule: load that rule, or prefill the code of a new one
  const loaded = useRef(false)
  useEffect(() => {
    if (loaded.current || ruleQ.isLoading) return
    loaded.current = true
    const rule = ruleQ.data ?? null
    if (!rule) {
      if (ruleCodeParam) setRuleCode(ruleCodeParam)
      return
    }
    setEditingRule(rule)
    setCarrier(rule.carrier || 'BS')
    setRuleCode(rule.code)
    setDescription(rule.description || '')
    setName(rule.name && rule.name !== rule.code ? rule.name : '')
    setFareType(rule.fareType && FARE_TYPES.some(([v]) => v === rule.fareType) ? rule.fareType : 'Economy')
    setRuleType(rule.ruleType && RULE_TYPES_FORM.some(([v]) => v === rule.ruleType) ? rule.ruleType : 'Booking')
    setPriority(rule.priority || 'medium')
    setStatus(rule.status === 'ACTIVE' ? 'active' : 'inactive')
    setSelected(RULE_CATEGORIES.map((c) => c.id).filter((id) => rule.categories[id]))
    setConfigs({ ...rule.categories })
  }, [ruleQ.isLoading, ruleQ.data, ruleCodeParam])

  const rule = editingRule
  const title = !rule ? (ruleCodeParam ? `Configure Rule ${ruleCodeParam}` : 'Create Rules')
    : !rule.configured ? `Configure Rule ${rule.code}` : viewOnly ? `View Rule ${rule.code}` : `Edit Rule ${rule.code}`
  const isView = !!rule && rule.configured && viewOnly

  const filteredCategories = useMemo(() => {
    const term = search.toLowerCase()
    return RULE_CATEGORIES.filter((c) => (!requiredOnly || c.required) && (!term || c.name.toLowerCase().includes(term) || c.description.toLowerCase().includes(term)))
  }, [search, requiredOnly])

  const missingRequired = RULE_CATEGORIES.filter((c) => c.required && !configs[c.id])
  const visibleSelected = filteredCategories.filter((c) => selected.includes(c.id)).length
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = visibleSelected > 0 && visibleSelected < filteredCategories.length
  }, [visibleSelected, filteredCategories.length])

  const openRuleForm = (id: CategoryId) => {
    setDraft(toDraft(id, configs[id]))
    setModalCat(id)
  }
  const closeRuleForm = () => setModalCat(null)
  const saveRuleForm = () => {
    if (!modalCat) return
    setConfigs({ ...configs, [modalCat]: fromDraft(modalCat, draft) })
    if (!selected.includes(modalCat)) setSelected([...selected, modalCat])
    setErrors((es) => es.filter((e) => !e.field.startsWith(`categories.${modalCat}`)))
    closeRuleForm()
    notify(`${catName(modalCat)} rule saved successfully`, 'success')
  }

  const toggleRuleCard = (id: CategoryId, checked: boolean) => {
    if (checked) {
      if (!selected.includes(id)) setSelected([...selected, id])
      setTimeout(() => openRuleForm(id), 100)
    } else {
      setSelected(selected.filter((x) => x !== id))
    }
    notify(`Rule ${checked ? 'selected' : 'deselected'}`, 'info')
  }
  const toggleAll = (checked: boolean) => {
    const ids = filteredCategories.map((c) => c.id)
    setSelected(checked ? [...selected, ...ids.filter((id) => !selected.includes(id))] : selected.filter((id) => !ids.includes(id)))
    notify(`All categories ${checked ? 'selected' : 'deselected'}`, 'info')
  }
  const removeRuleConfiguration = (id: CategoryId) => {
    if (!window.confirm('Are you sure you want to clear the configuration for this rule?')) return
    const next = { ...configs }
    delete next[id]
    setConfigs(next)
    if (!RULE_CATEGORIES.find((c) => c.id === id)?.required) setSelected(selected.filter((x) => x !== id))
    notify('Rule configuration cleared', 'info')
  }

  const validate = (sameCode: Rule | null): FormError[] => {
    const errs: FormError[] = []
    const c = carrier.trim()
    const code = ruleCode.trim()
    if (!c) errs.push({ field: 'carrier', message: 'Required' })
    else if (!/^[A-Za-z0-9]{2}$/.test(c)) errs.push({ field: 'carrier', message: 'Use the 2-character airline code, e.g. BS' })
    if (!code) errs.push({ field: 'rule_code', message: 'Required' })
    else if (!/^[A-Za-z0-9_-]{2,20}$/.test(code)) errs.push({ field: 'rule_code', message: 'Use 2-20 letters, numbers, "-" or "_"' })
    else if (sameCode && sameCode.configured && (!rule || sameCode.id !== rule.id)) errs.push({ field: 'rule_code', message: `${code} already exists. Edit it from List of Rules or use another code` })
    if (name.trim().length > 60) errs.push({ field: 'rule_name', message: 'Keep it to 60 characters or fewer' })
    if (selected.length === 0) errs.push({ field: 'categoriesGrid', label: 'Fare Rule Categories', message: 'Select at least one category' })
    for (const cat of missingRequired) errs.push({ field: 'categoriesGrid', label: cat.name, message: 'Required category - select it and click the cog icon to configure' })
    return errs
  }

  const showErrors = (errs: FormError[]) => {
    setErrors(errs)
    if (errs.length) setTimeout(() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  /** next = 'list': back to List of Rules; 'fareClass': straight on to Create New Fare Class with this rule selected. */
  const saveAllRules = async (next: 'list' | 'fareClass' = 'list') => {
    if (saving) return
    const code = ruleCode.trim()
    let sameCode: Rule | null = null
    try {
      sameCode = /^[A-Za-z0-9_-]{2,20}$/.test(code) ? await rulesApi.byCode(code) : null
    } catch (e) {
      notify((e as Error).message, 'error')
      return
    }
    const errs = validate(sameCode)
    showErrors(errs)
    if (errs.length) {
      notify(`Please fix ${errs.length} field${errs.length > 1 ? 's' : ''} highlighted in red`, 'error')
      return
    }
    const categories: Partial<Record<CategoryId, Cfg>> = {}
    for (const c of RULE_CATEGORIES) if (selected.includes(c.id) && configs[c.id]) categories[c.id] = configs[c.id]
    const body: RuleInput = { code, carrier: carrier.trim(), name: name.trim() || code, description: description.trim(), fareType, ruleType, priority,
      categories, status: status === 'active' ? 'ACTIVE' : 'INACTIVE' }
    // A code typed on Create New Fare Class is already listed as "Not Configured" and gets updated here.
    const targetId = rule ? rule.id : sameCode ? sameCode.id : null
    const isNew = !rule && !(sameCode && !sameCode.configured)
    setSaving(true)
    try {
      const saved = targetId !== null ? await rulesApi.update(targetId, body) : await rulesApi.create(body)
      qc.invalidateQueries({ queryKey: ['/rules'] })
      qc.invalidateQueries({ queryKey: ['/fare-classes'] })
      await qc.refetchQueries({ queryKey: ['/rules'] })
      if (next === 'fareClass') {
        notify(`Rule ${saved.code} saved. Opening Create Fare Class...`, 'success')
        setTimeout(() => navigate(designHref('CreateNewFareClass', { ruleCode: saved.code })), 1200)
      } else {
        notify(`All rules saved successfully for ${body.carrier}/${code}`, 'success')
        setTimeout(() => navigate(designHref('ListOfRules', { [isNew ? 'created' : 'updated']: saved.id })), 1200)
      }
    } catch (e) {
      setSaving(false)
      const fe = e instanceof ApiError ? e.body?.errors : undefined
      if (fe) {
        const mapped: FormError[] = Object.entries(fe).map(([key, message]) => {
          if (API_FIELD[key]) return { field: API_FIELD[key], message }
          const m = key.match(/^categories\.([a-z_]+)(?:\.(.*))?$/)
          return m ? { field: `categories.${m[1]}`, label: catName(m[1]), message: m[2] ? `${message} (${m[2]})` : message }
            : { field: 'categoriesGrid', label: key, message }
        })
        showErrors(mapped)
        notify(`Please fix ${mapped.length} field${mapped.length > 1 ? 's' : ''} highlighted in red`, 'error')
      } else {
        notify((e as Error).message, 'error')
      }
    }
  }

  const fieldError = (id: string) => errors.find((e) => e.field === id)
  const clearFieldError = (id: string) => setErrors((es) => es.filter((e) => e.field !== id))
  const scrollTo = (field: string) => {
    const target = document.getElementById(field.startsWith('categories.') ? `card_${field.slice(11)}` : field) ?? document.getElementById('categoriesGrid')
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (target && 'focus' in target) (target as HTMLElement).focus()
  }

  const basicInput = (id: string, value: string, onChange: (v: string) => void, extra: Record<string, string> = {}) => (
    <input type="text" id={id} value={value} className={fieldError(id) ? 'error' : undefined} {...extra}
      onChange={(e) => { onChange(e.target.value); clearFieldError(id) }} />
  )
  const errorMessage = (id: string) => {
    const err = fieldError(id)
    return <div className="error_message" id={BASIC_FIELDS[id].errorId} style={{ display: err ? 'block' : 'none' }}>{err ? err.message : ''}</div>
  }

  const modalDef = RULE_CATEGORIES.find((c) => c.id === modalCat)

  return (
    <>
      <div className="page_header">
        <h1 className="page_title" id="ruleFormPageTitle">{title}</h1>
        <button className="btn_blue" onClick={() => {
          // Leaving here does not save: say so when something has been entered, so a rule is not lost by mistake
          const unsaved = !isView && !saving && (selected.length > 0 || (!rule && ruleCode.trim() !== ''))
          if (unsaved && !window.confirm('This rule has not been saved, so it will not appear in the Rule Code list on Create Fare Class.\n\nUse "Save & Create Fare Class" to save it first.\n\nLeave without saving?')) return
          navigate(designHref('CreateNewFareClass', rule?.configured ? { ruleCode: rule.code } : {}))
        }}>
          <span className="mdi mdi-arrow-right"></span>
          Go to Create Fare Class
        </button>
      </div>

      <div className={`form_error_summary${errors.length ? ' active' : ''}`} id="formErrorSummary" role="alert" ref={summaryRef}>
        {errors.length > 0 && (
          <>
            <div className="form_error_summary_title">
              <span className="mdi mdi-alert-circle"></span>
              {errors.length} field{errors.length > 1 ? 's need' : ' needs'} fixing before the rule can be saved:
            </div>
            <ul>
              {errors.map((e, i) => (
                <li key={i}><a data-target={e.field} onClick={() => scrollTo(e.field)}>{e.label || BASIC_FIELDS[e.field]?.label || e.field}</a>: {e.message}</li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="basic_info_section">
        <div className="section_title">
          <span className="mdi mdi-information-outline"></span>
          Basic Information
        </div>
        <div className="input_row">
          <div className="input_group">
            <label>Carrier <span className="required">*</span></label>
            {basicInput('carrier', carrier, setCarrier)}
            {errorMessage('carrier')}
          </div>
          <div className="input_group">
            <label>Rule Code <span className="required">*</span></label>
            {basicInput('rule_code', ruleCode, setRuleCode)}
            {errorMessage('rule_code')}
          </div>
          <div className="input_group">
            <label>Rule Description</label>
            <input type="text" id="rule_description" placeholder="Enter rule description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <div className="input_row">
          <div className="input_group">
            <label>Rule Name</label>
            {basicInput('rule_name', name, setName, { placeholder: 'e.g. Economy Flex Rules (defaults to the rule code)' })}
            {errorMessage('rule_name')}
          </div>
          <div className="input_group">
            <label>Fare Type</label>
            <select id="rule_fare_type" value={fareType} onChange={(e) => setFareType(e.target.value)}>
              {FARE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="input_group">
            <label>Rule Type / Priority / Status</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <select id="rule_type" title="Rule Type" value={ruleType} onChange={(e) => setRuleType(e.target.value)}>
                {RULE_TYPES_FORM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <select id="rule_priority" title="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select id="rule_status" title="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="rules_card">
        <div className="rules_controls">
          <div className="controls_left">
            <input type="text" className="search_box" id="categorySearch" placeholder="Search categories..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <button className={`filter_button${requiredOnly ? ' active' : ''}`} id="filterButton" onClick={() => setRequiredOnly(!requiredOnly)}>
              {requiredOnly ? <><span className="mdi mdi-filter"></span> Show All</> : <><span className="mdi mdi-filter-outline"></span> Filter</>}
            </button>
          </div>
          <div className="controls_right">
            <div className="header_select_all">
              <label className="header_select_label">
                <input type="checkbox" className="header_select_checkbox" id="headerSelectAll" ref={selectAllRef}
                  checked={filteredCategories.length > 0 && visibleSelected === filteredCategories.length} onChange={(e) => toggleAll(e.target.checked)} />
                Select All
              </label>
              {isView ? (
                <button className="btn_green" id="saveAllRulesBtn" onClick={() => navigate(designHref('CreateRules', { ruleId: rule!.id, edit: 'true' }))}>
                  <span className="mdi mdi-pencil"></span> Edit Rule
                </button>
              ) : (
                <>
                  <button className="btn_green" id="saveAllRulesBtn" onClick={() => saveAllRules('list')} disabled={saving} title="Save this rule and go to List of Rules">
                    <span className="mdi mdi-content-save"></span>
                    Save Rule
                  </button>
                  <button className="btn_blue" id="saveAndCreateFareClassBtn" onClick={() => saveAllRules('fareClass')} disabled={saving}
                    title="Save this rule, then create fare classes that use it">
                    <span className="mdi mdi-content-save-move"></span>
                    Save &amp; Create Fare Class
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="section_title">
          <span className="mdi mdi-format-list-bulleted"></span>
          Fare Rule Categories
        </div>

        <div className="categories_grid" id="categoriesGrid">
          {filteredCategories.map((c) => {
            const isSelected = selected.includes(c.id)
            const cfg = configs[c.id]
            const items = cfg ? summaryItems(c.id, cfg) : []
            return (
              <div key={c.id} id={`card_${c.id}`} data-id={c.id} className={`category_card ${c.required ? 'required' : ''} ${isSelected ? 'selected' : ''} ${cfg ? 'completed' : ''}`}
                onClick={(e) => {
                  const t = e.target as HTMLElement
                  if (!t.closest('.checkbox_container') && !t.closest('.btn_icon.delete')) toggleRuleCard(c.id, !isSelected)
                }}>
                {c.required && <div className="required_badge">Required</div>}
                <div className="card_header">
                  <div className="card_left">
                    <div className="category_icon" style={{ background: ICON_COLORS[c.id] }}>
                      <span className={`mdi ${c.icon}`}></span>
                    </div>
                    <div className="card_title">
                      <div className="category_name">{c.name}</div>
                      <div className="category_description">{c.description}</div>
                    </div>
                  </div>
                  <div className="card_checkbox">
                    <label className="checkbox_container">
                      <input type="checkbox" checked={isSelected} onChange={(e) => { e.stopPropagation(); toggleRuleCard(c.id, e.target.checked) }} />
                      <span className="checkmark"></span>
                    </label>
                  </div>
                </div>

                {cfg ? (
                  <div className="configured_summary">
                    <div className="summary_title">Configured Data</div>
                    <div className="summary_content">
                      {(items.length ? items : [['Status:', 'Configured'] as [string, string]]).map(([l, v]) => (
                        <div className="summary_item" key={l}>
                          <span className="summary_label">{l}</span>
                          <span className="summary_value">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="configured_summary"><div className="summary_title">Not Configured</div><div className="summary_content">Click the cog icon to configure this rule</div></div>
                )}

                <div className="card_footer">
                  <div className="category_status">
                    {cfg ? <><span className="mdi mdi-check-circle"></span> Configured</>
                      : c.required ? <><span className="mdi mdi-alert-circle"></span> Required</> : <><span className="mdi mdi-information"></span> Optional</>}
                  </div>
                  <div className="card_actions">
                    <button className="btn_icon edit" title="Configure" onClick={(e) => { e.stopPropagation(); openRuleForm(c.id) }}>
                      <span className="mdi mdi-cog"></span>
                    </button>
                    {cfg && (
                      <button className="btn_icon delete" title="Clear Configuration" onClick={(e) => { e.stopPropagation(); removeRuleConfiguration(c.id) }}>
                        <span className="mdi mdi-delete"></span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className={`warning_message${missingRequired.length ? ' active' : ''}`} id="warning_message">
          <div className="warning_title">
            <span className="mdi mdi-alert-circle-outline"></span>
            Required Categories Missing
          </div>
          <div className="warning_text">
            The following required categories must be configured: <span id="missing_categories_list">{missingRequired.map((c) => c.name).join(', ')}</span>
          </div>
        </div>

        <div className="empty_state" id="noSelectionSection" style={{ display: selected.length === 0 ? 'block' : 'none' }}>
          <span className="mdi mdi-format-list-checks"></span>
          <h3>No Categories Selected</h3>
          <p>Select fare rule categories from the list above to manage them here.</p>
          <p style={{ marginTop: 10, color: '#64748b', fontSize: 13 }}>Check the box on any category card to select it and click the cog icon to configure</p>
        </div>
      </div>

      <div className={`rule_form_modal${modalCat ? ' active' : ''}`} id="ruleFormModal">
        <div className="rule_form_container">
          <div className="rule_form_header">
            <div className="rule_form_title" id="ruleFormTitle">
              {modalDef ? <><span className={`mdi ${modalDef.icon}`}></span> Configure {modalDef.name}</> : <><span className="mdi mdi-edit"></span> Configure Rule</>}
            </div>
            <button className="rule_form_close" onClick={closeRuleForm}>
              <span className="mdi mdi-close"></span>
            </button>
          </div>
          <div className="rule_form_content" id="ruleFormContent">
            {modalCat && <CategoryForm cat={modalCat} draft={draft} setDraft={setDraft} currencies={ccyQ.data ?? []} pos={posOptions} />}
          </div>
          <div className="rule_form_actions">
            <button className="filter_button" onClick={closeRuleForm}>
              <span className="mdi mdi-close"></span>
              Cancel
            </button>
            <button className="btn_green" onClick={saveRuleForm}>
              <span className="mdi mdi-content-save"></span>
              Save Rule
            </button>
          </div>
        </div>
      </div>

      {note && <div key={note.key} className={`notification ${note.type}`} id="notification" style={{ display: 'flex' }}>{note.message}</div>}
    </>
  )
}
