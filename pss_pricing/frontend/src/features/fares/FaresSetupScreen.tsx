import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { useReference } from '@/api/inventory'
import { designHref } from '@/design/shell'
import { errorText, fareApi, fareClassShortName, fromDesignPax, toDesignPax, useCurrencies, useFareClasses, useSeasons, type Fare, type GridRowIn } from './api'
import { SalesCheckModal } from './SalesCheck'

/** One grid row, as FaresSetup.html keeps it (strings as typed). `id` = the stored fare; season fields are kept for the overlap check. */
let toastSeq = 0
interface Row {
  key: number
  id?: number
  pickFareClass?: boolean
  fareClassId: string
  fareClassName: string
  fareClassCode: string
  seasonStart: string | null
  seasonEnd: string | null
  seasonName: string | null
  leg: string
  currency: string
  passengerType: string
  ow: string
  rt: string
  yq: string
  yr: string
  weightAllowance: string
  excessPerKg: string
  gdsOW: string
  gdsRT: string
  gdsYQ: string
  gdsYR: string
  effectiveDate: string
  discontinueDate: string
}
type FieldKey = 'ow' | 'rt' | 'yq' | 'yr' | 'weightAllowance' | 'excessPerKg' | 'gdsOW' | 'gdsRT' | 'gdsYQ' | 'gdsYR'
interface FcInfo {
  id: string
  name: string
  fareClassCode: string
  fareSetupDone: boolean
}
interface CellError {
  idx: number
  cls: string
  label: string
  rowLabel: string
  message: string
}

// Numeric columns: input class -> column label -> row key
const NUMERIC_FIELDS: [string, string, FieldKey][] = [
  ['ow-field', 'OW', 'ow'], ['rt-field', 'RT', 'rt'], ['yq-field', 'YQ', 'yq'], ['yr-field', 'YR', 'yr'],
  ['wt-field', 'Wt allow.', 'weightAllowance'], ['excess-field', 'Exc./Kg', 'excessPerKg'],
  ['gdsow-field', 'GDS OW', 'gdsOW'], ['gdsrt-field', 'GDS RT', 'gdsRT'], ['gdsyq-field', 'GDS YQ', 'gdsYQ'], ['gdsyr-field', 'GDS YR', 'gdsYR'],
]
const PLACEHOLDER: Record<FieldKey, string> = { ow: '0', rt: '0', yq: 'YQ', yr: 'YR', weightAllowance: 'kg', excessPerKg: 'exc', gdsOW: 'OW', gdsRT: 'RT', gdsYQ: 'YQ', gdsYR: 'YR' }
const PAX = ['AD', 'INF', 'CH']
/** Backend field (rows.<n>.<field>) -> grid cell class. */
const API_FIELD_CELL: Record<string, [string, string]> = {
  owAmount: ['ow-field', 'OW'], rtAmount: ['rt-field', 'RT'], yq: ['yq-field', 'YQ'], yr: ['yr-field', 'YR'], baggageAllowance: ['wt-field', 'Wt allow.'],
  excessPerKg: ['excess-field', 'Exc./Kg'], gdsOwAmount: ['gdsow-field', 'GDS OW'], gdsRtAmount: ['gdsrt-field', 'GDS RT'], gdsYq: ['gdsyq-field', 'GDS YQ'],
  gdsYr: ['gdsyr-field', 'GDS YR'], effectiveFrom: ['eff-date', 'Effective Date'], effectiveTo: ['disc-date', 'Discontinue Date'], currency: ['currency-select', 'Currency'],
  ptc: ['pax-select', 'Pax Type'], origin: ['leg-cell', 'Leg'], destination: ['leg-cell', 'Leg'], fareClassCode: ['leg-cell', 'Leg'], seasonCode: ['leg-cell', 'Leg'],
  id: ['leg-cell', 'Leg'], fareClassId: ['fc-select', 'Fare Class'],
}

let nextKey = 1
const formatNumber = (num: number) => num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
const numText = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))
const toNum = (v: string) => {
  const t = v.trim().replace(/[ ,]/g, '')
  return t === '' ? null : Number(t)
}

function isFilled(fare: Row) {
  return NUMERIC_FIELDS.some(([, , key]) => String(fare[key] || '').trim() !== '') || !!fare.effectiveDate || !!fare.discontinueDate
}

function legProblem(leg: string): string | null {
  if (!leg) return 'Required - select departure and destination airports'
  if (!/^[A-Z]{3}-[A-Z]{3}$/i.test(leg)) return 'Use two 3-letter airport codes, e.g. CCU-CGP'
  const [from, to] = leg.toUpperCase().split('-')
  if (from === to) return 'Departure and destination must be different'
  return null
}

const emptyAmounts = { ow: '', rt: '', yq: '', yr: '', weightAllowance: '', excessPerKg: '', gdsOW: '', gdsRT: '', gdsYQ: '', gdsYR: '', effectiveDate: '', discontinueDate: '' }

function blankFare(fc: FcInfo | null, leg: string, currency: string): Row {
  return {
    key: nextKey++, pickFareClass: !fc, fareClassId: fc?.id ?? '', fareClassName: fc?.name ?? '', fareClassCode: fc?.fareClassCode ?? '',
    seasonStart: null, seasonEnd: null, seasonName: null, leg, currency, passengerType: 'AD', ...emptyAmounts,
  }
}

function fromFare(f: Fare, shortName: string): Row {
  return {
    key: nextKey++, id: f.id, fareClassId: String(f.fareClassId), fareClassName: shortName, fareClassCode: f.fareClassCode,
    seasonStart: f.seasonStart, seasonEnd: f.seasonEnd, seasonName: f.seasonName, leg: `${f.origin}-${f.destination}`, currency: f.currency,
    passengerType: toDesignPax(f.ptc), ow: numText(f.owAmount), rt: numText(f.rtAmount), yq: numText(f.yq), yr: numText(f.yr),
    weightAllowance: numText(f.baggageAllowance), excessPerKg: numText(f.excessPerKg), gdsOW: numText(f.gdsOwAmount), gdsRT: numText(f.gdsRtAmount),
    gdsYQ: numText(f.gdsYq), gdsYR: numText(f.gdsYr), effectiveDate: f.effectiveFrom ?? '', discontinueDate: f.effectiveTo ?? '',
  }
}

const rowLabelOf = (fare: Row, idx: number) => `Row ${idx + 1}${fare.fareClassCode ? ' (' + fare.fareClassCode + ')' : ''}`

/** Same fare class, leg, pax type and currency with overlapping validity (season window and effective dates). */
function clashes(fare: Row, other: Row) {
  return other.leg === fare.leg && other.passengerType === fare.passengerType && other.currency === fare.currency && (other.fareClassId || '') === (fare.fareClassId || '')
    && (fare.seasonStart || '0000') <= (other.seasonEnd || '9999') && (other.seasonStart || '0000') <= (fare.seasonEnd || '9999')
    && (fare.effectiveDate || '0000') <= (other.discontinueDate || '9999') && (other.effectiveDate || '0000') <= (fare.discontinueDate || '9999')
}

function validateFares(faresData: Row[]): CellError[] {
  const errors: CellError[] = []
  faresData.forEach((fare, idx) => {
    const rowLabel = rowLabelOf(fare, idx)
    const add = (cls: string, label: string, message: string) => errors.push({ idx, cls, label, rowLabel, message })
    if (!isFilled(fare)) return
    if (fare.pickFareClass && !fare.fareClassId) add('fc-select', 'Fare Class', 'Select a fare class')
    const legError = legProblem(fare.leg)
    if (legError) add('leg-cell', 'Leg', legError)
    NUMERIC_FIELDS.forEach(([cls, label, key]) => {
      const raw = String(fare[key] || '').trim()
      if (raw && !/^\d+(\.\d+)?$/.test(raw.replace(/[ ,]/g, ''))) add(cls, label, 'Enter a number (0 or more)')
    })
    if (fare.effectiveDate && fare.discontinueDate && fare.discontinueDate < fare.effectiveDate) add('disc-date', 'Discontinue Date', 'Must be on or after the effective date')
  })
  faresData.forEach((fare, idx) => {
    if (!isFilled(fare) || legProblem(fare.leg) || (fare.pickFareClass && !fare.fareClassId)) return
    const j = faresData.slice(0, idx).findIndex((other) => isFilled(other) && clashes(fare, other))
    if (j !== -1) {
      errors.push({ idx, cls: 'leg-cell', label: 'Leg', rowLabel: rowLabelOf(fare, idx), message: `Same fare class, leg, pax type and currency as row ${j + 1} with overlapping dates` })
    }
  })
  return errors
}

/** FaresSetup.html: the fares grid of one or more fare classes (?fareClassIds=), saved with "Save All Changes". */
export function FaresSetupScreen() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const idsParam = params.get('fareClassIds')
  const fareClasses = useFareClasses()
  const seasons = useSeasons()
  const currencies = useCurrencies()
  const reference = useReference()

  const [faresData, setFaresData] = useState<Row[]>([])
  const [loaded, setLoaded] = useState(false)
  const [selectedFareClasses, setSelectedFareClasses] = useState<FcInfo[]>([])
  const [savedFareClassIds, setSavedFareClassIds] = useState<string[]>([])
  const [deletedIds, setDeletedIds] = useState<number[]>([])
  const [selectedKeys, setSelectedKeys] = useState<Set<number>>(new Set())
  const [applyRT, setApplyRT] = useState(true)
  const [departure, setDeparture] = useState('')
  const [destination, setDestination] = useState('')
  const [errors, setErrors] = useState<CellError[]>([])
  const [summaryVisible, setSummaryVisible] = useState(false)
  const [notifications, setNotifications] = useState<{ id: number; message: string }[]>([])
  // Fares just saved: the "Where to find these fares in Sales" check opens for them.
  const [salesCheckIds, setSalesCheckIds] = useState<number[]>([])
  const [modal, setModal] = useState<null | { fareClassId: string; leg: string; legError: string | null; currency: string; pax: string; eff: string; disc: string }>(null)
  const [saving, setSaving] = useState(false)
  const tbodyRef = useRef<HTMLTableSectionElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)

  const currencyCodes = useMemo(() => {
    const codes = (currencies.data ?? []).map((c) => c.code)
    return [...codes, 'NR']
  }, [currencies.data])
  const defaultCurrency = currencyCodes.includes('INR') ? 'INR' : currencyCodes[0] ?? 'INR'
  const currencyName = (code: string) => (code === 'NR' ? 'Not Rated' : currencies.data?.find((c) => c.code === code)?.name ?? code)

  const allFareClasses = useMemo(
    () => (fareClasses.data ?? []).map((fc) => ({ id: String(fc.id), name: fareClassShortName(fc), fareClassCode: fc.code, status: fc.status })),
    [fareClasses.data],
  )
  const fareClassLabel = (fc: { name: string; fareClassCode: string }) => (fc.fareClassCode ? `${fc.fareClassCode} - ${fc.name}` : fc.name)

  const airports = useMemo(
    () => (reference.data?.airports ?? []).filter((a) => a.status === 'active').sort((a, b) => a.iataCode.localeCompare(b.iataCode)),
    [reference.data],
  )

  // The season whose dates include today, for the "<season>: Active Fares" heading.
  const activeSeason = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    return (seasons.data ?? []).find((s) => s.status === 'ACTIVE' && s.startDate <= today && today <= s.endDate)
  }, [seasons.data])

  const notify = (message: string) => {
    const id = ++toastSeq
    setNotifications((n) => [...n, { id, message }])
    setTimeout(() => setNotifications((n) => n.filter((x) => x.id !== id)), 3000)
  }

  // Initial load (loadInitialData)
  useEffect(() => {
    if (loaded || !fareClasses.data || !currencies.data) return
    let cancelled = false
    ;(async () => {
      const status = await fareApi.setupStatus().catch(() => [])
      const done = new Set(status.filter((s) => s.withOw > 0).map((s) => String(s.fareClassId)))
      const info = (fc: { id: string; name: string; fareClassCode: string }): FcInfo => ({ ...fc, fareSetupDone: done.has(fc.id) })
      let rows: Row[] = []
      let selected: FcInfo[] = []
      const ids = (idsParam ?? '').split(',').filter(Boolean)
      if (ids.length) {
        selected = ids.map((id) => allFareClasses.find((fc) => fc.id === id)).filter((x): x is (typeof allFareClasses)[number] => !!x).map(info)
      }
      if (selected.length) {
        const stored = await fareApi.list({ fareClassIds: selected.map((s) => s.id).join(','), pageSize: 1000, sort: 'id' })
        selected.forEach((fc) => {
          const existing = stored.items.filter((f) => String(f.fareClassId) === fc.id)
          rows.push(...(existing.length > 0 ? existing.map((f) => fromFare(f, fc.name)) : [blankFare(fc, '', defaultCurrency)]))
        })
      } else {
        // Opened from the menu: a blank row on top for every active fare class that has no fare yet, else one template row
        const counts = new Map(status.map((s) => [String(s.fareClassId), s.fares]))
        selected = allFareClasses.filter((fc) => fc.status === 'ACTIVE' && !counts.get(fc.id)).map(info)
        rows = selected.map((fc) => blankFare(fc, '', defaultCurrency))
        if (rows.length === 0) rows.push(blankFare(null, '', defaultCurrency))
      }
      if (cancelled) return
      setSelectedFareClasses(selected)
      setFaresData(rows)
      setLoaded(true)
    })().catch((e) => notify(`Fares could not be loaded: ${errorText(e)}`))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fareClasses.data, currencies.data, idsParam, loaded])

  /** renderTable(): the design clears the error summary whenever the table is redrawn. */
  const redraw = (rows: Row[]) => {
    setFaresData(rows)
    setErrors([])
    setSummaryVisible(false)
  }

  const clearCellError = (idx: number, cls: string) => setErrors((es) => (es.some((e) => e.idx === idx && e.cls === cls) ? es.filter((e) => !(e.idx === idx && e.cls === cls)) : es))

  const update = (idx: number, patch: Partial<Row>, cls?: string) => {
    setFaresData((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
    if (cls) clearCellError(idx, cls)
  }

  const onOwInput = (idx: number, value: string) => {
    const patch: Partial<Row> = { ow: value }
    if (applyRT) {
      const raw = value.replace(/[^0-9.]/g, '')
      patch.rt = raw && !isNaN(parseFloat(raw)) ? formatNumber(parseFloat(raw) * 2) : ''
    }
    update(idx, patch, 'ow-field')
  }

  const onAirportChange = (dep: string, dest: string) => {
    setDeparture(dep)
    setDestination(dest)
    const leg = dep && dest ? `${dep}-${dest}` : ''
    if (!leg) return
    if (faresData.some((f) => !f.leg)) redraw(faresData.map((f) => (f.leg ? f : { ...f, leg })))
  }

  const toggleRow = (key: number) =>
    setSelectedKeys((s) => {
      const n = new Set(s)
      if (n.has(key)) n.delete(key)
      else n.add(key)
      return n
    })

  const removeRows = (keys: Set<number>) => {
    const gone = faresData.filter((r) => keys.has(r.key) && r.id).map((r) => r.id!)
    setDeletedIds((d) => [...d, ...gone])
    setSelectedKeys((s) => new Set([...s].filter((k) => !keys.has(k))))
    redraw(faresData.filter((r) => !keys.has(r.key)))
  }

  const deleteOne = (idx: number) => {
    if (window.confirm('Delete this fare?')) {
      removeRows(new Set([faresData[idx].key]))
      notify('Fare deleted')
    }
  }

  const showAddRowModal = () => {
    if (!departure || !destination) {
      notify('Please select both departure and destination airports first')
      return
    }
    setModal({ fareClassId: selectedFareClasses[0]?.id ?? '', leg: `${departure}-${destination}`, legError: null, currency: defaultCurrency, pax: 'AD', eff: '', disc: '' })
  }

  const addNewRow = () => {
    if (!modal) return
    const leg = modal.leg.trim().toUpperCase()
    const legError = legProblem(leg)
    if (legError) {
      setModal({ ...modal, legError })
      return
    }
    const fc = selectedFareClasses.find((c) => c.id === modal.fareClassId) ?? null
    const row = { ...blankFare(fc, leg, modal.currency), passengerType: modal.pax, effectiveDate: modal.eff, discontinueDate: modal.disc }
    redraw([...faresData, row])
    setModal(null)
    notify('New fare added with optional date fields')
  }

  const duplicateOppositeLeg = () => {
    const sel = faresData.map((r, i) => [r, i] as const).filter(([r]) => selectedKeys.has(r.key))
    if (sel.length !== 1) {
      notify('Please select exactly one fare to duplicate')
      return
    }
    const original = sel[0][0]
    if (!original.leg.includes('-')) {
      notify('Invalid leg format')
      return
    }
    const parts = original.leg.split('-')
    const oppositeLeg = `${parts[1]}-${parts[0]}`
    const existingIndex = faresData.findIndex((f) => f.leg === oppositeLeg && f.fareClassId === original.fareClassId)
    const newFare: Row = { ...original, key: nextKey++, id: undefined, leg: oppositeLeg }
    const rows = [...faresData]
    if (existingIndex !== -1) {
      if (!window.confirm(`Fare for ${oppositeLeg} already exists. Replace?`)) return
      // the replaced row keeps its stored id, so saving updates that fare
      rows[existingIndex] = { ...newFare, id: faresData[existingIndex].id, seasonStart: faresData[existingIndex].seasonStart, seasonEnd: faresData[existingIndex].seasonEnd, seasonName: faresData[existingIndex].seasonName }
    } else {
      rows.push(newFare)
    }
    redraw(rows)
    notify(`Duplicated to ${oppositeLeg} with same date validity`)
  }

  const deleteSelectedRows = () => {
    const keys = new Set(faresData.filter((r) => selectedKeys.has(r.key)).map((r) => r.key))
    if (keys.size === 0) {
      notify('No rows selected')
      return
    }
    if (window.confirm(`Delete ${keys.size} fare(s)?`)) {
      removeRows(keys)
      notify(`${keys.size} fare(s) deleted`)
    }
  }

  const showErrors = (list: CellError[]) => {
    setErrors(list)
    setSummaryVisible(list.length > 0)
    if (list.length) setTimeout(() => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
  }

  const saveFares = async () => {
    const list = validateFares(faresData)
    showErrors(list)
    if (list.length > 0) {
      notify(`Not saved: fix ${list.length} field${list.length > 1 ? 's' : ''} highlighted in red`)
      return
    }
    // Only rows with something entered are stored; template / pending rows stay on screen only
    const filled = faresData.map((r, idx) => [r, idx] as const).filter(([r]) => isFilled(r))
    const emptied = faresData.filter((r) => r.id && !isFilled(r)).map((r) => r.id!)
    const payload: GridRowIn[] = filled.map(([r]) => {
      const [o, d] = r.leg.toUpperCase().split('-')
      return {
        id: r.id ?? null, fareClassId: r.fareClassId ? Number(r.fareClassId) : null, origin: o, destination: d, currency: r.currency, ptc: fromDesignPax(r.passengerType),
        owAmount: toNum(r.ow), rtAmount: toNum(r.rt), yq: toNum(r.yq), yr: toNum(r.yr), baggageAllowance: toNum(r.weightAllowance), excessPerKg: toNum(r.excessPerKg),
        gdsOwAmount: toNum(r.gdsOW), gdsRtAmount: toNum(r.gdsRT), gdsYq: toNum(r.gdsYQ), gdsYr: toNum(r.gdsYR),
        effectiveFrom: r.effectiveDate || null, effectiveTo: r.discontinueDate || null,
      }
    })
    setSaving(true)
    try {
      const out = await fareApi.bulk(payload, [...deletedIds, ...emptied])
      const rows = [...faresData]
      filled.forEach(([r, idx], i) => {
        const f = out.items[i]
        if (f) rows[idx] = { ...r, id: f.id, pickFareClass: false, fareClassName: allFareClasses.find((c) => c.id === String(f.fareClassId))?.name ?? r.fareClassName, fareClassCode: f.fareClassCode, seasonStart: f.seasonStart, seasonEnd: f.seasonEnd, seasonName: f.seasonName }
      })
      const keep = emptied.length ? rows.map((r) => (r.id && emptied.includes(r.id) ? { ...r, id: undefined } : r)) : rows
      setFaresData(keep)
      setDeletedIds([])
      // The fares just created / changed, else (nothing changed) every fare on screen.
      const changed = [...out.created, ...out.updated]
      setSalesCheckIds((changed.length ? changed : out.items.map((f) => f.id)).slice(0, 20))
      qc.invalidateQueries({ queryKey: ['/fares'] })
      qc.invalidateQueries({ queryKey: ['/fare-classes'] })

      // A fare class counts as set up once it has at least one row with an OW fare.
      const status = await fareApi.setupStatus().catch(() => [])
      const doneIds = new Set(status.filter((s) => s.withOw > 0).map((s) => String(s.fareClassId)))
      const touched = new Set(keep.map((f) => f.fareClassId).filter(Boolean))
      selectedFareClasses.forEach((fc) => touched.add(fc.id))
      setSavedFareClassIds([...touched])
      if (selectedFareClasses.length === 0) {
        notify(`${filled.length} fare(s) saved with effective/discontinue dates`)
        return
      }
      const updated = selectedFareClasses.map((fc) => ({ ...fc, fareSetupDone: doneIds.has(fc.id) }))
      setSelectedFareClasses(updated)
      const pending = updated.filter((fc) => !fc.fareSetupDone)
      notify(pending.length === 0
        ? `Fares saved. All ${updated.length} fare class(es) are now set up.`
        : `Fares saved. ${pending.length} fare class(es) still need an OW fare: ${pending.map((fc) => fc.fareClassCode || fc.name).join(', ')}`)
    } catch (e) {
      const errs = e instanceof ApiError ? e.body?.errors : undefined
      if (errs) {
        const list: CellError[] = []
        for (const [k, message] of Object.entries(errs)) {
          const m = /^rows\.(\d+)\.(\w+)$/.exec(k)
          if (!m) {
            notify(`Not saved: ${message}`)
            continue
          }
          const [, n, field] = m
          const idx = filled[Number(n)]?.[1]
          if (idx === undefined) continue
          let [cls, label] = API_FIELD_CELL[field] ?? ['leg-cell', 'Leg']
          if (cls === 'fc-select' && !faresData[idx].pickFareClass) [cls, label] = ['leg-cell', 'Leg']
          list.push({ idx, cls, label, rowLabel: rowLabelOf(faresData[idx], idx), message })
        }
        showErrors(list)
        if (list.length) notify(`Not saved: fix ${list.length} field${list.length > 1 ? 's' : ''} highlighted in red`)
      } else {
        notify(`Not saved: ${errorText(e)}`)
      }
    } finally {
      setSaving(false)
    }
  }

  const goBackToList = () => navigate(designHref('ListOfFareClass', savedFareClassIds.length > 0 ? { updated: savedFareClassIds.join(',') } : undefined))

  const focusError = (e: CellError) => {
    const row = tbodyRef.current?.querySelectorAll('tr')[e.idx]
    const el = row?.querySelector<HTMLElement>('.' + e.cls)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
    el.focus?.()
  }

  const errFor = (idx: number, cls: string) => errors.filter((e) => e.idx === idx && e.cls === cls)
  const errClass = (idx: number, cls: string) => (errFor(idx, cls).length ? ' cell_error' : '')
  const errMsgs = (idx: number, cls: string) => errFor(idx, cls).map((e, i) => <div key={i} className="cell_error_msg">{e.message}</div>)

  const airportLabel = (a: { iataCode: string; city: string; name: string; country: string }) => `${a.iataCode} - ${a.city || a.name}, ${a.country}`

  return (
    <>
      <div className="page_header">
        <div><h1 className="page_title">Fares Setup</h1></div>
        <button className="back_button" onClick={goBackToList}>
          <span className="mdi mdi-arrow-left" /> Back to Fare Class List
        </button>
      </div>

      {/* Airport Selection Card */}
      <div className="airport_card">
        <div className="section_title" style={{ marginBottom: 16 }}>Departure Airport Selection</div>
        <div className="airport_grid">
          <div>
            <label className="control_label"><span className="mdi mdi-airplane-takeoff" /> Departure Airport</label>
            <select className="control_input" id="departureAirport" value={departure} onChange={(e) => onAirportChange(e.target.value, destination)}>
              <option value="">Select Departure Airport</option>
              {airports.map((a) => <option key={a.iataCode} value={a.iataCode}>{airportLabel(a)}</option>)}
            </select>
          </div>
          <div>
            <label className="control_label"><span className="mdi mdi-airplane-landing" /> Destination Airport</label>
            <select className="control_input" id="destinationAirport" value={destination} onChange={(e) => onAirportChange(departure, e.target.value)}>
              <option value="">Select Destination Airport</option>
              {airports.map((a) => <option key={a.iataCode} value={a.iataCode}>{airportLabel(a)}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Row-wise cards for Fare Class and Configuration */}
      <div className="info-cards-row">
        <div className="info-card">
          <div className="card-title" id="fareClassCardTitle">{selectedFareClasses.length > 1 ? `Fare Classes (${selectedFareClasses.length})` : 'Fare Class'}</div>
          <div className="fare-class-value" id="fareClassValue">
            {selectedFareClasses.length === 0 ? 'Select a fare class in each row' : (
              <div className="fare-class-chips">
                {selectedFareClasses.map((fc) => (
                  <span key={fc.id} className="fare-class-chip">
                    {fareClassLabel(fc)}
                    <span className={`chip-status ${fc.fareSetupDone ? 'done' : 'pending'}`}>{fc.fareSetupDone ? 'SET UP' : 'PENDING'}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="info-card">
          <div className="card-title">Configuration</div>
          <div className="config-checkbox">
            <input type="checkbox" id="applyRTCoef" checked={applyRT} onChange={(e) => { setApplyRT(e.target.checked); redraw(faresData) }} />
            <label htmlFor="applyRTCoef">Apply RT coefficient (2.0)</label>
          </div>
          <div className="config-hint">Automatically calculate Round Trip fare as 2x One Way</div>
        </div>
      </div>

      {/* Right Panel: Fares Table */}
      <div className="right_panel">
        <div className="season_info">
          <span className="mdi mdi-snowflake" /> {activeSeason ? activeSeason.name : 'All Year'}: Active Fares
        </div>
        <div className="fares_table_container">
          <table className="fares_table" id="faresTable">
            <thead>
              <tr>
                <th>Fare Class</th><th>Leg</th><th>Currency</th><th>Pax Type</th><th>OW</th><th>RT</th><th>YQ</th><th>YR</th>
                <th>Wt allow.</th><th>Exc./Kg</th><th>GDS OW</th><th>GDS RT</th><th>GDS YQ</th><th>GDS YR</th>
                <th>Effective Date</th><th>Discontinue Date</th><th>Actions</th>
              </tr>
            </thead>
            <tbody id="faresTableBody" ref={tbodyRef}>
              {faresData.map((fare, idx) => {
                const selected = selectedKeys.has(fare.key)
                const ccyOptions = currencyCodes.includes(fare.currency) ? currencyCodes : [...currencyCodes, fare.currency]
                const paxOptions = PAX.includes(fare.passengerType) ? PAX : [...PAX, fare.passengerType]
                return (
                  <tr
                    key={fare.key}
                    data-idx={idx}
                    data-selected={selected ? 'true' : 'false'}
                    className={selected ? 'selected-row' : undefined}
                    onClick={(e) => {
                      const tag = (e.target as HTMLElement).tagName
                      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'OPTION') return
                      toggleRow(fare.key)
                    }}
                  >
                    <td>
                      {fare.pickFareClass ? (
                        <>
                          <select className={`fc-select${errClass(idx, 'fc-select')}`} value={fare.fareClassId}
                            onChange={(e) => {
                              const fc = allFareClasses.find((c) => c.id === e.target.value)
                              update(idx, { fareClassId: fc?.id ?? '', fareClassName: fc?.name ?? '', fareClassCode: fc?.fareClassCode ?? '' }, 'fc-select')
                            }}>
                            <option value="">-- Select Fare Class --</option>
                            {allFareClasses.map((fc) => <option key={fc.id} value={fc.id}>{fareClassLabel(fc)}</option>)}
                          </select>
                          {errMsgs(idx, 'fc-select')}
                        </>
                      ) : fare.fareClassId ? (
                        <>
                          <span className="fc-code">{fare.fareClassCode || fare.fareClassName}</span>
                          {fare.fareClassCode && <span className="fc-name">{fare.fareClassName}</span>}
                        </>
                      ) : '—'}
                    </td>
                    <td className={`leg-cell${errClass(idx, 'leg-cell')}`} style={{ fontWeight: 600 }}>
                      {fare.leg}
                      {fare.seasonName && <span className="fc-name">{fare.seasonName}</span>}
                      {errMsgs(idx, 'leg-cell')}
                    </td>
                    <td>
                      <select className={`currency-select${errClass(idx, 'currency-select')}`} value={fare.currency} onChange={(e) => update(idx, { currency: e.target.value }, 'currency-select')}>
                        {ccyOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      {errMsgs(idx, 'currency-select')}
                    </td>
                    <td>
                      <select className={`pax-select${errClass(idx, 'pax-select')}`} value={fare.passengerType} onChange={(e) => update(idx, { passengerType: e.target.value }, 'pax-select')}>
                        {paxOptions.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                      {errMsgs(idx, 'pax-select')}
                    </td>
                    {NUMERIC_FIELDS.map(([cls, , key]) => (
                      <td key={cls}>
                        <input
                          type="text"
                          className={`${cls}${cls === 'rt-field' && applyRT ? ' rt-readonly' : ''}${errClass(idx, cls)}`}
                          value={fare[key]}
                          placeholder={PLACEHOLDER[key]}
                          readOnly={cls === 'rt-field' && applyRT}
                          onChange={(e) => (key === 'ow' ? onOwInput(idx, e.target.value) : update(idx, { [key]: e.target.value }, cls))}
                        />
                        {errMsgs(idx, cls)}
                      </td>
                    ))}
                    <td>
                      <input type="date" className={`eff-date${errClass(idx, 'eff-date')}`} value={fare.effectiveDate} onChange={(e) => update(idx, { effectiveDate: e.target.value }, 'eff-date')} />
                      {errMsgs(idx, 'eff-date')}
                    </td>
                    <td>
                      <input type="date" className={`disc-date${errClass(idx, 'disc-date')}`} value={fare.discontinueDate} onChange={(e) => update(idx, { discontinueDate: e.target.value }, 'disc-date')} />
                      {errMsgs(idx, 'disc-date')}
                    </td>
                    <td>
                      <button className="delete_btn" data-idx={idx} onClick={(e) => { e.stopPropagation(); deleteOne(idx) }}><span className="mdi mdi-delete" /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {/* Every invalid field, listed when Save All Changes is clicked */}
        <div className={`form_error_summary${summaryVisible && errors.length ? ' active' : ''}`} id="formErrorSummary" role="alert" ref={summaryRef}>
          {summaryVisible && errors.length > 0 && (
            <>
              <div className="form_error_summary_title">
                <span className="mdi mdi-alert-circle" />
                {errors.length} field{errors.length > 1 ? 's need' : ' needs'} fixing before the fares can be saved:
              </div>
              <ul>
                {errors.map((e, i) => (
                  <li key={i}><a onClick={() => focusError(e)}>{e.rowLabel} · {e.label}</a>: {e.message}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="table_actions">
          <button className="action_btn add_btn" id="addRowBtn" onClick={showAddRowModal}><span className="mdi mdi-plus" /> Add Row</button>
          <button className="action_btn duplicate_btn" id="duplicateLegBtn" onClick={duplicateOppositeLeg}><span className="mdi mdi-content-copy" /> Duplicate on Opposite Leg</button>
          <button className="action_btn delete_btn_main" id="deleteSelectedBtn" onClick={deleteSelectedRows}><span className="mdi mdi-delete" /> Delete Selected</button>
          <button className="action_btn save_btn" id="saveAllBtn" onClick={saveFares} disabled={saving}><span className="mdi mdi-content-save" /> Save All Changes</button>
        </div>
      </div>

      {/* Modal for Add Row with Date Fields */}
      {salesCheckIds.length > 0 && <SalesCheckModal fareIds={salesCheckIds} onClose={() => setSalesCheckIds([])} />}
      {modal && (
        <div id="addRowModal" className="modal_overlay" style={{ display: 'flex' }}>
          <div className="modal_content">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{ fontSize: 16, fontWeight: 600, color: '#1a5276' }}>Add New Fare Row</div>
              <button onClick={() => setModal(null)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>&times;</button>
            </div>
            <div>
              {selectedFareClasses.length > 0 && (
                <div style={{ marginBottom: 15, display: 'block' }} id="newFareClassGroup">
                  <label className="control_label">Fare Class</label>
                  <select className="control_input" id="newFareClass" value={modal.fareClassId} onChange={(e) => setModal({ ...modal, fareClassId: e.target.value })}>
                    {selectedFareClasses.map((fc) => <option key={fc.id} value={fc.id}>{fareClassLabel(fc)}</option>)}
                  </select>
                </div>
              )}
              <div style={{ marginBottom: 15 }}>
                <label className="control_label">Leg</label>
                <input type="text" className={`control_input${modal.legError ? ' cell_error' : ''}`} id="newLeg" placeholder="e.g. CCU-CGP" value={modal.leg} onChange={(e) => setModal({ ...modal, leg: e.target.value })} />
                <div className="cell_error_msg" id="newLegError" style={{ display: modal.legError ? 'block' : 'none', fontSize: 12 }}>{modal.legError}</div>
              </div>
              <div style={{ marginBottom: 15 }}>
                <label className="control_label">Currency</label>
                <select className="control_input" id="newCurrency" value={modal.currency} onChange={(e) => setModal({ ...modal, currency: e.target.value })}>
                  {currencyCodes.map((c) => <option key={c} value={c}>{c} - {currencyName(c)}</option>)}
                </select>
              </div>
              <div style={{ marginBottom: 15 }}>
                <label className="control_label">Passenger Type</label>
                <select className="control_input" id="newPassengerType" value={modal.pax} onChange={(e) => setModal({ ...modal, pax: e.target.value })}>
                  <option value="AD">AD - Adult(s)</option>
                  <option value="INF">INF - Infant(s)</option>
                  <option value="CH">CH - Child(s)</option>
                </select>
              </div>
              <div style={{ marginBottom: 15 }}>
                <label className="control_label">Effective Date (Optional)</label>
                <input type="date" className="control_input" id="newEffectiveDate" value={modal.eff} onChange={(e) => setModal({ ...modal, eff: e.target.value })} />
                <div className="date_hint">Leave empty for immediate effect</div>
              </div>
              <div style={{ marginBottom: 15 }}>
                <label className="control_label">Discontinue Date (Optional)</label>
                <input type="date" className="control_input" id="newDiscontinueDate" value={modal.disc} onChange={(e) => setModal({ ...modal, disc: e.target.value })} />
                <div className="date_hint">Leave empty for no end date</div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button className="action_btn" style={{ background: '#6b7280', color: 'white' }} onClick={() => setModal(null)}>Cancel</button>
              <button className="action_btn add_btn" id="confirmAddBtn" onClick={addNewRow}>Add Row</button>
            </div>
          </div>
        </div>
      )}

      {notifications.map((n, i) => (
        <div key={n.id} className="notification" style={i ? { bottom: 20 + i * 56 } : undefined}>
          <span className="mdi mdi-information" /> {n.message}
        </div>
      ))}
    </>
  )
}
