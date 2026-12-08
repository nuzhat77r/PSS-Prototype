import { useState } from 'react'
import type { CityPair, CityPairInput, IdDocument } from '@/api/types'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { APIS_PROFILES, CHECK_IN_AREAS, cityPairHooks, ID_DOCUMENTS, KM_TO_MILES, LANGUAGES, routeText, visibility } from './cityPairMeta'

interface Props {
  row?: CityPair
  onClose: () => void
}

const blank: CityPairInput = {
  origin: '', connection: null, destination: '',
  departureTerminal: '', connectionTerminal: '', arrivalTerminal: '', checkInArea: '',
  level: 1, distanceKm: 0, mpm: null, tpm: null, ffpMiles: 0, apis: 'Not Activated',
  idCardMandatory: false, displayedIdCard: 'All', dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false,
  commentDisplay: { searchCriteria: true, searchResults: true, eTicket: true }, language: 'English', message: '', status: 'active',
}

export function CityPairForm({ row, onClose }: Props) {
  const init = row ?? blank
  const [v, setV] = useState<CityPairInput>(() => {
    const { id: _id, market: _m, distanceMiles: _d, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = { ...(init as CityPair) }
    return rest as CityPairInput
  })
  // Numeric fields are edited as strings so they can be empty.
  const [nums, setNums] = useState({
    level: String(init.level),
    distanceKm: init.distanceKm ? String(init.distanceKm) : '',
    mpm: init.mpm?.toString() ?? '',
    tpm: init.tpm?.toString() ?? '',
    ffpMiles: String(init.ffpMiles),
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = cityPairHooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()

  const set = <K extends keyof CityPairInput>(k: K, val: CityPairInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const setNum = (k: keyof typeof nums, val: string) => {
    setNums((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }

  const km = Number(nums.distanceKm) || 0
  const lvl = nums.level === '' ? null : Number(nums.level)
  const countries = new Set([v.origin, v.connection, v.destination].filter(Boolean).map((c) => airports.byCode.get(c!)?.countryCode))
  const market = v.origin && v.destination ? (countries.size === 1 ? 'Domestic' : 'International') : null

  const submit = () => {
    const local: Record<string, string> = {}
    if (!v.origin) local.origin = 'Departure airport is required'
    if (!v.destination) local.destination = 'Arrival airport is required'
    if (nums.distanceKm === '') local.distanceKm = 'Distance is required'
    if (Object.keys(local).length) {
      setErrors(local)
      return toast.error('Please fill in all required fields')
    }
    const opt = (s: string) => (s.trim() === '' ? null : Number(s))
    const input: CityPairInput = {
      ...v,
      level: Number(nums.level),
      distanceKm: Number(nums.distanceKm),
      mpm: opt(nums.mpm),
      tpm: opt(nums.tpm),
      ffpMiles: Number(nums.ffpMiles || 0),
    }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`${routeText(saved)} ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) {
            setErrors(fe)
            toast.error(Object.values(fe)[0] || err.message)
          } else toast.error(err.message)
        },
      },
    )
  }

  const err = (k: string) => errors[k] && <div className="field-error">{errors[k]}</div>
  const cls = (k: string) => `input-app${errors[k] ? ' is-invalid' : ''}`
  const airportField = (key: 'origin' | 'connection' | 'destination', label: string, terminalKey: 'departureTerminal' | 'connectionTerminal' | 'arrivalTerminal') => (
    <div className="field-grid airport-row">
      <div className="field">
        <label htmlFor={`cp-${key}`}>{label}</label>
        <SearchableSelect
          id={`cp-${key}`}
          options={key === 'connection' ? [{ value: '', label: 'None', hint: 'Direct route' }, ...airports.options] : airports.options}
          value={v[key] ?? ''}
          onChange={(x) => set(key, (x || (key === 'connection' ? null : '')) as never)}
          placeholder={airports.isLoading ? 'Loading airports…' : 'Search IATA code or city'}
          invalid={!!errors[key]}
        />
        {err(key)}
      </div>
      <div className="field">
        <label htmlFor={`cp-${terminalKey}`}>Terminal</label>
        <input id={`cp-${terminalKey}`} className="input-app" placeholder="Optional" value={v[terminalKey]} onChange={(e) => set(terminalKey, e.target.value)} disabled={key === 'connection' && !v.connection} />
      </div>
    </div>
  )

  return (
    <SidePanel
      title={row ? 'Edit City Pair' : 'Add New City Pair'}
      subtitle={market ? <>Market: <strong>{market}</strong> (from airport countries)</> : 'Origin, optional connection and destination'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={save.isPending}>
            {save.isPending && <i className="fa-solid fa-spinner fa-spin" />} {save.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </>
      }
    >
      <h3 className="form-section-title">Route</h3>
      {airportField('origin', 'Departure airport *', 'departureTerminal')}
      {airportField('connection', 'Connecting airport', 'connectionTerminal')}
      {airportField('destination', 'Arrival airport *', 'arrivalTerminal')}
      <div className="field-grid">
        <div className="field">
          <label htmlFor="cp-checkin">Check-in area</label>
          <select id="cp-checkin" className="input-app" value={v.checkInArea} onChange={(e) => set('checkInArea', e.target.value)}>
            <option value="">Nothing selected</option>
            {CHECK_IN_AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
      </div>

      <h3 className="form-section-title">Sales &amp; Mileage</h3>
      <div className="field-grid three">
        <div className="field">
          <label htmlFor="cp-level">Level</label>
          <input id="cp-level" type="number" min="1" max="999" placeholder="Enter level (1-999)" className={cls('level')} value={nums.level} onChange={(e) => setNum('level', e.target.value)} />
          {errors.level ? err('level') : lvl !== null && !Number.isNaN(lvl) && <div className="field-hint"><span className={`tier-chip ${visibility(lvl).className}`}>{visibility(lvl).label}</span></div>}
        </div>
        <div className="field">
          <label htmlFor="cp-km">Distance *</label>
          <div className="input-unit"><input id="cp-km" type="number" min="0" className={cls('distanceKm')} value={nums.distanceKm} onChange={(e) => setNum('distanceKm', e.target.value)} /><span>km</span></div>
          {err('distanceKm')}
        </div>
        <div className="field">
          <label htmlFor="cp-miles">Distance (Miles)</label>
          <input id="cp-miles" type="number" className="input-app" placeholder="Auto-calculated" readOnly value={nums.distanceKm === '' ? '' : Math.round(km * KM_TO_MILES)} />
        </div>
        <div className="field">
          <label htmlFor="cp-market">Market *</label>
          {/* Derived by the server from the airports' countries. */}
          <select id="cp-market" className="input-app" value={market ?? row?.market ?? ''} disabled title="Set automatically from the airports' countries" onChange={() => undefined}>
            <option value="">Select Market</option>
            <option value="Domestic">Domestic</option>
            <option value="International">International</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="cp-ffp">FFP miles</label>
          <input id="cp-ffp" type="number" min="0" className={cls('ffpMiles')} value={nums.ffpMiles} onChange={(e) => setNum('ffpMiles', e.target.value)} />
          {err('ffpMiles')}
        </div>
        <div className="field">
          <label htmlFor="cp-mpm" title="Maximum Permitted Mileage">MPM</label>
          <input id="cp-mpm" type="number" min="0" className={cls('mpm')} placeholder="Optional" value={nums.mpm} onChange={(e) => setNum('mpm', e.target.value)} />
          {err('mpm')}
        </div>
        <div className="field">
          <label htmlFor="cp-tpm" title="Ticketed Point Mileage">TPM</label>
          <input id="cp-tpm" type="number" min="0" className={cls('tpm')} placeholder="Optional" value={nums.tpm} onChange={(e) => setNum('tpm', e.target.value)} />
          {err('tpm')}
        </div>
      </div>

      <h3 className="form-section-title">APIS &amp; Passenger Data</h3>
      <div className="field">
        <label htmlFor="cp-apis">APIS Activated *</label>
        <select id="cp-apis" className={cls('apis')} value={v.apis} onChange={(e) => set('apis', e.target.value)}>
          <option value="Not Activated">Not Activated</option>
          {APIS_PROFILES.map((a) => <option key={a}>{a}</option>)}
        </select>
        {err('apis')}
      </div>
      <label className="check-row">
        <input type="checkbox" checked={v.idCardMandatory} onChange={(e) => set('idCardMandatory', e.target.checked)} />
        <span>ID card mandatory</span>
      </label>
      <div className="field ms-4" style={{ maxWidth: 260 }}>
        <label htmlFor="cp-idcard">Displayed ID card</label>
        <select id="cp-idcard" className="input-app" value={v.displayedIdCard} onChange={(e) => set('displayedIdCard', e.target.value as IdDocument)} >
          {ID_DOCUMENTS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
      <label className="check-row"><input type="checkbox" checked={v.dobMandatory} onChange={(e) => set('dobMandatory', e.target.checked)} /><span>Passenger date of birth mandatory</span></label>
      <label className="check-row"><input type="checkbox" checked={v.nationalityMandatory} onChange={(e) => set('nationalityMandatory', e.target.checked)} /><span>Nationality mandatory</span></label>
      <label className="check-row"><input type="checkbox" checked={v.legUsedForInterline} onChange={(e) => set('legUsedForInterline', e.target.checked)} /><span>Leg used for Interline (SSIM Import)</span></label>

      <h3 className="form-section-title">Display Comment</h3>
      <div className="field-label mb-1" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)' }}>Show the comment on</div>
      <div className="d-flex gap-3 flex-wrap mb-2">
        {([['searchCriteria', 'Search criteria'], ['searchResults', 'Search results'], ['eTicket', 'e-Ticket']] as const).map(([k, l]) => (
          <label className="check-row mb-0" key={k}>
            <input type="checkbox" checked={v.commentDisplay[k]} onChange={(e) => set('commentDisplay', { ...v.commentDisplay, [k]: e.target.checked })} />
            <span>{l}</span>
          </label>
        ))}
      </div>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="cp-lang">Language</label>
          <select id="cp-lang" className="input-app" value={v.language} onChange={(e) => set('language', e.target.value)}>
            {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="cp-msg">Message</label>
        <textarea id="cp-msg" className={`${cls('message')} textarea-app`} rows={2} maxLength={500} placeholder="e.g. Via CGP" value={v.message} onChange={(e) => set('message', e.target.value)} />
        {errors.message ? err('message') : <div className="field-hint">{v.message.length}/500</div>}
      </div>
      <div className="field-hint">
        <i className="fa-solid fa-info-circle" />{' '}
        {row ? `Updated on the ${new Date(row.updatedAt).toLocaleDateString('en-GB')} by ${row.updatedBy}` : `Created on the ${new Date().toLocaleDateString('en-GB')} by Admin User`}
      </div>
    </SidePanel>
  )
}
