/**
 * Time Limit Management (pricing_design_v3/TimeLimitManagement.html).
 *
 * "Edit Time Limit": rules (FROM/UNIT/TO/UNIT/AFTER BOOKING/BEFORE FLIGHT/STATUS) saved for every Fare Basis × PRBD
 * combination of the selection and the Distribution Channel (PUT /time-limit-templates/assignments). The engine uses them
 * for the ticketing time limit of matching fare components. "Templates": /time-limit-templates.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/api/client'
import { fareClasses, timeLimitTemplates } from '@/api/resources'
import { useReference } from '@/api/inventory'

type Unit = 'Days' | 'Hours' | 'Minutes'
interface Rule {
  id: number
  from: string
  from_unit: Unit
  to: string
  to_unit: Unit
  after_booking: string
  before_flight: string
  status: 'active' | 'inactive'
}
interface ApiRule {
  from: string
  fromUnit: Unit
  to: string
  toUnit: Unit
  afterBooking: string
  beforeFlight: string
  status: 'active' | 'inactive'
}
interface Band {
  fromMinutes: number
  toMinutes: number
  afterBookingMinutes: number
  beforeFlightMinutes: number
  status?: string
}
interface Template {
  id: number
  code: string
  name: string
  description: string
  bands: Record<string, Band[]>
  rules: ApiRule[] | null
  channel: string | null
  status: string
  rulesCount: number
  updatedAt: string
}
interface Assignment {
  id: number
  fareBasis: string
  prbd: string
  channel: string
  rules: ApiRule[]
  templateCode: string | null
}
interface Option {
  id: string
  name: string
}
type MultiType = 'fare_basis' | 'prbd'
type Note = { id: number; message: string; type: 'success' | 'info' }

/** The design's sample rows are the editor's default rows. */
const DEFAULT_RULES: Omit<Rule, 'id'>[] = [
  { from: '1000', from_unit: 'Days', to: '30', to_unit: 'Days', after_booking: '24 Hours', before_flight: '48 Hours', status: 'active' },
  { from: '30', from_unit: 'Days', to: '14', to_unit: 'Days', after_booking: '12 Hours', before_flight: '24 Hours', status: 'active' },
  { from: '14', from_unit: 'Days', to: '7', to_unit: 'Days', after_booking: '6 Hours', before_flight: '12 Hours', status: 'active' },
  { from: '7', from_unit: 'Days', to: '3', to_unit: 'Days', after_booking: '3 Hours', before_flight: '6 Hours', status: 'inactive' },
  { from: '3', from_unit: 'Days', to: '0', to_unit: 'Days', after_booking: '1 Hour', before_flight: '3 Hours', status: 'active' },
]
const UNITS: Unit[] = ['Days', 'Hours', 'Minutes']
const BAND_CHANNEL: Record<string, string> = { backoffice: 'backOffice', frontoffice: 'frontOffice', extranet: 'extranetAgency', gds: 'gds' }

let nextRuleId = 1
const withIds = (rows: Omit<Rule, 'id'>[]): Rule[] => rows.map((r) => ({ ...r, id: nextRuleId++ }))
const fromApi = (rows: ApiRule[]): Rule[] =>
  withIds(rows.map((r) => ({ from: r.from, from_unit: r.fromUnit, to: r.to, to_unit: r.toUnit, after_booking: r.afterBooking, before_flight: r.beforeFlight, status: r.status })))
const toApi = (rows: Rule[]): ApiRule[] =>
  rows.map((r) => ({ from: r.from, fromUnit: r.from_unit, to: r.to, toUnit: r.to_unit, afterBooking: r.after_booking, beforeFlight: r.before_flight, status: r.status }))

function valueUnit(minutes: number): [string, Unit] {
  if (minutes % 1440 === 0) return [String(minutes / 1440), 'Days']
  if (minutes % 60 === 0) return [String(minutes / 60), 'Hours']
  return [String(minutes), 'Minutes']
}
function durationText(minutes: number): string {
  const [v, u] = valueUnit(minutes)
  const unit = u === 'Days' && minutes === 0 ? 'Hours' : u
  return `${v} ${v === '1' ? unit.slice(0, -1) : unit}`
}

/** Template → editor rows: its screen rows, or its bands for the selected channel (first channel with bands for "All"). */
function templateRules(t: Template, channel: string): Rule[] {
  if (t.rules) return fromApi(t.rules)
  const order = channel in BAND_CHANNEL ? [BAND_CHANNEL[channel]] : ['backOffice', 'frontOffice', 'extranetAgency', 'gds']
  const bands = order.map((c) => t.bands?.[c] ?? []).find((b) => b.length) ?? []
  return withIds(
    bands.map((b) => {
      const [f, fu] = valueUnit(b.fromMinutes)
      const [to, tu] = valueUnit(b.toMinutes)
      return { from: f, from_unit: fu, to, to_unit: tu, after_booking: durationText(b.afterBookingMinutes), before_flight: durationText(b.beforeFlightMinutes), status: b.status === 'inactive' ? 'inactive' : 'active' }
    }),
  )
}

const apiErrors = (e: unknown): string => {
  if (e instanceof ApiError && e.body?.errors) return Object.values(e.body.errors).join('\n')
  return (e as Error).message
}

function templateCode(name: string, taken: string[]): string {
  const base = name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 17) || 'TPL'
  let code = base
  for (let n = 2; taken.includes(code); n++) code = `${base}_${n}`.slice(0, 20)
  return code
}

export function TimeLimitManagementPage() {
  const qc = useQueryClient()
  const { data: fcPage } = fareClasses.useAll()
  const { data: reference } = useReference()
  const { data: tplPage } = timeLimitTemplates.useAll()
  const saveTemplate = timeLimitTemplates.useSave()
  const removeTemplate = timeLimitTemplates.useRemove()

  const fareBasisOptions: Option[] = useMemo(
    () =>
      (fcPage?.items ?? [])
        .slice()
        .sort((a, b) => a.rbdCode.localeCompare(b.rbdCode) || a.code.localeCompare(b.code))
        .map((f) => ({ id: f.code, name: `${f.name.startsWith(`${f.rbdCode} - `) ? f.name : `${f.rbdCode} - ${f.name}`} | ${f.code}` })),
    [fcPage],
  )
  const prbdOptions: Option[] = useMemo(
    () =>
      (reference?.rbds ?? [])
        .filter((r) => r.status === 'active')
        .slice()
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((r) => ({ id: r.code, name: `${r.code} - ${r.name}` })),
    [reference],
  )
  const templates = (tplPage?.items ?? []) as unknown as Template[]

  const [tab, setTab] = useState<'edit' | 'templates'>('edit')
  const [selFB, setSelFB] = useState<string[]>([])
  const [selPRBD, setSelPRBD] = useState<string[]>([])
  const [channel, setChannel] = useState('all')
  const [open, setOpen] = useState<MultiType | null>(null)
  const [rules, setRules] = useState<Rule[]>(() => withIds(DEFAULT_RULES))
  const [loadedTemplate, setLoadedTemplate] = useState<string | null>(null)
  const [selectedTemplate, setSelectedTemplate] = useState<number | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const fbRef = useRef<HTMLDivElement>(null)
  const prbdRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const t = event.target as Node
      setOpen((o) => {
        if (o === 'fare_basis' && fbRef.current && !fbRef.current.contains(t)) return null
        if (o === 'prbd' && prbdRef.current && !prbdRef.current.contains(t)) return null
        return o
      })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  const showNotification = (message: string, type: Note['type']) => {
    const id = Date.now() + Math.random()
    setNotes((n) => [...n, { id, message, type }])
    setTimeout(() => setNotes((n) => n.filter((x) => x.id !== id)), 4300)
  }

  const optionsOf = (type: MultiType) => (type === 'fare_basis' ? fareBasisOptions : prbdOptions)
  const selOf = (type: MultiType) => (type === 'fare_basis' ? selFB : selPRBD)
  const setSelOf = (type: MultiType) => (type === 'fare_basis' ? setSelFB : setSelPRBD)
  const selectedFB = fareBasisOptions.filter((o) => selFB.includes(o.id))
  const selectedPRBD = prbdOptions.filter((o) => selPRBD.includes(o.id))

  const toggleSelection = (type: MultiType, id: string) => setSelOf(type)((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const toggleSelectAll = (type: MultiType, checked: boolean) => setSelOf(type)(checked ? optionsOf(type).map((o) => o.id) : [])
  const removeSelectedItem = (type: MultiType, id: string) => setSelOf(type)((s) => s.filter((x) => x !== id))

  const updateRule = (id: number, field: keyof Rule, value: string) => setRules((rs) => rs.map((r) => (r.id === id ? { ...r, [field]: value } : r)))
  const addNewRule = () =>
    setRules((rs) => [...rs, ...withIds([{ from: '', from_unit: 'Days', to: '', to_unit: 'Days', after_booking: '', before_flight: '', status: 'active' }])])
  const editRule = (id: number) => {
    const rule = rules.find((r) => r.id === id)
    if (rule) alert(`Editing Rule ID: ${rules.indexOf(rule) + 1}\nFrom: ${rule.from} ${rule.from_unit}\nTo: ${rule.to} ${rule.to_unit}`)
  }
  const deleteRule = (id: number) => {
    if (confirm('Are you sure you want to delete this rule?')) {
      setRules((rs) => rs.filter((r) => r.id !== id))
      showNotification('Rule deleted successfully', 'success')
    }
  }
  const clearAllRules = () => {
    if (confirm('Are you sure you want to clear all rules?')) setRules([])
  }

  const saveTimeLimitRules = async () => {
    if (selectedFB.length === 0 && selectedPRBD.length === 0) {
      alert('Please select at least one Fare Basis or PRBD before saving rules.')
      return
    }
    let errors = ''
    rules.forEach((r, i) => {
      if (!r.from || !r.to) errors += `Rule ${i + 1}: From and To values are required\n`
    })
    if (errors) {
      alert('Please fix the following errors:\n\n' + errors)
      return
    }
    let summary = 'SAVING TIME LIMIT RULES\n\n=== SELECTION SUMMARY ===\n\n'
    if (selectedFB.length > 0) {
      summary += `FARE BASIS (${selectedFB.length}):\n`
      selectedFB.forEach((fb) => (summary += `  • ${fb.name}\n`))
      summary += '\n'
    }
    if (selectedPRBD.length > 0) {
      summary += `PRBD (${selectedPRBD.length}):\n`
      selectedPRBD.forEach((p) => (summary += `  • ${p.name}\n`))
      summary += '\n'
    }
    summary += `=== RULES TO SAVE ===\nTotal Rules: ${rules.length}\n`
    if (!confirm(`${summary}\nClick OK to save these rules.`)) return
    try {
      await api.put('/time-limit-templates/assignments', {
        fareBases: selectedFB.map((o) => o.id),
        prbds: selectedPRBD.map((o) => o.id),
        channel,
        rules: toApi(rules),
        templateCode: loadedTemplate,
      })
      qc.invalidateQueries({ queryKey: ['history'] })
      showNotification('Time limit rules saved successfully!', 'success')
    } catch (e) {
      alert('Please fix the following errors:\n\n' + apiErrors(e))
    }
  }

  const loadTemplate = async () => {
    if (selectedFB.length === 0 && selectedPRBD.length === 0) {
      alert('Please select at least one Fare Basis or PRBD before loading a template.')
      return
    }
    showNotification(`Loading template for ${selectedFB.length} Fare Basis and ${selectedPRBD.length} PRBD selections.`, 'info')
    try {
      const res = await api.get<{ items: Assignment[] }>('/time-limit-templates/assignments', {
        fareBases: selectedFB.map((o) => o.id).join(','),
        prbds: selectedPRBD.map((o) => o.id).join(','),
        channel,
      })
      const first = res.items.find((a) => a.rules.length)
      if (!first) {
        showNotification('No saved time limit rules for this selection', 'info')
        return
      }
      setRules(fromApi(first.rules))
      setLoadedTemplate(first.templateCode)
      showNotification(`${first.rules.length} saved time limit rules loaded`, 'success')
    } catch (e) {
      alert(apiErrors(e))
    }
  }

  const showNewTimeLimitRule = () => {
    if (selectedFB.length === 0 && selectedPRBD.length === 0) {
      alert('Please select at least one Fare Basis or PRBD before creating a new rule.')
      return
    }
    alert(`Creating new time limit rule for ${selectedFB.length} Fare Basis and ${selectedPRBD.length} PRBD selections.`)
    setTab('edit')
    addNewRule()
  }

  // ---- templates ----
  const createNewTemplate = async () => {
    if (rules.length === 0) {
      alert('Add at least one rule in Edit Time Limit before creating a template.')
      return
    }
    const name = prompt('Template Name:')?.trim()
    if (!name) return
    const description = prompt('Description:')?.trim() ?? ''
    try {
      const t = await saveTemplate.mutateAsync({
        input: { code: templateCode(name, templates.map((x) => x.code)), name, description, rules: toApi(rules), channel } as never,
      })
      setSelectedTemplate((t as unknown as Template).id)
      showNotification('Template created successfully', 'success')
    } catch (e) {
      alert('Please fix the following errors:\n\n' + apiErrors(e))
    }
  }
  const viewTemplate = (id: number) => {
    const t = templates.find((x) => x.id === id)
    if (t) alert(`Viewing Template: ${t.name}\nDescription: ${t.description}\nRules Count: ${t.rulesCount}`)
  }
  const editTemplate = async (id: number) => {
    const t = templates.find((x) => x.id === id)
    if (!t) return
    const name = prompt(`Editing Template: ${t.name}\n\nTemplate Name:`, t.name)?.trim()
    if (!name) return
    const description = prompt('Description:', t.description)
    if (description === null) return
    const replace = rules.length > 0 && confirm(`Replace the rules of "${name}" with the ${rules.length} rules of the Edit Time Limit table?`)
    const body = replace
      ? { rules: toApi(rules), channel }
      : t.rules
        ? { rules: t.rules, channel: t.channel ?? 'all' }
        : { bands: t.bands }
    try {
      await saveTemplate.mutateAsync({ id: t.id, input: { code: t.code, name, description: description.trim(), status: t.status, ...body } as never })
      showNotification('Template updated successfully', 'success')
    } catch (e) {
      alert('Please fix the following errors:\n\n' + apiErrors(e))
    }
  }
  const deleteTemplate = async (id: number) => {
    if (!confirm('Are you sure you want to delete this template?')) return
    try {
      await removeTemplate.mutateAsync(id)
      if (selectedTemplate === id) setSelectedTemplate(null)
      showNotification('Template deleted successfully', 'success')
    } catch (e) {
      alert(apiErrors(e))
    }
  }
  const loadSelectedTemplate = () => {
    const t = templates.find((x) => x.id === selectedTemplate)
    if (!t) {
      alert('Please select a template in the list first.')
      return
    }
    setRules(templateRules(t, channel))
    setLoadedTemplate(t.code)
    setTab('edit')
    showNotification(`Template "${t.name}" loaded`, 'success')
  }

  const dropdownLabel = (type: MultiType) => {
    const label = type === 'fare_basis' ? 'Fare Basis' : 'PRBD'
    const count = selOf(type).length
    const total = optionsOf(type).length
    return count === 0 ? `Select ${label}...` : count === total ? `All ${label} selected` : `${count} ${label} selected`
  }

  const multiSelect = (type: MultiType) => {
    const opts = optionsOf(type)
    const sel = selOf(type)
    const prefix = type === 'fare_basis' ? 'fb' : 'prbd'
    return (
      <div className="multi_select_container" id={`${type}_container`} ref={type === 'fare_basis' ? fbRef : prbdRef}>
        <div className="multi_select_dropdown" onClick={() => setOpen((o) => (o === type ? null : type))}>
          <span id={`${type}_display`} style={{ color: sel.length === 0 ? '#64748b' : '#1a5276' }}>
            {dropdownLabel(type)}
          </span>
          <span className="mdi mdi-chevron-down"></span>
        </div>
        <div className="multi_select_options" id={`${type}_options`} style={open === type ? { display: 'block', zIndex: 1001 } : { display: 'none' }}>
          <div className="multi_select_option" style={{ background: '#f1f5f9', fontWeight: 600 }}>
            <input type="checkbox" id={`select_all_${type}`} checked={opts.length > 0 && sel.length === opts.length} onChange={(e) => toggleSelectAll(type, e.target.checked)} />
            <label htmlFor={`select_all_${type}`} style={{ cursor: 'pointer' }}>
              {type === 'fare_basis' ? 'Select All Fare Basis' : 'Select All PRBD'}
            </label>
          </div>
          {opts.map((opt) => (
            <div className="multi_select_option" key={opt.id}>
              <input type="checkbox" id={`${prefix}_${opt.id}`} checked={sel.includes(opt.id)} onChange={() => toggleSelection(type, opt.id)} />
              <label htmlFor={`${prefix}_${opt.id}`} style={{ cursor: 'pointer' }}>
                {opt.name}
              </label>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const selectedItems = (type: MultiType) => {
    const selected = optionsOf(type).filter((o) => selOf(type).includes(o.id))
    if (selected.length === 0) return <div style={{ color: '#64748b', fontSize: 12, padding: '4px 8px' }}>No items selected</div>
    return selected.map((o) => (
      <div className="selected_item" key={o.id}>
        {o.name}
        <span className="mdi mdi-close remove_item" onClick={() => removeSelectedItem(type, o.id)} title="Remove"></span>
      </div>
    ))
  }

  const summaryGroup = (type: MultiType, items: Option[]) => (
    <div style={type === 'fare_basis' ? { marginBottom: 10 } : undefined}>
      <div style={{ fontSize: 11, color: '#1a5276', fontWeight: 700, marginBottom: 6 }}>
        {type === 'fare_basis' ? 'Fare Basis' : 'PRBD'} ({items.length} selected):
      </div>
      {items.map((o) => (
        <div className="selected_item" style={{ marginBottom: 4 }} key={o.id}>
          {o.name}
          <span className="mdi mdi-close remove_item" onClick={() => removeSelectedItem(type, o.id)} title="Remove"></span>
        </div>
      ))}
    </div>
  )

  const unitSelect = (rule: Rule, field: 'from_unit' | 'to_unit') => (
    <select className="time_select" value={rule[field]} onChange={(e) => updateRule(rule.id, field, e.target.value)} style={{ width: 90 }}>
      {UNITS.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
    </select>
  )

  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Time Limit Management</h1>
        <button className="create_button" onClick={showNewTimeLimitRule}>
          <span className="mdi mdi-plus"></span>
          Create New Rule
        </button>
      </div>

      {/* ===== TABS ===== */}
      <div className="tab_container" style={{ background: '#f8fafc', borderRadius: '10px 10px 0 0', border: '1px solid #e2e8f0', borderBottom: 'none', marginBottom: 0 }}>
        <button className={`tab_button${tab === 'edit' ? ' active' : ''}`} onClick={() => setTab('edit')}>
          <span className="mdi mdi-pencil-box-outline"></span>
          Edit Time Limit
        </button>
        <button className={`tab_button${tab === 'templates' ? ' active' : ''}`} onClick={() => setTab('templates')}>
          <span className="mdi mdi-file-multiple-outline"></span>
          Templates
        </button>
      </div>

      {/* ===== EDIT TAB ===== */}
      <div id="edit_tab" style={{ display: tab === 'edit' ? 'block' : 'none' }}>
        <div className="search_card" style={{ borderRadius: '0 10px 10px 10px', borderTop: 'none' }}>
          <div className="search_section_title">
            <span className="mdi mdi-filter-variant"></span>
            Select Fare Class &amp; PRBD
            <span className="search_section_subtitle">Apply rules to selected combinations</span>
          </div>
          <div className="form_row">
            <div className="form_group">
              <label className="form_label">Fare Basis (Multiple Selection)</label>
              {multiSelect('fare_basis')}
              <div className="selected_items_container">
                <span className="selected_items_label">Selected Fare Basis:</span>
                <div className="selected_items" id="selected_fare_basis_items">
                  {selectedItems('fare_basis')}
                </div>
              </div>
            </div>

            <div className="form_group">
              <label className="form_label">PRBD (Multiple Selection)</label>
              {multiSelect('prbd')}
              <div className="selected_items_container">
                <span className="selected_items_label">Selected PRBD:</span>
                <div className="selected_items" id="selected_prbd_items">
                  {selectedItems('prbd')}
                </div>
              </div>
            </div>

            <div className="form_group">
              <label className="form_label">Distribution Channel</label>
              <select className="form_select" id="channel_select" value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="all">All Channels</option>
                <option value="backoffice">Back Office</option>
                <option value="frontoffice">Front Office</option>
                <option value="extranet">Extranet Agency</option>
                <option value="gds">GDS</option>
              </select>
            </div>
          </div>

          <div className="action_buttons_row">
            <button className="load_template_btn" onClick={loadTemplate}>
              <span className="mdi mdi-folder-open-outline"></span>
              Load Template
            </button>
          </div>

          <div className="selection_summary_card">
            <span className="selection_summary_title">Current Selection Summary:</span>
            <div className="selection_summary_items" id="selection_summary">
              {selectedFB.length === 0 && selectedPRBD.length === 0 ? (
                <div style={{ color: '#64748b', fontSize: 12, padding: '4px 8px' }}>No items selected. Please select Fare Basis and/or PRBD above.</div>
              ) : (
                <>
                  {selectedFB.length > 0 && summaryGroup('fare_basis', selectedFB)}
                  {selectedPRBD.length > 0 && summaryGroup('prbd', selectedPRBD)}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="rules_card">
          <div className="table_header_bar">
            <div>
              <div className="table_title">
                <span className="mdi mdi-clock-outline"></span>
                Time Limit Rules
              </div>
              <div className="table_subtitle">Rules apply to selected Fare Basis and PRBD combinations</div>
            </div>
          </div>
          <div className="rules_table_container">
            <table className="rules_table">
              <thead>
                <tr>
                  <th>FROM</th>
                  <th>UNIT</th>
                  <th>TO</th>
                  <th>UNIT</th>
                  <th>AFTER BOOKING</th>
                  <th>BEFORE FLIGHT</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody id="rules_table_body">
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>
                      <input type="text" className="time_input" value={rule.from} onChange={(e) => updateRule(rule.id, 'from', e.target.value)} style={{ width: 80 }} />
                    </td>
                    <td>{unitSelect(rule, 'from_unit')}</td>
                    <td>
                      <input type="text" className="time_input" value={rule.to} onChange={(e) => updateRule(rule.id, 'to', e.target.value)} style={{ width: 80 }} />
                    </td>
                    <td>{unitSelect(rule, 'to_unit')}</td>
                    <td>
                      <input type="text" className="time_input" value={rule.after_booking} onChange={(e) => updateRule(rule.id, 'after_booking', e.target.value)} style={{ width: 110 }} />
                    </td>
                    <td>
                      <input type="text" className="time_input" value={rule.before_flight} onChange={(e) => updateRule(rule.id, 'before_flight', e.target.value)} style={{ width: 110 }} />
                    </td>
                    <td>
                      <span className={`status_badge ${rule.status === 'active' ? 'status_active' : 'status_inactive'}`}>{rule.status.toUpperCase()}</span>
                    </td>
                    <td>
                      <i className="mdi mdi-pencil action_icon" onClick={() => editRule(rule.id)} title="Edit"></i>
                      <i className="mdi mdi-delete action_icon" onClick={() => deleteRule(rule.id)} title="Delete"></i>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table_footer">
            <button className="add_rule_btn" onClick={addNewRule}>
              <span className="mdi mdi-plus"></span>
              Add Rule
            </button>
            <button className="clear_btn" onClick={clearAllRules}>
              <span className="mdi mdi-close-circle-outline"></span>
              Clear All
            </button>
            <div className="spacer"></div>
            <button className="save_btn" onClick={saveTimeLimitRules}>
              <span className="mdi mdi-content-save-outline"></span>
              Save Rules
            </button>
          </div>
          <div className="pagination_bar">
            <span className="counter_text" id="rules_counter">
              Showing 1-{rules.length} of {rules.length} Time Limit Rules
            </span>
          </div>
        </div>
      </div>

      {/* ===== TEMPLATES TAB ===== */}
      <div id="templates_tab" style={{ display: tab === 'templates' ? 'block' : 'none' }}>
        <div className="rules_card">
          <div className="table_header_bar">
            <div className="table_title">
              <span className="mdi mdi-file-multiple-outline"></span>
              Time Limit Templates
            </div>
          </div>
          <div className="rules_table_container">
            <table className="rules_table">
              <thead>
                <tr>
                  <th>TEMPLATE NAME</th>
                  <th>DESCRIPTION</th>
                  <th>RULES COUNT</th>
                  <th>LAST UPDATED</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody id="templates_table_body">
                {templates.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTemplate(t.id)}
                    title="Click to select this template"
                    style={selectedTemplate === t.id ? { background: '#e0f2fe', cursor: 'pointer' } : { cursor: 'pointer' }}
                  >
                    <td>
                      <span className="template_name_link" onClick={() => viewTemplate(t.id)}>
                        {t.name}
                      </span>
                    </td>
                    <td>{t.description}</td>
                    <td style={{ textAlign: 'center' }}>{t.rulesCount}</td>
                    <td style={{ textAlign: 'center' }}>{t.updatedAt.slice(0, 10)}</td>
                    <td>
                      <i className="mdi mdi-eye action_icon" onClick={() => viewTemplate(t.id)} title="View"></i>
                      <i className="mdi mdi-pencil action_icon" onClick={() => editTemplate(t.id)} title="Edit"></i>
                      <i className="mdi mdi-delete action_icon" onClick={() => deleteTemplate(t.id)} title="Delete"></i>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table_footer">
            <button className="add_rule_btn" onClick={createNewTemplate}>
              <span className="mdi mdi-plus"></span>
              Create New Template
            </button>
            <button className="load_template_btn" onClick={loadSelectedTemplate}>
              <span className="mdi mdi-folder-download-outline"></span>
              Load Selected Template
            </button>
          </div>
        </div>
      </div>

      {notes.map((n, i) => (
        <div
          key={n.id}
          style={{
            position: 'fixed',
            top: 80 + i * 56,
            right: 20,
            background: n.type === 'success' ? '#dcfce7' : '#dbeafe',
            border: `1px solid ${n.type === 'success' ? '#86efac' : '#93c5fd'}`,
            color: n.type === 'success' ? '#22543d' : '#1e3a8a',
            padding: '12px 20px',
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 500,
            zIndex: 1002,
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
            animation: 'dz-TimeLimitManagement-slideIn 0.3s ease',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span className={`mdi ${n.type === 'success' ? 'mdi-check-circle' : 'mdi-information'}`}></span> {n.message}
        </div>
      ))}
    </>
  )
}
